import { describe, expect, it } from 'vitest';
import {
  MAX_OUTCOMES,
  binaryCrossEntropy,
  binaryEntropy,
  contributions,
  crossEntropy,
  entropy,
  fromBits,
  hasImpossibleOutcome,
  kl,
  metrics,
  normalize,
  regimeOf,
  resize,
  setProbability,
  surprisal,
} from './model';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const dyadic = [0.5, 0.25, 0.125, 0.125];
const uniform4 = [0.25, 0.25, 0.25, 0.25];

describe('normalize', () => {
  it('scales weights to sum to 1', () => {
    expect(normalize([1, 1, 2])).toEqual([0.25, 0.25, 0.5]);
  });
  it('turns all-zero or invalid weights into the uniform distribution', () => {
    expect(normalize([0, 0, 0, 0])).toEqual(uniform4);
    expect(normalize([Number.NaN, -1, Infinity])).toEqual([1 / 3, 1 / 3, 1 / 3]);
  });
});

describe('setProbability', () => {
  it('keeps the total at 1 and rescales the others proportionally', () => {
    const next = setProbability([0.5, 0.3, 0.2], 0, 0.8);
    expect(next[0]).toBe(0.8);
    expect(next[1]).toBeCloseTo(0.12, 12);
    expect(next[2]).toBeCloseTo(0.08, 12);
    expect(sum(next)).toBeCloseTo(1, 12);
  });
  it('lets one outcome take everything', () => {
    expect(setProbability([0.5, 0.3, 0.2], 1, 1)).toEqual([0, 1, 0]);
  });
  it('shares the rest equally when the others had no mass', () => {
    const next = setProbability([1, 0, 0], 0, 0.4);
    expect(next[0]).toBe(0.4);
    expect(next[1]).toBeCloseTo(0.3, 12);
    expect(next[2]).toBeCloseTo(0.3, 12);
  });
  it('clamps values outside [0, 1] and never returns NaN', () => {
    for (const v of [-1, 2, Number.NaN, Infinity]) {
      const next = setProbability([0.5, 0.5], 0, v);
      expect(next.every(Number.isFinite)).toBe(true);
      expect(sum(next)).toBeCloseTo(1, 12);
    }
  });
});

describe('resize', () => {
  it('drops outcomes and renormalizes', () => {
    const next = resize([0.5, 0.25, 0.25], 2);
    expect(next[0]).toBeCloseTo(2 / 3, 12);
    expect(sum(next)).toBeCloseTo(1, 12);
  });
  it('adds outcomes that carry a uniform share and renormalizes', () => {
    const next = resize([0.5, 0.5], 4);
    expect(next).toHaveLength(4);
    expect(sum(next)).toBeCloseTo(1, 12);
    expect(next[2]).toBeGreaterThan(0);
  });
  it('can reach the maximum number of outcomes', () => {
    expect(resize([0.5, 0.5], MAX_OUTCOMES)).toHaveLength(MAX_OUTCOMES);
  });
});

describe('surprisal', () => {
  it('is -log p', () => {
    expect(surprisal(0.5, 'bit')).toBe(1);
    expect(surprisal(0.125, 'bit')).toBe(3);
    expect(surprisal(0.5, 'nat')).toBeCloseTo(Math.LN2, 12);
  });
  it('is 0 for a certain event and infinite for an impossible one', () => {
    expect(Object.is(surprisal(1, 'bit'), 0)).toBe(true);
    expect(surprisal(0, 'bit')).toBe(Infinity);
  });
});

describe('entropy', () => {
  it('fair coin = 1 bit, fair die = log2 6', () => {
    expect(entropy([0.5, 0.5], 'bit')).toBe(1);
    expect(entropy(Array(6).fill(1 / 6), 'bit')).toBeCloseTo(Math.log2(6), 12);
  });
  it('biased coin 0.9 / 0.1 = 0.469 bits', () => {
    expect(entropy([0.9, 0.1], 'bit')).toBeCloseTo(0.469, 3);
  });
  it('a dyadic distribution has an integer-friendly entropy of 1.75 bits', () => {
    expect(entropy(dyadic, 'bit')).toBeCloseTo(1.75, 12);
  });
  it('ignores impossible outcomes (0 log 0 = 0) and is 0 for a certain one', () => {
    expect(entropy([0.5, 0, 0, 0, 0, 0.5], 'bit')).toBe(1);
    expect(Object.is(entropy([1, 0, 0], 'bit'), 0)).toBe(true);
  });
  it('is symmetric in the coin bias', () => {
    expect(binaryEntropy(0.1, 'bit')).toBeCloseTo(binaryEntropy(0.9, 'bit'), 12);
  });
  it('nats = bits x ln 2', () => {
    expect(entropy(dyadic, 'nat')).toBeCloseTo(fromBits(entropy(dyadic, 'bit'), 'nat'), 12);
  });
  it('is never above log n and never negative, for a grid of distributions', () => {
    for (let a = 0; a <= 10; a++) {
      for (let b = 0; a + b <= 10; b++) {
        const p = [a / 10, b / 10, (10 - a - b) / 10];
        const h = entropy(p, 'bit');
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(Math.log2(3) + 1e-12);
      }
    }
  });
});

