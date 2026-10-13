import { describe, expect, it } from 'vitest';
import {
  BATCH,
  DEPTH_RANGE,
  EXPLODING_RATIO,
  VANISHING_RATIO,
  WIDTH,
  activations,
  baseWeights,
  classifyRegime,
  compute,
  dphi,
  initStd,
  makeBatch,
  maxDerivative,
  mulberry32,
  phi,
  type Activation,
  type Params,
} from './model';

const base: Params = { depth: 6, activation: 'tanh', scale: 1, clip: false, threshold: 10 };
const with_ = (changes: Partial<Params>): Params => ({ ...base, ...changes });

describe('seeded data', () => {
  it('is deterministic', () => {
    expect(mulberry32(7)()).toBe(mulberry32(7)());
    expect(compute(base).norms).toEqual(compute(base).norms);
  });

  it('builds a batch of B examples of width n', () => {
    const { x, y } = makeBatch();
    expect(x).toHaveLength(BATCH);
    expect(y).toHaveLength(BATCH);
    expect(x[0]).toHaveLength(WIDTH);
  });

  it('keeps the weights of the first layers when the depth grows', () => {
    const before = Array.from(baseWeights(3)[5]);
    compute(with_({ depth: 30 }));
    expect(Array.from(baseWeights(3)[5])).toEqual(before);
    // The norms of the layers that exist in both networks are not the same (the loss changes), but the weights are.
    expect(baseWeights(3)).toBe(baseWeights(3));
  });

  it('draws standard-normal weights (mean ≈ 0, variance ≈ 1)', () => {
    const w = baseWeights(1).flatMap((row) => Array.from(row));
    const mean = w.reduce((s, v) => s + v, 0) / w.length;
    const variance = w.reduce((s, v) => s + (v - mean) ** 2, 0) / w.length;
    expect(Math.abs(mean)).toBeLessThan(0.1);
    expect(variance).toBeGreaterThan(0.85);
    expect(variance).toBeLessThan(1.15);
  });
});

describe('activations', () => {
  it('have the textbook values and derivatives', () => {
    expect(phi('sigmoid', 0)).toBeCloseTo(0.5, 12);
    expect(dphi('sigmoid', 0)).toBeCloseTo(0.25, 12);
    expect(dphi('tanh', 0)).toBeCloseTo(1, 12);
    expect(dphi('relu', 2)).toBe(1);
    expect(dphi('relu', -2)).toBe(0);
    expect(phi('relu', -3)).toBe(0);
  });

  it('never exceed the stated maximum derivative (σ′ ≤ 1/4)', () => {
    for (const a of activations) {
      for (let z = -12; z <= 12; z += 0.05) expect(dphi(a, z)).toBeLessThanOrEqual(maxDerivative[a] + 1e-12);
    }
    expect(maxDerivative.sigmoid).toBe(0.25);
  });

  it('use He (√(2/n)) for ReLU and Xavier (√(1/n)) otherwise', () => {
    expect(initStd('relu', 32)).toBeCloseTo(Math.sqrt(2 / 32), 12);
    expect(initStd('tanh', 32)).toBeCloseTo(Math.sqrt(1 / 32), 12);
    expect(initStd('sigmoid', 32)).toBeCloseTo(Math.sqrt(1 / 32), 12);
  });
});

describe('backward pass', () => {
  // The real backpropagation must agree with finite differences of the loss, entry by entry.
  for (const activation of activations as readonly Activation[]) {
    it(`matches central finite differences (${activation})`, () => {
      const p = with_({ activation, depth: 5, scale: 1 });
      const result = compute(p);
      const h = 1e-6;
      for (const [layer, row, col] of [
        [1, 0, 0],
        [1, 7, 3],
        [3, 11, 20],
        [5, 23, 5],
      ] as const) {
        const up = compute(p, { layer, row, col, delta: h }).loss;
        const down = compute(p, { layer, row, col, delta: -h }).loss;
        const numeric = (up - down) / (2 * h);
        const analytic = result.gradients[layer - 1][row * WIDTH + col];
        expect(Math.abs(numeric - analytic)).toBeLessThan(1e-5 * Math.max(1, Math.abs(analytic)));
      }
    });
  }

  it('reports norms that agree with the stored gradients', () => {
    const result = compute(with_({ depth: 4 }));
    result.gradients.forEach((g, i) => {
      expect(Math.sqrt(g.reduce((s, v) => s + v * v, 0))).toBeCloseTo(result.norms[i], 10);
    });
    expect(result.totalBefore).toBeCloseTo(Math.hypot(...result.norms), 10);
  });

  it('returns one positive finite norm per layer over the whole parameter space', () => {
    for (const activation of activations) {
      for (const depth of [DEPTH_RANGE.min, 15, DEPTH_RANGE.max]) {
        for (const scale of [0.1, 1, 4]) {
          const r = compute(with_({ activation, depth, scale }));
          expect(r.norms).toHaveLength(depth);
          expect(r.deltaNorms).toHaveLength(depth);
          for (const v of [...r.norms, ...r.deltaNorms, r.totalBefore, r.ratio, r.deltaRatio, r.rhoMeasured, r.rhoPredicted, r.loss]) {
            expect(Number.isFinite(v), `${activation} L=${depth} c=${scale}`).toBe(true);
          }
          for (const v of r.norms) expect(v).toBeGreaterThan(0);
        }
      }
    }
  });

  it('clamps the depth to the supported range', () => {
    expect(compute(with_({ depth: 1 })).depth).toBe(DEPTH_RANGE.min);
    expect(compute(with_({ depth: 99 })).depth).toBe(DEPTH_RANGE.max);
  });
});

