import { describe, expect, it } from 'vitest';
import {
  DEGREE,
  GRID_SIZE,
  MAX_EPOCHS,
  NOISE_FLOOR,
  PARAMS,
  VAL_POINTS,
  augmentedSet,
  fitAt,
  jitteredInput,
  lowestEpoch,
  makeDataset,
  predict,
  trackEarlyStopping,
  trainRun,
} from './early';

describe('trackEarlyStopping', () => {
  // index 0 is the untrained model and is ignored: epochs are 1..7
  const v = [9, 0.5, 0.4, 0.395, 0.392, 0.45, 0.46, 0.47];

  it('patience 3, no threshold: best epoch 4, stop at 4 + 3 = 7', () => {
    expect(trackEarlyStopping(v, 3, 0)).toMatchObject({ bestEpoch: 4, stopEpoch: 7, stopped: true, wait: 3 });
  });

  it('patience 4 does not stop within the 7 epochs: it ran out of epochs, not out of patience', () => {
    expect(trackEarlyStopping(v, 4, 0)).toMatchObject({ bestEpoch: 4, stopEpoch: 7, stopped: false, wait: 3 });
  });

  it('a threshold of 0.01 ignores the small gains: best epoch 2, stop at 5', () => {
    expect(trackEarlyStopping(v, 3, 0.01)).toMatchObject({ bestEpoch: 2, stopEpoch: 5, stopped: true });
  });

  it('an improvement needs to beat the best by MORE than the threshold', () => {
    // 0.40 - 0.39 = 0.01 (up to rounding): not enough, 0.40 - 0.38 = 0.02: enough
    expect(trackEarlyStopping([0, 0.5, 0.4, 0.3999], 5, 0.01).bestEpoch).toBe(2);
    expect(trackEarlyStopping([0, 0.5, 0.4, 0.38], 5, 0.01).bestEpoch).toBe(3);
  });

  it('the untrained model (index 0) is never the best epoch, and the first epoch always counts', () => {
    expect(trackEarlyStopping([0, 5, 6, 7], 2, 0).bestEpoch).toBe(1);
    expect(trackEarlyStopping([0, 5, 6, 7], 2, 100).bestEpoch).toBe(1);
  });

  it('looked at only up to epoch t, it reports the state of that moment', () => {
    const at5 = trackEarlyStopping(v, 3, 0, 5);
    expect(at5).toMatchObject({ bestEpoch: 4, wait: 1, stopped: false, stopEpoch: 5 });
    expect(trackEarlyStopping(v, 3, 0, 7).stopped).toBe(true);
    expect(trackEarlyStopping(v, 3, 0, 0)).toMatchObject({ bestEpoch: 0, stopped: false });
  });

  it('a strictly falling curve never stops and ends on the last epoch', () => {
    const falling = [0, 5, 4, 3, 2, 1];
    expect(trackEarlyStopping(falling, 2, 0)).toMatchObject({ bestEpoch: 5, stopEpoch: 5, stopped: false });
  });

  it('patience 1 stops at the first epoch without improvement', () => {
    expect(trackEarlyStopping([0, 3, 2, 2.5, 1], 1, 0)).toMatchObject({ bestEpoch: 2, stopEpoch: 3, stopped: true });
  });

  it('when it stops, stop = best + patience', () => {
    for (const patience of [1, 2, 5, 10]) {
      const { bestEpoch, stopEpoch, stopped } = trackEarlyStopping([0, 5, 3, 2, 2.5, 2.6, 2.7, 2.8, 3, 3.1, 3.2, 3.3, 3.4], patience, 0);
      if (stopped) expect(stopEpoch).toBe(bestEpoch + patience);
    }
  });
});

