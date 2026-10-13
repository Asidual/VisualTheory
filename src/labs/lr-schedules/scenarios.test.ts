import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { classify, comparisonSchedule, simulate } from './model';
import { RANGES, SEEDS, getScenario, scenarios, type LrParams } from './scenarios';

const inRange = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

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

  it('keep every parameter inside the slider ranges', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(inRange(p.etaMax, RANGES.etaMax)).toBe(true);
        expect(inRange(p.warmup, RANGES.warmup)).toBe(true);
        expect(inRange(p.gamma, RANGES.gamma)).toBe(true);
        expect(inRange(p.interval, RANGES.interval)).toBe(true);
      }
    }
  });

  for (const s of scenarios) {
    for (const seed of SEEDS) {
      s.prompts.forEach((prompt, index) => {
        it(`${s.id}: prompt ${index + 1} produces the announced result (noise draw ${seed})`, () => {
          const merged: LrParams = { ...s.params, ...prompt.apply };
          const run = simulate(s.problem, merged, seed);
          if (prompt.expect.outcome) expect(classify(run)).toBe(prompt.expect.outcome);
          const rel = prompt.expect.final;
          if (rel) {
            const referenceParams: LrParams =
              rel.than === 'scenarioStart' ? s.params : { ...merged, ...comparisonSchedule(merged, merged.compare)! };
            const reference = simulate(s.problem, referenceParams, seed).finalLoss;
            if (rel.relation === 'lower') expect(run.finalLoss * rel.factor).toBeLessThanOrEqual(reference);
            else expect(run.finalLoss).toBeGreaterThanOrEqual(rel.factor * reference);
          }
        });
      });
    }
  }

  it('the starting parameters tell the story of each scenario, for every noise draw', () => {
    for (const seed of SEEDS) {
      const easy = getScenario('easy');
      const easyRun = simulate(easy.problem, easy.params, seed);
      const easyConst = simulate(easy.problem, { ...easy.params, ...comparisonSchedule(easy.params, easy.params.compare)! }, seed);
      expect(classify(easyRun)).toBe('converged');
      expect(classify(easyConst)).toBe('noisy');
      expect(easyRun.finalLoss * 3).toBeLessThan(easyConst.finalLoss);

      const medium = getScenario('medium');
      const mediumRun = simulate(medium.problem, medium.params, seed);
      const mediumConst = simulate(medium.problem, { ...medium.params, ...comparisonSchedule(medium.params, medium.params.compare)! }, seed);
      expect(classify(mediumRun)).toBe('converged');
      expect(mediumRun.finalLoss * 3).toBeLessThan(mediumConst.finalLoss);

      const hard = getScenario('hard');
      expect(classify(simulate(hard.problem, hard.params, seed))).toBe('diverged');
    }
  });
});
