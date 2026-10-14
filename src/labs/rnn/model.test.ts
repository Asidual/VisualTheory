import { describe, expect, it } from 'vitest';
import {
  HIDDEN,
  LENGTH_RANGE,
  SCALE_RANGE,
  TARGET,
  bitsToText,
  bptt,
  clipFactor,
  compute,
  flipEffect,
  forward,
  influenceMatrices,
  influenceNorms,
  makeWeights,
  matMul,
  mulberry32,
  normalizeBits,
  parseBits,
  spectralNorm,
  step,
  vecNorm,
  weights,
  type Mat,
  type Vec,
  type Weights,
} from './model';
import { BASE_BITS } from './scenarios';

const bits = (n: number) => BASE_BITS.slice(0, n);
const mat = (rows: number[][]): Mat => rows.map((r) => Float64Array.from(r));

describe('fixed weights', () => {
  it('Q is orthogonal, so W_hh = ρQ has all singular values equal to ρ', () => {
    const { q } = weights();
    const qt = Array.from(q[0], (_, j) => Float64Array.from(q, (row) => row[j]));
    const product = matMul(q, qt);
    for (let i = 0; i < HIDDEN; i++) {
      for (let j = 0; j < HIDDEN; j++) expect(product[i][j]).toBeCloseTo(i === j ? 1 : 0, 10);
    }
    for (const rho of [0.2, 1, 3.5]) {
      const scaled = q.map((row) => row.map((v) => v * rho));
      expect(spectralNorm(scaled)).toBeCloseTo(rho, 9);
    }
  });

  it('are deterministic for a given seed and differ between seeds', () => {
    expect(Array.from(makeWeights(38).wxh)).toEqual(Array.from(weights().wxh));
    expect(Array.from(makeWeights(39).wxh)).not.toEqual(Array.from(weights().wxh));
  });

  it('the seeded generator is stable', () => {
    const rand = mulberry32(1);
    expect(rand()).toBeCloseTo(0.6270739405881613, 12);
  });
});

describe('spectralNorm', () => {
  it('matches known values', () => {
    expect(spectralNorm(mat([[3, 0], [0, 4]]))).toBeCloseTo(4, 12);
    expect(spectralNorm(mat([[1, 1], [0, 1]]))).toBeCloseTo((1 + Math.sqrt(5)) / 2, 12);
    expect(spectralNorm(mat([[0, 0], [0, 0]]))).toBe(0);
  });
});

describe('forward pass', () => {
  it('starts from h₀ = 0 and applies h₁ = tanh(W_xh x₁ + b) at the first step', () => {
    const w = weights();
    const out = forward(1.7, [1, 0, 1]);
    expect(Array.from(out.h[0])).toEqual(new Array(HIDDEN).fill(0));
    for (let i = 0; i < HIDDEN; i++) expect(out.h[1][i]).toBeCloseTo(Math.tanh(w.wxh[i] + w.b[i]), 12);
  });

  it('every step is the same function of (hₜ₋₁, xₜ): the weights are shared in time', () => {
    const out = forward(1.3, bits(10));
    for (let t = 1; t <= 10; t++) {
      const again = step(out.h[t - 1], bits(10)[t - 1], 1.3);
      expect(Array.from(again)).toEqual(Array.from(out.h[t]));
    }
  });

  it('the output is the linear readout of the state', () => {
    const w = weights();
    const out = forward(1, bits(5));
    for (let t = 1; t <= 5; t++) {
      let expected = w.by;
      for (let i = 0; i < HIDDEN; i++) expected += w.why[i] * out.h[t][i];
      expect(out.y[t - 1]).toBeCloseTo(expected, 12);
    }
  });

  it('keeps the states inside (−1, 1) even for the largest ρ and 30 steps', () => {
    const out = forward(SCALE_RANGE.max, bits(30));
    for (const h of out.h) for (const v of h) expect(Math.abs(v)).toBeLessThanOrEqual(1);
  });
});

