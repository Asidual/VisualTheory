import { describe, expect, it } from 'vitest';
import {
  argmax,
  classifyRegime,
  countDraws,
  drawTokens,
  entropyBits,
  mulberry32,
  pipeline,
  rankDescending,
  riskMass,
  sampleIndex,
  softmaxT,
  uniformSequence,
} from './model';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const OFF = { temperature: 1, topK: 100, topP: 1 };

describe('softmaxT', () => {
  const z = [2, 1, 0];

  it('T = 1 is the plain softmax: e^2/(e^2+e+1) = 0.6652', () => {
    const p = softmaxT(z, 1);
    expect(p[0]).toBeCloseTo(0.66524, 4);
    expect(p[1]).toBeCloseTo(0.24473, 4);
    expect(p[2]).toBeCloseTo(0.09003, 4);
    expect(sum(p)).toBeCloseTo(1, 12);
  });

  it('T = 0.5 doubles the logits: (4, 2, 0) -> (0.8668, 0.1173, 0.0159)', () => {
    const p = softmaxT(z, 0.5);
    expect(p[0]).toBeCloseTo(0.86681, 4);
    expect(p[1]).toBeCloseTo(0.11731, 4);
    expect(p[2]).toBeCloseTo(0.01587, 4);
  });

  it('T = 0 is greedy: one-hot on the largest logit (first one on ties)', () => {
    expect(softmaxT(z, 0)).toEqual([1, 0, 0]);
    expect(softmaxT([1, 3, 3], 0)).toEqual([0, 1, 0]);
  });

  it('a small T approaches greedy and a large T approaches uniform', () => {
    expect(softmaxT(z, 0.05)[0]).toBeGreaterThan(0.999999);
    softmaxT(z, 1000).forEach((x) => expect(x).toBeCloseTo(1 / 3, 2));
  });

  it('odds scale as exp(Δz / T): p_i / p_j = exp((z_i − z_j) / T)', () => {
    for (const T of [0.3, 1, 2.5]) {
      const p = softmaxT(z, T);
      expect(p[0] / p[1]).toBeCloseTo(Math.exp(1 / T), 9);
      expect(p[0] / p[2]).toBeCloseTo(Math.exp(2 / T), 9);
    }
  });

  it('the entropy never decreases when T grows (dH/dT = Var(z)/T^3 >= 0)', () => {
    const logits = [5, 4.6, 3.8, 2.2, 1.0, 0.5];
    let previous = -1;
    for (let T = 0.1; T <= 3; T += 0.1) {
      const h = entropyBits(softmaxT(logits, T));
      expect(h).toBeGreaterThanOrEqual(previous - 1e-12);
      previous = h;
    }
  });

  it('is stable with huge logits and tiny T', () => {
    const p = softmaxT([1000, 999, 0], 0.01);
    expect(p.every(Number.isFinite)).toBe(true);
    expect(sum(p)).toBeCloseTo(1, 12);
  });

  it('rejects a negative temperature and handles no logits', () => {
    expect(() => softmaxT([1, 2], -1)).toThrow();
    expect(softmaxT([], 1)).toEqual([]);
  });
});

describe('rankDescending', () => {
  it('sorts by decreasing probability and keeps the original order on ties', () => {
    expect(rankDescending([0.1, 0.4, 0.4, 0.1])).toEqual([1, 2, 0, 3]);
  });
});

describe('pipeline: filters off', () => {
  it('keeps every token and returns the temperature distribution', () => {
    const r = pipeline([2, 1, 0], OFF);
    expect(r.kept).toEqual([true, true, true]);
    expect(r.survivors).toBe(3);
    expect(r.keptMass).toBeCloseTo(1, 12);
    r.final.forEach((x, i) => expect(x).toBeCloseTo(r.probs[i], 12));
  });
});

