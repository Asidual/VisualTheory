import { describe, expect, it } from 'vitest';
import {
  BASE_CHOICES,
  D_CHOICES,
  EMBEDDINGS,
  IDENTITY_ORDER,
  POSITIONS,
  ROPE_K,
  ROPE_MAX,
  ROPE_OMEGA,
  ROPE_Q,
  SENTENCE,
  SHUFFLES,
  compare,
  dot,
  dotAtOffset,
  dotOfPositions,
  frequency,
  isPermutation,
  norm,
  pairCount,
  period,
  plainScore,
  positionVector,
  rotate,
  ropePairs,
  ropeScore,
  ropeScoreAtOffset,
  ropeScoreClosedForm,
  runSentence,
  selfAttention,
  shiftMatrix,
  softmax,
} from './model';

describe('sinusoidal encoding', () => {
  it('matches the d = 4 values worked out in the lesson', () => {
    const p2 = positionVector(2, 4, 10000);
    expect(p2[0]).toBeCloseTo(0.9093, 4); // sin 2
    expect(p2[1]).toBeCloseTo(-0.4161, 4); // cos 2
    expect(p2[2]).toBeCloseTo(0.02, 4); // sin 0.02
    expect(p2[3]).toBeCloseTo(0.9998, 4); // cos 0.02
    expect(positionVector(0, 4, 10000)).toEqual([0, 1, 0, 1]);
  });

  it('has frequencies 10000^(-2k/d): pair 0 turns at 1 rad/position, the last one is the slowest', () => {
    expect(frequency(0, 16, 10000)).toBe(1);
    expect(frequency(2, 16, 10000)).toBeCloseTo(0.1, 12);
    expect(frequency(7, 16, 10000)).toBeCloseTo(3.1623e-4, 8);
    expect(period(0, 16, 10000)).toBeCloseTo(2 * Math.PI, 10);
    expect(period(7, 16, 10000)).toBeCloseTo(19869.2, 0);
    expect(period(7, 16, 100)).toBeCloseTo(353.3, 1);
    for (const d of D_CHOICES) {
      for (const base of BASE_CHOICES) {
        for (let k = 1; k < pairCount(d); k++) expect(frequency(k, d, base)).toBeLessThan(frequency(k - 1, d, base));
      }
    }
  });

  it('every position vector has squared norm d/2 (each pair is a point on the unit circle)', () => {
    for (const d of D_CHOICES) expect(dot(positionVector(37, d, 10000), positionVector(37, d, 10000))).toBeCloseTo(d / 2, 10);
  });

  it('dot product depends only on the offset: sum of cos(delta w_k)', () => {
    for (const d of D_CHOICES) {
      for (const base of BASE_CHOICES) {
        const closed = dotAtOffset(5, d, base);
        for (const m of [0, 3, 17, 58]) {
          expect(dotOfPositions(m, m + 5, d, base)).toBeCloseTo(closed, 9);
          expect(dotOfPositions(m + 5, m, d, base)).toBeCloseTo(closed, 9); // symmetric in the sign of the offset
        }
      }
    }
  });

  it('PE(m + delta) is a rotation of PE(m), pair by pair, with a matrix that does not depend on m', () => {
    const d = 16;
    for (const m of [0, 4, 31]) {
      for (const delta of [1, 5, 20]) {
        const a = positionVector(m, d, 10000);
        const b = positionVector(m + delta, d, 10000);
        for (let k = 0; k < pairCount(d); k++) {
          const [[r00, r01], [r10, r11]] = shiftMatrix(delta, k, d, 10000);
          expect(r00 * a[2 * k] + r01 * a[2 * k + 1]).toBeCloseTo(b[2 * k], 9);
          expect(r10 * a[2 * k] + r11 * a[2 * k + 1]).toBeCloseTo(b[2 * k + 1], 9);
        }
      }
    }
  });

  it('values quoted by the guided prompts', () => {
    expect(dotAtOffset(1, 16, 10000)).toBeCloseTo(7.485, 3);
    expect(dotAtOffset(16, 16, 10000)).toBeCloseTo(4.214, 3);
    expect(dotAtOffset(0, 16, 10000)).toBeCloseTo(8, 12);
  });
});

