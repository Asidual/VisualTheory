import { describe, expect, it } from 'vitest';
import { PANEL, panelLayout } from './layout';
import {
  BATCH,
  EXPLODE_ABOVE,
  MAX_DEPTH,
  MIN_DEPTH,
  RELU_BINS,
  TANH_BINS,
  VANISH_BELOW,
  WIDTH,
  activationIds,
  baseWeightStd,
  classifyRegime,
  countDistinctUnits,
  forward,
  gaussians,
  initIds,
  mulberry32,
  stds,
  weightStd,
  type InitParams,
} from './model';

const run = (p: Partial<InitParams> = {}) => forward({ init: 'xavier', activation: 'tanh', depth: 8, gain: 1, ...p });
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('random numbers', () => {
  it('mulberry32 is deterministic and uniform in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const draws = Array.from({ length: 1000 }, () => a());
    expect(draws).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(Math.min(...draws)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...draws)).toBeLessThan(1);
  });

  it('gaussians have mean ~0 and variance ~1, whatever the (odd or even) count', () => {
    const z = gaussians(1, 20001);
    expect(z).toHaveLength(20001);
    const mean = sum([...z]) / z.length;
    const variance = sum([...z].map((v) => (v - mean) ** 2)) / z.length;
    expect(Math.abs(mean)).toBeLessThan(0.03);
    expect(variance).toBeGreaterThan(0.95);
    expect(variance).toBeLessThan(1.05);
    expect([...z].every(Number.isFinite)).toBe(true);
  });
});

describe('weight scales (fan-in = fan-out = 100)', () => {
  it('Xavier is sqrt(2 / 200) = 0.1 and He is sqrt(2 / 100) ~ 0.1414', () => {
    expect(baseWeightStd('xavier')).toBeCloseTo(0.1, 12);
    expect(baseWeightStd('he')).toBeCloseTo(Math.sqrt(0.02), 12);
    expect(baseWeightStd('small')).toBe(0.01);
    expect(baseWeightStd('normal')).toBe(1);
    expect(baseWeightStd('zeros')).toBe(0);
  });
  it('He has exactly twice the variance of Xavier here', () => {
    expect(baseWeightStd('he') ** 2 / baseWeightStd('xavier') ** 2).toBeCloseTo(2, 12);
  });
  it('the gain multiplies the standard deviation', () => {
    expect(weightStd('small', 10)).toBeCloseTo(baseWeightStd('xavier'), 12);
    expect(weightStd('xavier', Math.SQRT2)).toBeCloseTo(baseWeightStd('he'), 12);
  });
});

