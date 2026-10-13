import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { LOG_LAMBDA_MAX, LOG_LAMBDA_MIN, countZeros, elasticNetSolution, ridgeSolution } from './model';
import { LAMBDA_RANGE, MIX_RANGE, featureStyles, getScenario, scenarios, type RegParams } from './scenarios';
import { computeView, narrowData, wideData } from './view';

const merged = (id: (typeof scenarios)[number]['id'], index: number): RegParams => ({
  ...getScenario(id).params,
  ...getScenario(id).prompts[index].apply,
});

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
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
        for (const item of s.pathLegend) expect(item.label[lang].trim()).not.toBe('');
        for (const p of s.prompts) {
          expect(p.text[lang].trim()).not.toBe('');
          expect(p.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });

  it('keep every λ and mix inside the slider ranges', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.lambda).toBeGreaterThanOrEqual(LAMBDA_RANGE.min);
        expect(p.lambda).toBeLessThanOrEqual(LAMBDA_RANGE.max);
        expect(p.mix).toBeGreaterThanOrEqual(MIX_RANGE.min);
        expect(p.mix).toBeLessThanOrEqual(MIX_RANGE.max);
      }
    }
    expect(LAMBDA_RANGE.min).toBeCloseTo(10 ** LOG_LAMBDA_MIN, 12);
    expect(LAMBDA_RANGE.max).toBeCloseTo(10 ** LOG_LAMBDA_MAX, 12);
  });

  it('colour the coefficients of the 8-feature models consistently with the legend', () => {
    for (const s of scenarios) {
      const styles = featureStyles(s.wide);
      expect(styles).toHaveLength(8);
      const used = new Set(styles.map((st) => st.cls));
      expect([...used].sort()).toEqual(s.pathLegend.map((item) => item.cls).sort());
      styles.forEach((st, j) => {
        if (s.wide.beta[j] === 0 && s.wide.groups[j] < 0) expect(st.cls).toBe('noise');
      });
    }
  });

  it('every scenario starts from a view without NaN or Infinity', () => {
    for (const s of scenarios) {
      const view = computeView(s.id, s.params);
      const numbers = [...view.theta, ...view.ols, view.loss, view.penaltyValue, ...view.ball.flat(), ...view.level.flat()];
      for (const v of numbers) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('survive the extreme λ values of the slider for every penalty', () => {
    for (const s of scenarios) {
      for (const penalty of ['l1', 'l2', 'elastic'] as const) {
        for (const lambda of [LAMBDA_RANGE.min, LAMBDA_RANGE.max]) {
          const view = computeView(s.id, { penalty, lambda, mix: 0.5 });
          for (const v of [...view.theta, view.loss, view.penaltyValue, ...view.ball.flat(), ...view.level.flat()]) {
            expect(Number.isFinite(v)).toBe(true);
          }
        }
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const params = merged(s.id, index);
        const view = computeView(s.id, params);
        expect(view.zeros).toBe(prompt.expect.zeros);
        if (prompt.expect.zerosPath !== undefined) expect(view.zerosWide).toBe(prompt.expect.zerosPath);
        if (prompt.expect.theta) {
          expect(Math.abs(view.theta[0] - prompt.expect.theta[0])).toBeLessThan(0.0061);
          expect(Math.abs(view.theta[1] - prompt.expect.theta[1])).toBeLessThan(0.0061);
        }
      });
    });
  }
});

describe('claims made in the guided examples', () => {
  const at = (id: 'easy' | 'medium' | 'hard', penalty: RegParams['penalty'], lambda: number, mix = 0.5) =>
    computeView(id, { penalty, lambda, mix });

  it('easy: L2 shrinks both weights by about 1/(1 + λ), L1 by about the same amount', () => {
    const ols = at('easy', 'l2', 0.001).ols;
    const ridge = at('easy', 'l2', 2).theta;
    expect(ridge[0] / ols[0]).toBeGreaterThan(0.32);
    expect(ridge[0] / ols[0]).toBeLessThan(0.35);
    expect(ridge[1] / ols[1]).toBeGreaterThan(0.32);
    expect(ridge[1] / ols[1]).toBeLessThan(0.35);
    const lasso = at('easy', 'l1', 1).theta;
    expect(ols[0] - lasso[0]).toBeGreaterThan(0.9);
    expect(ols[0] - lasso[0]).toBeLessThan(1.05);
    expect(ols[1] - lasso[1]).toBeGreaterThan(0.9);
    expect(ols[1] - lasso[1]).toBeLessThan(1.05);
    // With L2 and the same λ the small weight keeps more than half of its size.
    expect(at('easy', 'l2', 1).theta[1]).toBeGreaterThan(0.5);
  });

  it('easy: the contour lines are nearly circles (uncorrelated features)', () => {
    expect(Math.abs(narrowData('easy').C[0][1])).toBeLessThan(0.05);
  });

  it('medium: the L1 zero appears at a λ below 0.8 and ridge never produces one', () => {
    expect(at('medium', 'l1', 0.8).theta[1]).toBe(0);
    expect(at('medium', 'l1', 0.2).theta[1]).not.toBe(0);
    for (const lambda of [0.01, 0.1, 1, 3, 10]) expect(at('medium', 'l2', lambda).zeros).toBe(0);
  });

  it('medium: the corner is on the θ₁ axis, so the L1 minimizer lies on the diamond corner', () => {
    const view = at('medium', 'l1', 0.8);
    const corner = view.ball.find((p) => Math.abs(p[1]) < 1e-12 && p[0] > 0);
    expect(corner).toBeDefined();
    expect((corner as readonly [number, number])[0]).toBeCloseTo(view.theta[0], 9);
  });

  it('medium: at λ = 4 both lasso models are entirely zero', () => {
    expect(at('medium', 'l1', 4).zeros).toBe(2);
    expect(at('medium', 'l1', 4).zerosWide).toBe(8);
  });

  it('hard: lasso drops one twin, ridge keeps both within 30% of each other, elastic net keeps both', () => {
    const lasso = at('hard', 'l1', 0.5).theta;
    expect(lasso[0] === 0 || lasso[1] === 0).toBe(true);
    const ridge = at('hard', 'l2', 0.5).theta;
    expect(Math.min(...ridge) / Math.max(...ridge)).toBeGreaterThan(0.7);
    const elastic = at('hard', 'elastic', 0.5, 0.5).theta;
    expect(elastic[0]).toBeGreaterThan(0);
    expect(elastic[1]).toBeGreaterThan(0);
    // The unpenalized solution is far from the true (1, 1) and has an opposite sign on one twin.
    const ols = at('hard', 'l2', 0.001).ols;
    expect(Math.min(...ols)).toBeLessThan(0);
    const distance = (t: readonly number[]) => Math.hypot(t[0] - 1, t[1] - 1);
    expect(distance(ridge)).toBeLessThan(distance(ols) / 2);
  });

  it('hard: in the 8-feature model, ridge keeps each twin pair together while lasso breaks pairs apart', () => {
    const data = wideData('hard');
    const ridge = ridgeSolution(data, 1);
    for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) expect(Math.abs(ridge[a] - ridge[b])).toBeLessThan(0.2);
    expect(countZeros(ridge)).toBe(0);
    const lasso = elasticNetSolution(data, 1, 1);
    for (const [i, j] of [[2, 3], [4, 5]]) expect([lasso[i], lasso[j]].filter((v) => v === 0)).toHaveLength(1);
    expect(countZeros(lasso)).toBe(4);
  });
});