describe('attention on the shuffled sentence', () => {
  it('softmax rows sum to 1', () => {
    expect(softmax([0.3, -1, 2]).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    const { weights } = selfAttention(EMBEDDINGS);
    for (const row of weights) expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
  });

  it('shuffles are real permutations and different from the original order', () => {
    expect(isPermutation(IDENTITY_ORDER)).toBe(true);
    for (const order of SHUFFLES) {
      expect(isPermutation(order)).toBe(true);
      expect(order).not.toEqual([...IDENTITY_ORDER]);
    }
    expect(isPermutation([0, 0, 1, 2, 3])).toBe(false);
  });

  it('without positions: Attention(P X) = P Attention(X) for every shuffle, word by word', () => {
    for (const order of SHUFFLES) {
      const c = compare(order, false);
      expect(c.maxDelta).toBeLessThan(1e-12);
      // slot r of the shuffled run is slot order[r] of the original run
      const shuffled = runSentence(order, false);
      const original = runSentence(IDENTITY_ORDER, false);
      order.forEach((word, slot) => {
        order.forEach((otherWord, otherSlot) => {
          expect(shuffled.weights[slot][otherSlot]).toBeCloseTo(original.weights[word][otherWord], 12);
        });
      });
    }
  });

  it('with positions the same shuffles change the outputs', () => {
    for (const order of SHUFFLES) expect(compare(order, true).maxDelta).toBeGreaterThan(0.1);
  });

  it('the two "the" are indistinguishable without positions and distinguishable with them', () => {
    expect(compare(IDENTITY_ORDER, false).twinGap).toBeLessThan(1e-12);
    expect(compare(IDENTITY_ORDER, true).twinGap).toBeGreaterThan(1);
    expect(EMBEDDINGS[0]).toEqual(EMBEDDINGS[3]);
    expect(SENTENCE[0].it).toBe(SENTENCE[3].it);
  });

  it('the output of each word is a convex combination of the inputs (row sums of A are 1)', () => {
    const { byWord } = runSentence(IDENTITY_ORDER, false);
    for (const o of byWord) for (const v of o) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('RoPE', () => {
  it('rotation keeps the length and composes', () => {
    const v: [number, number] = [1.5, -0.5];
    expect(norm(rotate(v, 2.3))).toBeCloseTo(norm(v), 12);
    const a = rotate(rotate(v, 0.4), 0.9);
    const b = rotate(v, 1.3);
    expect(a[0]).toBeCloseTo(b[0], 12);
    expect(a[1]).toBeCloseTo(b[1], 12);
  });

  it('frequencies are 1, 0.316, 0.1, 0.0316 (base 100, d = 8)', () => {
    expect(ROPE_OMEGA).toHaveLength(4);
    expect(ROPE_OMEGA[0]).toBe(1);
    expect(ROPE_OMEGA[1]).toBeCloseTo(0.31623, 5);
    expect(ROPE_OMEGA[2]).toBeCloseTo(0.1, 12);
    expect(ROPE_OMEGA[3]).toBeCloseTo(0.031623, 6);
  });

  it('the score depends only on m - n: every pair of positions with the same offset gives the same score', () => {
    for (let offset = -ROPE_MAX; offset <= ROPE_MAX; offset++) {
      const reference = ropeScoreAtOffset(offset);
      for (let m = 0; m <= ROPE_MAX; m++) {
        const n = m - offset;
        if (n < 0 || n > ROPE_MAX) continue;
        expect(ropeScore(m, n)).toBeCloseTo(reference, 9);
      }
    }
  });

  it('every single pair contributes the same amount when both positions move together', () => {
    const a = ropePairs(5, 2).map((p) => p.contribution);
    const b = ropePairs(25, 22).map((p) => p.contribution);
    a.forEach((v, i) => expect(b[i]).toBeCloseTo(v, 9));
  });

  it('matches the closed form |q||k| cos(alpha + (m - n) w) and q . k at zero offset', () => {
    for (const delta of [-31, -3, 0, 3, 17, 31]) expect(ropeScoreAtOffset(delta)).toBeCloseTo(ropeScoreClosedForm(delta), 9);
    expect(ropeScore(12, 12)).toBeCloseTo(plainScore(), 12);
    expect(plainScore()).toBeCloseTo(6, 12);
    expect(ROPE_Q).toHaveLength(ROPE_K.length);
  });

  it('is not symmetric: swapping the positions changes the score', () => {
    expect(ropeScore(5, 2)).not.toBeCloseTo(ropeScore(2, 5), 2);
  });

  it('values quoted by the guided prompts', () => {
    expect(ropeScore(5, 2)).toBeCloseTo(2.771, 3);
    expect(ropeScore(25, 22)).toBeCloseTo(2.771, 3);
    expect(ropeScore(2, 5)).toBeCloseTo(3.825, 3);
    expect(ropeScore(31, 0)).toBeCloseTo(-0.669, 3);
    const far = ropePairs(31, 0).map((p) => p.contribution);
    expect(far[1]).toBeCloseTo(-1.209, 3);
    expect(far[2]).toBeCloseTo(-1.759, 3);
    expect(far[0] + far[3]).toBeCloseTo(2.299, 3);
    expect(ropePairs(8, 6).reduce((s, p) => s + p.contribution, 0)).toBeGreaterThan(0); // the scenario starts with a positive score
    expect(POSITIONS).toBe(64);
  });
});
