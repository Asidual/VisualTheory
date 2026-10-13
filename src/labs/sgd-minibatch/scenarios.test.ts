import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { STEPS, batchSizes, makeDataset, runTrio, startFor } from './model';
import { DATASET, LR_RANGE, getScenario, scenarios, type SgdParams } from './scenarios';

const ds = makeDataset(DATASET);
const start = startFor(ds);
const sizes = batchSizes(ds.n);
const trioFor = (p: SgdParams) => runTrio(ds, { lr: p.lr, batch: p.batch, shuffle: p.shuffle, start, steps: STEPS });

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

  it('keep every learning rate inside the slider range and every batch size on the slider', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.lr).toBeGreaterThanOrEqual(LR_RANGE.min);
        expect(p.lr).toBeLessThanOrEqual(LR_RANGE.max);
        expect(sizes).toContain(p.batch);
      }
    }
  });

  for (const s of scenarios) {
    it(`${s.id}: the base parameters give the announced outcomes for the three paths`, () => {
      const trio = trioFor(s.params);
      expect(trio.full.outcome).toBe(s.baseline.full);
      expect(trio.mini.outcome).toBe(s.baseline.mini);
      expect(trio.single.outcome).toBe(s.baseline.single);
    });

    it(`${s.id}: the base outcomes do not depend on a lucky choice of shuffle`, () => {
      for (const shuffle of [1, 2, 3, 4]) {
        const trio = trioFor({ ...s.params, shuffle });
        expect(trio.full.outcome, `full / shuffle ${shuffle}`).toBe(s.baseline.full);
        expect(trio.single.outcome, `B=1 / shuffle ${shuffle}`).toBe(s.baseline.single);
        expect(trio.mini.outcome, `mini / shuffle ${shuffle}`).toBe(s.baseline.mini);
      }
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: SgdParams = { ...s.params, ...prompt.apply };
        const trio = trioFor(merged);
        expect(trio.mini.outcome).toBe(prompt.expect.outcome);
        if (prompt.expect.sameAsFull) {
          const a = trio.mini.points[trio.mini.points.length - 1];
          const b = trio.full.points[trio.full.points.length - 1];
          expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-9);
        }
      });
    });
  }

  it('keep their promise for other shuffles too (except the prompts that pick the shuffle themselves)', () => {
    for (const s of scenarios) {
      for (const prompt of s.prompts) {
        if (prompt.apply.shuffle !== undefined) continue;
        for (const shuffle of [1, 2, 3, 4]) {
          const trio = trioFor({ ...s.params, ...prompt.apply, shuffle });
          expect(trio.mini.outcome, `${s.id} / shuffle ${shuffle}`).toBe(prompt.expect.outcome);
        }
      }
    }
  });
});
