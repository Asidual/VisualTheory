import { describe, expect, it } from 'vitest';
import {
  dataGradient,
  elasticNetSolution,
  lambdaMax,
  makeDataset,
  olsSolution,
  ridgeSolution,
  softThreshold,
  weightDecayStep,
} from './model';
import { getScenario } from './scenarios';
import { narrowData, wideData } from './view';

// The numbers quoted in the theory, the exercises and the guided examples are recomputed here, so that a
// change to the datasets or the solvers cannot silently make the text wrong.
describe('numbers of the lesson (theory, IT and EN)', () => {
  it('weight-decay example: x = (1, 2), y = (2, 3), θ₀ = 1, η = 0.1, λ = 0.5', () => {
    const C = (1 + 4) / 2;
    const b = (1 * 2 + 2 * 3) / 2;
    expect(C).toBe(2.5);
    expect(b).toBe(4);
    const grad0 = C * 1 - b;
    expect(grad0).toBeCloseTo(-1.5, 12);
    const t1 = weightDecayStep([1], [grad0], 0.1, 0.5)[0];
    expect(t1).toBeCloseTo(1.1, 12);
    expect(1 - 0.1 * grad0).toBeCloseTo(1.15, 12);
    const t2 = weightDecayStep([t1], [C * t1 - b], 0.1, 0.5)[0];
    expect(t2).toBeCloseTo(1.17, 12);
    expect(b / C).toBeCloseTo(1.6, 12);
    expect(b / (C + 0.5)).toBeCloseTo(4 / 3, 12);
  });

  it('pure decay: L2 gives 1.1 · 0.95^22 = 0.36, L1 reaches 0 in 22 steps', () => {
    expect(1.1 * 0.95 ** 22).toBeCloseTo(0.356, 3);
    expect(1.1 / 0.05).toBeCloseTo(22, 10);
  });

  it('table of ridge and lasso for the least-squares weights (1.95, 1.10)', () => {
    const hat = [1.95, 1.1];
    const rows: [number, number[], number[]][] = [
      [0.5, [1.3, 0.733], [1.45, 0.6]],
      [1, [0.975, 0.55], [0.95, 0.1]],
      [2, [0.65, 0.367], [0, 0]],
    ];
    for (const [lambda, ridge, lasso] of rows) {
      hat.forEach((h, j) => {
        expect(h / (1 + lambda)).toBeCloseTo(ridge[j], 3);
        expect(softThreshold(h, lambda)).toBeCloseTo(lasso[j], 12);
      });
    }
  });

  it('easy scenario: least squares (1.95, 1.10), correlation 0.01, and the lab values at λ = 1', () => {
    const data = narrowData('easy');
    const ols = olsSolution(data);
    expect(ols[0]).toBeCloseTo(1.95, 2);
    expect(ols[1]).toBeCloseTo(1.1, 2);
    expect(data.C[0][1]).toBeCloseTo(0.01, 2);
    const ridge = ridgeSolution(data, 1);
    const lasso = elasticNetSolution(data, 1, 1);
    expect(ridge[0]).toBeCloseTo(0.98, 2);
    expect(ridge[1]).toBeCloseTo(0.55, 2);
    expect(lasso[0]).toBeCloseTo(0.96, 2);
    expect(lasso[1]).toBeCloseTo(0.11, 2);
  });

  it('hard scenario: correlation 0.957, eigenvalues 1.957 and 0.043, κ = 45 and 4.5', () => {
    const data = narrowData('hard');
    const r = data.C[0][1];
    expect(r).toBeCloseTo(0.957, 3);
    expect(1 + r).toBeCloseTo(1.957, 3);
    expect(1 - r).toBeCloseTo(0.043, 3);
    expect((1 + r) / (1 - r)).toBeGreaterThan(44.5);
    expect((1 + r) / (1 - r)).toBeLessThan(45.5);
    expect((1 + r + 0.5) / (1 - r + 0.5)).toBeCloseTo(4.52, 1);
  });

  it('hard scenario: least squares (−0.193, 2.185) and the ridge worked example at λ = 0.5', () => {
    const data = narrowData('hard');
    const ols = olsSolution(data);
    expect(ols[0]).toBeCloseTo(-0.193, 3);
    expect(ols[1]).toBeCloseTo(2.185, 3);
    const s = (ols[0] + ols[1]) / Math.SQRT2;
    const d = (ols[0] - ols[1]) / Math.SQRT2;
    expect(s).toBeCloseTo(1.408, 3);
    expect(d).toBeCloseTo(-1.681, 3);
    const r = data.C[0][1];
    const fs = (1 + r) / (1 + r + 0.5);
    const fd = (1 - r) / (1 - r + 0.5);
    expect(fs).toBeCloseTo(0.796, 3);
    expect(fd).toBeCloseTo(0.08, 3);
    expect(s * fs).toBeCloseTo(1.122, 3);
    expect(d * fd).toBeCloseTo(-0.134, 3);
    const ridge = ridgeSolution(data, 0.5);
    expect(ridge[0]).toBeCloseTo((s * fs + d * fd) / Math.SQRT2, 9);
    expect(ridge[1]).toBeCloseTo((s * fs - d * fd) / Math.SQRT2, 9);
    expect(ridge[0]).toBeCloseTo(0.698, 3);
    expect(ridge[1]).toBeCloseTo(0.888, 3);
  });

  it('hard scenario: lasso worked example (0, 1.50) with b = (1.897, 2.000), λmax = 2.0 and c₁ = 0.462', () => {
    const data = narrowData('hard');
    expect(data.b[0]).toBeCloseTo(1.897, 3);
    expect(data.b[1]).toBeCloseTo(2.0, 3);
    expect(lambdaMax(data)).toBeCloseTo(2.0, 3);
    const lasso = elasticNetSolution(data, 0.5, 1);
    expect(lasso[0]).toBe(0);
    expect(lasso[1]).toBeCloseTo(1.5, 3);
    const c1 = data.b[0] - data.C[0][1] * lasso[1];
    expect(c1).toBeCloseTo(0.462, 3);
    expect(Math.abs(c1)).toBeLessThanOrEqual(0.5);
    const grad = dataGradient(data, lasso);
    expect(grad[0]).toBeCloseTo(-0.462, 3);
    expect(grad[1]).toBeCloseTo(-0.5, 3);
  });

  it('hard scenario: elastic net (0.59, 0.95); ridge pairs stay closer than lasso pairs at λ = 0.5', () => {
    const data = narrowData('hard');
    const elastic = elasticNetSolution(data, 0.5, 0.5);
    expect(elastic[0]).toBeCloseTo(0.59, 2);
    expect(elastic[1]).toBeCloseTo(0.95, 2);
    const wide = wideData('hard');
    const ridge = ridgeSolution(wide, 0.5);
    const lasso = elasticNetSolution(wide, 0.5, 1);
    for (const [a, b] of [
      [0, 1],
      [2, 3],
      [4, 5],
    ]) {
      expect(Math.abs(ridge[a] - ridge[b])).toBeLessThan(Math.abs(lasso[a] - lasso[b]));
    }
  });

  it('medium scenario: least squares θ₂ = 0.57; at λ = 0.8 the lasso switches off x₄ to x₈ but not x₃', () => {
    const data = narrowData('medium');
    const ols = olsSolution(data);
    expect(ols[1]).toBeCloseTo(0.57, 2);
    const wide = wideData('medium');
    const lasso = elasticNetSolution(wide, 0.8, 1);
    expect(lasso.slice(3).every((v) => v === 0)).toBe(true);
    expect(lasso[2]).not.toBe(0);
    expect(getScenario('medium').wide.beta.slice(0, 4)).toEqual([3, -1.5, 0.8, 0.4]);
  });

  it('the datasets are the ones the scenarios name (seeded, reproducible)', () => {
    const again = makeDataset(getScenario('hard').narrow);
    expect(again.b).toEqual(narrowData('hard').b);
  });
});

