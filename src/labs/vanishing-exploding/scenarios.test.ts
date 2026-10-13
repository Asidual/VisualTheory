import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { CLIP_RANGE, DEPTH_RANGE, SCALE_RANGE, compute, activations } from './model';
import { getScenario, previewParams, scenarios, type VgParams } from './scenarios';

const inRange = (p: VgParams) => {
  expect(Number.isInteger(p.depth)).toBe(true);
  expect(p.depth).toBeGreaterThanOrEqual(DEPTH_RANGE.min);
  expect(p.depth).toBeLessThanOrEqual(DEPTH_RANGE.max);
  expect(p.scale).toBeGreaterThanOrEqual(SCALE_RANGE.min);
  expect(p.scale).toBeLessThanOrEqual(SCALE_RANGE.max);
  expect(p.threshold).toBeGreaterThanOrEqual(CLIP_RANGE.min);
  expect(p.threshold).toBeLessThanOrEqual(CLIP_RANGE.max);
  expect(activations).toContain(p.activation);
};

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

  it('keep every parameter (base and prompts) inside the slider ranges', () => {
    inRange(previewParams);
    for (const s of scenarios) {
      inRange(s.params);
      for (const p of s.prompts) inRange({ ...s.params, ...p.apply });
    }
  });

  it('start from the situations announced by their description', () => {
    const easy = compute(getScenario('easy').params);
    expect(easy.regime).toBe('balanced');
    expect(easy.ratio).toBeGreaterThan(0.5);
    expect(easy.ratio).toBeLessThan(2);
    expect(easy.clipped).toBe(false);

    const medium = compute(getScenario('medium').params);
    expect(medium.regime).toBe('vanishing');
    expect(medium.ratio).toBeLessThan(1e-11); // "twelve orders of magnitude"
    expect(medium.ratio).toBeGreaterThan(1e-13);
    expect(medium.norms[medium.depth - 1]).toBeGreaterThan(1); // "the last layer is of order 1"
    expect(medium.deltaNorms[0]).toBeLessThan(medium.deltaNorms[medium.depth - 1]);

    const hard = compute(getScenario('hard').params);
    expect(hard.regime).toBe('exploding');
    expect(hard.clipped).toBe(true);
    expect(hard.totalAfter).toBeCloseTo(getScenario('hard').params.threshold, 6);
    expect(hard.totalBefore).toBeGreaterThan(1e4);
  });

  it('show a preview that visibly vanishes', () => {
    expect(compute(previewParams).regime).toBe('vanishing');
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: VgParams = { ...s.params, ...prompt.apply };
        const r = compute(merged);
        const { expect: want } = prompt;
        if (want.regime) expect(r.regime).toBe(want.regime);
        if (want.ratioMin !== undefined) expect(r.ratio).toBeGreaterThanOrEqual(want.ratioMin);
        if (want.ratioMax !== undefined) expect(r.ratio).toBeLessThanOrEqual(want.ratioMax);
        if (want.clipped !== undefined) expect(r.clipped).toBe(want.clipped);
        if (want.totalAfterMin !== undefined) expect(r.totalAfter).toBeGreaterThanOrEqual(want.totalAfterMin);
        if (want.totalAfterMax !== undefined) expect(r.totalAfter).toBeLessThanOrEqual(want.totalAfterMax);
        // A prompt must announce something checkable.
        expect(Object.keys(want).length).toBeGreaterThan(0);
      });
    });
  }
});