describe('pipeline: top-k', () => {
  // Probabilities 0.5, 0.3, 0.15, 0.05 come from logits ln(p).
  const logits = [0.5, 0.3, 0.15, 0.05].map(Math.log);

  it('keeps exactly k tokens and renormalises: k = 2 -> (0.625, 0.375)', () => {
    const r = pipeline(logits, { temperature: 1, topK: 2, topP: 1 });
    expect(r.kept).toEqual([true, true, false, false]);
    expect(r.keptMass).toBeCloseTo(0.8, 12);
    expect(r.final[0]).toBeCloseTo(0.625, 12);
    expect(r.final[1]).toBeCloseTo(0.375, 12);
    expect(r.final[2]).toBe(0);
    expect(sum(r.final)).toBeCloseTo(1, 12);
  });

  it('k = 1 is greedy; k >= n is off; k < 1 is treated as 1', () => {
    expect(pipeline(logits, { temperature: 1, topK: 1, topP: 1 }).final).toEqual([1, 0, 0, 0]);
    expect(pipeline(logits, { temperature: 1, topK: 4, topP: 1 }).survivors).toBe(4);
    expect(pipeline(logits, { temperature: 1, topK: 0, topP: 1 }).survivors).toBe(1);
  });

  it('with ties at the boundary it keeps exactly k tokens (earlier index first)', () => {
    const r = pipeline([1, 1, 1, 1], { temperature: 1, topK: 2, topP: 1 });
    expect(r.kept).toEqual([true, true, false, false]);
  });
});

describe('pipeline: top-p (nucleus)', () => {
  const logits = [0.5, 0.3, 0.15, 0.05].map(Math.log);

  it('p = 0.7 keeps {0.5, 0.3} (cumulative 0.8 >= 0.7), the smallest such set', () => {
    const r = pipeline(logits, { temperature: 1, topK: 100, topP: 0.7 });
    expect(r.kept).toEqual([true, true, false, false]);
    expect(r.final[0]).toBeCloseTo(0.625, 12);
  });

  it('p = 0.5 keeps only the first token (cumulative exactly 0.5)', () => {
    const r = pipeline(logits, { temperature: 1, topK: 100, topP: 0.5 });
    expect(r.survivors).toBe(1);
  });

  it('p = 0.8 keeps two tokens: the cumulative sum 0.5 + 0.3 reaches 0.8 despite rounding', () => {
    expect(pipeline(logits, { temperature: 1, topK: 100, topP: 0.8 }).survivors).toBe(2);
  });

  it('p = 0.95 keeps three tokens; p = 1 keeps all', () => {
    expect(pipeline(logits, { temperature: 1, topK: 100, topP: 0.95 }).survivors).toBe(3);
    expect(pipeline(logits, { temperature: 1, topK: 100, topP: 1 }).survivors).toBe(4);
  });

  it('always keeps at least the most likely token, even for tiny p', () => {
    expect(pipeline(logits, { temperature: 1, topK: 100, topP: 0.01 }).kept).toEqual([true, false, false, false]);
  });

  it('is applied after top-k, on the renormalised distribution', () => {
    // top-k = 3 -> (0.5, 0.3, 0.15)/0.95 = (0.526, 0.316, 0.158): cumulative 0.526, 0.842 -> p = 0.8 keeps two.
    const r = pipeline(logits, { temperature: 1, topK: 3, topP: 0.8 });
    expect(r.survivors).toBe(2);
    expect(r.cumulative[0]).toBeCloseTo(0.5 / 0.95, 12);
    expect(r.cumulative[1]).toBeCloseTo(0.8 / 0.95, 12);
    expect(Number.isNaN(r.cumulative[3])).toBe(true);
  });

  it('the nucleus size depends on the shape of the distribution', () => {
    const peaked = pipeline([8, 1, 0, 0], { temperature: 1, topK: 100, topP: 0.9 });
    const flat = pipeline([1, 1, 1, 1], { temperature: 1, topK: 100, topP: 0.9 });
    expect(peaked.survivors).toBe(1);
    expect(flat.survivors).toBe(4);
  });

  it('the probability left out is at most 1 − p', () => {
    for (const p of [0.3, 0.6, 0.9]) {
      const r = pipeline([5, 4.6, 3.8, 2.2, 2, 1.9, 1.7], { temperature: 1, topK: 100, topP: p });
      expect(r.keptMass).toBeGreaterThanOrEqual(p - 1e-12);
    }
  });
});

