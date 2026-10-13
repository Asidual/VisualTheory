import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { MAX_OUTCOMES, MIN_OUTCOMES, metrics, regimeOf } from './model';
import { getScenario, outcomeLabels, resolveParams, scenarios, type Expected } from './scenarios';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

function expectValue(actual: number, wanted: Expected) {
  if (wanted === 'infinite') expect(actual).toBe(Infinity);
  else expect(actual).toBeCloseTo(wanted, 2);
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

  it('use between 2 and 6 outcomes, with P and Q of the same length', () => {
    for (const s of scenarios) {
      const bases = [resolveParams(s.params), ...s.prompts.map((p) => resolveParams(s.params, p.apply))];
      for (const params of bases) {
        expect(params.p.length).toBeGreaterThanOrEqual(MIN_OUTCOMES);
        expect(params.p.length).toBeLessThanOrEqual(MAX_OUTCOMES);
        expect(params.q.length).toBe(params.p.length);
      }
    }
  });

  it('resolve to proper probability distributions (non-negative, summing to 1)', () => {
    for (const s of scenarios) {
      for (const params of [resolveParams(s.params), ...s.prompts.map((p) => resolveParams(s.params, p.apply))]) {
        for (const dist of [params.p, params.q]) {
          expect(sum(dist)).toBeCloseTo(1, 12);
          expect(dist.every((x) => x >= 0 && Number.isFinite(x))).toBe(true);
        }
      }
    }
  });

  for (const s of scenarios) {
    it(`${s.id}: the base parameters give finite entropy and a finite cross-entropy`, () => {
      const base = resolveParams(s.params);
      const m = metrics(base.p, base.q, base.unit);
      expect(Number.isFinite(m.entropy)).toBe(true);
      expect(Number.isFinite(m.cross)).toBe(true);
      expect(m.cross).toBeCloseTo(m.sum, 9);
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const params = resolveParams(s.params, prompt.apply);
        const m = metrics(params.p, params.q, params.unit);
        expect(regimeOf(params.p, params.q)).toBe(prompt.expect.regime);
        const checks = [
          ['entropy', m.entropy],
          ['cross', m.cross],
          ['kl', m.kl],
          ['klReverse', m.klReverse],
        ] as const;
        for (const [name, actual] of checks) {
          const wanted = prompt.expect[name];
          if (wanted !== undefined) expectValue(actual, wanted);
        }
      });
    });
  }

  it('the medium and hard prompts exercise at least one infinite quantity (shown as ∞, never NaN)', () => {
    const infinite = scenarios
      .flatMap((s) => s.prompts)
      .filter((p) => Object.values(p.expect).includes('infinite'));
    expect(infinite.length).toBeGreaterThanOrEqual(2);
  });

  it('the easy scenario starts with a biased coin and the hard one with a model to improve', () => {
    const easy = resolveParams(getScenario('easy').params);
    expect(easy.p).toEqual([0.9, 0.1]);
    expect(getScenario('hard').params.editing).toBe('q');
  });
});

describe('outcomeLabels', () => {
  it('names the coin sides, numbers the die faces and letters the abstract outcomes', () => {
    expect(outcomeLabels('easy', 2, 'it')).toEqual(['Testa', 'Croce']);
    expect(outcomeLabels('easy', 2, 'en')).toEqual(['Heads', 'Tails']);
    expect(outcomeLabels('easy', 3, 'en')).toEqual(['1', '2', '3']);
    expect(outcomeLabels('medium', 6, 'en')).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(outcomeLabels('hard', 4, 'it')).toEqual(['A', 'B', 'C', 'D']);
  });
});