describe('cross-entropy and KL', () => {
  it('against the uniform model the cross-entropy is log n whatever P is', () => {
    expect(crossEntropy(dyadic, uniform4, 'bit')).toBeCloseTo(2, 12);
    expect(crossEntropy([0.9, 0.05, 0.03, 0.02], uniform4, 'bit')).toBeCloseTo(2, 12);
  });
  it('H(P, Q) = H(P) + KL(P || Q)', () => {
    const q = [0.4, 0.3, 0.2, 0.1];
    expect(crossEntropy(dyadic, q, 'bit')).toBeCloseTo(entropy(dyadic, 'bit') + kl(dyadic, q, 'bit'), 12);
    expect(crossEntropy(dyadic, q, 'nat')).toBeCloseTo(entropy(dyadic, 'nat') + kl(dyadic, q, 'nat'), 12);
  });
  it('KL is 0 for Q = P and positive otherwise', () => {
    expect(kl(dyadic, dyadic, 'bit')).toBe(0);
    expect(kl(dyadic, uniform4, 'bit')).toBeCloseTo(0.25, 12);
  });
  it('KL is not symmetric', () => {
    const p = [0.9, 0.1];
    const q = [0.5, 0.5];
    expect(kl(p, q, 'bit')).toBeCloseTo(0.531, 3);
    expect(kl(q, p, 'bit')).toBeCloseTo(0.737, 3);
  });
  it('is infinite (never NaN) when Q excludes an outcome that can happen', () => {
    const p = [0.5, 0.5];
    const q = [1, 0];
    expect(crossEntropy(p, q, 'bit')).toBe(Infinity);
    expect(kl(p, q, 'bit')).toBe(Infinity);
    expect(kl(q, p, 'bit')).toBeCloseTo(1, 12);
    expect(hasImpossibleOutcome(p, q)).toBe(true);
    expect(hasImpossibleOutcome(q, p)).toBe(false);
  });
  it('is finite when both P and Q exclude the same outcome', () => {
    expect(Number.isFinite(crossEntropy([0.5, 0.5, 0], [0.25, 0.75, 0], 'bit'))).toBe(true);
  });
  it('never returns NaN on a grid that includes the corners', () => {
    const values = [0, 0.01, 0.5, 0.99, 1];
    for (const a of values) {
      for (const b of values) {
        const m = metrics([a, 1 - a], [b, 1 - b], 'bit');
        for (const v of [m.entropy, m.cross, m.kl, m.klReverse, m.sum]) expect(Number.isNaN(v)).toBe(false);
        expect(m.kl).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('a one-hot target makes the cross-entropy the usual -ln q_c loss', () => {
    // Example of the loss-functions lesson: softmax(2, 1, 0) gives 0.665 to the first class.
    expect(crossEntropy([1, 0, 0], [0.665, 0.245, 0.09], 'nat')).toBeCloseTo(0.408, 3);
    expect(crossEntropy([1, 0, 0], [0.665, 0.245, 0.09], 'bit')).toBeCloseTo(0.589, 3);
  });
  it('binary cross-entropy is minimal where the model matches the coin', () => {
    const p = 0.9;
    const best = binaryCrossEntropy(p, p, 'bit');
    expect(best).toBeCloseTo(binaryEntropy(p, 'bit'), 12);
    for (const x of [0.1, 0.5, 0.8, 0.95, 0.99]) expect(binaryCrossEntropy(p, x, 'bit')).toBeGreaterThan(best);
  });
});

describe('contributions', () => {
  it('sum to the entropy, the cross-entropy and the KL divergence', () => {
    const q = [0.4, 0.3, 0.2, 0.1];
    const parts = contributions(dyadic, q, 'bit');
    expect(sum(parts.map((c) => c.entropy))).toBeCloseTo(entropy(dyadic, 'bit'), 12);
    expect(sum(parts.map((c) => c.cross))).toBeCloseTo(crossEntropy(dyadic, q, 'bit'), 12);
    expect(sum(parts.map((c) => c.kl))).toBeCloseTo(kl(dyadic, q, 'bit'), 12);
  });
  it('marks the outcome that Q excludes as infinite and the impossible ones as 0', () => {
    const parts = contributions([0.5, 0.5, 0], [0.5, 0, 0.5], 'bit');
    expect(parts[1].cross).toBe(Infinity);
    expect(parts[2]).toEqual({ entropy: 0, cross: 0, kl: 0 });
  });
});

describe('metrics and regime', () => {
  it('collects every quantity of the readout', () => {
    const m = metrics(dyadic, uniform4, 'bit');
    expect(m.entropy).toBeCloseTo(1.75, 12);
    expect(m.cross).toBeCloseTo(2, 12);
    expect(m.kl).toBeCloseTo(0.25, 12);
    expect(m.klReverse).toBeCloseTo(0.25, 12);
    expect(m.maxEntropy).toBe(2);
    expect(m.sum).toBeCloseTo(m.cross, 12);
  });
  it('classifies the model', () => {
    expect(regimeOf(dyadic, dyadic)).toBe('matched');
    expect(regimeOf(dyadic, [0.4, 0.3, 0.2, 0.1])).toBe('close');
    expect(regimeOf(dyadic, uniform4)).toBe('far');
    expect(regimeOf(dyadic, [1 / 3, 1 / 3, 1 / 3, 0])).toBe('impossible');
  });
});
