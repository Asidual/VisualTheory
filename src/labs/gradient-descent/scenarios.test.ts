import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { objectives, run } from './model';
import { LR_RANGE, getScenario, scenarios, type GdParams } from './scenarios';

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

  it('keep every learning rate inside the slider range', () => {
    for (const s of scenarios) {
      for (const lr of [s.params.lr, ...s.prompts.map((p) => p.apply.lr ?? s.params.lr)]) {
        expect(lr).toBeGreaterThanOrEqual(LR_RANGE.min);
        expect(lr).toBeLessThanOrEqual(LR_RANGE.max);
      }
    }
  });

  for (const s of scenarios) {
    it(`${s.id}: the base parameters converge`, () => {
      expect(run(objectives[s.params.objective], s.params.start, s.params.lr).outcome).toBe('converged');
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: GdParams = { ...s.params, ...prompt.apply };
        const result = run(objectives[merged.objective], merged.start, merged.lr);
        expect(result.outcome).toBe(prompt.expect.outcome);
        if (prompt.expect.end) {
          const last = result.points[result.points.length - 1];
          expect(Math.hypot(last[0] - prompt.expect.end[0], last[1] - prompt.expect.end[1])).toBeLessThan(1e-3);
        }
      });
    });
  }
});
