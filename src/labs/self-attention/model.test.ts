import { describe, expect, it } from 'vitest';
import {
  argmax,
  attention,
  attentionRow,
  classifyRegime,
  dot,
  entropy,
  gaussian,
  mulberry32,
  normalizedEntropy,
  randomMatrix,
  softmax,
  softmaxJacobianNorm,
  stdev,
  truncate,
} from './model';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('dot', () => {
  it('computes the scalar product', () => {
    expect(dot([1, 2, 3], [4, -5, 6])).toBe(12);
  });
  it('rejects different lengths', () => {
    expect(() => dot([1, 2], [1, 2, 3])).toThrow();
  });
});

describe('softmax', () => {
  it('sums to 1 and is positive', () => {
    const p = softmax([1, 2, 3, -4]);
    expect(sum(p)).toBeCloseTo(1, 12);
    expect(Math.min(...p)).toBeGreaterThan(0);
  });
  it('matches a hand computation: softmax(0, ln 3) = (1/4, 3/4)', () => {
    const p = softmax([0, Math.log(3)]);
    expect(p[0]).toBeCloseTo(0.25, 12);
    expect(p[1]).toBeCloseTo(0.75, 12);
  });
  it('is invariant to adding a constant to every score', () => {
    const a = softmax([1, 2, 3]);
    const b = softmax([101, 102, 103]);
    a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 12));
  });
  it('does not overflow with huge scores', () => {
    const p = softmax([1000, 1001, 999]);
    expect(p.every(Number.isFinite)).toBe(true);
    expect(sum(p)).toBeCloseTo(1, 12);
    expect(argmax(p)).toBe(1);
  });
  it('returns [] for no scores', () => {
    expect(softmax([])).toEqual([]);
  });
});

describe('attentionRow', () => {
  // Three tokens, d = 2: the worked example of the lesson exercise.
  const Q = [
    [1, 0],
    [0, 1],
    [1, 1],
  ];
  const K = Q;
  const V = [
    [1, 0],
    [0, 2],
    [2, 2],
  ];

  it('raw scores are Q K^T', () => {
    const row = attentionRow(Q, K, V, 2, { scaled: false });
    expect(row.raw).toEqual([1, 1, 2]);
    expect(row.scores).toEqual([1, 1, 2]);
  });

  it('scaled scores are divided by sqrt(d) = sqrt(2)', () => {
    const row = attentionRow(Q, K, V, 2, { scaled: true });
    row.scores.forEach((s, i) => expect(s).toBeCloseTo(row.raw[i] / Math.SQRT2, 12));
  });

  it('weights and output of token 3 (hand computation)', () => {
    const row = attentionRow(Q, K, V, 2, { scaled: true });
    // scores (0.7071, 0.7071, 1.4142) -> e^s = (2.0281, 2.0281, 4.1133), total 8.1695
    expect(row.weights[0]).toBeCloseTo(0.24825, 4);
    expect(row.weights[1]).toBeCloseTo(0.24825, 4);
    expect(row.weights[2]).toBeCloseTo(0.5035, 4);
    expect(row.output[0]).toBeCloseTo(0.24825 * 1 + 0.5035 * 2, 3);
    expect(row.output[1]).toBeCloseTo(0.24825 * 2 + 0.5035 * 2, 3);
  });

  it('the output is a convex combination: it stays inside the range of the values', () => {
    const row = attentionRow(Q, K, V, 0, { scaled: true });
    for (let c = 0; c < 2; c++) {
      const column = V.map((v) => v[c]);
      expect(row.output[c]).toBeGreaterThanOrEqual(Math.min(...column));
      expect(row.output[c]).toBeLessThanOrEqual(Math.max(...column));
    }
  });

  it('equal keys give equal weights, and a sharp query copies the attended value', () => {
    const row = attentionRow([[1, 1]], [[0, 0], [0, 0]], [[5], [7]], 0, { scaled: true });
    expect(row.weights).toEqual([0.5, 0.5]);
    expect(row.output[0]).toBeCloseTo(6, 12);
    const sharp = attentionRow([[100, 0]], [[1, 0], [0, 1]], [[5], [7]], 0, { scaled: false });
    expect(sharp.output[0]).toBeCloseTo(5, 6);
  });

  it('rejects an index outside the sentence', () => {
    expect(() => attentionRow(Q, K, V, 3, { scaled: true })).toThrow();
  });
});

