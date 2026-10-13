import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { words } from './embeddings';
import { analyze, cosine, rankAll } from './model';
import { K_RANGE, LAMBDA_RANGE, PREVIEW_PARAMS, getScenario, scenarios, type EmbParams, type PromptExpectation } from './scenarios';

const ids = new Set(words.map((w) => w.id));
const groupOf = new Map(words.map((w) => [w.id, w.group] as const));
const vec = (id: string) => words.find((w) => w.id === id)!.vec;

/** Checks a prompt's claim against the data; returns a description of the first failure, or null. */
function violation(expectation: PromptExpectation, params: EmbParams): string | null {
  const result = analyze(params, words);
  const shown = result.neighbors.map((n) => n.id);
  switch (expectation.kind) {
    case 'top':
      return shown[0] === expectation.word ? null : `top is ${shown[0]}, expected ${expectation.word}`;
    case 'topSet': {
      const head = shown.slice(0, expectation.words.length);
      return new Set(head).size === expectation.words.length && expectation.words.every((w) => head.includes(w))
        ? null
        : `top ${head.length} are ${head.join(', ')}, expected ${expectation.words.join(', ')}`;
    }
    case 'rank': {
      const all = rankAll(result.q, words, result.inputs).map((n) => n.id);
      const position = all.indexOf(expectation.word) + 1;
      if (position !== expectation.rank) return `${expectation.word} is at rank ${position}, expected ${expectation.rank}`;
      return all[0] === expectation.word ? `${expectation.word} must not be first` : null;
    }
    case 'mixed': {
      for (const group of expectation.groups) {
        const count = shown.filter((id) => groupOf.get(id) === group).length;
        if (count < expectation.min) return `only ${count} ${group} words among ${shown.join(', ')}`;
      }
      return null;
    }
  }
}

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

  it('only use known words and values inside the slider ranges', () => {
    const everyParams = [PREVIEW_PARAMS, ...scenarios.flatMap((s) => [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))])];
    for (const p of everyParams) {
      for (const word of [p.a, p.b, p.c]) if (word !== null) expect(ids.has(word), `unknown word ${word}`).toBe(true);
      expect(p.k).toBeGreaterThanOrEqual(K_RANGE.min);
      expect(p.k).toBeLessThanOrEqual(K_RANGE.max);
      expect(Number.isInteger(p.k)).toBe(true);
      expect(p.lambda).toBeGreaterThanOrEqual(LAMBDA_RANGE.min);
      expect(p.lambda).toBeLessThanOrEqual(LAMBDA_RANGE.max);
    }
  });

  it('start from a sensible state: easy is a neighbour search, medium and hard are analyses that run', () => {
    expect(getScenario('easy').params.b).toBeNull();
    expect(getScenario('easy').params.c).toBeNull();
    expect(getScenario('medium').params).toMatchObject({ a: 'king', b: 'man', c: 'woman' });
    for (const s of scenarios) expect(analyze(s.params, words).neighbors).toHaveLength(s.params.k);
  });

  it('the medium scenario starts from the famous analogy and reaches queen', () => {
    expect(analyze(getScenario('medium').params, words).neighbors[0].id).toBe('queen');
  });

  it('the preview shows king - man + woman, which lands on queen', () => {
    expect(analyze(PREVIEW_PARAMS, words).neighbors[0].id).toBe('queen');
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced result`, () => {
        const merged: EmbParams = { ...s.params, ...prompt.apply };
        expect(violation(prompt.expect, merged)).toBeNull();
      });
    });
  }

  it('the numbers quoted in the explanations are the real ones', () => {
    // easy 1: Paris is farther from France than the three countries (cosine 0.935)
    expect(cosine(vec('France'), vec('Paris'))).toBeCloseTo(0.935, 3);
    // easy 2: hot / cold
    expect(cosine(vec('hot'), vec('cold'))).toBeCloseTo(0.987, 3);
    // medium 2: Paris - France + Italy
    const rome = analyze({ a: 'Paris', b: 'France', c: 'Italy', lambda: 1, k: 1, excludeInputs: true }, words).neighbors[0];
    expect(rome.id).toBe('Rome');
    expect(rome.similarity).toBeCloseTo(0.999, 3);
    // medium 4: the runner-up of puppy - dog + cat is lion
    const second = analyze({ a: 'puppy', b: 'dog', c: 'cat', lambda: 1, k: 2, excludeInputs: true }, words).neighbors[1];
    expect(second.id).toBe('lion');
  });

  it('the guided claims do not depend on how many neighbours are shown (k = 10)', () => {
    for (const s of scenarios) {
      for (const prompt of s.prompts) {
        if (prompt.expect.kind === 'mixed') continue;
        const merged: EmbParams = { ...s.params, ...prompt.apply, k: 10 };
        expect(violation(prompt.expect, merged)).toBeNull();
      }
    }
  });
});
