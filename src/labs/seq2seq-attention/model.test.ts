import { describe, expect, it } from 'vitest';
import { ENCODER_2D, PAIRS } from './data';
import {
  ADDITIVE_MAX,
  ATTN_SHARPNESS,
  N_MAX,
  TRIALS,
  VOCAB,
  additiveScore,
  alignment,
  attendDot,
  bottleneck,
  bottleneckCurves,
  bottleneckRegime,
  context,
  crossings,
  dot,
  makeTrial,
  mulberry32,
  orderKind,
  plane,
  recall,
  round6,
  softmax,
  stepsOf,
  weightRegime,
} from './model';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('softmax', () => {
  it('gives positive weights that sum to 1', () => {
    const a = softmax([2, 1, -1]);
    expect(sum(a)).toBeCloseTo(1, 12);
    expect(a.every((x) => x > 0)).toBe(true);
  });

  it('matches the pen-and-paper example: scores (1, 2, 0) give (0.2447, 0.6652, 0.0900)', () => {
    const a = softmax([1, 2, 0]);
    expect(a[0]).toBeCloseTo(0.2447, 4);
    expect(a[1]).toBeCloseTo(0.6652, 4);
    expect(a[2]).toBeCloseTo(0.09, 4);
  });

  it('does not overflow with huge scores and does not change when a constant is added', () => {
    const big = softmax([1000, 999, 998]);
    expect(big.every(Number.isFinite)).toBe(true);
    expect(sum(big)).toBeCloseTo(1, 12);
    const small = softmax([2, 1, 0]);
    big.forEach((v, k) => expect(v).toBeCloseTo(small[k], 12));
  });

  it('β scales the scores: β = 0 is uniform, large β is almost one-hot', () => {
    softmax([3, 1, 0], 0).forEach((v) => expect(v).toBeCloseTo(1 / 3, 12));
    expect(softmax([3, 1, 0], 50)[0]).toBeGreaterThan(0.999);
  });
});

describe('attention step', () => {
  it('context is the weighted sum of the encoder states', () => {
    const states = [
      [1, 0],
      [0, 2],
      [-1, 1],
    ];
    const step = attendDot([1, 1], states);
    expect(step.e).toEqual([1, 2, 0]);
    expect(step.c[0]).toBeCloseTo(0.1547, 4);
    expect(step.c[1]).toBeCloseTo(1.4205, 4);
    expect(context([1, 0, 0], states)).toEqual([1, 0]);
  });

  it('the derivative of the context with respect to a score is α_k (h_k − c)', () => {
    const states = [
      [1, 0],
      [0, 2],
      [-1, 1],
    ];
    const e = [1, 2, 0];
    const eps = 1e-6;
    const base = context(softmax(e), states);
    const bumped = context(softmax([e[0], e[1] + eps, e[2]]), states);
    const alpha = softmax(e);
    for (let k = 0; k < 2; k++) {
      expect((bumped[k] - base[k]) / eps).toBeCloseTo(alpha[1] * (states[1][k] - base[k]), 5);
    }
  });
});

describe('alignment of the two sentence pairs', () => {
  it('has the right shapes and rows that sum to 1', () => {
    for (const [index, pair] of PAIRS.entries()) {
      const a = alignment(index, 1);
      expect(a.matrix).toHaveLength(pair.target.length);
      expect(stepsOf(index)).toBe(pair.target.length);
      for (const row of a.matrix) {
        expect(row).toHaveLength(pair.source.length);
        expect(sum(row)).toBeCloseTo(1, 12);
      }
    }
  });

  it('points to the intended source word for every target word, whatever the sharpness', () => {
    for (const beta of [0.25, 0.5, 1, 2, 4]) {
      PAIRS.forEach((pair, index) => expect(alignment(index, beta).best).toEqual([...pair.gold]));
    }
  });

  it('has the same encoder and decoder dimension everywhere', () => {
    for (const pair of PAIRS) {
      for (const v of [...pair.h, ...pair.s]) expect(v).toHaveLength(4);
      expect(pair.s).toHaveLength(pair.target.length);
      expect(pair.h).toHaveLength(pair.source.length);
    }
  });

  it('crosses: one inversion for the cat, three for the car (anti-diagonal)', () => {
    expect(crossings(alignment(0, 1).best)).toBe(1);
    expect(crossings(alignment(1, 1).best)).toBe(3);
  });

  it('classifies how the best source word moves from one target word to the next', () => {
    const best = alignment(0, 1).best; // [0, 2, 1, 3]
    // «dorme» after the crossing: the only word passed over («nero») was already used by «black», so it is not a jump
    expect([0, 1, 2, 3, 4].map((i) => orderKind(best, i))).toEqual(['none', 'first', 'skip', 'back', 'next']);
    expect(orderKind([0, 1, 2], 3)).toBe('next');
    expect(orderKind([0, 2, 3], 3)).toBe('next');
    expect(orderKind([0, 3, 1, 2], 3)).toBe('back');
    expect(orderKind([0, 3, 1, 4], 4)).toBe('skip'); // «2» was never used
    expect(orderKind([0, 2, 1, 4], 4)).toBe('skip'); // «3» was never used
  });

  it('sharper β gives larger best weights', () => {
    const maxes = [0.25, 0.5, 1, 2, 4].map((beta) => Math.max(...alignment(0, beta).matrix[1]));
    for (let k = 1; k < maxes.length; k++) expect(maxes[k]).toBeGreaterThan(maxes[k - 1]);
  });
});

