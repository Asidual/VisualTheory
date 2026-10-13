import { describe, expect, it } from 'vitest';
import {
  STEPS,
  batchGradient,
  batchSizes,
  fullGradient,
  itersPerEpoch,
  lossAt,
  lossDirect,
  makeDataset,
  mulberry32,
  predictedFloor,
  runSgd,
  runTrio,
  startFor,
  type Dataset,
} from './model';
import { DATASET, LR_RANGE } from './scenarios';

const ds: Dataset = makeDataset(DATASET);
const start = startFor(ds);

describe('dataset', () => {
  it('is deterministic for a given seed and different for another', () => {
    expect(makeDataset(DATASET).y).toEqual(ds.y);
    expect(makeDataset({ ...DATASET, seed: 8 }).y).not.toEqual(ds.y);
  });

  it('has standardised inputs, so the Hessian is 2·I', () => {
    const mean = ds.x.reduce((s, v) => s + v, 0) / ds.n;
    const variance = ds.x.reduce((s, v) => s + v * v, 0) / ds.n;
    expect(mean).toBeCloseTo(0, 12);
    expect(variance).toBeCloseTo(1, 12);
  });

  it('has the closed-form loss equal to the direct one, and its minimum at θ*', () => {
    for (const theta of [[0, 0], [1.2, -0.7], [-3, 2]] as const) {
      expect(lossAt(ds, theta)).toBeCloseTo(lossDirect(ds, theta), 9);
    }
    const [w, b] = ds.thetaStar;
    expect(fullGradient(ds, ds.thetaStar)[0]).toBeCloseTo(0, 9);
    expect(fullGradient(ds, ds.thetaStar)[1]).toBeCloseTo(0, 9);
    expect(lossAt(ds, [w + 0.1, b])).toBeGreaterThan(ds.lossStar);
    expect(lossAt(ds, [w, b - 0.1])).toBeGreaterThan(ds.lossStar);
    // L - L* = |theta - theta*|^2 for standardised inputs
    expect(lossAt(ds, [w + 0.3, b - 0.4]) - ds.lossStar).toBeCloseTo(0.25, 9);
  });
});

describe('gradients', () => {
  it('the gradient over all the examples is the full gradient', () => {
    const all = Array.from({ length: ds.n }, (_, i) => i);
    const g = batchGradient(ds, [0.4, -0.2], all);
    const exact = fullGradient(ds, [0.4, -0.2]);
    expect(g[0]).toBeCloseTo(exact[0], 9);
    expect(g[1]).toBeCloseTo(exact[1], 9);
  });

  it('is unbiased: the mean of the batch gradients of a random partition is the full gradient', () => {
    const theta = [0.4, -0.2] as const;
    const rng = mulberry32(5);
    const exact = fullGradient(ds, theta);
    const order = Array.from({ length: ds.n }, (_, i) => i).sort(() => rng() - 0.5);
    let sw = 0;
    let sb = 0;
    for (let s = 0; s < ds.n; s += 10) {
      const g = batchGradient(ds, theta, order.slice(s, s + 10));
      sw += g[0] / 10;
      sb += g[1] / 10;
    }
    expect(sw).toBeCloseTo(exact[0], 9);
    expect(sb).toBeCloseTo(exact[1], 9);
  });

  it('has a variance that scales like 1/B (draws with replacement)', () => {
    const exact = fullGradient(ds, start);
    const trials = 2000;
    const rng = mulberry32(11);
    const meanSquaredError = (batch: number) => {
      let total = 0;
      for (let t = 0; t < trials; t++) {
        const idx = Array.from({ length: batch }, () => Math.floor(rng() * ds.n));
        const g = batchGradient(ds, start, idx);
        total += (g[0] - exact[0]) ** 2 + (g[1] - exact[1]) ** 2;
      }
      return total / trials;
    };
    const ratio = meanSquaredError(4) / meanSquaredError(16);
    expect(ratio).toBeGreaterThan(3);
    expect(ratio).toBeLessThan(5.5);
  });
});

describe('epochs', () => {
  it('has ceil(N/B) iterations per epoch', () => {
    expect(itersPerEpoch(10000, 64)).toBe(157);
    expect(itersPerEpoch(100, 16)).toBe(7);
    expect(itersPerEpoch(100, 100)).toBe(1);
    expect(itersPerEpoch(100, 1)).toBe(100);
  });

  it('offers powers of two up to N and then N itself', () => {
    expect(batchSizes(100)).toEqual([1, 2, 4, 8, 16, 32, 64, 100]);
    expect(batchSizes(64)).toEqual([1, 2, 4, 8, 16, 32, 64]);
  });
});