describe('attention (matrix form)', () => {
  const Q = [[1, 0], [0, 1], [1, 1]];
  const V = [[1, 0], [0, 2], [2, 2]];
  const { weights, output } = attention(Q, Q, V, { scaled: true });

  it('every row of the weights sums to 1', () => {
    for (const row of weights) expect(sum(row)).toBeCloseTo(1, 12);
  });
  it('shapes: n x n weights and n x d_v output', () => {
    expect(weights).toHaveLength(3);
    expect(weights[0]).toHaveLength(3);
    expect(output).toHaveLength(3);
    expect(output[0]).toHaveLength(2);
  });
  it('is permutation-equivariant: shuffling the tokens shuffles the output rows', () => {
    const order = [2, 0, 1];
    const shuffled = attention(order.map((i) => Q[i]), order.map((i) => Q[i]), order.map((i) => V[i]), { scaled: true });
    order.forEach((original, newPos) => {
      shuffled.output[newPos].forEach((x, c) => expect(x).toBeCloseTo(output[original][c], 12));
    });
  });
});

describe('truncate', () => {
  it('keeps the first d columns', () => {
    expect(truncate([[1, 2, 3], [4, 5, 6]], 2)).toEqual([[1, 2], [4, 5]]);
  });
});

describe('entropy', () => {
  it('is 0 for one-hot and log2(n) for uniform', () => {
    expect(entropy([1, 0, 0])).toBe(0);
    expect(entropy([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(2, 12);
    expect(normalizedEntropy([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(1, 12);
    expect(normalizedEntropy([1])).toBe(0);
  });
});

describe('stdev', () => {
  it('is the population standard deviation', () => {
    expect(stdev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2, 12);
    expect(stdev([])).toBe(0);
  });
});

describe('softmaxJacobianNorm', () => {
  it('is 0 for a one-hot vector (saturated softmax)', () => {
    expect(softmaxJacobianNorm([1, 0, 0, 0, 0])).toBe(0);
  });
  it('is sqrt(n-1)/n for the uniform vector', () => {
    expect(softmaxJacobianNorm([0.2, 0.2, 0.2, 0.2, 0.2])).toBeCloseTo(2 / 5, 12);
  });
  it('matches a finite-difference Jacobian of softmax', () => {
    const s = [0.3, -1.1, 0.8];
    const a = softmax(s);
    let sq = 0;
    for (let l = 0; l < 3; l++) {
      const hi = s.slice();
      const lo = s.slice();
      hi[l] += 1e-6;
      lo[l] -= 1e-6;
      const ph = softmax(hi);
      const pl = softmax(lo);
      for (let j = 0; j < 3; j++) sq += ((ph[j] - pl[j]) / 2e-6) ** 2;
    }
    expect(softmaxJacobianNorm(a)).toBeCloseTo(Math.sqrt(sq), 6);
  });
});

describe('classifyRegime', () => {
  it('detects saturated, uniform and selective weights', () => {
    expect(classifyRegime([0.97, 0.01, 0.01, 0.01])).toBe('saturated');
    expect(classifyRegime([0.26, 0.25, 0.25, 0.24])).toBe('uniform');
    expect(classifyRegime([0.6, 0.2, 0.1, 0.1])).toBe('selective');
  });
});

describe('seeded random numbers', () => {
  it('mulberry32 is reproducible and lies in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const xs = Array.from({ length: 50 }, () => a());
    expect(xs).toEqual(Array.from({ length: 50 }, () => b()));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });
  it('gaussian samples have mean ~0 and variance ~1', () => {
    const normal = gaussian(mulberry32(1));
    const xs = Array.from({ length: 20000 }, () => normal());
    expect(sum(xs) / xs.length).toBeCloseTo(0, 1);
    expect(stdev(xs)).toBeCloseTo(1, 1);
  });
  it('randomMatrix has the requested shape', () => {
    const m = randomMatrix(3, 4, gaussian(mulberry32(2)));
    expect(m).toHaveLength(3);
    expect(m[0]).toHaveLength(4);
  });
});

describe('why we divide by sqrt(d)', () => {
  // Var(q . k) = d for independent unit-variance components: the claim behind the scaling factor.
  for (const d of [4, 16, 64, 256]) {
    it(`raw scores have std ~ sqrt(${d}); scaled scores ~ 1`, () => {
      const normal = gaussian(mulberry32(100 + d));
      const Q = randomMatrix(400, d, normal);
      const K = randomMatrix(400, d, normal);
      const raw = Q.map((q, i) => dot(q, K[i]));
      expect(stdev(raw) / Math.sqrt(d)).toBeGreaterThan(0.85);
      expect(stdev(raw) / Math.sqrt(d)).toBeLessThan(1.15);
      expect(stdev(raw.map((s) => s / Math.sqrt(d)))).toBeGreaterThan(0.85);
      expect(stdev(raw.map((s) => s / Math.sqrt(d)))).toBeLessThan(1.15);
    });
  }
});
