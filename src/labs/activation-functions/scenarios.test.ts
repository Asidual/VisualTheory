import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { activations, isSaturated, slopeProduct, softmax } from './model';
import {
  DEPTH_RANGE,
  LOGIT_RANGE,
  TEMPERATURE_RANGE,
  X_RANGE,
  getScenario,
  scenarios,
  type ActParams,
  type Check,
} from './scenarios';

function evaluate(check: Check, p: ActParams): number | boolean {
  const a = check.fn ? activations[check.fn] : undefined;
  switch (check.quantity) {
    case 'f':
      return a!.f(p.x);
    case 'df':
      return a!.df(p.x);
    case 'chain':
      return slopeProduct(a!, p.x, p.depth);
    case 'saturated':
      return isSaturated(a!, p.x, [X_RANGE.min, X_RANGE.max]);
    case 'prob':
      return softmax(p.logits, p.temperature)[check.index ?? 0];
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

  it('show the softmax panel in the hard scenario only', () => {
    expect(scenarios.map((s) => s.params.showSoftmax)).toEqual([false, false, true]);
  });

  it('keep every parameter inside its slider range', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.x).toBeGreaterThanOrEqual(X_RANGE.min);
        expect(p.x).toBeLessThanOrEqual(X_RANGE.max);
        expect(p.depth).toBeGreaterThanOrEqual(DEPTH_RANGE.min);
        expect(p.depth).toBeLessThanOrEqual(DEPTH_RANGE.max);
        expect(p.temperature).toBeGreaterThanOrEqual(TEMPERATURE_RANGE.min);
        expect(p.temperature).toBeLessThanOrEqual(TEMPERATURE_RANGE.max);
        for (const z of p.logits) {
          expect(z).toBeGreaterThanOrEqual(LOGIT_RANGE.min);
          expect(z).toBeLessThanOrEqual(LOGIT_RANGE.max);
        }
        expect(p.active.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced values`, () => {
        const merged: ActParams = { ...s.params, ...prompt.apply };
        expect(prompt.expect.length).toBeGreaterThan(0);
        for (const check of prompt.expect) {
          if (check.fn) expect(merged.active, `${check.fn} must be drawn`).toContain(check.fn);
          if (check.quantity === 'prob') expect(merged.showSoftmax).toBe(true);
          const got = evaluate(check, merged);
          if (typeof check.value === 'boolean') {
            expect(got, JSON.stringify(check)).toBe(check.value);
          } else {
            expect(Math.abs((got as number) - check.value), `${JSON.stringify(check)} got ${String(got)}`).toBeLessThanOrEqual(check.tolerance ?? 1e-3);
          }
        }
      });
    });
  }
});
