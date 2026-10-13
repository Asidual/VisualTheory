import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { RANGES, computeMetrics, situationOf } from './model';
import { getScenario, scenarios, type LossParams } from './scenarios';

/** Tolerance of the numbers quoted in the explanations: they are rounded to 3-4 digits. */
const close = (actual: number, expected: number): boolean => Math.abs(actual - expected) <= Math.max(1.5e-3, 5e-3 * Math.abs(expected));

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

  it('use one view per scenario: prediction, classifier, multiclass', () => {
    expect(scenarios.map((s) => s.params.view)).toEqual(['prediction', 'classifier', 'multiclass']);
  });

  it('keep every prompt inside the slider ranges', () => {
    for (const s of scenarios) {
      for (const prompt of s.prompts) {
        const merged: LossParams = { ...s.params, ...prompt.apply };
        expect(merged.p).toBeGreaterThanOrEqual(RANGES.p.min);
        expect(merged.p).toBeLessThanOrEqual(RANGES.p.max);
        expect(merged.z).toBeGreaterThanOrEqual(RANGES.z.min);
        expect(merged.z).toBeLessThanOrEqual(RANGES.z.max);
        for (const logit of merged.logits) {
          expect(logit).toBeGreaterThanOrEqual(RANGES.logit.min);
          expect(logit).toBeLessThanOrEqual(RANGES.logit.max);
        }
      }
    }
  });

  for (const s of scenarios) {
    it(`${s.id}: the starting point is not already a solved example`, () => {
      expect(situationOf(s.params)).not.toBe('good');
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the numbers its explanation quotes`, () => {
        const merged: LossParams = { ...s.params, ...prompt.apply };
        const metrics = computeMetrics(merged);
        const entries = Object.entries(prompt.expect);
        expect(entries.length).toBeGreaterThan(0);
        for (const [key, value] of entries) {
          expect(metrics[key], `${key} is not a metric of the ${merged.view} view`).toBeDefined();
          expect(close(metrics[key], value), `${key}: got ${metrics[key]}, expected ${value}`).toBe(true);
        }
      });
    });
  }

  it('the medium scenario shows what the lesson claims: MSE learns ~200x slower at z = -6', () => {
    const medium = getScenario('medium');
    const stuck = computeMetrics({ ...medium.params, z: -6 });
    expect(1 / stuck.ratio).toBeGreaterThan(150);
    expect(1 / stuck.ratio).toBeLessThan(250);
  });
});
