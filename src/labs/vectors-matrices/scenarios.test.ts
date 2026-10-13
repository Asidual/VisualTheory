import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { EPS, TEST_POINT, apply, classify, det, totalMatrix } from './model';
import { ENTRY_RANGE, PREVIEW_B_RANGE, PREVIEW_MATRIX, getScenario, scenarios, type VmParams } from './scenarios';

const entries = (p: VmParams) => [p.m.a, p.m.b, p.m.c, p.m.d];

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

  it('keep every matrix entry inside the slider range', () => {
    for (const s of scenarios) {
      const all = [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))];
      for (const params of all) {
        for (const v of entries(params)) {
          expect(v).toBeGreaterThanOrEqual(ENTRY_RANGE.min);
          expect(v).toBeLessThanOrEqual(ENTRY_RANGE.max);
        }
      }
    }
  });

  it('only offer the composition in the hard scenario', () => {
    expect(getScenario('easy').params.compose).toBe(false);
    expect(getScenario('medium').params.compose).toBe(false);
    expect(getScenario('hard').params.compose).toBe(true);
  });

  it('start the preview inside its slider range, with a visible deformation that can collapse', () => {
    expect(PREVIEW_MATRIX.b).toBeGreaterThanOrEqual(PREVIEW_B_RANGE.min);
    expect(PREVIEW_MATRIX.b).toBeLessThanOrEqual(PREVIEW_B_RANGE.max);
    // With a = d = 1 and c = 0.5 the determinant is 1 − b/2: zero exactly at the top of the slider.
    expect(det({ ...PREVIEW_MATRIX, b: PREVIEW_B_RANGE.max })).toBeLessThan(EPS);
    expect(classify({ ...PREVIEW_MATRIX, b: PREVIEW_B_RANGE.max })).toBe('collapsed');
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced image of (1, 2), determinant and regime`, () => {
        const merged: VmParams = { ...s.params, ...prompt.apply };
        const total = totalMatrix(merged.m, merged.compose, merged.order);
        const image = apply(total, TEST_POINT);
        expect(image[0]).toBeCloseTo(prompt.expect.image[0], 9);
        expect(image[1]).toBeCloseTo(prompt.expect.image[1], 9);
        expect(det(total)).toBeCloseTo(prompt.expect.det, 9);
        expect(classify(total)).toBe(prompt.expect.regime);
      });
    });
  }
});
