import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { DIGITS_FILE, parseDigits } from './digits';
import { lowestEpoch } from './early';
import { COPIES_SHOWN, RANGES, getScenario, scenarios, type LabParams } from './scenarios';
import { augBadge, earlyResult, gallery } from './view';

const digits = parseDigits(JSON.parse(readFileSync(`public/${DIGITS_FILE}`, 'utf8')))!;
const merged = (scenarioIndex: number, promptIndex: number): LabParams => ({
  ...scenarios[scenarioIndex].params,
  ...scenarios[scenarioIndex].prompts[promptIndex].apply,
});
const show = (params: LabParams) => gallery(digits.pictures, digits.pictureLabels, params);
const r = (v: number, digits_: number) => Number(v.toFixed(digits_));

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('start with the gallery, then two early-stopping scenarios', () => {
    expect(scenarios.map((s) => s.view)).toEqual(['aug', 'early', 'early']);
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

  it('keep every slider value inside its range and on its grid', () => {
    const all = scenarios.flatMap((s, i) => [s.params, ...s.prompts.map((_, j) => merged(i, j))]);
    for (const params of all) {
      for (const key of Object.keys(RANGES) as (keyof typeof RANGES)[]) {
        const { min, max, step } = RANGES[key];
        const v = params[key];
        expect(v, key).toBeGreaterThanOrEqual(min);
        expect(v, key).toBeLessThanOrEqual(max);
        expect(Math.abs((v - min) / step - Math.round((v - min) / step)), `${key}=${v}`).toBeLessThan(1e-9);
      }
      expect(params.picture).toBeGreaterThanOrEqual(0);
      expect(params.picture).toBeLessThan(100);
    }
  });

  it('every prompt ends in the outcome it announces', () => {
    scenarios.forEach((s, i) => {
      s.prompts.forEach((prompt, j) => {
        const params = merged(i, j);
        const where = `${s.id} prompt ${j + 1}`;
        if (prompt.expect.view === 'aug') {
          const { tally } = show(params);
          expect(tally.same + tally.swap + tally.lost, where).toBe(COPIES_SHOWN);
          expect({ kept: tally.same, swapped: tally.swap, lost: tally.lost }, where).toEqual({
            kept: prompt.expect.kept,
            swapped: prompt.expect.swapped,
            lost: prompt.expect.lost,
          });
          expect(augBadge(tally), `${where} badge`).toBe(prompt.expect.badge);
        } else {
          const { tracking } = earlyResult(s.data, params);
          expect({ best: tracking.bestEpoch, stop: tracking.stopEpoch, stopped: tracking.stopped }, where).toEqual({
            best: prompt.expect.best,
            stop: prompt.expect.stop,
            stopped: prompt.expect.stopped,
          });
        }
      });
    });
  });

  describe('easy: the gallery', () => {
    it('opens on a 6 with gentle settings: every copy keeps the label', () => {
      const g = show(scenarios[0].params);
      expect(g.digit).toBe(6);
      expect(g.tally).toEqual({ same: 12, swap: 0, lost: 0 });
    });

    it('prompt 1: upside down turns the 8 turned copies of the 6 into 9s, and those are exactly the turned ones', () => {
      const g = show(merged(0, 0));
      expect(g.copies.filter((c) => c.verdict.kind === 'swap').every((c) => c.transform.turned)).toBe(true);
      expect(g.copies.filter((c) => c.verdict.kind === 'swap').map((c) => (c.verdict.kind === 'swap' ? c.verdict.digit : -1))).toEqual(Array(8).fill(9));
    });

    it('prompt 2 and 3: the mirror kills the 2 and spares the 8; the lost copies are exactly the mirrored ones', () => {
      const two = show(merged(0, 1));
      expect(two.digit).toBe(2);
      expect(two.copies.filter((c) => c.verdict.kind === 'lost').every((c) => c.transform.flipped)).toBe(true);
      expect(two.copies.filter((c) => c.transform.flipped).length).toBe(5);
      const eight = show(merged(0, 2));
      expect(eight.digit).toBe(8);
      expect(eight.copies.filter((c) => c.transform.flipped).length).toBeGreaterThan(0);
    });

    it('prompt 4: a 14 px cutout erases more than 30% of the ink in the 5 lost copies and in no other', () => {
      const g = show(merged(0, 3));
      expect(g.digit).toBe(7);
      for (const c of g.copies) expect(c.inkKept < 0.7).toBe(c.verdict.kind === 'lost');
    });
  });

  describe('medium: when to stop', () => {
    const medium = scenarios[1];
    it('the default run has a clear U: minimum 0.1075 at epoch 116, 0.2451 at epoch 500, stop at 136', () => {
      const { run, tracking } = earlyResult(medium.data, medium.params);
      expect(tracking).toMatchObject({ bestEpoch: 116, stopEpoch: 136, stopped: true });
      expect(lowestEpoch(run.valLoss)).toBe(116);
      expect(r(run.valLoss[116], 4)).toBe(0.1075);
      expect(r(run.valLoss[500], 4)).toBe(0.2451);
      expect(run.trainLoss[500]).toBeLessThan(run.trainLoss[116]);
    });

    it('prompt 1: patience 5 stops at 121 and restores the same epoch 116 as patience 20', () => {
      const a = earlyResult(medium.data, medium.params).tracking;
      const b = earlyResult(medium.data, merged(1, 0)).tracking;
      expect(b.bestEpoch).toBe(a.bestEpoch);
      expect(b.stopEpoch).toBe(a.stopEpoch - 15);
    });

    it('prompt 2: eta 0.6 halves the best epoch (116 to 58) and leaves the minimum value unchanged', () => {
      const a = earlyResult(medium.data, medium.params);
      const b = earlyResult(medium.data, merged(1, 1));
      expect(b.tracking.bestEpoch).toBe(a.tracking.bestEpoch / 2);
      expect(r(b.run.valLoss[58], 4)).toBe(0.1074);
    });

    it('prompt 3: min_delta 0.002 gives epoch 96, loss 0.1090 instead of 0.1075, 20 epochs earlier', () => {
      const a = earlyResult(medium.data, medium.params);
      const b = earlyResult(medium.data, merged(1, 2));
      expect(r(b.run.valLoss[96], 4)).toBe(0.109);
      expect(b.tracking.stopEpoch).toBe(a.tracking.stopEpoch - 20);
      expect(r(b.run.valLoss[96] - a.run.valLoss[116], 4)).toBe(0.0015);
    });
  });

  describe('hard: few data points', () => {
    const hard = scenarios[2];
    it('starts with patience 3 and stops on the bump at epoch 7, restoring epoch 4 (0.2484), while the true minimum is at epoch 68 (0.1703)', () => {
      const { run, tracking } = earlyResult(hard.data, hard.params);
      expect(tracking).toMatchObject({ bestEpoch: 4, stopEpoch: 7, stopped: true });
      expect(r(run.valLoss[4], 4)).toBe(0.2484);
      expect(lowestEpoch(run.valLoss)).toBe(68);
      expect(r(run.valLoss[68], 4)).toBe(0.1703);
      // the bump: the validation loss goes up between epoch 5 and epoch 10
      expect(run.valLoss[10]).toBeGreaterThan(run.valLoss[5]);
    });

    it('prompt 2: strong jitter lowers the minimum by 22% and the best epoch is the last one', () => {
      const without = earlyResult(hard.data, merged(2, 0)).run;
      const withJitter = earlyResult(hard.data, merged(2, 1)).run;
      expect(r(withJitter.valLoss[500], 4)).toBe(0.1325);
      expect(r(1 - withJitter.valLoss[500] / without.valLoss[68], 2)).toBe(0.22);
      expect(lowestEpoch(withJitter.valLoss)).toBe(500);
    });

    it('prompt 3: mild jitter keeps the tail flat: 0.1439 at epoch 500 against 0.2908 without jitter', () => {
      const without = earlyResult(hard.data, merged(2, 0)).run;
      const mild = earlyResult(hard.data, merged(2, 2)).run;
      expect(r(mild.valLoss[63], 4)).toBe(0.1437);
      expect(r(mild.valLoss[500], 4)).toBe(0.1439);
      expect(r(without.valLoss[500], 4)).toBe(0.2908);
    });
  });
});