describe('pipeline: temperature and filters together', () => {
  it('T = 0 leaves a single survivor whatever the filters', () => {
    const r = pipeline([2, 1, 0], { temperature: 0, topK: 100, topP: 1 });
    expect(r.survivors).toBe(1);
    expect(r.final).toEqual([1, 0, 0]);
  });

  it('the final distribution always sums to 1 over the survivors', () => {
    for (const temperature of [0, 0.3, 1, 2]) {
      for (const topK of [1, 3, 100]) {
        for (const topP of [0.2, 0.9, 1]) {
          const r = pipeline([4, 3.5, 3, 1, 0, -2], { temperature, topK, topP });
          expect(sum(r.final)).toBeCloseTo(1, 12);
          r.final.forEach((x, i) => expect(r.kept[i] || x === 0).toBe(true));
        }
      }
    }
  });

  it('a higher T makes the nucleus larger (the filter sees the flattened distribution)', () => {
    const logits = [5, 4.6, 3.8, 2.2, 2, 1.9, 1.7, 1.5, 1.4, 1.2, 1, 0.8, 0.5];
    const cold = pipeline(logits, { temperature: 1, topK: 100, topP: 0.7 }).survivors;
    const hot = pipeline(logits, { temperature: 2, topK: 100, topP: 0.7 }).survivors;
    expect(hot).toBeGreaterThan(cold);
  });
});

