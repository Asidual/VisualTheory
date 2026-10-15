import { describe, expect, it } from 'vitest';
import * as T from './toy';

describe('the linear toy', () => {
  const toy = T.linearToy();

  it('has |w_i| in [0.05, 0.15] with both signs, and ±1 noise signs', () => {
    expect(Math.min(...toy.w.map(Math.abs))).toBeGreaterThanOrEqual(0.05);
    expect(Math.max(...toy.w.map(Math.abs))).toBeLessThanOrEqual(0.15);
    expect(toy.w.some((v) => v < 0) && toy.w.some((v) => v > 0)).toBe(true);
    expect(toy.noise.every((v) => v === 1 || v === -1)).toBe(true);
    expect(Array.from(T.linearToy().w)).toEqual(Array.from(toy.w));
  });

  it('ε·sign(w) moves the score by exactly ε‖w‖₁', () => {
    const n = 300;
    const eps = 0.01;
    const sum = Array.from(toy.w.subarray(0, n)).reduce((s, w) => s + eps * Math.abs(w), 0);
    const r = T.linearReport(toy, n, eps);
    expect(-r.adversarialChange).toBeCloseTo(sum, 12);
    expect(r.norm1).toBeCloseTo(T.l1(toy.w, n), 12);
    expect(r.adversarialScore).toBeCloseTo(T.LINEAR_MARGIN - eps * r.norm1, 12);
  });

  it('the ε that flips the score is margin / ‖w‖₁, and it flips exactly at that ε', () => {
    for (const n of [2, 16, 100, 784]) {
      const need = T.linearReport(toy, n, 0).epsFlip;
      expect(T.linearReport(toy, n, need * 0.99).flipped).toBe(false);
      expect(T.linearReport(toy, n, need * 1.01).flipped).toBe(true);
    }
  });

  it('grows with the dimension: ‖w‖₁ increases like n, the ε needed falls like 1/n, random signs only like √n', () => {
    const at = (n: number) => T.linearReport(toy, n, 0);
    expect(at(784).norm1).toBeGreaterThan(40 * at(16).norm1);
    expect(at(16).epsFlip / at(784).epsFlip).toBeGreaterThan(40);
    expect(at(16).epsFlip / at(784).epsFlip).toBeLessThan(60);
    // ‖w‖₂ grows like √n: 49 times more coordinates, about 7 times more norm
    expect(at(784).norm2 / at(16).norm2).toBeGreaterThan(5);
    expect(at(784).norm2 / at(16).norm2).toBeLessThan(9);
    const sorted = T.dimensionGrid(50).map((n) => at(n).epsFlip);
    expect(sorted.every((v, i) => i === 0 || v < sorted[i - 1])).toBe(true);
  });

  it('random signs move the score by about ε‖w‖₂, far less than ε‖w‖₁ in high dimension', () => {
    const r = T.linearReport(toy, 784, 0.02);
    expect(Math.abs(r.noiseChange)).toBeLessThan(3 * 0.02 * r.norm2);
    expect(Math.abs(r.noiseChange)).toBeLessThan(0.1 * -r.adversarialChange);
    expect(r.perturbationL2).toBeCloseTo(0.02 * Math.sqrt(784), 12);
  });

  it('the dimension grid contains the extra value, stays inside [2, 784] and is sorted', () => {
    const grid = T.dimensionGrid(123);
    expect(grid).toContain(123);
    expect(grid[0]).toBe(2);
    expect(grid.at(-1)).toBe(784);
    expect(grid.every((n, i) => i === 0 || n > grid[i - 1])).toBe(true);
    expect(T.dimensionGrid(5000).at(-1)).toBe(784);
  });
});

describe('two moons', () => {
  it('are seeded, balanced and bounded', () => {
    const a = T.makeMoons(60, T.MOON_NOISE, T.DATA_SEED);
    const b = T.makeMoons(60, T.MOON_NOISE, T.DATA_SEED);
    expect(Array.from(a.x)).toEqual(Array.from(b.x));
    expect(a.y.filter((v) => v === 1).length).toBe(30);
    expect(Math.max(...a.x.map(Math.abs))).toBeLessThan(T.X_RANGE);
    expect(Array.from(T.makeMoons(60, T.MOON_NOISE, T.DATA_SEED + 1).x)).not.toEqual(Array.from(a.x));
  });
});