describe('forward', () => {
  it('is deterministic and returns one entry per layer', () => {
    const a = run();
    const b = run();
    expect(a.layers).toHaveLength(8);
    expect(stds(a)).toEqual(stds(b));
    expect(a.layers.map((l) => l.layer)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('a shallower network is a prefix of a deeper one (same random numbers per layer)', () => {
    expect(stds(run({ depth: 3 }))).toEqual(stds(run({ depth: 10 })).slice(0, 3));
  });

  it('histogram shares add up to 1 and the shapes match the activation', () => {
    for (const activation of activationIds) {
      for (const init of initIds) {
        for (const layer of forward({ init, activation, depth: 4, gain: 1 }).layers) {
          const h = layer.histogram;
          expect(h.bins).toHaveLength(activation === 'tanh' ? TANH_BINS : RELU_BINS);
          expect(h.low + h.high + sum(h.bins)).toBeCloseTo(1, 12);
          expect(Number.isFinite(layer.std)).toBe(true);
        }
      }
    }
  });

  it('every number is finite at the extremes (deepest network, largest gain)', () => {
    for (const activation of activationIds) {
      for (const init of initIds) {
        const result = forward({ init, activation, depth: MAX_DEPTH, gain: 10 });
        for (const layer of result.layers) {
          expect(Number.isFinite(layer.std)).toBe(true);
          expect(Number.isFinite(layer.mean)).toBe(true);
        }
      }
    }
  });

  it('input has unit variance, so with Var(w) = 1/n the pre-activation of layer 1 has variance ~1 (tanh squeezes it to ~0.63)', () => {
    // tanh(N(0, 1)) has standard deviation 0.6279
    expect(run({ depth: 2 }).layers[0].std).toBeCloseTo(0.628, 1);
  });
});

describe('symmetry', () => {
  it('constant weights make every unit of the last layer identical', () => {
    const result = run({ init: 'constant' });
    expect(result.distinctUnits).toBe(1);
    expect(classifyRegime(result, 'tanh')).toBe('symmetric');
  });
  it('zero weights give zero activations, no active unit and a symmetric verdict', () => {
    for (const activation of activationIds) {
      const result = run({ init: 'zeros', activation });
      expect(result.distinctUnits).toBe(0);
      expect(result.layers.every((l) => l.std === 0)).toBe(true);
      expect(classifyRegime(result, activation)).toBe('symmetric');
    }
  });
  it('random weights give (almost) all different units with tanh', () => {
    expect(run().distinctUnits).toBe(WIDTH);
  });
  it('countDistinctUnits ignores silent units and merges identical ones', () => {
    const a = new Float64Array(WIDTH * BATCH);
    for (let s = 0; s < BATCH; s++) {
      a[0 * BATCH + s] = s + 1;
      a[1 * BATCH + s] = s + 1;
      a[2 * BATCH + s] = 2 * s + 1;
    }
    expect(countDistinctUnits(a)).toBe(2);
  });
});

describe('variance propagation (the theory of the lesson)', () => {
  it('N(0, 0.01^2) with tanh divides the standard deviation by ~10 at every layer', () => {
    const s = stds(run({ init: 'small' }));
    expect(s[0]).toBeCloseTo(0.1, 1);
    for (let l = 1; l < s.length; l++) expect(s[l] / s[l - 1]).toBeGreaterThan(0.08);
    for (let l = 1; l < s.length; l++) expect(s[l] / s[l - 1]).toBeLessThan(0.12);
    expect(s[7]).toBeLessThan(2e-8);
  });
  it('Xavier is the same thing as N(0, 0.01^2) multiplied by 10', () => {
    expect(stds(run({ init: 'small', gain: 10 }))).toEqual(stds(run({ init: 'xavier' })));
  });
  it('ReLU with Xavier shrinks the second moment by ~1/2 per layer; He keeps it', () => {
    const rms = (init: 'xavier' | 'he') => {
      const out: number[] = [];
      const r = forward({ init, activation: 'relu', depth: 10, gain: 1 });
      for (const l of r.layers) out.push(Math.sqrt(l.std ** 2 + l.mean ** 2));
      return out;
    };
    const xavier = rms('xavier');
    const he = rms('he');
    // after ten layers the second moment is 2^-10 times the input one (rms 2^-5 = 0.031), within sampling noise
    expect(xavier[9]).toBeGreaterThan(0.015);
    expect(xavier[9]).toBeLessThan(0.06);
    for (const value of he) {
      expect(value).toBeGreaterThan(0.7);
      expect(value).toBeLessThan(1.4);
    }
  });
  it('N(0, 1) with ReLU multiplies the root mean square by ~sqrt(50) at every layer', () => {
    const r = forward({ init: 'normal', activation: 'relu', depth: 6, gain: 1 });
    const rms = r.layers.map((l) => Math.sqrt(l.std ** 2 + l.mean ** 2));
    for (let l = 1; l < rms.length; l++) expect(rms[l] / rms[l - 1]).toBeGreaterThan(5.5);
    for (let l = 1; l < rms.length; l++) expect(rms[l] / rms[l - 1]).toBeLessThan(9);
  });
  it('about half of the ReLU outputs are exactly zero for any random init', () => {
    for (const init of ['small', 'normal', 'xavier', 'he'] as const) {
      const share = forward({ init, activation: 'relu', depth: 4, gain: 1 }).layers[0].flagged;
      expect(share).toBeGreaterThan(0.45);
      expect(share).toBeLessThan(0.55);
    }
  });
});

describe('classifyRegime', () => {
  it('uses the documented thresholds', () => {
    expect(VANISH_BELOW).toBe(0.05);
    expect(EXPLODE_ABOVE).toBe(20);
    expect(classifyRegime(run(), 'tanh')).toBe('stable');
    expect(classifyRegime(run({ init: 'small' }), 'tanh')).toBe('vanishing');
    expect(classifyRegime(run({ init: 'normal' }), 'tanh')).toBe('saturated');
    expect(classifyRegime(forward({ init: 'normal', activation: 'relu', depth: 4, gain: 1 }), 'relu')).toBe('exploding');
    expect(classifyRegime(forward({ init: 'he', activation: 'relu', depth: 8, gain: 1 }), 'relu')).toBe('stable');
  });
  it('minimum depth still produces a verdict', () => {
    expect(forward({ init: 'xavier', activation: 'relu', depth: MIN_DEPTH, gain: 1 }).layers).toHaveLength(2);
  });
});

describe('panel layout', () => {
  it('keeps every bar inside the panel and finite', () => {
    for (const activation of activationIds) {
      for (const init of initIds) {
        for (const layer of forward({ init, activation, depth: MAX_DEPTH, gain: 1 }).layers) {
          const { bars, midStart, midCenter, midEnd } = panelLayout(layer.histogram);
          expect(bars).toHaveLength(layer.histogram.bins.length + 2);
          for (const bar of bars) {
            for (const value of [bar.x, bar.y, bar.width, bar.height]) expect(Number.isFinite(value)).toBe(true);
            expect(bar.x).toBeGreaterThanOrEqual(PANEL.left - 1e-9);
            expect(bar.x + bar.width).toBeLessThanOrEqual(PANEL.width - PANEL.right + 1e-9);
            expect(bar.y).toBeGreaterThanOrEqual(PANEL.baseline - PANEL.plotHeight - 1e-9);
            expect(bar.y + bar.height).toBeLessThanOrEqual(PANEL.baseline + 1e-9);
          }
          expect(midStart).toBeLessThan(midCenter);
          expect(midCenter).toBeLessThan(midEnd);
        }
      }
    }
  });
  it('the tallest middle bar fills the panel', () => {
    const { layers } = run({ depth: 2 });
    const { bars } = panelLayout(layers[0].histogram);
    const middle = bars.filter((b) => b.kind === 'bin');
    expect(Math.max(...middle.map((b) => b.height))).toBeCloseTo(PANEL.plotHeight, 9);
  });
  it('a signal that died out is a single bar at the centre of a tanh panel', () => {
    const { layers } = run({ init: 'small', depth: 6 });
    const bins = layers[5].histogram.bins;
    expect(bins[(TANH_BINS - 1) / 2]).toBe(1);
  });
});