describe('influence ∂hₜ/∂h₁', () => {
  const rho = 1.9;
  const input = bits(12);

  it('matches finite differences of the real recurrence', () => {
    const fwd = forward(rho, input);
    const analytic = influenceMatrices(rho, fwd);
    const eps = 1e-6;
    for (const t of [2, 5, 12]) {
      const numeric: Mat = Array.from({ length: HIDDEN }, () => new Float64Array(HIDDEN));
      for (let j = 0; j < HIDDEN; j++) {
        const shifted = (sign: number) => {
          let h: Vec = Float64Array.from(fwd.h[1]);
          h[j] += sign * eps;
          for (let k = 2; k <= t; k++) h = step(h, input[k - 1], rho);
          return h;
        };
        const plus = shifted(1);
        const minus = shifted(-1);
        for (let i = 0; i < HIDDEN; i++) numeric[i][j] = (plus[i] - minus[i]) / (2 * eps);
      }
      for (let i = 0; i < HIDDEN; i++) {
        for (let j = 0; j < HIDDEN; j++) expect(analytic[t - 1][i][j]).toBeCloseTo(numeric[i][j], 6);
      }
    }
  });

  it('is the identity at t = 1 (norm 1)', () => {
    expect(influenceNorms(rho, forward(rho, input))[0]).toBeCloseTo(1, 12);
  });

  it('never exceeds ρ^(t−1), because |tanh′| ≤ 1 and ‖W_hh‖₂ = ρ', () => {
    for (const r of [0.2, 0.7, 1, 1.5, 3, 4]) {
      const norms = influenceNorms(r, forward(r, bits(30)));
      norms.forEach((n, i) => expect(n).toBeLessThanOrEqual(r ** i * (1 + 1e-9)));
    }
  });

  it('vanishes for ρ < 1 and can grow for large ρ', () => {
    const small = influenceNorms(0.5, forward(0.5, bits(30)));
    expect(small[29]).toBeLessThan(1e-8);
    const big = influenceNorms(3, forward(3, bits(30)));
    expect(big[29]).toBeGreaterThan(1e3);
  });
});

describe('flip effect', () => {
  it('at t = 1 equals the change of the first state when x₁ goes from 1 to 0', () => {
    const w = weights();
    const input = bits(6); // x₁ = 1
    const flip = flipEffect(1.2, input, forward(1.2, input));
    let sum = 0;
    for (let i = 0; i < HIDDEN; i++) sum += (Math.tanh(w.wxh[i] + w.b[i]) - Math.tanh(w.b[i])) ** 2;
    expect(flip[0]).toBeCloseTo(Math.sqrt(sum), 12);
  });

  it('is positive right after the flip and cannot exceed the diameter of the tanh cube', () => {
    const flip = flipEffect(2, bits(30), forward(2, bits(30)));
    expect(flip[0]).toBeGreaterThan(0);
    for (const v of flip) expect(v).toBeLessThanOrEqual(2 * Math.sqrt(HIDDEN));
  });
});

describe('backpropagation through time', () => {
  const rho = 1.4;
  const input = bits(9);

  const lossWith = (w: Weights, r = rho) => {
    const out = forward(r, input, w);
    return 0.5 * (out.y[input.length - 1] - TARGET) ** 2;
  };
  const clone = (w: Weights): Weights => ({
    q: w.q.map((row) => Float64Array.from(row)),
    wxh: Float64Array.from(w.wxh),
    b: Float64Array.from(w.b),
    why: Float64Array.from(w.why),
    by: w.by,
  });
  const eps = 1e-6;
  const numeric = (change: (w: Weights, delta: number) => void) => {
    const plus = clone(weights());
    const minus = clone(weights());
    change(plus, eps);
    change(minus, -eps);
    return (lossWith(plus) - lossWith(minus)) / (2 * eps);
  };

  const back = bptt(rho, input, forward(rho, input));

  it('reports the loss ½(y_T − y*)²', () => {
    expect(back.loss).toBeCloseTo(lossWith(weights()), 12);
  });

  it('gives the exact gradient of W_hh (entries of W_hh = ρQ)', () => {
    for (const [i, j] of [[0, 0], [2, 5], [7, 3], [4, 4]]) {
      // ∂ℒ/∂Q_ij = ρ ∂ℒ/∂(W_hh)_ij
      const fd = numeric((w, d) => (w.q[i][j] += d)) / rho;
      expect(back.gradients.whh[i][j]).toBeCloseTo(fd, 6);
    }
  });

  it('gives the exact gradient of W_xh, b, W_hy and b_y', () => {
    for (const i of [0, 3, 7]) {
      expect(back.gradients.wxh[i]).toBeCloseTo(numeric((w, d) => (w.wxh[i] += d)), 6);
      expect(back.gradients.b[i]).toBeCloseTo(numeric((w, d) => (w.b[i] += d)), 6);
      expect(back.gradients.why[i]).toBeCloseTo(numeric((w, d) => (w.why[i] += d)), 6);
    }
    expect(back.gradients.by).toBeCloseTo(numeric((w, d) => (w.by += d)), 6);
  });

  it('sums the per-step error signals: ∂ℒ/∂b = Σₜ δₜ and ∂ℒ/∂W_xh = Σₜ δₜ xₜ', () => {
    expect(back.deltas).toHaveLength(input.length);
    for (let i = 0; i < HIDDEN; i++) {
      expect(back.deltas.reduce((s, d) => s + d[i], 0)).toBeCloseTo(back.gradients.b[i], 12);
      expect(back.deltas.reduce((s, d, t) => s + d[i] * input[t], 0)).toBeCloseTo(back.gradients.wxh[i], 12);
    }
    back.deltas.forEach((d, t) => expect(back.deltaNorms[t]).toBeCloseTo(vecNorm(d), 12));
  });

  it('norm is the Euclidean norm of all gradients stacked', () => {
    const g = back.gradients;
    let sum = g.by ** 2;
    for (const row of g.whh) for (const v of row) sum += v * v;
    for (const arr of [g.wxh, g.b, g.why]) for (const v of arr) sum += v * v;
    expect(back.norm).toBeCloseTo(Math.sqrt(sum), 12);
  });
});

