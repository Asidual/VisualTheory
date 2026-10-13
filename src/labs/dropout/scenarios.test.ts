import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { diagnose, getDataset, runFor, type Frame } from './model';
import { P_RANGE, getScenario, scenarios, type DropoutParams } from './scenarios';

const floor = getDataset().noiseFloor;
const final = (p: number, scaled: boolean): Frame => runFor(p, scaled).frames.at(-1)!;
const gap = (f: Frame) => f.valLoss - f.trainLoss;
const merged = (scenarioIndex: number, promptIndex: number): DropoutParams => ({
  ...scenarios[scenarioIndex].params,
  ...scenarios[scenarioIndex].prompts[promptIndex].apply,
});

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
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

  it('keep every p on the slider grid', () => {
    for (const s of scenarios) {
      for (const params of [s.params, ...s.prompts.map((_, i) => merged(scenarios.indexOf(s), i))]) {
        expect(params.p).toBeGreaterThanOrEqual(P_RANGE.min);
        expect(params.p).toBeLessThanOrEqual(P_RANGE.max);
        expect(Math.abs(params.p / P_RANGE.step - Math.round(params.p / P_RANGE.step))).toBeLessThan(1e-9);
      }
    }
  });

  it('every prompt ends in the verdict it announces', () => {
    scenarios.forEach((s, i) => {
      s.prompts.forEach((prompt, j) => {
        const { p, scaled } = merged(i, j);
        expect(diagnose(final(p, scaled), floor), `${s.id} prompt ${j + 1}`).toBe(prompt.expect.verdict);
      });
    });
  });

  describe('easy: p = 0 overfits, p = 0.5 closes the gap', () => {
    it('starts at p = 0 with a tiny training loss and a validation loss far above the noise', () => {
      expect(diagnose(final(0, true), floor)).toBe('overfit');
      expect(final(0, true).trainLoss).toBeLessThan(0.01);
      expect(final(0, true).valLoss).toBeGreaterThan(4 * floor);
    });

    it('prompt 1 (p = 0.5): the gap shrinks by more than 4x and validation loss halves', () => {
      const off = final(0, true);
      const on = final(0.5, true);
      expect(gap(on)).toBeLessThan(gap(off) / 4);
      expect(on.valLoss).toBeLessThan(off.valLoss / 2);
      expect(on.trainLoss).toBeGreaterThan(off.trainLoss);
    });

    it('prompt 2 (p = 0.1): light dropout already halves the validation loss', () => {
      expect(final(0.1, true).valLoss).toBeLessThan(final(0, true).valLoss / 2);
    });
  });

  describe('medium: forgetting 1/(1 - p) biases inference', () => {
    it('starts with the scaling on and a good fit', () => {
      expect(diagnose(final(0.5, true), floor)).toBe('good');
    });

    it('prompt 1: the loss at inference is >5x the loss Adam minimized, and >5x the validation loss with scaling', () => {
      const bad = final(0.5, false);
      expect(bad.trainLoss).toBeGreaterThan(5 * bad.trainModeLoss);
      expect(bad.valLoss).toBeGreaterThan(5 * final(0.5, true).valLoss);
    });

    it('prompt 2 (p = 0.2): the damage is much smaller, but still above the scaled run', () => {
      const small = final(0.2, false);
      expect(small.valLoss).toBeLessThan(final(0.5, false).valLoss / 3);
      expect(small.valLoss).toBeGreaterThan(1.3 * final(0.2, true).valLoss);
    });

    it('prompt 3 (p = 0.8): the validation loss is above 10', () => {
      expect(final(0.8, false).valLoss).toBeGreaterThan(10);
    });

    it('the damage grows with p', () => {
      const losses = [0.1, 0.3, 0.5, 0.8].map((p) => final(p, false).valLoss);
      expect(losses).toEqual([...losses].sort((a, b) => a - b));
    });
  });

  describe('hard: p too high underfits', () => {
    it('starts at p = 0.8 with a training loss far above the noise', () => {
      expect(diagnose(final(0.8, true), floor)).toBe('underfit');
      expect(final(0.8, true).trainLoss).toBeGreaterThan(2 * floor);
    });

    it('prompt 1 (p = 0.5): training and validation loss both drop by more than 2x', () => {
      expect(final(0.5, true).trainLoss).toBeLessThan(final(0.8, true).trainLoss / 2);
      expect(final(0.5, true).valLoss).toBeLessThan(final(0.8, true).valLoss / 2);
    });

    it('prompt 2 (p = 0.65): the training loss is already above 1.5 sigma^2 while the gap stays small', () => {
      const f = final(0.65, true);
      expect(f.trainLoss).toBeGreaterThan(1.5 * floor);
      expect(gap(f)).toBeLessThan(gap(final(0, true)) / 4);
    });
  });
});
