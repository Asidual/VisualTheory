import { describe, expect, it } from 'vitest';
import {
  LEAKY_ALPHA,
  activationIds,
  activations,
  erf,
  isSaturated,
  maxSlope,
  normalCdf,
  normalPdf,
  saturationZones,
  sampleCurve,
  sigmoid,
  slopeProduct,
  softmax,
  softmaxJacobian,
} from './model';

const DOMAIN: [number, number] = [-6, 6];

describe('special functions', () => {
  it('erf matches known values within 2e-7', () => {
    expect(erf(0)).toBeCloseTo(0, 8);
    expect(erf(1)).toBeCloseTo(0.8427007929, 6);
    expect(erf(-1)).toBeCloseTo(-0.8427007929, 6);
    expect(erf(0.5)).toBeCloseTo(0.5204998778, 6);
    expect(erf(3)).toBeCloseTo(0.9999779095, 6);
  });

  it('the normal cdf and pdf match known values', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 7);
    expect(normalCdf(1)).toBeCloseTo(0.8413447461, 6);
    expect(normalCdf(-1.96)).toBeCloseTo(0.0249978951, 6);
    expect(normalPdf(0)).toBeCloseTo(0.3989422804, 9);
  });

  it('sigmoid never overflows', () => {
    expect(sigmoid(1000)).toBe(1);
    expect(sigmoid(-1000)).toBe(0);
    expect(Number.isFinite(activations.sigmoid.df(1000))).toBe(true);
  });
});