describe('clipFactor', () => {
  it('leaves small gradients alone and shortens large ones to exactly τ', () => {
    expect(clipFactor(3, 5)).toBe(1);
    expect(clipFactor(5, 5)).toBe(1);
    expect(clipFactor(500, 5)).toBeCloseTo(0.01, 12);
    expect(clipFactor(0, 5)).toBe(1);
  });
});

describe('compute', () => {
  const params = { rho: 3, bits: bits(30), clip: true, threshold: 5 };

  it('is deterministic and cached', () => {
    expect(compute(params)).toBe(compute({ ...params }));
  });

  it('clips the gradient to τ keeping the direction (same factor on every part)', () => {
    const r = compute(params);
    expect(r.clipped).toBe(true);
    expect(r.gradNormClipped).toBeCloseTo(5, 10);
    expect(r.factor).toBeCloseTo(5 / r.gradNorm, 12);
    expect(compute({ ...params, clip: false }).gradNormClipped).toBeCloseTo(r.gradNorm, 12);
  });

  it('keeps every number finite across the whole parameter range', () => {
    for (const rho of [SCALE_RANGE.min, 1, SCALE_RANGE.max]) {
      for (const length of [LENGTH_RANGE.min, 15, LENGTH_RANGE.max]) {
        const r = compute({ rho, bits: bits(length), clip: true, threshold: 0.1 });
        const all = [...r.influence, ...r.flip, ...r.bound, ...r.y, ...r.deltaNorms, r.loss, r.gradNorm, r.gradNormClipped, r.ratio, r.perStep];
        for (const v of all) expect(Number.isFinite(v)).toBe(true);
        for (const h of r.h) for (const v of h) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });

  it('clamps ρ into its slider range and refuses sequences that are too short', () => {
    expect(compute({ rho: 100, bits: bits(5), clip: false, threshold: 5 }).rho).toBe(SCALE_RANGE.max);
    expect(compute({ rho: 0, bits: bits(5), clip: false, threshold: 5 }).rho).toBe(SCALE_RANGE.min);
    expect(() => compute({ rho: 1, bits: [1], clip: false, threshold: 5 })).toThrow();
  });

  it('classifies the regime from ‖∂h_T/∂h₁‖ with thresholds 1/100 and 100', () => {
    expect(compute({ rho: 0.3, bits: bits(20), clip: false, threshold: 5 }).regime).toBe('vanishing');
    expect(compute({ rho: 1, bits: bits(8), clip: false, threshold: 5 }).regime).toBe('stable');
    expect(compute({ rho: 3, bits: bits(30), clip: false, threshold: 5 }).regime).toBe('exploding');
  });
});

describe('input helpers', () => {
  it('parseBits keeps 0 and 1, ignores separators and other characters, and stops at 30', () => {
    expect(parseBits('1 0, 1;1')).toEqual([1, 0, 1, 1]);
    expect(parseBits('10a1 2 0')).toEqual([1, 0, 1, 0]);
    expect(parseBits('')).toEqual([]);
    expect(parseBits('1'.repeat(40))).toHaveLength(30);
  });

  it('bitsToText and parseBits are inverse of each other', () => {
    expect(parseBits(bitsToText(bits(17)))).toEqual(bits(17));
  });

  it('normalizeBits maps to 0/1 and cuts at the maximum length', () => {
    expect(normalizeBits([2, 0, 1, -1])).toEqual([1, 0, 1, 1]);
    expect(normalizeBits(new Array(40).fill(1))).toHaveLength(30);
  });
});
