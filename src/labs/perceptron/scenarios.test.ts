import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { accuracy, bestAccuracy, datasets, train } from './model';
import { AUTO_LIMIT, RANGES, getScenario, scenarios, type PerceptronParams } from './scenarios';

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
    // @ts-expect-error an unknown id must fail loudly
    expect(() => getScenario('nope')).toThrow();
  });

  it('use AND, noisy OR and XOR, in difficulty order', () => {
    expect(scenarios.map((s) => s.params.dataset)).toEqual(['and', 'orNoisy', 'xor']);
    expect(scenarios.map((s) => datasets[s.params.dataset].separable)).toEqual([true, true, false]);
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
        for (const w of [p.w1, p.w2]) {
          expect(w).toBeGreaterThanOrEqual(RANGES.w.min);
          expect(w).toBeLessThanOrEqual(RANGES.w.max);
        }
        expect(p.b).toBeGreaterThanOrEqual(RANGES.b.min);
        expect(p.b).toBeLessThanOrEqual(RANGES.b.max);
        expect(p.eta).toBeGreaterThanOrEqual(RANGES.eta.min);
        expect(p.eta).toBeLessThanOrEqual(RANGES.eta.max);
      }
    }
  });

  it('start every scenario from imperfect weights, so there is something to fix', () => {
    for (const s of scenarios) {
      expect(accuracy(s.params, datasets[s.params.dataset].samples)).toBeLessThan(1);
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced result`, () => {
        const merged: PerceptronParams = { ...s.params, ...prompt.apply };
        const samples = datasets[merged.dataset].samples;
        const start = { w1: merged.w1, w2: merged.w2, b: merged.b };
        expect(Object.keys(prompt.expect).length).toBeGreaterThan(0);
        if (prompt.expect.accuracy !== undefined) {
          expect(accuracy(start, samples)).toBeCloseTo(prompt.expect.accuracy, 12);
        }
        if (prompt.expect.train) {
          const run = train(start, samples, merged.eta, AUTO_LIMIT);
          expect(run.converged).toBe(prompt.expect.train.converges);
          if (prompt.expect.train.updates !== undefined) expect(run.updates).toBe(prompt.expect.train.updates);
          if (prompt.expect.train.maxAccuracy !== undefined) {
            expect(bestAccuracy(run, samples)).toBeLessThanOrEqual(prompt.expect.train.maxAccuracy);
          }
          if (!prompt.expect.train.converges) expect(run.updates).toBe(AUTO_LIMIT);
        }
      });
    });
  }
});