describe('activation values', () => {
  it('sigmoid(0) = 0.5 and sigmoid(2) = 0.8807971', () => {
    expect(activations.sigmoid.f(0)).toBe(0.5);
    expect(activations.sigmoid.f(2)).toBeCloseTo(0.8807970780, 9);
    expect(activations.sigmoid.f(-2)).toBeCloseTo(1 - 0.8807970780, 9);
  });

  it('tanh is the rescaled sigmoid: tanh(x) = 2 σ(2x) − 1, and is odd', () => {
    for (const x of [-3, -0.4, 0, 0.7, 2.5]) {
      expect(activations.tanh.f(x)).toBeCloseTo(2 * sigmoid(2 * x) - 1, 12);
      expect(activations.tanh.f(-x)).toBeCloseTo(-activations.tanh.f(x), 12);
    }
  });

  it('ReLU and Leaky ReLU', () => {
    expect(activations.relu.f(-3)).toBe(0);
    expect(activations.relu.f(2.5)).toBe(2.5);
    expect(activations.leakyRelu.f(-3)).toBeCloseTo(-3 * LEAKY_ALPHA, 12);
    expect(activations.leakyRelu.f(2.5)).toBe(2.5);
  });

  it('GELU matches x·Φ(x) at known points', () => {
    expect(activations.gelu.f(0)).toBe(0);
    expect(activations.gelu.f(1)).toBeCloseTo(0.8413447, 6);
    expect(activations.gelu.f(-1)).toBeCloseTo(-0.1586553, 6);
    expect(activations.gelu.f(-3)).toBeCloseTo(-0.0040500, 5);
    // GELU is not monotonic: it dips below zero before rising.
    expect(Math.min(...sampleCurve(activations.gelu.f, -4, 0, 401).map((p) => p[1]))).toBeLessThan(-0.16);
  });

  it('the output ranges are as advertised', () => {
    const samples = sampleCurve((x) => x, -20, 20, 401).map((p) => p[0]);
    for (const x of samples) {
      expect(activations.sigmoid.f(x)).toBeGreaterThanOrEqual(0);
      expect(activations.sigmoid.f(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(activations.tanh.f(x))).toBeLessThanOrEqual(1);
      expect(activations.relu.f(x)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('derivatives', () => {
  it('match central finite differences away from the kinks', () => {
    const h = 1e-5;
    for (const id of activationIds) {
      const a = activations[id];
      for (const x of [-4.2, -2, -0.7, 0.4, 1.3, 3.1]) {
        const numeric = (a.f(x + h) - a.f(x - h)) / (2 * h);
        expect(a.df(x), `${id} at ${x}`).toBeCloseTo(numeric, 5);
      }
    }
  });

  it('sigmoid has its maximum slope 1/4 at 0; tanh has slope 1 at 0', () => {
    expect(activations.sigmoid.df(0)).toBe(0.25);
    expect(activations.tanh.df(0)).toBe(1);
    expect(maxSlope(activations.sigmoid, DOMAIN)).toBeCloseTo(0.25, 6);
    expect(maxSlope(activations.tanh, DOMAIN)).toBeCloseTo(1, 6);
  });

  it('known slopes: σ′(5) ≈ 0.00665, tanh′(2) ≈ 0.0707, ReLU′(−1) = 0, ReLU′(3) = 1, LReLU′(−1) = 0.01', () => {
    expect(activations.sigmoid.df(5)).toBeCloseTo(0.0066480567, 9);
    expect(activations.tanh.df(2)).toBeCloseTo(0.0706508249, 9);
    expect(activations.relu.df(-1)).toBe(0);
    expect(activations.relu.df(3)).toBe(1);
    expect(activations.leakyRelu.df(-1)).toBe(LEAKY_ALPHA);
  });

  it('follows the convention 0 for ReLU and α for Leaky ReLU at the kink', () => {
    expect(activations.relu.df(0)).toBe(0);
    expect(activations.leakyRelu.df(0)).toBe(LEAKY_ALPHA);
  });

  it('GELU slope at −3 is slightly negative: the function is not monotonic', () => {
    expect(activations.gelu.df(-3)).toBeCloseTo(-0.0119, 3);
    expect(activations.gelu.df(-3)).toBeLessThan(0);
  });
});

describe('saturation zones', () => {
  it('sigmoid saturates symmetrically beyond |x| ≈ 3.637', () => {
    // σ′(x) = 0.025 (10% of its maximum): σ = (1 − √0.9)/2 and x = logit(σ).
    const s = (1 - Math.sqrt(0.9)) / 2;
    const edge = Math.log(s / (1 - s));
    const zones = saturationZones(activations.sigmoid, DOMAIN);
    expect(zones).toHaveLength(2);
    expect(zones[0][0]).toBe(-6);
    expect(zones[0][1]).toBeCloseTo(edge, 2);
    expect(zones[1][0]).toBeCloseTo(-edge, 2);
    expect(zones[1][1]).toBe(6);
    expect(edge).toBeCloseTo(-3.637, 2);
  });

  it('tanh saturates beyond |x| ≈ 1.818, much earlier than the sigmoid', () => {
    const zones = saturationZones(activations.tanh, DOMAIN);
    expect(zones).toHaveLength(2);
    // 1 − tanh² = 0.1  →  tanh = √0.9  →  x = atanh(√0.9)
    expect(zones[1][0]).toBeCloseTo(Math.atanh(Math.sqrt(0.9)), 2);
    expect(zones[1][0]).toBeLessThan(saturationZones(activations.sigmoid, DOMAIN)[1][0]);
  });

  it('ReLU has a dead half-line x ≤ 0 and never saturates on the positive side', () => {
    const zones = saturationZones(activations.relu, DOMAIN);
    expect(zones).toHaveLength(1);
    expect(zones[0][0]).toBe(-6);
    expect(zones[0][1]).toBeCloseTo(0, 2);
  });

  it('Leaky ReLU also has a flat-ish half-line (slope 0.01 is below 10% of the maximum)', () => {
    expect(saturationZones(activations.leakyRelu, DOMAIN)).toHaveLength(1);
  });

  it('GELU has a left tail only, and the zero crossing of its slope is not reported as saturation', () => {
    const zones = saturationZones(activations.gelu, DOMAIN);
    expect(zones).toHaveLength(1);
    expect(zones[0][0]).toBe(-6);
    expect(zones[0][1]).toBeLessThan(-1.5);
    expect(isSaturated(activations.gelu, -0.75, DOMAIN)).toBe(false);
  });

  it('isSaturated agrees with the examples of the guided prompts', () => {
    expect(isSaturated(activations.sigmoid, 5, DOMAIN)).toBe(true);
    expect(isSaturated(activations.sigmoid, 0, DOMAIN)).toBe(false);
    expect(isSaturated(activations.sigmoid, -2, DOMAIN)).toBe(false);
    expect(isSaturated(activations.tanh, -2, DOMAIN)).toBe(true);
    expect(isSaturated(activations.tanh, 3, DOMAIN)).toBe(true);
    expect(isSaturated(activations.relu, -2, DOMAIN)).toBe(true);
    expect(isSaturated(activations.relu, 3, DOMAIN)).toBe(false);
  });
});

describe('slope product (vanishing gradient)', () => {
  it('multiplies the slopes of identical layers: 0.25^10 for the sigmoid at 0', () => {
    expect(slopeProduct(activations.sigmoid, 0, 1)).toBe(0.25);
    expect(slopeProduct(activations.sigmoid, 0, 10)).toBeCloseTo(0.25 ** 10, 18);
    expect(slopeProduct(activations.sigmoid, 0, 10)).toBeLessThan(1e-6);
  });

  it('never exceeds (1/4)^L for the sigmoid, but ReLU keeps the factor 1 on the active side', () => {
    for (const x of [-3, -1, 0, 0.5, 2, 4]) {
      expect(slopeProduct(activations.sigmoid, x, 6)).toBeLessThanOrEqual(0.25 ** 6 + 1e-15);
    }
    expect(slopeProduct(activations.relu, 2, 50)).toBe(1);
  });
});

describe('softmax', () => {
  it('softmax([2, 1, 0]) = (0.6652, 0.2447, 0.0900)', () => {
    const p = softmax([2, 1, 0]);
    expect(p[0]).toBeCloseTo(0.6652409558, 9);
    expect(p[1]).toBeCloseTo(0.2447284711, 9);
    expect(p[2]).toBeCloseTo(0.0900305732, 9);
  });

  it('sums to 1 and is positive', () => {
    for (const z of [[0, 0, 0], [1, -1, 3], [-5, 5, 0.1], [100, 99, 98]]) {
      const p = softmax(z);
      expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      for (const v of p) expect(v).toBeGreaterThan(0);
    }
  });

  it('is invariant to adding a constant to every logit (and stable for huge logits)', () => {
    const base = softmax([2, 1, 0]);
    for (const shift of [2, -7, 1000]) {
      const shifted = softmax([2 + shift, 1 + shift, shift]);
      shifted.forEach((v, i) => expect(v).toBeCloseTo(base[i], 9));
    }
    expect(softmax([1000, 1000]).every((v) => Math.abs(v - 0.5) < 1e-12)).toBe(true);
  });

  it('temperature: T = 0.25 gives (0.9817, 0.0180, 0.0003); a large T tends to uniform', () => {
    const cold = softmax([2, 1, 0], 0.25);
    expect(cold[0]).toBeCloseTo(0.98168, 4);
    expect(cold[1]).toBeCloseTo(0.01799, 4);
    const hot = softmax([2, 1, 0], 100);
    for (const v of hot) expect(v).toBeCloseTo(1 / 3, 2);
  });

  it('with two classes it is a sigmoid of the logit difference', () => {
    for (const d of [-3, -0.5, 0, 1.2, 4]) {
      expect(softmax([d, 0])[0]).toBeCloseTo(sigmoid(d), 12);
    }
  });

  it('the Jacobian is diag(p) − p pᵀ: symmetric, and its rows sum to 0', () => {
    const p = softmax([2, 1, 0]);
    const j = softmaxJacobian(p);
    expect(j[0][0]).toBeCloseTo(p[0] * (1 - p[0]), 12);
    expect(j[0][1]).toBeCloseTo(-p[0] * p[1], 12);
    expect(j[0][1]).toBeCloseTo(j[1][0], 12);
    for (const row of j) expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 12);
  });

  it('the Jacobian matches finite differences', () => {
    const z = [0.3, -1.1, 0.8];
    const j = softmaxJacobian(softmax(z));
    const h = 1e-6;
    for (let col = 0; col < 3; col++) {
      const up = z.map((v, i) => (i === col ? v + h : v));
      const down = z.map((v, i) => (i === col ? v - h : v));
      const pu = softmax(up);
      const pd = softmax(down);
      for (let row = 0; row < 3; row++) expect(j[row][col]).toBeCloseTo((pu[row] - pd[row]) / (2 * h), 6);
    }
  });
});

describe('sampleCurve', () => {
  it('samples both end points', () => {
    const pts = sampleCurve((x) => x * x, -1, 1, 5);
    expect(pts).toHaveLength(5);
    expect(pts[0]).toEqual([-1, 1]);
    expect(pts[4]).toEqual([1, 1]);
    expect(pts[2]).toEqual([0, 0]);
  });
});