describe('the 2D toy', () => {
  it('additive scores stay inside ±Σ|v| and peak where h = s', () => {
    expect(ADDITIVE_MAX).toBe(8);
    for (const s of [
      [0, 0],
      [2.5, -2.5],
      [-2.5, 2.5],
      [0.8, 1],
    ]) {
      for (const h of ENCODER_2D) expect(Math.abs(additiveScore(s, h))).toBeLessThanOrEqual(ADDITIVE_MAX);
    }
    const h = ENCODER_2D[1];
    const at = additiveScore(h, h);
    expect(at).toBeCloseTo(8 * Math.tanh(1), 10);
    expect(additiveScore([h[0] + 0.7, h[1]], h)).toBeLessThan(at);
    expect(additiveScore([h[0], h[1] - 0.7], h)).toBeLessThan(at);
  });

  it('the dot product is linear in s: doubling s doubles every score', () => {
    const a = plane('dot', 0.8, 1, 1);
    const b = plane('dot', 1.6, 2, 1);
    a.e.forEach((e, j) => expect(b.e[j]).toBeCloseTo(2 * e, 12));
    expect(dot([0.8, 1], ENCODER_2D[0])).toBeCloseTo(2.1, 12);
  });

  it('weights sum to 1 and the context lies inside the convex hull (between the extreme coordinates)', () => {
    for (const kind of ['dot', 'additive'] as const) {
      const r = plane(kind, -1, 1.4, 1);
      expect(sum(r.alpha)).toBeCloseTo(1, 12);
      expect(r.c[0]).toBeGreaterThanOrEqual(Math.min(...ENCODER_2D.map((h) => h[0])));
      expect(r.c[0]).toBeLessThanOrEqual(Math.max(...ENCODER_2D.map((h) => h[0])));
    }
  });

  it('classifies the concentration of the weights', () => {
    expect(weightRegime(0.8)).toBe('sharp');
    expect(weightRegime(0.5)).toBe('mixed');
    expect(weightRegime(0.25)).toBe('flat');
  });
});

describe('the bottleneck', () => {
  it('uses seeded, deterministic random vectors', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    const t1 = makeTrial(32, 3);
    const t2 = makeTrial(32, 3);
    expect(t1.tokens).toEqual(t2.tokens);
    expect(Array.from(t1.positions[5])).toEqual(Array.from(t2.positions[5]));
    expect(t1.words).toHaveLength(VOCAB);
    expect(t1.tokens).toHaveLength(N_MAX);
    expect(Array.from(t1.words[0]).every((x) => x === 1 || x === -1)).toBe(true);
  });

  it('a single stored word is always recovered by both memories', () => {
    for (const d of [16, 32, 64, 128]) {
      const c = bottleneckCurves(d);
      expect(c.single[0]).toBe(1);
      expect(c.attention[0]).toBe(1);
    }
  });

  it('the single vector degrades as n grows; attention does not', () => {
    for (const d of [16, 32, 64, 128]) {
      const c = bottleneckCurves(d);
      expect(c.single[N_MAX - 1]).toBeLessThan(c.single[3]);
      expect(c.single[N_MAX - 1]).toBeLessThan(0.6);
      expect(Math.min(...c.attention)).toBeGreaterThanOrEqual(0.99);
      // not exactly monotone (finite sample), but the trend is clear: compare means of the first and last quarter
      const mean = (xs: number[]) => sum(xs) / xs.length;
      expect(mean(c.single.slice(0, 8))).toBeGreaterThan(mean(c.single.slice(-8)));
    }
  });

  it('a wider vector holds more: at the same n the accuracy rises with d', () => {
    for (const n of [4, 8, 16, 32]) {
      const accs = [16, 32, 64, 128].map((d) => bottleneckCurves(d).single[n - 1]);
      for (let k = 1; k < accs.length; k++) expect(accs[k]).toBeGreaterThan(accs[k - 1]);
    }
  });

  it('capacity scales with d: doubling d and n together gives about the same accuracy', () => {
    const a = bottleneckCurves(64).single[7];
    const b = bottleneckCurves(128).single[15];
    expect(Math.abs(a - b)).toBeLessThan(0.02);
  });

  it('reports the memory cost and the strip of the displayed sequence', () => {
    const r = bottleneck(6, 8);
    expect(r.d).toBe(64);
    expect(r.storedSingle).toBe(64);
    expect(r.storedAttention).toBe(512);
    expect(r.strip.single).toHaveLength(8);
    expect(r.strip.attention).toHaveLength(8);
    expect(r.accSingle).toBe(bottleneckCurves(64).single[7]);
  });

  it('counts a tie as a mistake and recall equals the average of the strips', () => {
    // The mean of the per-position results over the trials is the curve.
    const d = 32;
    const n = 6;
    let hits = 0;
    for (let r = 0; r < TRIALS; r++) hits += recall(makeTrial(d, r), n).single.filter(Boolean).length;
    expect(hits / (TRIALS * n)).toBe(bottleneckCurves(d).single[n - 1]);
  });

  it('the attention readout uses scores γ·(p_k·p_j)/d: γ for the matching position', () => {
    const t = makeTrial(64, 0);
    expect((ATTN_SHARPNESS * t.gram[3][3]) / 64).toBe(ATTN_SHARPNESS);
  });

  it('classifies the regime from the accuracy of the single vector', () => {
    expect(bottleneckRegime(0.95)).toBe('holds');
    expect(bottleneckRegime(0.85)).toBe('degrading');
    expect(bottleneckRegime(0.3)).toBe('broken');
  });
});

describe('round6', () => {
  it('rounds to 6 decimals and leaves non-finite values alone', () => {
    expect(round6(0.12345678)).toBe(0.123457);
    expect(Number.isNaN(round6(Number.NaN))).toBe(true);
  });
});
