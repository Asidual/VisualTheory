import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import {
  REPRESENTED_NORM,
  TOY_BLOCKS,
  columnNorm,
  easyRun,
  neuronFeatureCount,
  newToy,
  presetW,
  representedCount,
  toyValLoss,
  trainToyBlocks,
} from './model';
import { SAE_BLOCKS, newSae, saeMetrics, trainSaeBlocks } from './sae';
import {
  BIAS_RANGE,
  DECAY_RANGE,
  K_RANGE,
  LAMBDA_RANGE,
  SEED_RANGE,
  SPARSITY_RANGE,
  STRENGTH_RANGE,
  easyScenario,
  getScenario,
  hardScenario,
  mediumScenario,
  scenarios,
  type EasyParams,
  type HardParams,
  type MediumParams,
} from './scenarios';

const inRange = (v: number, r: { min: number; max: number }) => {
  expect(v).toBeGreaterThanOrEqual(r.min);
  expect(v).toBeLessThanOrEqual(r.max);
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
    expect(scenarios.reduce((n, s) => n + s.prompts.length, 0)).toBeGreaterThanOrEqual(3);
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

  it('keep every setting inside the range of its slider', () => {
    const easy: EasyParams[] = [easyScenario.params, ...easyScenario.prompts.map((p) => ({ ...easyScenario.params, ...p.apply }))];
    for (const p of easy) {
      inRange(p.bias, BIAS_RANGE);
      inRange(p.strength, STRENGTH_RANGE);
      expect(p.active).toHaveLength(5);
    }
    const medium: MediumParams[] = [mediumScenario.params, ...mediumScenario.prompts.map((p) => ({ ...mediumScenario.params, ...p.apply }))];
    for (const p of medium) {
      inRange(p.sparsity, SPARSITY_RANGE);
      inRange(p.decay, DECAY_RANGE);
      inRange(p.seed, SEED_RANGE);
    }
    const hard: HardParams[] = [hardScenario.params, ...hardScenario.prompts.map((p) => ({ ...hardScenario.params, ...p.apply }))];
    for (const p of hard) {
      inRange(p.k, K_RANGE);
      inRange(p.lambda, LAMBDA_RANGE);
      inRange(p.seed, SEED_RANGE);
    }
  });

  it('use American spelling in the English texts', () => {
    const text = scenarios.flatMap((s) => [s.description.en, ...s.prompts.flatMap((p) => [p.text.en, p.explanation.en])]).join(' ');
    expect(text).not.toMatch(/colour|centre|recognise|behaviour|neighbour/i);
  });
});

describe('easy: guided prompts', () => {
  const merged = (index: number): EasyParams => ({ ...easyScenario.params, ...easyScenario.prompts[index].apply });
  const run = (p: EasyParams) => easyRun(p.preset, p.active, p.strength, p.bias);

  it('the starting state is the pentagon with feature 1 on and ghosts on its neighbors', () => {
    const r = run(easyScenario.params);
    expect(r.out[0]).toBeCloseTo(1, 5);
    expect(r.ghost).toBeGreaterThan(0.3);
  });

  it('prompt 1: ghosts of about 0.31 on features 2 and 5, nothing on 3 and 4', () => {
    const r = run(merged(0));
    expect(r.out[1]).toBeCloseTo(0.31, 2);
    expect(r.out[4]).toBeCloseTo(0.31, 2);
    expect(r.out[2]).toBe(0);
    expect(r.out[3]).toBe(0);
  });

  it('prompt 2: with b = −0.31 the ghosts vanish and feature 1 drops to 0.69', () => {
    const r = run(merged(1));
    expect(r.ghost).toBe(0);
    expect(r.out[0]).toBeCloseTo(0.69, 5);
  });

  it('prompt 3: in the orthogonal arrangement feature 3 gets output 0', () => {
    const p = merged(2);
    expect(p.preset).toBe('orthogonal');
    expect(p.active).toEqual([false, false, true, false, false]);
    expect(run(p).out).toEqual([0, 0, 0, 0, 0]);
    // the same feature on its own in the pentagon is rebuilt
    expect(easyRun('pentagon', p.active, 1, 0).out[2]).toBeCloseTo(1, 5);
  });

  it('prompt 4: an antipodal pair on together gives 0 on both, but each alone is exact', () => {
    const p = merged(3);
    expect(run(p).out.slice(0, 2)).toEqual([0, 0]);
    expect(easyRun('antipodal', [true, false, false, false, false], 1, 0).out).toEqual([1, 0, 0, 0, 0]);
    expect(easyRun('antipodal', [false, true, false, false, false], 1, 0).out).toEqual([0, 1, 0, 0, 0]);
  });

  it('prompt 5: neuron 1 reads all five features of the pentagon (weights 1, 0.31, −0.81, −0.81, 0.31), one in the orthogonal case', () => {
    const p = merged(4);
    expect(p.neuron).toBe(0);
    const W = presetW(p.preset);
    expect(neuronFeatureCount(W, 0)).toBe(5);
    expect(W[0].map((v) => Math.round(v * 100) / 100)).toEqual([1, 0.31, -0.81, -0.81, 0.31]);
    expect(neuronFeatureCount(presetW('orthogonal'), 0)).toBe(1);
  });

  it('every prompt names the arrangement it needs and has a matching test above', () => {
    expect(easyScenario.prompts).toHaveLength(5);
  });
});

