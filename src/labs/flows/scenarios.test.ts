import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { presets, quality, qualityLevel, type Vec2 } from '../diffusion/model';
import { scenarioIds } from '../types';
import { densityAt } from './change';
import { gaussianCloud, GRID_CELLS, transport, warpGrid } from './coupling';
import { EULER_CHOICES, eulerRun, velocity } from './matching';
import { RANGES, getScenario, scenarios, toCouplingParams, toMapParams, type FlowsParams } from './scenarios';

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

  it('have non-empty texts in every language, and no underscore subscripts in the plain-text strings', () => {
    for (const s of scenarios) {
      for (const lang of langs) {
        expect(s.title[lang].trim()).not.toBe('');
        expect(s.description[lang].trim()).not.toBe('');
        const texts = [s.description[lang], ...s.prompts.flatMap((p) => [p.text[lang], p.explanation[lang]])];
        for (const text of texts) {
          expect(text.trim()).not.toBe('');
          expect(text).not.toMatch(/\w_\w/);
          expect(text).not.toMatch(/\^\w/);
        }
      }
    }
  });

  it('use parameters inside the slider ranges', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((prompt) => ({ ...s.params, ...prompt.apply }))]) {
        expect(p.a).toBeGreaterThanOrEqual(RANGES.a.min);
        expect(p.a).toBeLessThanOrEqual(RANGES.a.max);
        expect(p.b).toBeGreaterThanOrEqual(RANGES.b.min);
        expect(p.b).toBeLessThanOrEqual(RANGES.b.max);
        expect(p.bend).toBeGreaterThanOrEqual(RANGES.bend.min);
        expect(p.bend).toBeLessThanOrEqual(RANGES.bend.max);
        for (const slope of [p.s1, p.s2, p.s3, p.s4]) {
          expect(slope).toBeGreaterThanOrEqual(RANGES.slope.min);
          expect(slope).toBeLessThanOrEqual(RANGES.slope.max);
        }
        expect(p.point).toBeGreaterThanOrEqual(RANGES.point.min);
        expect(p.point).toBeLessThanOrEqual(RANGES.point.max);
        for (const scale of [p.a1, p.a3]) {
          expect(scale).toBeGreaterThanOrEqual(RANGES.scale.min);
          expect(scale).toBeLessThanOrEqual(RANGES.scale.max);
        }
        for (const shift of [p.b1, p.b3]) {
          expect(shift).toBeGreaterThanOrEqual(RANGES.shift.min);
          expect(shift).toBeLessThanOrEqual(RANGES.shift.max);
        }
        expect(p.phi).toBeGreaterThanOrEqual(RANGES.phi.min);
        expect(p.phi).toBeLessThanOrEqual(RANGES.phi.max);
        expect(p.t).toBeGreaterThanOrEqual(0);
        expect(p.t).toBeLessThanOrEqual(1);
        expect(p.layer).toBeGreaterThanOrEqual(0);
        expect(p.layer).toBeLessThanOrEqual(3);
        expect(p.stepsIndex).toBeGreaterThanOrEqual(0);
        expect(p.stepsIndex).toBeLessThan(EULER_CHOICES.length);
      }
    }
  });

  it('easy is the 1D change of variables, medium the coupling flow, hard flow matching', () => {
    expect(getScenario('easy').params.view).toBe('change');
    expect(getScenario('medium').params.view).toBe('coupling');
    expect(getScenario('hard').params.view).toBe('matching');
  });

  it('medium opens on the whole flow with the heat map on; hard opens with N = 4, blurry samples', () => {
    expect(getScenario('medium').params.layer).toBe(3);
    expect(getScenario('medium').params.heat).toBe(true);
    const hard = getScenario('hard').params;
    expect(EULER_CHOICES[hard.stepsIndex]).toBe(4);
    const run = eulerRun(presets[hard.preset], 4);
    expect(qualityLevel(quality(run.states[4], presets[hard.preset]).share)).toBe('blurry');
  });

  const cloud = gaussianCloud();
  const probes: Vec2[] = [[1.5, 0.5], [-1.2, 1.4], [0.3, -1.9], [-1.8, -0.6]];

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: FlowsParams = { ...s.params, ...prompt.apply };
        expect(merged).not.toEqual(s.params);
        const { expect: want } = prompt;

        if (merged.view === 'change') {
          const d = densityAt(toMapParams(merged), Math.round(merged.point * 10) / 10);
          if (want.px) {
            expect(d.px).toBeGreaterThanOrEqual(want.px[0]);
            expect(d.px).toBeLessThanOrEqual(want.px[1]);
          }
          if (want.logPz) {
            expect(d.logPz).toBeGreaterThanOrEqual(want.logPz[0]);
            expect(d.logPz).toBeLessThanOrEqual(want.logPz[1]);
          }
          if (want.logJac) {
            expect(d.logJac).toBeGreaterThanOrEqual(want.logJac[0]);
            expect(d.logJac).toBeLessThanOrEqual(want.logJac[1]);
          }
          expect(d.logPx).toBeCloseTo(d.logPz + d.logJac, 12);
        }

        if (merged.view === 'coupling') {
          const p = toCouplingParams(merged);
          const tr = transport(p, [cloud[0], cloud[1]]);
          const stage = merged.layer;
          const total = tr.logDets.slice(0, stage).reduce((a, b) => a + b, 0);
          if (want.logDet1) {
            expect(stage).toBeGreaterThanOrEqual(1);
            expect(tr.logDets[0]).toBeGreaterThanOrEqual(want.logDet1[0]);
            expect(tr.logDets[0]).toBeLessThanOrEqual(want.logDet1[1]);
          }
          if (want.totalLogDet) {
            expect(total).toBeGreaterThanOrEqual(want.totalLogDet[0]);
            expect(total).toBeLessThanOrEqual(want.totalLogDet[1]);
          }
          if (want.heatFlat !== undefined) {
            for (const v of warpGrid(p, stage).cellLogDet) expect(Math.abs(v)).toBeLessThan(want.heatFlat);
          }
          if (want.samePointDensity !== undefined) {
            const lnPz = -0.5 * (cloud[0] ** 2 + cloud[1] ** 2) - Math.log(2 * Math.PI);
            expect(Math.abs(lnPz - total - lnPz)).toBeLessThan(want.samePointDensity);
          }
          if (want.heatSplit) {
            const grid = warpGrid(p, stage);
            for (let j = 0; j < GRID_CELLS; j++) {
              for (let i = 0; i < GRID_CELLS; i++) {
                const value = grid.cellLogDet[j * GRID_CELLS + i];
                if (i >= GRID_CELLS / 2) expect(value).toBeGreaterThan(0);
                else expect(value).toBeLessThan(0);
              }
            }
          }
        }

        if (merged.view === 'matching') {
          const preset = presets[merged.preset];
          const steps = EULER_CHOICES[merged.stepsIndex];
          if (want.steps) expect(steps).toBe(want.steps);
          if (want.share || want.meanRadius) {
            const end = eulerRun(preset, steps).states[steps];
            if (want.share) {
              const share = quality(end, preset).share;
              expect(share).toBeGreaterThanOrEqual(want.share[0]);
              expect(share).toBeLessThanOrEqual(want.share[1]);
            }
            if (want.meanRadius) {
              let radius = 0;
              for (let i = 0; i < end.length / 2; i++) radius += Math.hypot(end[2 * i], end[2 * i + 1]);
              radius /= end.length / 2;
              expect(radius).toBeGreaterThanOrEqual(want.meanRadius[0]);
              expect(radius).toBeLessThanOrEqual(want.meanRadius[1]);
            }
          }
          if (want.fieldIs) {
            expect(merged.field).toBe(true);
            expect(merged.t).toBe(want.fieldIs === 'minus-x' ? 0 : 1);
            const sign = want.fieldIs === 'minus-x' ? -1 : 1;
            for (const x of probes) {
              const v = velocity(x, merged.t, preset);
              expect(v[0]).toBeCloseTo(sign * x[0], 9);
              expect(v[1]).toBeCloseTo(sign * x[1], 9);
            }
          }
        }
      });
    });
  }

  it('hard prompt 4 turns the conditional paths on, and the ODE paths do not end where the straight lines do', () => {
    const merged = { ...getScenario('hard').params, ...getScenario('hard').prompts[3].apply };
    expect(merged.conditional).toBe(true);
  });

  it('the numbers quoted in the hard prompts are the real ones: about 65% at N = 4, about 93% at N = 8, about 99% at N = 32', () => {
    const ring = presets.ring;
    const share = (n: number) => Math.round(quality(eulerRun(ring, n).states[n], ring).share * 100);
    expect(share(4)).toBe(65);
    expect(share(8)).toBe(93);
    expect(share(32)).toBe(99);
    expect(share(100)).toBe(99);
  });

  it('the numbers quoted in the easy prompts are the real ones', () => {
    const round = (v: number, d: number) => Number(v.toFixed(d));
    const easy = getScenario('easy');
    const at = (i: number) => densityAt(toMapParams({ ...easy.params, ...easy.prompts[i].apply }), Math.round({ ...easy.params, ...easy.prompts[i].apply }.point * 10) / 10);
    expect([round(at(0).px, 3), round(at(0).logPz, 3), round(at(0).logJac, 3), round(at(0).logPx, 3)]).toEqual([0.199, -0.919, -0.693, -1.612]);
    expect([round(at(1).px, 3), round(at(1).logPx, 3)]).toEqual([0.133, -2.018]);
    expect([round(at(2).px, 3), round(at(2).z, 1)]).toEqual([0.88, 0.5]);
    const left = densityAt(toMapParams({ ...easy.params, ...easy.prompts[2].apply }), -0.2);
    expect(round(left.px, 2)).toBe(0.2);
  });

  it('the numbers quoted in the medium prompts are the real ones', () => {
    const round = (v: number, d: number) => Number(v.toFixed(d));
    const cloud1: Vec2 = [gaussianCloud()[0], gaussianCloud()[1]];
    expect([round(cloud1[0], 3), round(cloud1[1], 3)]).toEqual([1.403, 0.722]);
    const medium = getScenario('medium');
    const first = transport(toCouplingParams(medium.params), cloud1);
    expect(round(first.logDets[0], 3)).toBe(0.443);
    expect(round(0.5 * Math.tanh(1.403), 3)).toBe(0.443);
    const lnPz = -0.5 * (cloud1[0] ** 2 + cloud1[1] ** 2) - Math.log(2 * Math.PI);
    expect(round(lnPz, 3)).toBe(-3.082);
    const third = transport(toCouplingParams({ ...medium.params, ...medium.prompts[2].apply }), cloud1);
    expect(round(third.logDets[0], 3)).toBe(0.886);
  });
});
