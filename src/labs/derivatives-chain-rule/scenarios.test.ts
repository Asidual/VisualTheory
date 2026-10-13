import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { derivative, gears, isFlat, secantSlope, type ChainParams } from './model';
import { A_RANGE, B_RANGE, H_RANGE, getScenario, scenarios } from './scenarios';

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
      const all: ChainParams[] = [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))];
      for (const p of all) {
        expect(p.t).toBeGreaterThanOrEqual(s.domain[0]);
        expect(p.t).toBeLessThanOrEqual(s.domain[1]);
        expect(p.h).toBeGreaterThanOrEqual(H_RANGE.min);
        expect(p.h).toBeLessThanOrEqual(H_RANGE.max);
        expect(p.a).toBeGreaterThanOrEqual(A_RANGE.min);
        expect(p.a).toBeLessThanOrEqual(A_RANGE.max);
        expect(p.b).toBeGreaterThanOrEqual(B_RANGE.min);
        expect(p.b).toBeLessThanOrEqual(B_RANGE.max);
      }
    }
  });

  it('only let a prompt change controls that the scenario shows', () => {
    for (const s of scenarios) {
      for (const p of s.prompts) {
        if ('a' in p.apply) expect(s.controls).toContain('a');
        if ('b' in p.apply) expect(s.controls).toContain('b');
      }
    }
  });

  for (const s of scenarios) {
    it(`${s.id}: the base parameters start on a non-flat slope`, () => {
      expect(isFlat(derivative(s.params))).toBe(false);
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced numbers`, () => {
        const merged: ChainParams = { ...s.params, ...prompt.apply };
        const slope = derivative(merged);
        expect(slope).toBeCloseTo(prompt.expect.derivative, prompt.expect.derivative !== 0 && Math.abs(prompt.expect.derivative) < 0.01 ? 4 : 3);
        expect(isFlat(slope)).toBe(prompt.expect.flat);
        if (prompt.expect.secant !== undefined) expect(secantSlope(merged)).toBeCloseTo(prompt.expect.secant, 3);
        // Whatever the prompt does, the gears multiply to the derivative.
        expect(gears(merged).product).toBeCloseTo(slope, 12);
      });
    });
  }

  it('hard: the derivative with respect to w is σ′(u)·x, as the lesson states', () => {
    const hard = getScenario('hard');
    const p: ChainParams = { ...hard.params, t: 1 };
    const u = p.a * p.t + p.b;
    const s = 1 / (1 + Math.exp(-u));
    expect(derivative(p)).toBeCloseTo(s * (1 - s) * p.a, 12);
  });
});