describe('the MLP', () => {
  const h = T.HIDDEN;
  const theta = T.initParams(h, 3);

  it('has the right number of parameters and is seeded', () => {
    expect(theta).toHaveLength(2 * h + h + h * h + h + h + 1);
    expect(Array.from(T.initParams(h, 3))).toEqual(Array.from(theta));
  });

  it('pointGradient matches finite differences in the parameters and in the input', () => {
    const [x0, x1, y] = [0.4, -0.3, 1];
    const gradTheta = new Float64Array(theta.length);
    const gradX = new Float64Array(2);
    const loss = T.pointGradient(theta, h, x0, x1, y, gradTheta, gradX);
    expect(loss).toBeCloseTo(T.bce(T.logit(theta, h, x0, x1), y), 12);
    const eps = 1e-6;
    const lossAt = (t: Float64Array, a: number, b: number) => T.bce(T.logit(t, h, a, b), y);
    for (let i = 0; i < theta.length; i += 7) {
      const up = Float64Array.from(theta);
      const down = Float64Array.from(theta);
      up[i] += eps;
      down[i] -= eps;
      expect(gradTheta[i]).toBeCloseTo((lossAt(up, x0, x1) - lossAt(down, x0, x1)) / (2 * eps), 6);
    }
    expect(gradX[0]).toBeCloseTo((lossAt(theta, x0 + eps, x1) - lossAt(theta, x0 - eps, x1)) / (2 * eps), 6);
    expect(gradX[1]).toBeCloseTo((lossAt(theta, x0, x1 + eps) - lossAt(theta, x0, x1 - eps)) / (2 * eps), 6);
  });

  it('attackPoint stays in the ε-square and raises the loss; ε = 0 changes nothing', () => {
    const [x0, x1, y] = [0.4, -0.3, 1];
    for (const kind of ['fgsm', 'pgd'] as const) {
      const [a, b] = T.attackPoint(theta, h, x0, x1, y, 0.1, kind, 5);
      expect(Math.abs(a - x0)).toBeLessThanOrEqual(0.1 + 1e-12);
      expect(Math.abs(b - x1)).toBeLessThanOrEqual(0.1 + 1e-12);
      expect(T.bce(T.logit(theta, h, a, b), y)).toBeGreaterThan(T.bce(T.logit(theta, h, x0, x1), y));
    }
    expect(T.attackPoint(theta, h, x0, x1, y, 0, 'pgd', 5)).toEqual([x0, x1]);
  });
});

describe('training', () => {
  const train = T.makeMoons(T.TRAIN_POINTS, T.MOON_NOISE, T.DATA_SEED);
  const test = T.makeMoons(T.TEST_POINTS, T.MOON_NOISE, T.DATA_SEED + 1);
  const make = (eps: number, attack: T.TrainAttack = 'pgd') => new T.Trainer(train, { eps, attack, seed: 1, lr: T.TRAIN_LR });

  it('is deterministic: the same settings give the same weights', () => {
    const a = make(0.3);
    const b = make(0.3);
    a.run(20);
    b.run(20);
    expect(Array.from(a.theta)).toEqual(Array.from(b.theta));
    expect(a.step).toBe(20);
  });

  it('standard training fits the moons and lowers the loss', () => {
    const t = make(0);
    t.train();
    const first = t.loss;
    t.run(T.TRAIN_STEPS - 1);
    expect(t.loss).toBeLessThan(first / 10);
    expect(T.accuracy(t.theta, t.h, train)).toBeGreaterThanOrEqual(0.95);
    expect(T.accuracy(t.theta, t.h, test)).toBeGreaterThanOrEqual(0.93);
  });

  it('at ε = 0 the robust accuracy is the clean accuracy and no square flips', () => {
    const t = make(0);
    t.run(100);
    expect(T.robustAccuracy(t.theta, t.h, test, 0)).toBe(T.accuracy(t.theta, t.h, test));
    expect(T.vulnerable(t.theta, t.h, train, 0).some(Boolean)).toBe(false);
  });

  it('logitGrid has cols × rows finite values', () => {
    const t = make(0);
    const grid = T.logitGrid(t.theta, t.h, 8, 6);
    expect(grid).toHaveLength(48);
    expect(grid.every(Number.isFinite)).toBe(true);
  });
});