describe('numbers of the exercises (IT and EN)', () => {
  it('pen and paper 1: ℒ(θ) = (θ − 3)², η = 0.1, λ = 0.5, θ₀ = 2', () => {
    const grad = (t: number) => 2 * (t - 3);
    expect(grad(2)).toBe(-2);
    expect(grad(2) + 0.5 * 2).toBe(-1);
    const t1 = weightDecayStep([2], [grad(2)], 0.1, 0.5)[0];
    expect(t1).toBeCloseTo(2.1, 12);
    expect(2 - 0.1 * grad(2)).toBeCloseTo(2.2, 12);
    expect(6 / 2.5).toBeCloseTo(2.4, 12);
    expect(weightDecayStep([t1], [grad(t1)], 0.1, 0.5)[0]).toBeCloseTo(2.175, 12);
    expect(Math.log(0.5) / Math.log(0.95)).toBeCloseTo(13.51, 2);
    expect(0.95 ** 13).toBeGreaterThan(0.5);
    expect(0.95 ** 14).toBeLessThan(0.5);
  });

  it('pen and paper 2: three uncorrelated weights at λ = 0.5', () => {
    const hat = [3, 0.8, -0.3];
    const ridge = hat.map((h) => h / 1.5);
    const lasso = hat.map((h) => softThreshold(h, 0.5));
    expect(ridge[0]).toBeCloseTo(2, 12);
    expect(ridge[1]).toBeCloseTo(0.533, 3);
    expect(ridge[2]).toBeCloseTo(-0.2, 12);
    expect(lasso[0]).toBeCloseTo(2.5, 12);
    expect(lasso[1]).toBeCloseTo(0.3, 12);
    expect(lasso[2]).toBe(0);
    expect((0.8 - 0.3) / 0.8).toBeCloseTo(0.625, 12);
    expect((0.8 - 0.8 / 1.5) / 0.8).toBeCloseTo(1 / 3, 12);
  });

  it('pen and paper 3: λ = σ²/(Nτ²) and σ²/(Nb)', () => {
    expect(2 / (50 * 0.2 ** 2)).toBeCloseTo(1, 12);
    expect(2 / (200 * 0.2 ** 2)).toBeCloseTo(0.25, 12);
    expect(2 / (50 * 1)).toBeCloseTo(0.04, 12);
  });

  it('quiz: S(0.4, 0.5) = 0 and 0.4/1.5 ≈ 0.27; 0.95 · 2 = 1.9', () => {
    expect(softThreshold(0.4, 0.5)).toBe(0);
    expect(0.4 / 1.5).toBeCloseTo(0.267, 3);
    expect((1 - 0.1 * 0.5) * 2).toBeCloseTo(1.9, 12);
  });

  it('code exercise 2: C = [[1, 0.9], [0.9, 1]], b = (1, 1.2): λ = 0.5 gives (0, 0.7)', () => {
    const base = makeDataset({ id: 'x', seed: 1, n: 5, groups: [-1, -1], rho: 0, beta: [1, 1], sigma: 1 });
    const data = {
      ...base,
      C: [
        [1, 0.9],
        [0.9, 1],
      ],
      b: [1, 1.2],
    };
    const out = elasticNetSolution(data, 0.5, 1);
    expect(out[0]).toBe(0);
    expect(out[1]).toBeCloseTo(0.7, 9);
    const ols = olsSolution(data);
    expect(ols[0]).toBeCloseTo(-0.421, 3);
    expect(ols[1]).toBeCloseTo(1.579, 3);
  });
});
