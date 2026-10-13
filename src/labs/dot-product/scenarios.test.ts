import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { ANGLE_RANGE, LEN_RANGE, measure, type DotParams } from './model';
import { getScenario, scenarios } from './scenarios';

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

  it('keep every angle and length inside the slider ranges', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        for (const angle of [p.aAngle, p.bAngle]) {
          expect(angle).toBeGreaterThanOrEqual(ANGLE_RANGE.min);
          expect(angle).toBeLessThanOrEqual(ANGLE_RANGE.max);
        }
        for (const len of [p.aLen, p.bLen]) {
          expect(len).toBeGreaterThanOrEqual(LEN_RANGE.min);
          expect(len).toBeLessThanOrEqual(LEN_RANGE.max);
        }
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced numbers`, () => {
        const merged: DotParams = { ...s.params, ...prompt.apply };
        const m = measure(merged);
        const { dot, cos, proj, angle, relation } = prompt.expect;
        if (dot !== undefined) expect(m.dot).toBeCloseTo(dot, 3);
        if (cos !== undefined) expect(m.cos).toBeCloseTo(cos, 3);
        if (proj !== undefined) expect(m.proj).toBeCloseTo(proj, 3);
        if (angle !== undefined) expect(m.angle).toBeCloseTo(angle, 3);
        if (relation !== undefined) expect(m.relation).toBe(relation);
        // Every prompt announces at least one outcome.
        expect(Object.keys(prompt.expect).length).toBeGreaterThan(0);
      });
    });
  }

  describe('the dot product versus the cosine (hard scenario)', () => {
    const hard = getScenario('hard');
    const at = (index: number) => measure({ ...hard.params, ...hard.prompts[index].apply });
    const start = measure(hard.params);

    it('doubling the length of b doubles the dot product and leaves the cosine unchanged', () => {
      const doubled = at(0);
      expect(doubled.dot).toBeCloseTo(2 * start.dot, 9);
      expect(doubled.cos).toBeCloseTo(start.cos, 9);
    });

    it('a longer but less aligned b gets a higher dot product and a lower cosine', () => {
      const longer = at(1);
      expect(longer.dot).toBeGreaterThan(start.dot);
      expect(longer.cos).toBeLessThan(start.cos);
    });

    it('the contrast also holds against the state left by the previous prompt', () => {
      // A learner who runs the prompts in order compares prompt 2 with prompt 1, not with the start.
      const doubled = at(0);
      const longer = at(1);
      expect(longer.dot).toBeGreaterThan(doubled.dot);
      expect(longer.cos).toBeLessThan(doubled.cos);
    });

    it('a short but well aligned b gets a lower dot product and a higher cosine', () => {
      const shorter = at(2);
      expect(shorter.dot).toBeLessThan(start.dot);
      expect(shorter.cos).toBeGreaterThan(start.cos);
    });
  });

  describe('the projection does not depend on the length of a (medium scenario)', () => {
    const medium = getScenario('medium');
    it('shortening a keeps the projection and makes the dot product equal to it', () => {
      const before = measure(medium.params);
      const after = measure({ ...medium.params, ...medium.prompts[2].apply });
      expect(after.proj).toBeCloseTo(before.proj, 9);
      expect(after.dot).toBeCloseTo(after.proj, 9);
      expect(before.dot).toBeCloseTo(before.normA * before.proj, 9);
    });
  });
});
