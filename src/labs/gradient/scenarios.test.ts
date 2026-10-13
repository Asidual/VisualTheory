import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { angleToMinimum, directionalDerivative, norm, objectives, type Vec2 } from './model';
import { PHI_RANGE, getScenario, scenarios, type GradientParams } from './scenarios';

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('use the three planned functions: oval bowl, saddle, curved valley', () => {
    expect(scenarios.map((s) => s.params.objective)).toEqual(['ellipse', 'saddle', 'valley']);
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

  it('keep every point and direction inside the slider ranges', () => {
    for (const s of scenarios) {
      const obj = objectives[s.params.objective];
      for (const params of [s.params, ...s.prompts.map((p): GradientParams => ({ ...s.params, ...p.apply }))]) {
        expect(params.objective).toBe(s.params.objective);
        expect(params.x).toBeGreaterThanOrEqual(obj.domain.x[0]);
        expect(params.x).toBeLessThanOrEqual(obj.domain.x[1]);
        expect(params.y).toBeGreaterThanOrEqual(obj.domain.y[0]);
        expect(params.y).toBeLessThanOrEqual(obj.domain.y[1]);
        expect(params.phi).toBeGreaterThanOrEqual(PHI_RANGE.min);
        expect(params.phi).toBeLessThanOrEqual(PHI_RANGE.max);
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced values`, () => {
        const merged: GradientParams = { ...s.params, ...prompt.apply };
        const obj = objectives[merged.objective];
        const p: Vec2 = [merged.x, merged.y];
        const { expect: want } = prompt;
        expect(Object.keys(want).length).toBeGreaterThan(0);

        if (want.gradient) {
          const g = obj.grad(p);
          expect(g[0]).toBeCloseTo(want.gradient[0], 9);
          expect(g[1]).toBeCloseTo(want.gradient[1], 9);
        }
        if (want.norm !== undefined) expect(norm(obj.grad(p))).toBeCloseTo(want.norm, 9);
        if (want.directional !== undefined) expect(directionalDerivative(obj, p, merged.phi)).toBeCloseTo(want.directional, 9);
        if (want.angleToMin !== undefined) expect(angleToMinimum(obj, p) as number).toBeCloseTo(want.angleToMin, 2);
        if (want.descentAwayFromMin) expect(angleToMinimum(obj, p) as number).toBeGreaterThan(90);
        if (want.saddleCheck) {
          expect(obj.f(want.saddleCheck.up)).toBeGreaterThan(obj.f(p));
          expect(obj.f(want.saddleCheck.down)).toBeLessThan(obj.f(p));
        }
      });
    });
  }

  it('the numbers quoted in the explanations match the model', () => {
    // Easy: (1.5, 0.5) → f = 3, ∇f = (3, 3), ‖∇f‖ = 3√2 ≈ 4.24.
    const ellipse = objectives.ellipse;
    expect(ellipse.f([1.5, 0.5])).toBe(3);
    expect(norm(ellipse.grad([1.5, 0.5]))).toBeCloseTo(4.24, 2);
    // Medium: at (1, 1) the level curve f = 0 is the line y = x.
    expect(objectives.saddle.f([1, 1])).toBe(0);
    expect(objectives.saddle.f([2.5, 2.5])).toBe(0);
    // Hard: ‖∇f‖ ≈ 20.1 on the wall, 1 on the floor, ≈ 11.2 at (−1.5, 2.5).
    const valley = objectives.valley;
    expect(norm(valley.grad([0, 1]))).toBeCloseTo(20.1, 1);
    expect(norm(valley.grad([0.5, 0.25]))).toBeCloseTo(1, 10);
    expect(norm(valley.grad([-1.5, 2.5]))).toBeCloseTo(11.18, 2);
    expect(Math.round(angleToMinimum(valley, [0, 1]) as number)).toBe(84);
    expect(Math.round(angleToMinimum(valley, [0.5, 0.25]) as number)).toBe(56);
    expect(Math.round(angleToMinimum(valley, [-1.5, 2.5]) as number)).toBe(122);
  });
});
