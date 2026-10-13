import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { contexts, junkOf, logitsOf } from './data';
import { argmax, classifyRegime, drawTokens, pipeline, riskMass } from './model';
import { TEMPERATURE_RANGE, TOP_P_RANGE, getScenario, scenarios, type SamplingParams } from './scenarios';

function evaluate(p: SamplingParams) {
  const context = contexts[p.context];
  const result = pipeline(logitsOf(context), { temperature: p.temperature, topK: p.topK, topP: p.topP });
  const junk = junkOf(context);
  return { context, result, risk: riskMass(result.final, junk), regime: classifyRegime(result.final, junk) };
}

describe('contexts', () => {
  it('list candidates by decreasing logit, with bilingual tokens', () => {
    for (const context of Object.values(contexts)) {
      const logits = logitsOf(context);
      expect([...logits].sort((a, b) => b - a)).toEqual(logits);
      for (const c of context.candidates) for (const lang of langs) expect(c.token[lang].trim()).not.toBe('');
      for (const lang of langs) expect(context.prompt[lang].trim()).not.toBe('');
    }
  });
  it('flag the nonsense tokens at the bottom of each list', () => {
    expect(junkOf(contexts.capital).filter(Boolean)).toHaveLength(3);
    expect(junkOf(contexts.story).filter(Boolean)).toHaveLength(2);
    expect(junkOf(contexts.language).filter(Boolean)).toHaveLength(10);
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
  it('keep every parameter inside its slider range', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        const n = contexts[p.context].candidates.length;
        expect(p.temperature).toBeGreaterThanOrEqual(TEMPERATURE_RANGE.min);
        expect(p.temperature).toBeLessThanOrEqual(TEMPERATURE_RANGE.max);
        expect(p.topK).toBeGreaterThanOrEqual(1);
        expect(p.topK).toBeLessThanOrEqual(n);
        expect(p.topP).toBeGreaterThanOrEqual(TOP_P_RANGE.min);
        expect(p.topP).toBeLessThanOrEqual(TOP_P_RANGE.max);
      }
    }
  });
  it('start with the filters off, so the base distribution is the plain softmax', () => {
    for (const s of scenarios) {
      expect(s.params.topK).toBe(contexts[s.params.context].candidates.length);
      expect(s.params.topP).toBe(1);
      expect(s.params.temperature).toBe(1);
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: SamplingParams = { ...s.params, ...prompt.apply };
        const { result, risk, regime } = evaluate(merged);
        expect(regime).toBe(prompt.expect.regime);
        if (prompt.expect.survivors !== undefined) expect(result.survivors).toBe(prompt.expect.survivors);
        const [lo, hi] = prompt.expect.topProb ?? [0, 1];
        const top = Math.max(...result.final);
        expect(top).toBeGreaterThanOrEqual(lo - 1e-9);
        expect(top).toBeLessThanOrEqual(hi + 1e-9);
        if (prompt.expect.risk) {
          expect(risk).toBeGreaterThanOrEqual(prompt.expect.risk[0] - 1e-9);
          expect(risk).toBeLessThanOrEqual(prompt.expect.risk[1] + 1e-9);
        }
      });
    });
  }
});

describe('claims quoted in the guided-prompt explanations', () => {
  const base = (context: SamplingParams['context']): SamplingParams => ({
    context,
    temperature: 1,
    topK: contexts[context].candidates.length,
    topP: 1,
    seed: 42,
  });

  it('easy: Paris has ~92% at T = 1, ~99.8% at T = 0.5, ~58% at T = 2', () => {
    expect(evaluate(base('capital')).result.final[0]).toBeCloseTo(0.921, 2);
    expect(evaluate({ ...base('capital'), temperature: 0.5 }).result.final[0]).toBeCloseTo(0.998, 3);
    expect(evaluate({ ...base('capital'), temperature: 2 }).result.final[0]).toBeCloseTo(0.583, 2);
  });
  it('easy: with T = 0, every draw is Paris; with the base settings, most draws are Paris', () => {
    const greedy = evaluate({ ...base('capital'), temperature: 0 }).result.final;
    expect(new Set(drawTokens(greedy, 42, 50))).toEqual(new Set([0]));
    const natural = evaluate(base('capital')).result.final;
    const draws = drawTokens(natural, 42, 200);
    expect(draws.filter((i) => i === 0).length).toBeGreaterThan(160);
  });
  it('easy: the nucleus at p = 0.9 is a single token because Paris alone has 92%', () => {
    expect(evaluate({ ...base('capital'), topP: 0.9 }).result.survivors).toBe(1);
  });
  it('medium: top-k = 3 keeps ~50% of the mass; the three finals are ~39%, 32%, 29%', () => {
    const { result } = evaluate({ ...base('story'), topK: 3 });
    expect(result.keptMass).toBeCloseTo(0.504, 2);
    expect(result.final[0]).toBeCloseTo(0.391, 2);
    expect(result.final[1]).toBeCloseTo(0.32, 2);
    expect(result.final[2]).toBeCloseTo(0.289, 2);
  });
  it('medium: top-p = 0.9 drops "old" and the two nonsense tokens; at T = 1.5 the nucleus has 8 tokens', () => {
    const t1 = evaluate({ ...base('story'), topP: 0.9 }).result;
    expect(t1.kept.map(Number)).toEqual([1, 1, 1, 1, 1, 1, 1, 0, 0, 0]);
    expect(evaluate({ ...base('story'), temperature: 1.5, topP: 0.9 }).result.survivors).toBe(8);
  });
  it('medium: at T = 0.5 the top token goes from ~20% to ~29%', () => {
    expect(evaluate(base('story')).result.final[0]).toBeCloseTo(0.197, 2);
    expect(evaluate({ ...base('story'), temperature: 0.5 }).result.final[0]).toBeCloseTo(0.288, 2);
  });
  it('hard: risk is ~14% at T = 1 and ~42% at T = 2; top-k = 6 at T = 1.5 leaves ~16%', () => {
    expect(evaluate(base('language')).risk).toBeCloseTo(0.138, 2);
    expect(evaluate({ ...base('language'), temperature: 2 }).risk).toBeCloseTo(0.422, 2);
    expect(evaluate({ ...base('language'), temperature: 1.5, topK: 6 }).risk).toBeCloseTo(0.158, 2);
  });
  it('hard: the three good tokens hold ~86% at T = 1; top-p = 0.7 keeps 2 tokens at T = 1 and 6 at T = 2', () => {
    const { result } = evaluate(base('language'));
    expect(result.probs[0] + result.probs[1] + result.probs[2]).toBeCloseTo(0.862, 2);
    expect(evaluate({ ...base('language'), topP: 0.7 }).result.survivors).toBe(2);
    expect(evaluate({ ...base('language'), temperature: 2, topP: 0.7 }).result.survivors).toBe(6);
  });
  it('hard: argmax is always the first token (the lists are sorted)', () => {
    for (const context of Object.values(contexts)) expect(argmax(logitsOf(context))).toBe(0);
  });
});