describe('dataset and jitter', () => {
  it('is deterministic, has n training points on [-1, 1], VAL_POINTS validation points and a grid of GRID_SIZE points', () => {
    const a = makeDataset(12, 20);
    const b = makeDataset(12, 20);
    expect(a).toEqual(b);
    expect(a.xs).toHaveLength(12);
    expect(a.valXs).toHaveLength(VAL_POINTS);
    expect(a.grid).toHaveLength(GRID_SIZE);
    for (const x of [...a.xs, ...a.valXs, ...a.grid]) expect(Math.abs(x)).toBeLessThanOrEqual(1);
    expect(makeDataset(12, 21).ys).not.toEqual(a.ys);
  });

  it('the noise floor is sigma squared = 0.09', () => {
    expect(NOISE_FLOOR).toBeCloseTo(0.09, 12);
  });

  it('copies keep the label, stay in [-1, 1], and copy c does not depend on k', () => {
    const data = makeDataset(8, 77);
    const few = augmentedSet(data, 0.1, 3);
    const many = augmentedSet(data, 0.1, 10);
    expect(few.xs).toHaveLength(8 * 4);
    expect(many.xs).toHaveLength(8 * 11);
    expect(few.original).toBe(8);
    for (let i = 0; i < 8; i++) {
      for (let c = 0; c < 3; c++) {
        expect(few.xs[8 + i * 3 + c]).toBe(jitteredInput(data.xs[i], i, c, 0.1));
        expect(few.ys[8 + i * 3 + c]).toBe(data.ys[i]);
      }
    }
    for (const x of many.xs) expect(Math.abs(x)).toBeLessThanOrEqual(1);
  });

  it('the jitter scales with sigma (same underlying normal) and is 0 for sigma = 0', () => {
    const x = 0.2;
    expect(jitteredInput(x, 3, 2, 0)).toBe(x);
    const d1 = jitteredInput(x, 3, 2, 0.05) - x;
    const d2 = jitteredInput(x, 3, 2, 0.1) - x;
    expect(d2).toBeCloseTo(2 * d1, 5);
  });

  it('the standard deviation of the jitter is about sigma', () => {
    const sigma = 0.1;
    const draws = Array.from({ length: 4000 }, (_, i) => jitteredInput(0, i, 0, sigma));
    const sd = Math.sqrt(draws.reduce((s, d) => s + d * d, 0) / draws.length);
    expect(sd).toBeGreaterThan(0.095);
    expect(sd).toBeLessThan(0.105);
  });
});

