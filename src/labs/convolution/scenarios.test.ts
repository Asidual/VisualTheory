import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import {
  FLAT_INPUT,
  FLAT_OUTPUT,
  OUT_SIZE,
  correlate2d,
  makeImage,
  mse,
  outputAt,
  regionStd,
  type Matrix,
} from './model';
import { KERNEL_LIMIT, getScenario, scenarios, type Claim, type ConvParams } from './scenarios';

/** Whether the promise of a guided prompt holds for the parameters it produces. */
function holds(params: ConvParams, claim: Claim): boolean {
  const image = makeImage(params.image);
  const output = correlate2d(image, params.kernel, params.flip);
  const target: Matrix | null = params.target ? correlate2d(image, params.target) : null;
  switch (claim.kind) {
    case 'value':
      return Math.abs(outputAt(image, params.kernel, params.at[0], params.at[1], params.flip) - claim.value) < 1e-9;
    case 'identity':
      return output.every((row, i) => row.every((v, j) => Math.abs(v - image[i + 1][j + 1]) < 1e-12));
    case 'noise-ratio': {
      const ratio = regionStd(output, FLAT_OUTPUT) / regionStd(image, FLAT_INPUT);
      return (claim.min === undefined || ratio > claim.min) && (claim.max === undefined || ratio < claim.max);
    }
    case 'error': {
      if (!target) return false;
      const error = mse(output, target);
      const energy = mse(target, target.map((row) => row.map(() => 0)));
      return (
        (claim.min === undefined || error > claim.min) &&
        (claim.max === undefined || error < claim.max) &&
        (claim.energyTimes === undefined || Math.abs(error - claim.energyTimes * energy) < 1e-9)
      );
    }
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

  it('only the hard scenario has a hidden target, and it is not reached from the start', () => {
    expect(getScenario('easy').params.target).toBeNull();
    expect(getScenario('medium').params.target).toBeNull();
    const hard = getScenario('hard').params;
    expect(hard.target).not.toBeNull();
    const image = makeImage(hard.image);
    expect(mse(correlate2d(image, hard.kernel, hard.flip), correlate2d(image, hard.target!))).toBeGreaterThan(0.5);
  });

  it('keep every kernel weight inside the editor range and every window inside the output', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.kernel).toHaveLength(9);
        for (const w of [...p.kernel, ...(p.target ?? [])]) expect(Math.abs(w)).toBeLessThanOrEqual(KERNEL_LIMIT);
        expect(p.at[0]).toBeGreaterThanOrEqual(0);
        expect(p.at[0]).toBeLessThan(OUT_SIZE);
        expect(p.at[1]).toBeGreaterThanOrEqual(0);
        expect(p.at[1]).toBeLessThan(OUT_SIZE);
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced result`, () => {
        expect(holds({ ...s.params, ...prompt.apply }, prompt.expect)).toBe(true);
      });
    });
  }

  it('the numbers quoted in the explanations match the model', () => {
    const noisy = makeImage('noisy');
    const std = regionStd(noisy, FLAT_INPUT);
    expect(std).toBeGreaterThan(0.1);
    expect(std).toBeLessThan(0.12); // "about 0.11"
    const after = (kernel: ConvParams['kernel']) => regionStd(correlate2d(noisy, kernel), FLAT_OUTPUT);
    const medium = getScenario('medium');
    const box = medium.prompts[0].apply.kernel!;
    const sharpen = medium.prompts[2].apply.kernel!;
    expect(after(box)).toBeGreaterThan(0.03); // "about 0.04"
    expect(after(box)).toBeLessThan(0.05);
    expect(after(sharpen)).toBeGreaterThan(0.5); // "more than 0.5"

    const hard = getScenario('hard');
    const shapes = makeImage('shapes');
    const target = correlate2d(shapes, hard.params.target!);
    expect(mse(correlate2d(shapes, hard.params.kernel), target)).toBeCloseTo(0.87, 2); // "about 0.87"
    expect(mse(correlate2d(shapes, hard.prompts[0].apply.kernel!), target)).toBeCloseTo(0.44, 2); // "about 0.44"
  });
});
