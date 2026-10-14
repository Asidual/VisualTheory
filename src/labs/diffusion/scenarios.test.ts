import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import {
  HIGHLIGHTS,
  STEP_CHOICES,
  forwardNumbers,
  getSchedule,
  presets,
  quality,
  qualityLevel,
  runSampler,
  scoreAt,
  timestepAt,
  type Vec2,
} from './model';
import { T_RANGE, getScenario, scenarios, type DiffusionParams } from './scenarios';

/** Runs the reverse sampler for a parameter set and summarizes it the way the lab does. */
function reverseSummary(p: DiffusionParams) {
  const preset = presets[p.preset];
  const steps = STEP_CHOICES[p.stepsIndex];
  const run = runSampler({ preset, schedule: p.schedule, steps, sampler: p.sampler });
  const end = run.states[steps];
  const q = quality(end, preset);
  let meanRadius = 0;
  for (let i = 0; i < end.length / 2; i++) meanRadius += Math.hypot(end[2 * i], end[2 * i + 1]);
  meanRadius /= end.length / 2;
  let pathLength = 0;
  for (let h = 0; h < HIGHLIGHTS; h++) {
    for (let k = 0; k < steps; k++) {
      pathLength += Math.hypot(run.states[k + 1][2 * h] - run.states[k][2 * h], run.states[k + 1][2 * h + 1] - run.states[k][2 * h + 1]);
    }
  }
  return { steps, share: q.share, level: qualityLevel(q.share), meanRadius, pathLength };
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

  it('use valid parameters, and no underscore subscripts in the plain-text strings', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((prompt) => ({ ...s.params, ...prompt.apply }))]) {
        expect(p.stepsIndex).toBeGreaterThanOrEqual(0);
        expect(p.stepsIndex).toBeLessThan(STEP_CHOICES.length);
        expect(p.t).toBeGreaterThanOrEqual(T_RANGE.min);
        expect(p.t).toBeLessThanOrEqual(T_RANGE.max);
        expect(p.progress).toBeGreaterThanOrEqual(0);
        expect(p.progress).toBeLessThanOrEqual(1);
      }
      for (const lang of langs) {
        const texts = [s.description[lang], ...s.prompts.flatMap((p) => [p.text[lang], p.explanation[lang]])];
        for (const text of texts) expect(text).not.toMatch(/\w_\w/);
      }
    }
  });

  it('easy is the forward view, medium and hard the reverse view', () => {
    expect(getScenario('easy').params.view).toBe('forward');
    expect(getScenario('medium').params.view).toBe('reverse');
    expect(getScenario('hard').params.view).toBe('reverse');
  });

  it('medium starts from a good sampler and hard from a blurry one', () => {
    expect(reverseSummary(getScenario('medium').params).level).toBe('good');
    expect(reverseSummary(getScenario('hard').params).level).toBe('blurry');
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: DiffusionParams = { ...s.params, ...prompt.apply };
        expect(merged).not.toEqual(s.params);
        const { expect: want } = prompt;
        if (want.abar) {
          const abar = forwardNumbers(merged.schedule, merged.t).abar;
          expect(abar).toBeGreaterThanOrEqual(want.abar[0]);
          expect(abar).toBeLessThanOrEqual(want.abar[1]);
        }
        if (merged.view === 'reverse' && (want.level || want.share || want.calls || want.meanRadius || want.pathLength)) {
          const summary = reverseSummary(merged);
          if (want.level) expect(summary.level).toBe(want.level);
          if (want.calls) expect(summary.steps).toBe(want.calls);
          if (want.share) {
            expect(summary.share).toBeGreaterThanOrEqual(want.share[0]);
            expect(summary.share).toBeLessThanOrEqual(want.share[1]);
          }
          if (want.meanRadius) {
            expect(summary.meanRadius).toBeGreaterThanOrEqual(want.meanRadius[0]);
            expect(summary.meanRadius).toBeLessThanOrEqual(want.meanRadius[1]);
          }
          if (want.pathLength) {
            expect(summary.pathLength).toBeGreaterThanOrEqual(want.pathLength[0]);
            expect(summary.pathLength).toBeLessThanOrEqual(want.pathLength[1]);
          }
        }
        if (want.scoreTowardsCenter) {
          const steps = STEP_CHOICES[merged.stepsIndex];
          const t = timestepAt(Math.round(merged.progress * steps), steps);
          const probes: Vec2[] = [[1.5, 0.5], [-1.2, 1.4], [0.3, -1.9], [-1.8, -0.6]];
          for (const x of probes) {
            const score = scoreAt(x, t, getSchedule(merged.schedule), presets[merged.preset]);
            expect(score[0] * x[0] + score[1] * x[1]).toBeLessThan(0);
          }
          expect(merged.showScore).toBe(true);
        }
      });
    });
  }

  it('the DDPM paths of the highlighted points are far longer than the DDIM ones (medium prompt 1 quotes about 145 against about 2)', () => {
    const medium = getScenario('medium').params;
    const ddpm = reverseSummary({ ...medium, sampler: 'ddpm' }).pathLength;
    const ddim = reverseSummary({ ...medium, sampler: 'ddim' }).pathLength;
    expect(ddpm).toBeGreaterThan(120);
    expect(ddpm).toBeLessThan(170);
    expect(ddim).toBeGreaterThan(1.5);
    expect(ddim).toBeLessThan(3);
  });

  it('hard: the shares quoted in the prompts (10%, 59%, 67%, 88%, 98.7%) are the real ones', () => {
    const hard = getScenario('hard').params;
    const share = (changes: Partial<DiffusionParams>) => Math.round(reverseSummary({ ...hard, ...changes }).share * 1000) / 10;
    expect(share({ stepsIndex: 0 })).toBe(10);
    expect(Math.round(share({}))).toBe(59);
    expect(Math.round(share({ sampler: 'ddim' }))).toBe(67);
    expect(Math.round(share({ schedule: 'cosine' }))).toBe(88);
    expect(share({ stepsIndex: 3 })).toBe(98.7);
    expect(reverseSummary({ ...hard, stepsIndex: 7 }).share).toBeGreaterThan(0.98);
  });

  it('medium: the smiley prompt quotes 98.7%', () => {
    const medium = getScenario('medium').params;
    expect(Math.round(reverseSummary({ ...medium, preset: 'smiley', sampler: 'ddim' }).share * 1000) / 10).toBe(98.7);
  });
});