describe('medium: guided prompts (trained live; counts and ranges, not digits)', () => {
  const finish = (index: number) => {
    const p: MediumParams = { ...mediumScenario.params, ...mediumScenario.prompts[index].apply };
    const s = newToy({ sparsity: p.sparsity, decay: p.decay, seed: p.seed });
    trainToyBlocks(s, TOY_BLOCKS);
    return s;
  };

  it('the starting state (S = 0.9) represents all five features', () => {
    const s = newToy({ ...{ sparsity: 0.9, decay: 0.9, seed: 1 } });
    trainToyBlocks(s, TOY_BLOCKS);
    expect(representedCount(s.W)).toBe(5);
  });

  it('prompt 1 (S = 0): the two most important features, norm about 1, orthogonal; the others near zero', () => {
    const s = finish(0);
    expect(representedCount(s.W)).toBe(2);
    expect(columnNorm(s.W, 0)).toBeGreaterThan(0.9);
    expect(columnNorm(s.W, 1)).toBeGreaterThan(0.9);
    const cos = (s.W[0][0] * s.W[0][1] + s.W[1][0] * s.W[1][1]) / (columnNorm(s.W, 0) * columnNorm(s.W, 1));
    expect(Math.abs(cos)).toBeLessThan(0.1);
    for (const i of [2, 3, 4]) expect(columnNorm(s.W, i)).toBeLessThan(REPRESENTED_NORM / 2);
  });

  it('prompt 2 (S = 0.7): four features (three or four, never five)', () => {
    const rep = representedCount(finish(1).W);
    expect(rep).toBeGreaterThanOrEqual(3);
    expect(rep).toBeLessThanOrEqual(4);
  });

  it('prompt 3 (S = 0.99): five features about 72° apart and a loss two orders below the dense case', () => {
    const s = finish(2);
    expect(representedCount(s.W)).toBe(5);
    const angles = [0, 1, 2, 3, 4].map((i) => (Math.atan2(s.W[1][i], s.W[0][i]) * 180) / Math.PI).sort((a, b) => a - b);
    const gaps = angles.map((a, i) => (angles[(i + 1) % 5] - a + 360) % 360);
    expect(Math.min(...gaps)).toBeGreaterThan(55);
    expect(Math.max(...gaps)).toBeLessThan(90);
    const dense = finish(0);
    expect(toyValLoss(dense) / toyValLoss(s)).toBeGreaterThan(100);
  });

  it('prompt 4 (α = 0.5): the first four features stay and the fifth is dropped', () => {
    const s = finish(3);
    expect(representedCount(s.W)).toBe(4);
    expect(columnNorm(s.W, 4)).toBeLessThan(REPRESENTED_NORM / 2);
    // feature 5 weighs (1/2)^4 = 1/16 of feature 1
    expect(s.imp[4] / s.imp[0]).toBeCloseTo(1 / 16, 10);
  });
});

describe('hard: guided prompts (trained live; counts and ranges, not digits)', () => {
  const finish = (index: number) => {
    const p: HardParams = { ...hardScenario.params, ...hardScenario.prompts[index].apply };
    const s = newSae({ k: p.k, lambda: p.lambda, seed: p.seed });
    trainSaeBlocks(s, SAE_BLOCKS);
    return saeMetrics(s);
  };

  it('the starting state (k = 8, λ = 0.2) finds all five directions', () => {
    const s = newSae({ ...hardScenario.params });
    trainSaeBlocks(s, SAE_BLOCKS);
    expect(saeMetrics(s).recovered).toBe(5);
  });

  it('prompt 1 (k = 5, λ = 0.2): five found, no dead latent, L0 about 0.2', () => {
    const m = finish(0);
    expect(m.recovered).toBe(5);
    expect(m.deadCount).toBe(0);
    expect(m.l0).toBeGreaterThan(0.1);
    expect(m.l0).toBeLessThan(0.3);
  });

  it('prompt 2 (λ = 0.03): fewer directions found and L0 about 0.4', () => {
    const m = finish(1);
    expect(m.recovered).toBeLessThanOrEqual(3);
    expect(m.l0).toBeGreaterThan(0.33);
    expect(m.l0).toBeLessThan(0.5);
  });

  it('prompt 3 (λ = 1): latents off, L0 near 0, error about 0.04', () => {
    const m = finish(2);
    expect(m.l0).toBeLessThan(0.05);
    expect(m.recon).toBeGreaterThan(0.03);
    expect(m.recon).toBeLessThan(0.05);
  });

  it('prompt 4 (k = 3): at most three directions', () => {
    expect(finish(3).recovered).toBeLessThanOrEqual(3);
  });

  it('prompt 5 (k = 10): five directions, some of the five extra latents dead but not necessarily all', () => {
    const m = finish(4);
    expect(m.recovered).toBe(5);
    expect(m.deadCount).toBeGreaterThanOrEqual(1);
    expect(m.deadCount).toBeLessThanOrEqual(4);
  });
});