describe('entropyBits and riskMass', () => {
  it('entropy is 0 for one-hot, 2 bits for four equal tokens', () => {
    expect(entropyBits([1, 0, 0])).toBe(0);
    expect(entropyBits([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(2, 12);
  });
  it('riskMass adds the probability of the flagged tokens', () => {
    expect(riskMass([0.5, 0.3, 0.2], [false, true, true])).toBeCloseTo(0.5, 12);
  });
});

describe('classifyRegime', () => {
  const junk = [false, false, true];
  it('is deterministic when one token takes at least 99%', () => {
    expect(classifyRegime([0.995, 0.005, 0], junk)).toBe('deterministic');
  });
  it('is risky when nonsense tokens hold at least 10%', () => {
    expect(classifyRegime([0.5, 0.35, 0.15], junk)).toBe('risky');
  });
  it('is balanced otherwise', () => {
    expect(classifyRegime([0.6, 0.35, 0.05], junk)).toBe('balanced');
  });
});

describe('seeded sampling', () => {
  it('the same seed gives the same sequence; different seeds differ', () => {
    expect(uniformSequence(42, 10)).toEqual(uniformSequence(42, 10));
    expect(uniformSequence(42, 10)).not.toEqual(uniformSequence(43, 10));
  });

  it('resuming with `start` continues the same stream', () => {
    const all = uniformSequence(7, 8);
    expect(uniformSequence(7, 3, 5)).toEqual(all.slice(5));
    const rng = mulberry32(7);
    expect(all[0]).toBe(rng());
  });

  it('sampleIndex inverts the CDF: (0.5, 0.3, 0.2) with u = 0.49, 0.5, 0.79, 0.8, 0.999', () => {
    const p = [0.5, 0.3, 0.2];
    expect([0.49, 0.5, 0.79, 0.8, 0.999].map((u) => sampleIndex(p, u))).toEqual([0, 1, 1, 2, 2]);
  });

  it('never returns a token of probability 0', () => {
    const p = [0, 0.5, 0, 0.5, 0];
    for (const u of uniformSequence(3, 500)) expect([1, 3]).toContain(sampleIndex(p, u));
    expect(sampleIndex([0, 1, 0], 0.9999999)).toBe(1);
  });

  it('empirical frequencies approach the probabilities (law of large numbers)', () => {
    const p = [0.5, 0.3, 0.15, 0.05];
    const counts = countDraws(drawTokens(p, 42, 20000), 4);
    counts.forEach((c, i) => expect(c / 20000).toBeCloseTo(p[i], 1));
  });

  it('drawing 100 times then 100 more equals drawing 200 times', () => {
    const p = [0.4, 0.4, 0.2];
    expect([...drawTokens(p, 42, 100), ...drawTokens(p, 42, 100, 100)]).toEqual(drawTokens(p, 42, 200));
  });

  it('greedy decoding always draws the same token', () => {
    const { final } = pipeline([3, 2, 1], { temperature: 0, topK: 100, topP: 1 });
    expect(new Set(drawTokens(final, 42, 200)).size).toBe(1);
  });
});

describe('argmax', () => {
  it('returns the first index on ties', () => {
    expect(argmax([1, 3, 3])).toBe(1);
  });
});

describe('worked example of the lesson (logits 3, 2, 1, 0)', () => {
  const z = [3, 2, 1, 0];
  const close = (actual: readonly number[], expected: readonly number[]) =>
    expected.forEach((e, i) => expect(actual[i]).toBeCloseTo(e, 3));

  it('T = 1 and T = 0.5', () => {
    close(softmaxT(z, 1), [0.6439, 0.2369, 0.0871, 0.0321]);
    close(softmaxT(z, 0.5), [0.865, 0.1171, 0.0158, 0.0021]);
  });
  it('top-k = 2 and top-p = 0.8 both give (0.7311, 0.2689, 0, 0)', () => {
    close(pipeline(z, { temperature: 1, topK: 2, topP: 1 }).final, [0.7311, 0.2689, 0, 0]);
    close(pipeline(z, { temperature: 1, topK: 100, topP: 0.8 }).final, [0.7311, 0.2689, 0, 0]);
  });
  it('top-p = 0.95 keeps three tokens with M = 0.9679', () => {
    const r = pipeline(z, { temperature: 1, topK: 100, topP: 0.95 });
    expect(r.survivors).toBe(3);
    expect(r.keptMass).toBeCloseTo(0.9679, 3);
    close(r.final, [0.6653, 0.2448, 0.09, 0]);
  });
  it('top-p = 0.8 needs 2 tokens at T = 1 but 3 at T = 2 (temperature is applied first)', () => {
    expect(pipeline(z, { temperature: 1, topK: 100, topP: 0.8 }).survivors).toBe(2);
    expect(pipeline(z, { temperature: 2, topK: 100, topP: 0.8 }).survivors).toBe(3);
  });
  it('entropy in bits: 0.66 (T = 0.5), 1.37 (T = 1), 1.80 (T = 2)', () => {
    expect(entropyBits(softmaxT(z, 0.5))).toBeCloseTo(0.66, 2);
    expect(entropyBits(softmaxT(z, 1))).toBeCloseTo(1.37, 2);
    expect(entropyBits(softmaxT(z, 2))).toBeCloseTo(1.8, 2);
  });
  it('temperature 1/ln 2 on logits (2, 1, 0) gives exactly (4, 2, 1)/7', () => {
    close(softmaxT([2, 1, 0], 1 / Math.LN2), [4 / 7, 2 / 7, 1 / 7]);
  });
  it('T = 0.5 squares the probabilities and renormalises', () => {
    const p = softmaxT([2, 1, 0], 1);
    const squared = p.map((x) => x * x);
    const total = sum(squared);
    close(softmaxT([2, 1, 0], 0.5), squared.map((x) => x / total));
  });
  it('the total variation distance between p and the renormalised distribution is 1 − M', () => {
    const r = pipeline(z, { temperature: 1, topK: 3, topP: 1 });
    const tv = 0.5 * r.probs.reduce((s, p, i) => s + Math.abs(p - r.final[i]), 0);
    expect(tv).toBeCloseTo(1 - r.keptMass, 12);
  });
});
