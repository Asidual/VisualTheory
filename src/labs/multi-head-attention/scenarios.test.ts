import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { getScenario, scenarios } from './scenarios';
import { compute, hChoices, normalize, toyAvailable, type MhaParams } from './view';

function weightOf(p: MhaParams, head: number, key: number): number {
  const view = compute(p);
  if (!view.toy) throw new Error('the maps are not available for these parameters');
  return view.toy.weights[head][view.params.query][key];
}

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
    expect(getScenario('hard').id).toBe('hard');
  });
  it('have text in both languages, at least one prompt each and at least three prompts overall', () => {
    for (const s of scenarios) {
      expect(s.prompts.length).toBeGreaterThanOrEqual(1);
      for (const lang of langs) {
        expect(s.title[lang].length).toBeGreaterThan(0);
        expect(s.description[lang].length).toBeGreaterThan(20);
        for (const p of s.prompts) {
          expect(p.text[lang].length).toBeGreaterThan(5);
          expect(p.explanation[lang].length).toBeGreaterThan(20);
        }
      }
    }
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });
  it('start from consistent parameters (already normalized)', () => {
    for (const s of scenarios) expect(normalize(s.params)).toEqual(s.params);
  });
  it('plain texts avoid underscore subscripts such as d_k and d_model', () => {
    for (const s of scenarios) {
      const texts = [s.title, s.description, ...s.prompts.flatMap((p) => [p.text, p.explanation])];
      for (const t of texts) for (const lang of langs) expect(t[lang]).not.toMatch(/\b[a-zA-Z]_[a-zA-Z{]/);
    }
  });
  it('easy starts with one head, medium with four, hard on the shapes only', () => {
    expect(compute(getScenario('easy').params).regime).toBe('single');
    expect(compute(getScenario('medium').params).regime).toBe('parallel');
    expect(compute(getScenario('hard').params).regime).toBe('shapes');
  });
});

describe('guided prompts produce the outcome they declare', () => {
  for (const scenario of scenarios) {
    scenario.prompts.forEach((prompt, index) => {
      it(`${scenario.id} #${index + 1}: ${prompt.text.en}`, () => {
        const params = { ...scenario.params, ...prompt.apply };
        const view = compute(params);
        expect(view.regime, 'regime').toBe(prompt.expect.regime);
        // the prompt must not rely on the normalization silently changing what it asked for
        expect(view.params.h).toBe(params.h);
        expect(view.params.dModel).toBe(params.dModel);
        for (const check of prompt.expect.weights ?? []) {
          expect(toyAvailable(view.params)).toBe(true);
          const w = weightOf(params, check.head, check.key);
          expect(w, `head ${check.head} key ${check.key}`).toBeGreaterThanOrEqual(check.min);
          expect(w, `head ${check.head} key ${check.key}`).toBeLessThanOrEqual(check.max);
        }
        if (prompt.expect.shape) {
          const s = view.summary;
          expect(s.dK).toBe(prompt.expect.shape.dK);
          expect(s.params.total).toBe(prompt.expect.shape.params);
          expect(s.weightsStored).toBe(prompt.expect.shape.weightsStored);
          expect(s.scoreMacs).toBe(prompt.expect.shape.scoreMacs);
        }
      });
    });
  }

  it('the token and the head a prompt asks for exist in its parameters', () => {
    for (const scenario of scenarios) {
      for (const prompt of scenario.prompts) {
        const p = { ...scenario.params, ...prompt.apply };
        const view = compute(p);
        expect(view.params.query).toBe(p.query);
        expect(view.params.head).toBe(p.h === 1 ? 0 : p.head);
      }
    }
  });
  it('prompts of the first two scenarios check at least two weights they quote in the text', () => {
    for (const scenario of scenarios.slice(0, 2)) {
      for (const prompt of scenario.prompts) expect(prompt.expect.weights?.length ?? 0).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('view', () => {
  it('limits h to divisors of the model dimension that leave at least one column per head', () => {
    expect(hChoices(8)).toEqual([1, 2, 4, 8]);
    expect(hChoices(64)).toEqual([1, 2, 4, 8, 16]);
    expect(compute({ sentence: 0, h: 16, dModel: 8, head: 'all', query: 0 }).params.h).toBe(8);
  });
  it('maps exist only for model dimension 8 and h = 1, 2, 4', () => {
    expect(compute({ sentence: 0, h: 8, dModel: 8, head: 'all', query: 0 }).toy).toBeNull();
    expect(compute({ sentence: 0, h: 4, dModel: 64, head: 'all', query: 0 }).toy).toBeNull();
    expect(compute({ sentence: 0, h: 4, dModel: 8, head: 'all', query: 0 }).toy).not.toBeNull();
  });
  it('keeps the token and the head inside their ranges when the sentence or h change', () => {
    const v = compute({ sentence: 1, h: 2, dModel: 8, head: 3, query: 99 });
    expect(v.params.query).toBe(7);
    expect(v.params.head).toBe('all');
    expect(compute({ sentence: 0, h: 1, dModel: 8, head: 'all', query: 0 }).params.head).toBe(0);
  });
});