describe('trainRun', () => {
  const settings = { n: 12, dataSeed: 20, sigma: 0.1, copies: 0, eta: 0.3 };

  it('is deterministic and records MAX_EPOCHS + 1 losses and weight vectors', () => {
    const a = trainRun(settings);
    const b = trainRun(settings);
    expect(Array.from(a.valLoss)).toEqual(Array.from(b.valLoss));
    expect(a.epochs).toBe(MAX_EPOCHS);
    expect(a.trainLoss).toHaveLength(MAX_EPOCHS + 1);
    expect(a.theta).toHaveLength((MAX_EPOCHS + 1) * PARAMS);
    expect(PARAMS).toBe(DEGREE + 1);
    expect(a.diverged).toBe(false);
  });

  it('starts from theta = 0: the model predicts 0 everywhere at epoch 0', () => {
    const run = trainRun(settings);
    expect(Array.from(fitAt(run, 0)).every((v) => v === 0)).toBe(true);
    expect(run.trainLoss[0]).toBeCloseTo(run.data.ys.reduce((s, y) => s + y * y, 0) / run.data.ys.length, 12);
  });

  it('without augmentation the training loss never increases (small enough learning rate)', () => {
    const run = trainRun(settings);
    for (let e = 1; e <= run.epochs; e++) expect(run.trainLoss[e]).toBeLessThanOrEqual(run.trainLoss[e - 1] + 1e-12);
  });

  it('the stability limit is 2 / curvature and every learning rate of the slider is below it', () => {
    const run = trainRun(settings);
    expect(run.stabilityLimit).toBeCloseTo(2 / run.curvature, 12);
    expect(run.stabilityLimit).toBeGreaterThan(0.6);
    for (const [n, seed, copies, sigma] of [[8, 77, 12, 0.2], [12, 20, 12, 0.2], [8, 77, 0, 0.1]] as const) {
      expect(trainRun({ n, dataSeed: seed, sigma, copies, eta: 0.6 }).diverged).toBe(false);
    }
  });

  it('beyond the limit the run diverges: it stops early and is flagged, with finite numbers only', () => {
    const run = trainRun({ ...settings, eta: 1.2 });
    expect(run.diverged).toBe(true);
    expect(run.epochs).toBeLessThan(MAX_EPOCHS);
    expect(run.stabilityLimit).toBeLessThan(1.2);
    expect(Array.from(run.valLoss).every(Number.isFinite)).toBe(true);
  });

  it('the weights of an epoch give the curve of that epoch, and fitAt clamps the epoch', () => {
    const run = trainRun(settings);
    const curve = fitAt(run, 116);
    expect(curve[10]).toBeCloseTo(predict(run.theta, run.data.grid[10], 116 * PARAMS), 12);
    expect(Array.from(fitAt(run, 10_000))).toEqual(Array.from(fitAt(run, run.epochs)));
  });

  it('doubling eta halves the epoch of the validation minimum (the dynamics depend on eta times t)', () => {
    const slow = trainRun(settings);
    const fast = trainRun({ ...settings, eta: 0.6 });
    expect(lowestEpoch(slow.valLoss)).toBe(2 * lowestEpoch(fast.valLoss));
  });

  it('with jitter the weights change and the original points are still what the training loss is measured on', () => {
    const plain = trainRun({ n: 8, dataSeed: 77, sigma: 0.1, copies: 0, eta: 0.3 });
    const jittered = trainRun({ n: 8, dataSeed: 77, sigma: 0.1, copies: 10, eta: 0.3 });
    expect(jittered.trainLoss[0]).toBe(plain.trainLoss[0]);
    expect(jittered.trainLoss[200]).not.toBe(plain.trainLoss[200]);
    // fitting 88 points with 12 parameters is harder than fitting 8: the loss on the originals stays higher
    expect(jittered.trainLoss[500]).toBeGreaterThan(plain.trainLoss[500]);
  });
});

describe('extreme slider values', () => {
  it('no combination of the sliders diverges or produces a non-finite number, on both datasets', () => {
    for (const [n, dataSeed] of [
      [12, 20],
      [8, 77],
    ] as const) {
      for (const eta of [0.1, 0.6]) {
        for (const sigma of [0, 0.2]) {
          for (const copies of [0, 12]) {
            const run = trainRun({ n, dataSeed, sigma, copies, eta });
            const where = JSON.stringify({ n, eta, sigma, copies });
            expect(run.diverged, where).toBe(false);
            expect(run.epochs, where).toBe(MAX_EPOCHS);
            expect(Array.from(run.valLoss).every(Number.isFinite), where).toBe(true);
            expect(Array.from(run.trainLoss).every(Number.isFinite), where).toBe(true);
            expect(Array.from(run.theta).every(Number.isFinite), where).toBe(true);
            expect(Array.from(fitAt(run, MAX_EPOCHS)).every(Number.isFinite), where).toBe(true);
          }
        }
      }
    }
  });

  it('the patience and the threshold at the ends of their ranges give a valid outcome', () => {
    const run = trainRun({ n: 12, dataSeed: 20, sigma: 0.1, copies: 0, eta: 0.3 });
    for (const patience of [1, 60]) {
      for (const minDelta of [0, 0.01]) {
        const t = trackEarlyStopping(run.valLoss, patience, minDelta);
        expect(t.bestEpoch).toBeGreaterThanOrEqual(1);
        expect(t.bestEpoch).toBeLessThanOrEqual(t.stopEpoch);
        expect(t.stopEpoch).toBeLessThanOrEqual(MAX_EPOCHS);
        if (t.stopped) expect(t.stopEpoch).toBe(t.bestEpoch + patience);
      }
    }
  });
});

describe('lowestEpoch', () => {
  it('ignores epoch 0 and takes the first of a tie', () => {
    expect(lowestEpoch([0, 3, 2, 2, 4])).toBe(2);
    expect(lowestEpoch([])).toBe(0);
  });
});
