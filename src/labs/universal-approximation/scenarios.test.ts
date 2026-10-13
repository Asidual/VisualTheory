import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { M_MAX, M_MIN, classify, fitNetwork } from './model';
import { M_RANGE, getScenario, scenarios, type UaParams } from './scenarios';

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

  it('keep every neuron count inside the slider range', () => {
    expect(M_RANGE).toEqual({ min: M_MIN, max: M_MAX });
    for (const s of scenarios) {
      for (const m of [s.params.m, ...s.prompts.map((p) => p.apply.m ?? s.params.m)]) {
        expect(Number.isInteger(m)).toBe(true);
        expect(m).toBeGreaterThanOrEqual(M_MIN);
        expect(m).toBeLessThanOrEqual(M_MAX);
      }
    }
  });

  it('start from the target the scenario is named after', () => {
    expect(scenarios.map((s) => s.params.target)).toEqual(['triangle', 'sine', 'step']);
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: UaParams = { ...s.params, ...prompt.apply };
        const fit = fitNetwork(merged.target, merged.m, merged.points);
        const want = prompt.expect;
        expect(classify(fit)).toBe(want.outcome);
        if (want.maxError) {
          expect(fit.maxError).toBeGreaterThanOrEqual(want.maxError[0]);
          expect(fit.maxError).toBeLessThanOrEqual(want.maxError[1]);
        }
        if (want.mseBelow !== undefined) expect(fit.mse).toBeLessThan(want.mseBelow);
        if (want.weights) {
          expect(fit.v).toHaveLength(want.weights.length);
          want.weights.forEach((w, j) => expect(fit.v[j]).toBeCloseTo(w, 6));
        }
        if (want.maxWeightAbove !== undefined) expect(fit.maxWeight).toBeGreaterThan(want.maxWeightAbove);
      });
    });
  }

  it('easy: the starting network is not yet exact, so the prompts have something to show', () => {
    const s = getScenario('easy');
    expect(classify(fitNetwork(s.params.target, s.params.m, s.params.points))).toBe('rough');
  });

  it('medium: the maximum error falls by a factor of 3 to 4 every time the neurons double', () => {
    const e = [6, 12, 24].map((m) => fitNetwork('sine', m).maxError);
    for (let i = 1; i < e.length; i++) {
      expect(e[i - 1] / e[i]).toBeGreaterThan(3);
      expect(e[i - 1] / e[i]).toBeLessThan(4);
    }
  });

  it('hard: the mean squared error shrinks 13-fold from 5 to 40 neurons, the maximum error does not shrink', () => {
    const few = fitNetwork('step', 5);
    const many = fitNetwork('step', 40);
    expect(few.mse / many.mse).toBeGreaterThan(12.5);
    expect(few.mse / many.mse).toBeLessThan(13.5);
    expect(many.maxError).toBeGreaterThanOrEqual(0.5);
    expect(few.maxWeight).toBeLessThan(1.2);
  });
});
