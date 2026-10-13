import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { DIM_CHOICES, RANDOM64, SENTENCE, TOY2, datasets } from './data';
import { argmax, attention, attentionRow, classifyRegime, dot, softmaxJacobianNorm, stdev, truncate } from './model';
import { getScenario, scenarios, type SaParams } from './scenarios';

function rowFor(p: SaParams) {
  const data = datasets[p.dataset];
  return attentionRow(truncate(data.Q, p.d), truncate(data.K, p.d), truncate(data.V, p.d), p.query, { scaled: p.scaled });
}

function poolStd(p: SaParams): number {
  const data = datasets[p.dataset];
  const Q = truncate(data.Q, p.d);
  const K = truncate(data.K, p.d);
  const V = truncate(data.V, p.d);
  const scores = Q.flatMap((_, i) => attentionRow(Q, K, V, i, { scaled: p.scaled }).scores);
  return stdev(scores);
}

describe('datasets', () => {
  it('have one Q, K and V row per token and consistent widths', () => {
    for (const data of Object.values(datasets)) {
      expect(data.Q).toHaveLength(SENTENCE.length);
      expect(data.K).toHaveLength(SENTENCE.length);
      expect(data.V).toHaveLength(SENTENCE.length);
      for (const m of [data.Q, data.K, data.V]) for (const row of m) expect(row).toHaveLength(data.maxDim);
    }
  });
  it('toy2: every row is selective and the hand-made story holds', () => {
    const { weights } = attention(TOY2.Q, TOY2.K, TOY2.V, { scaled: true });
    weights.forEach((w) => expect(classifyRegime(w)).toBe('selective'));
    expect(argmax(weights[0])).toBe(1); // the -> cat
    expect(argmax(weights[1])).toBe(2); // cat -> drinks
    expect(argmax(weights[2])).toBe(1); // drinks -> cat ...
    expect(weights[2][4]).toBeGreaterThan(0.2); // ... and milk
    expect(argmax(weights[3])).toBe(4); // the -> milk
    expect(argmax(weights[4])).toBe(2); // milk -> drinks
  });
  it('random64: scores have std ~ sqrt(d) unscaled and ~1 scaled', () => {
    const base = { dataset: 'random64' as const, query: 2 };
    expect(poolStd({ ...base, d: 64, scaled: false })).toBeGreaterThan(7);
    expect(poolStd({ ...base, d: 64, scaled: false })).toBeLessThan(10);
    expect(poolStd({ ...base, d: 64, scaled: true })).toBeGreaterThan(0.8);
    expect(poolStd({ ...base, d: 64, scaled: true })).toBeLessThan(1.3);
    expect(poolStd({ ...base, d: 8, scaled: false })).toBeGreaterThan(2);
    expect(poolStd({ ...base, d: 8, scaled: false })).toBeLessThan(3.5);
  });
  it('the slider choices fit the random dataset', () => {
    for (const d of DIM_CHOICES) expect(d).toBeLessThanOrEqual(RANDOM64.maxDim);
  });
});

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });
  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });
  it('have at least one guided prompt each and at least 3 in total', () => {
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });
  it('have non-empty texts in every language', () => {
    for (const s of scenarios) {
      for (const lang of langs) {
        expect(s.title[lang].trim()).not.toBe('');
        expect(s.description[lang].trim()).not.toBe('');
        for (const p of s.prompts) {
          expect(p.text[lang].trim()).not.toBe('');
          expect(p.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });
  it('use dimensions and tokens that exist', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.d).toBeGreaterThanOrEqual(2);
        expect(p.d).toBeLessThanOrEqual(datasets[p.dataset].maxDim);
        expect(p.query).toBeGreaterThanOrEqual(0);
        expect(p.query).toBeLessThan(SENTENCE.length);
      }
    }
  });

  for (const s of scenarios) {
    it(`${s.id}: the base parameters are selective (scaled attention is neither one-hot nor flat)`, () => {
      expect(classifyRegime(rowFor(s.params).weights)).toBe('selective');
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced regime and weights`, () => {
        const merged: SaParams = { ...s.params, ...prompt.apply };
        const { weights } = rowFor(merged);
        expect(classifyRegime(weights)).toBe(prompt.expect.regime);
        if (prompt.expect.top !== undefined) expect(argmax(weights)).toBe(prompt.expect.top);
        const max = Math.max(...weights);
        if (prompt.expect.maxWeightAtLeast !== undefined) expect(max).toBeGreaterThanOrEqual(prompt.expect.maxWeightAtLeast);
        if (prompt.expect.maxWeightAtMost !== undefined) expect(max).toBeLessThanOrEqual(prompt.expect.maxWeightAtMost);
      });
    });
  }
});

describe('claims quoted in the guided-prompt explanations', () => {
  it('easy: removing the scaling sharpens the cat row (0.65 -> 0.78)', () => {
    const scaled = rowFor({ dataset: 'toy2', query: 1, scaled: true, d: 2 });
    const raw = rowFor({ dataset: 'toy2', query: 1, scaled: false, d: 2 });
    expect(Math.max(...scaled.weights)).toBeCloseTo(0.65, 1);
    expect(Math.max(...raw.weights)).toBeCloseTo(0.78, 1);
    expect(dot(TOY2.Q[1], TOY2.K[2])).toBeCloseTo(3.25, 12);
  });
  it('easy: "drinks" splits its weight between cat (~45%) and milk (~27%)', () => {
    const { weights } = rowFor({ dataset: 'toy2', query: 2, scaled: true, d: 2 });
    expect(weights[1]).toBeCloseTo(0.455, 2);
    expect(weights[4]).toBeCloseTo(0.268, 2);
  });
  it('easy: the second "the" gives milk ~41% and cat ~25%', () => {
    const { weights } = rowFor({ dataset: 'toy2', query: 3, scaled: true, d: 2 });
    expect(weights[4]).toBeCloseTo(0.409, 2);
    expect(weights[1]).toBeCloseTo(0.25, 2);
  });
  it('medium: without scaling the score std goes ~1 -> ~sqrt(8) and the largest weight ~0.51 -> ~0.89', () => {
    const base = { dataset: 'random64' as const, query: 2, d: 8 };
    expect(poolStd({ ...base, scaled: true })).toBeCloseTo(1, 0);
    expect(poolStd({ ...base, scaled: false })).toBeCloseTo(Math.sqrt(8), 0);
    expect(Math.max(...rowFor({ ...base, scaled: true }).weights)).toBeCloseTo(0.51, 1);
    expect(Math.max(...rowFor({ ...base, scaled: false }).weights)).toBeCloseTo(0.89, 1);
  });
  it('medium: at d = 2 scaling hardly matters (difference below 0.1); at d = 32 it does (0.33 vs 0.76)', () => {
    const base = { dataset: 'random64' as const, query: 2 };
    const gap2 =
      Math.max(...rowFor({ ...base, d: 2, scaled: false }).weights) - Math.max(...rowFor({ ...base, d: 2, scaled: true }).weights);
    expect(Math.abs(gap2)).toBeLessThan(0.1);
    expect(Math.max(...rowFor({ ...base, d: 32, scaled: true }).weights)).toBeCloseTo(0.33, 1);
    expect(Math.max(...rowFor({ ...base, d: 32, scaled: false }).weights)).toBeCloseTo(0.76, 1);
  });
  it('hard: Jacobian norm collapses from ~0.36 to ~0.0001 without scaling at d = 64', () => {
    const base = { dataset: 'random64' as const, query: 2, d: 64 };
    expect(softmaxJacobianNorm(rowFor({ ...base, scaled: true }).weights)).toBeCloseTo(0.36, 1);
    expect(softmaxJacobianNorm(rowFor({ ...base, scaled: false }).weights)).toBeLessThan(0.001);
  });
  it('hard: at d = 64 without scaling, exactly four rows out of five exceed 0.95; scaled, none do', () => {
    const Q = truncate(RANDOM64.Q, 64);
    const K = truncate(RANDOM64.K, 64);
    const V = truncate(RANDOM64.V, 64);
    const unscaled = attention(Q, K, V, { scaled: false }).weights;
    expect(unscaled.filter((w) => Math.max(...w) > 0.95)).toHaveLength(4);
    const scaled = attention(Q, K, V, { scaled: true }).weights;
    expect(scaled.filter((w) => Math.max(...w) > 0.95)).toHaveLength(0);
  });
  it('hard: unscaled saturation depends on d (d = 4 fine, d = 64 saturated)', () => {
    const base = { dataset: 'random64' as const, query: 2, scaled: false };
    expect(Math.max(...rowFor({ ...base, d: 4 }).weights)).toBeCloseTo(0.58, 1);
    expect(Math.max(...rowFor({ ...base, d: 64 }).weights)).toBeGreaterThan(0.99);
  });
});

describe('worked example of the lesson (word "cat", easy scenario)', () => {
  const row = rowFor({ dataset: 'toy2', query: 1, scaled: true, d: 2 });
  it('dot products, scores and weights match the numbers printed in the theory', () => {
    expect(row.raw).toEqual([-0.5, 1.75, 3.25, -0.5, -0.75]);
    [-0.354, 1.237, 2.298, -0.354, -0.53].forEach((s, j) => expect(row.scores[j]).toBeCloseTo(s, 3));
    [0.046, 0.224, 0.647, 0.046, 0.038].forEach((w, j) => expect(row.weights[j]).toBeCloseTo(w, 3));
  });
  it('the output is (0.267, 0.663)', () => {
    expect(row.output[0]).toBeCloseTo(0.267, 3);
    expect(row.output[1]).toBeCloseTo(0.663, 3);
  });
  it('attention is asymmetric: cat -> drinks (0.65) differs from drinks -> cat (0.45)', () => {
    const { weights } = attention(TOY2.Q, TOY2.K, TOY2.V, { scaled: true });
    expect(weights[1][2]).toBeCloseTo(0.647, 2);
    expect(weights[2][1]).toBeCloseTo(0.455, 2);
  });
});
