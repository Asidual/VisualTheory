import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { GAUSS_1D, GanTrainer, classifyRegime, modeCounts, recentGradG } from './model';
import {
  HEAD_START_RANGE,
  K_RANGE,
  LR_D_RANGE,
  LR_G_RANGE,
  SEED_RANGE,
  getScenario,
  scenarios,
  settingsOf,
  type GanParams,
  type GanScenario,
} from './scenarios';

/** A trainer run headless, exactly as the lab runs it after “Try it”. */
function runPrompt(scenario: GanScenario, promptIndex: number | null, steps: number): GanTrainer {
  const params: GanParams = { ...scenario.params, ...(promptIndex === null ? {} : scenario.prompts[promptIndex].apply) };
  const trainer = new GanTrainer(settingsOf(scenario.dataset, params));
  trainer.run(steps);
  return trainer;
}

const easy = getScenario('easy');
const medium = getScenario('medium');
const hard = getScenario('hard');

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
      for (const params of [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))]) {
        expect(params.lrG).toBeGreaterThanOrEqual(LR_G_RANGE.min);
        expect(params.lrG).toBeLessThanOrEqual(LR_G_RANGE.max);
        expect(params.lrD).toBeGreaterThanOrEqual(LR_D_RANGE.min);
        expect(params.lrD).toBeLessThanOrEqual(LR_D_RANGE.max);
        expect(params.kD).toBeGreaterThanOrEqual(K_RANGE.min);
        expect(params.kD).toBeLessThanOrEqual(K_RANGE.max);
        expect(params.seed).toBeGreaterThanOrEqual(SEED_RANGE.min);
        expect(params.seed).toBeLessThanOrEqual(SEED_RANGE.max);
        expect(params.headStart % HEAD_START_RANGE.step).toBe(0);
        expect(params.headStart).toBeLessThanOrEqual(HEAD_START_RANGE.max);
      }
    }
  });

  it('are 1D, 2D, 1D', () => {
    expect(scenarios.map((s) => s.dataset)).toEqual(['gauss1d', 'ring8', 'gauss1d']);
  });

  // The regime announced by every prompt, checked by running the very same training headless.
  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} ends in the announced regime (${prompt.expect.regime}) at step ${prompt.expect.step}`, () => {
        const trainer = runPrompt(s, index, prompt.expect.step);
        expect(classifyRegime(trainer)).toBe(prompt.expect.regime);
        expect(prompt.expect.step).toBeLessThanOrEqual(prompt.steps ?? s.steps);
        // a run that goes on after the announced step could end in a different picture
        if (prompt.steps !== undefined) expect(prompt.steps).toBe(prompt.expect.step);
      });
    });
  }
});

describe('easy: the claims of the guided examples', () => {
  it('prompt 1: the position first, the spread later, and D = 0.50 on both', () => {
    const t = new GanTrainer(settingsOf(easy.dataset, easy.params));
    t.run(300);
    const early = t.metrics();
    expect(early.genMean).toBeCloseTo(2.87, 1);
    expect(early.genStd).toBeCloseTo(0.11, 1);
    t.run(1200);
    const late = t.metrics();
    expect(late.genMean).toBeCloseTo(2.96, 1);
    expect(late.genStd).toBeCloseTo(0.57, 1);
    expect(late.dReal.toFixed(2)).toBe('0.50');
    expect(late.dFake.toFixed(2)).toBe('0.50');
  });

  it('prompt 2: a ten times faster discriminator has learned the spread at step 100', () => {
    const t = new GanTrainer(settingsOf(easy.dataset, { ...easy.params, ...easy.prompts[1].apply }));
    t.run(100);
    const m = t.metrics();
    expect(m.genMean).toBeCloseTo(2.93, 1);
    expect(m.genStd).toBeCloseTo(0.62, 1);
    expect(m.js.toFixed(2)).toBe('0.03');
    // with the default ηD the divergence is still large at steps 300 and 500
    const slow = new GanTrainer(settingsOf(easy.dataset, easy.params));
    slow.run(300);
    expect(slow.metrics().js.toFixed(2)).toBe('0.36');
    slow.run(200);
    expect(slow.metrics().js.toFixed(2)).toBe('0.10');
  });

  it('prompt 3: a ten times slower discriminator leaves a spike, yet D = 0.50 on both', () => {
    const t = new GanTrainer(settingsOf(easy.dataset, { ...easy.params, ...easy.prompts[2].apply }));
    t.run(1500);
    const m = t.metrics();
    expect(m.genStd).toBeCloseTo(0.11, 1);
    expect(m.js.toFixed(2)).toBe('0.28');
    expect(m.dReal.toFixed(2)).toBe('0.50');
    expect(m.dFake.toFixed(2)).toBe('0.50');
  });
});

describe('medium: the claims of the guided examples', () => {
  it('prompt 1: two opposite modes hold 82% of the points, the others less than 2% each, and the count jumps', () => {
    const t = new GanTrainer(settingsOf(medium.dataset, medium.params));
    const covered: number[] = [];
    for (let i = 0; i < 80; i++) {
      t.run(25);
      covered.push(t.snapshots[t.snapshots.length - 1].modes);
    }
    expect(covered[covered.length - 1]).toBe(2);
    expect(new Set(covered).size).toBeGreaterThanOrEqual(4);
    expect(Math.max(...covered) - Math.min(...covered)).toBeGreaterThanOrEqual(3);
    const counts = modeCounts(t.generated());
    const shares = counts.map((c) => c / 400);
    const top = [...shares].sort((a, b) => b - a);
    expect(top[0] + top[1]).toBeCloseTo(0.82, 2);
    expect(top[0]).toBeCloseTo(0.44, 2);
    expect(top[1]).toBeCloseTo(0.38, 2);
    expect(top[2]).toBeLessThan(0.02);
    const first = shares.indexOf(top[0]);
    const second = shares.indexOf(top[1]);
    expect(Math.abs(first - second)).toBe(4);
  });

  it('prompt 2: with ηG = ηD all 8 modes hold between 3% and 11% of the points at step 2000, and only 3 at step 1500', () => {
    const t = new GanTrainer(settingsOf(medium.dataset, { ...medium.params, ...medium.prompts[1].apply }));
    t.run(1500);
    expect(t.metrics().modes).toBe(3);
    t.run(500);
    const shares = modeCounts(t.generated()).map((c) => c / 400);
    expect(Math.min(...shares)).toBeGreaterThan(0.03);
    expect(Math.min(...shares)).toBeLessThan(0.035);
    expect(Math.max(...shares)).toBeGreaterThan(0.105);
    expect(Math.max(...shares)).toBeLessThan(0.115);
  });

  it('prompt 3: seed 5 also collapses onto two modes, but not the same two', () => {
    const base = runPrompt(medium, null, 2000);
    const other = runPrompt(medium, 2, 2000);
    const pair = (t: GanTrainer) => {
      const shares = modeCounts(t.generated()).map((c) => c / 400);
      return shares.map((v, i) => [v, i] as const).filter(([v]) => v >= 0.02).map(([, i]) => i);
    };
    expect(pair(base)).toHaveLength(2);
    expect(pair(other)).toHaveLength(2);
    expect(pair(base)).not.toEqual(pair(other));
  });
});

describe('hard: the claims of the guided examples', () => {
  it('prompt 1: the saturating loss leaves G stuck near 0 for 2000 steps with a gradient of about 10⁻³', () => {
    const t = new GanTrainer(settingsOf(hard.dataset, hard.params));
    const start = t.metrics();
    expect(start.dReal).toBeGreaterThan(0.999);
    expect(start.dFake).toBeLessThan(1e-3);
    t.run(2000);
    const m = t.metrics();
    expect(Math.abs(m.genMean)).toBeLessThan(0.04);
    expect(m.genMean).toBeCloseTo(0.03, 1);
    expect(m.dReal.toFixed(2)).toBe('1.00');
    expect(m.dFake).toBeLessThan(1e-3);
    const grad = recentGradG(t);
    expect(grad).toBeGreaterThan(5e-4);
    expect(grad).toBeLessThan(5e-3);
    expect(GAUSS_1D.mean - m.genMean).toBeGreaterThan(2.9);
  });

  it('prompt 2: the non-saturating loss from the same state has a gradient 4000 times larger and reaches the data in 50 steps', () => {
    const sat = new GanTrainer(settingsOf(hard.dataset, hard.params));
    const non = new GanTrainer(settingsOf(hard.dataset, { ...hard.params, ...hard.prompts[1].apply }));
    const g1 = sat.train().gradG;
    const g2 = non.train().gradG;
    expect(g1).toBeCloseTo(0.0019, 4);
    expect(g2).toBeCloseTo(8.7, 1);
    expect(g2 / g1).toBeGreaterThan(4000);
    non.run(49);
    expect(non.metrics().genMean).toBeCloseTo(3.03, 1);
  });

  it('prompt 3: without the head start the saturating loss works', () => {
    const t = new GanTrainer(settingsOf(hard.dataset, { ...hard.params, ...hard.prompts[2].apply }));
    t.run(100);
    expect(t.metrics().genMean).toBeCloseTo(2.99, 1);
    t.run(1900);
    const m = t.metrics();
    expect(m.genMean).toBeCloseTo(3.02, 1);
    expect(m.genStd).toBeCloseTo(0.58, 1);
  });

  it('prompt 4: the mean of the generated points swings between 1.7 and 4.3 from step 800 to step 1500', () => {
    const t = new GanTrainer(settingsOf(hard.dataset, { ...hard.params, ...hard.prompts[3].apply }));
    t.run(1500);
    const means = t.snapshots.filter((s) => s.step >= 800).map((s) => s.genMean);
    expect(Math.min(...means)).toBeCloseTo(1.72, 1);
    expect(Math.max(...means)).toBeCloseTo(4.3, 1);
    expect(means.length).toBeGreaterThan(20);
  });
});