describe('runSgd', () => {
  it('is reproducible and changes with the shuffle number', () => {
    const base = { lr: 0.1, batch: 4, shuffle: 0, start, steps: 30 };
    expect(runSgd(ds, base).points).toEqual(runSgd(ds, base).points);
    expect(runSgd(ds, { ...base, shuffle: 1 }).points).not.toEqual(runSgd(ds, base).points);
  });

  it('with B = N is exact gradient descent: theta - eta * grad at every step, no noise', () => {
    const run = runSgd(ds, { lr: 0.1, batch: ds.n, shuffle: 0, start, steps: 5 });
    expect(run.points).toHaveLength(6);
    const g = fullGradient(ds, start);
    expect(run.points[1][0]).toBeCloseTo(start[0] - 0.1 * g[0], 9);
    expect(run.points[1][1]).toBeCloseTo(start[1] - 0.1 * g[1], 9);
    expect(Math.max(...run.noise)).toBeCloseTo(0, 12);
  });

  it('makes one update per batch: N updates for B = 1 and ceil(N/B) per epoch otherwise', () => {
    const one = runSgd(ds, { lr: 0.01, batch: 1, shuffle: 0, start, steps: 100 });
    expect(one.noise).toHaveLength(100);
    expect(one.itersPerEpoch).toBe(100);
    expect(runSgd(ds, { lr: 0.01, batch: 16, shuffle: 0, start, steps: 7 }).itersPerEpoch).toBe(7);
  });

  it('declares a run diverged and stops it', () => {
    const run = runSgd(ds, { lr: 1.5, batch: ds.n, shuffle: 0, start, steps: STEPS });
    expect(run.outcome).toBe('diverged');
    expect(run.points.length).toBeLessThan(STEPS + 1);
    expect(run.points.every((p) => p.every(Number.isFinite))).toBe(true);
  });

  it('converges with the full batch for eta < 1, and the noise floor shrinks with B and with eta', () => {
    expect(runSgd(ds, { lr: 0.3, batch: ds.n, shuffle: 0, start, steps: STEPS }).outcome).toBe('converged');
    const tail = (lr: number, batch: number) => {
      let total = 0;
      for (let shuffle = 0; shuffle < 20; shuffle++) total += runSgd(ds, { lr, batch, shuffle, start, steps: 300 }).tailGap;
      return total / 20;
    };
    const b1 = tail(0.1, 1);
    const b4 = tail(0.1, 4);
    const b16 = tail(0.1, 16);
    expect(b1).toBeGreaterThan(2 * b4);
    expect(b4).toBeGreaterThan(2 * b16);
    expect(tail(0.05, 4)).toBeLessThan(0.7 * b4);
    // The theory 2 eta L* / (B (1 - eta)) is right to within a factor 2.5 for these settings.
    for (const [lr, batch, measured] of [
      [0.1, 1, b1],
      [0.1, 4, b4],
      [0.1, 16, b16],
    ] as const) {
      const ratio = measured / predictedFloor(ds, lr, batch);
      expect(ratio).toBeGreaterThan(0.4);
      expect(ratio).toBeLessThan(2.5);
    }
  });

  it('at the smallest learning rate nobody is "noisy": the exact-gradient run and the others are just slow', () => {
    for (const batch of [1, 4, 16, ds.n]) {
      for (const shuffle of [0, 1, 2]) {
        const run = runSgd(ds, { lr: LR_RANGE.min, batch, shuffle, start, steps: STEPS });
        expect(run.outcome, `B=${batch} / shuffle ${shuffle}`).toBe('slow');
      }
    }
  });

  it('never calls the full batch noisy, whatever the learning rate', () => {
    for (const lr of [0.005, 0.01, 0.1, 0.5, 0.99]) {
      expect(runSgd(ds, { lr, batch: ds.n, shuffle: 0, start, steps: STEPS }).outcome).not.toBe('noisy');
    }
  });

  it('runs B = 1 identically in the trio as the pure-SGD reference', () => {
    const trio = runTrio(ds, { lr: 0.1, batch: 1, shuffle: 2, start, steps: 40 });
    expect(trio.mini.points).toEqual(trio.single.points);
    expect(trio.full.batch).toBe(ds.n);
  });

  it('never stores a non-finite number, even for huge learning rates', () => {
    for (const lr of [0.9, 1.2, 3, 50]) {
      for (const batch of [1, 8, ds.n]) {
        const run = runSgd(ds, { lr, batch, shuffle: 0, start, steps: STEPS });
        expect(run.points.every((p) => p.every(Number.isFinite))).toBe(true);
      }
    }
  });
});

describe('predictedFloor', () => {
  it('is zero for the full batch and scales like eta / B', () => {
    expect(predictedFloor(ds, 0.1, ds.n)).toBe(0);
    expect(predictedFloor(ds, 0.1, 1) / predictedFloor(ds, 0.1, 4)).toBeCloseTo(4, 9);
    expect(predictedFloor(ds, 0.02, 4) / predictedFloor(ds, 0.01, 4)).toBeCloseTo((2 * (1 - 0.01)) / (1 - 0.02), 9);
  });
});