describe('the lesson: products of derivatives', () => {
  it('sigmoid, Xavier: the factor per layer is below 1/4 and the first layer gets orders of magnitude less', () => {
    const r = compute(with_({ activation: 'sigmoid', depth: 20 }));
    expect(r.rhoPredicted).toBeLessThanOrEqual(0.25);
    expect(r.rhoMeasured).toBeLessThan(0.26);
    expect(r.ratio).toBeLessThan(1e-11);
    expect(r.regime).toBe('vanishing');
  });

  it('predicts the measured factor per layer within 10% (sigmoid, tanh, ReLU at the Xavier/He scale)', () => {
    for (const activation of activations) {
      const r = compute(with_({ activation, depth: 20 }));
      expect(Math.abs(r.rhoMeasured / r.rhoPredicted - 1), activation).toBeLessThan(0.1);
    }
  });

  it('predicts the factor of a scaled network (tanh with c = 3 is above 1; ReLU with c = 1 is about 1)', () => {
    const big = compute(with_({ activation: 'tanh', depth: 25, scale: 3 }));
    expect(big.rhoPredicted).toBeGreaterThan(1.2);
    expect(Math.abs(big.rhoMeasured / big.rhoPredicted - 1)).toBeLessThan(0.05);
    const relu = compute(with_({ activation: 'relu', depth: 20, scale: 1 }));
    expect(relu.rhoPredicted).toBeGreaterThan(0.95);
    expect(relu.rhoPredicted).toBeLessThan(1.05);
  });

  it('gets worse with depth for the sigmoid: every extra layer divides r by about 4', () => {
    const r5 = compute(with_({ activation: 'sigmoid', depth: 5 })).ratio;
    const r10 = compute(with_({ activation: 'sigmoid', depth: 10 })).ratio;
    expect(r5 / r10).toBeGreaterThan(4 ** 5 / 3);
    expect(r5 / r10).toBeLessThan(4 ** 5 * 3);
  });

  it('exploding: large weights make the error signal grow toward the input', () => {
    const r = compute(with_({ activation: 'tanh', depth: 25, scale: 3 }));
    expect(r.ratio).toBeGreaterThan(EXPLODING_RATIO);
    expect(r.regime).toBe('exploding');
  });

  it('ReLU with scale 3: the weight gradients look level but are enormous, and the error signal explodes', () => {
    const r = compute(with_({ activation: 'relu', depth: 25, scale: 3 }));
    expect(r.ratio).toBeLessThan(10);
    expect(r.totalBefore).toBeGreaterThan(1e20);
    expect(r.deltaRatio).toBeGreaterThan(1e10);
    expect(r.regime).toBe('exploding');
  });

  it('classifies the regimes with the stated thresholds', () => {
    expect(classifyRegime(1, 1)).toBe('balanced');
    expect(classifyRegime(VANISHING_RATIO / 2, 1)).toBe('vanishing');
    expect(classifyRegime(1, VANISHING_RATIO / 2)).toBe('vanishing');
    expect(classifyRegime(EXPLODING_RATIO * 2, 1)).toBe('exploding');
    expect(classifyRegime(VANISHING_RATIO / 2, EXPLODING_RATIO * 2)).toBe('exploding');
  });
});

describe('gradient clipping', () => {
  const exploding = with_({ activation: 'tanh', depth: 25, scale: 3, clip: true, threshold: 10 });

  it('caps the total norm at τ and leaves it alone below τ', () => {
    const r = compute(exploding);
    expect(r.clipped).toBe(true);
    expect(r.totalAfter).toBeCloseTo(10, 9);
    expect(r.clipFactor).toBeCloseTo(10 / r.totalBefore, 12);
    const small = compute({ ...exploding, scale: 1 });
    expect(small.clipped).toBe(false);
    expect(small.clipFactor).toBe(1);
    expect(small.totalAfter).toBe(small.totalBefore);
  });

  it('does nothing when switched off', () => {
    const r = compute({ ...exploding, clip: false });
    expect(r.clipped).toBe(false);
    expect(r.totalAfter).toBe(r.totalBefore);
  });

  it('scales every layer by the same factor: the ratio r does not change', () => {
    const on = compute(exploding);
    const off = compute({ ...exploding, clip: false });
    expect(on.ratio).toBe(off.ratio);
    on.clippedNorms.forEach((v, i) => expect(v / on.norms[i]).toBeCloseTo(on.clipFactor, 12));
    expect(Math.hypot(...on.clippedNorms)).toBeCloseTo(on.totalAfter, 9);
  });

  it('does not rescue a vanishing network', () => {
    const r = compute(with_({ activation: 'sigmoid', depth: 20, clip: true, threshold: 1 }));
    expect(r.clipped).toBe(true);
    expect(r.regime).toBe('vanishing');
    expect(r.clippedNorms[0] / r.clippedNorms[r.depth - 1]).toBeCloseTo(r.ratio, 20);
  });
});
