import { describe, expect, it } from 'vitest';
import {
  DATA_SEED,
  DEFAULT_SETTINGS,
  GRID_SIZE,
  HIDDEN,
  INIT_SEED,
  Trainer,
  aliveCount,
  diagnose,
  frameIndexAt,
  getDataset,
  isDropped,
  keepScale,
  makeDataset,
  mulberry32,
  runFor,
  train,
} from './model';

describe('data', () => {
  it('are reproducible and sorted, with the documented sizes', () => {
    const a = makeDataset(DATA_SEED);
    const b = makeDataset(DATA_SEED);
    expect(a.xs).toEqual(b.xs);
    expect(a.ys).toEqual(b.ys);
    expect(a.valYs).toEqual(b.valYs);
    expect(a.xs).toHaveLength(12);
    expect(a.valXs).toHaveLength(200);
    expect(a.grid).toHaveLength(GRID_SIZE);
    expect([...a.xs].sort((p, q) => p - q)).toEqual(a.xs);
    expect(a.noiseFloor).toBeCloseTo(0.09, 12);
    expect(a.xs.every((x) => x >= -1 && x <= 1)).toBe(true);
  });

  it('change with the seed', () => {
    expect(makeDataset(1).ys).not.toEqual(makeDataset(2).ys);
  });

  it('mulberry32 is uniform in [0, 1) and reproducible', () => {
    const r = mulberry32(42);
    const values = Array.from({ length: 2000 }, () => r());
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((s, v) => s + v, 0) / values.length).toBeGreaterThan(0.45);
    const r2 = mulberry32(42);
    expect(Array.from({ length: 5 }, () => r2())).toEqual(values.slice(0, 5));
  });
});

describe('dropout masks', () => {
  it('p = 0 never drops, and the mask is a pure function of its arguments', () => {
    for (let u = 0; u < HIDDEN; u++) expect(isDropped(INIT_SEED, 17, 0, 1, u, 0)).toBe(false);
    expect(isDropped(INIT_SEED, 17, 3, 2, 5, 0.5)).toBe(isDropped(INIT_SEED, 17, 3, 2, 5, 0.5));
  });

  it('drops a fraction p of the units on average (law of large numbers)', () => {
    for (const p of [0.1, 0.5, 0.8]) {
      let dropped = 0;
      let total = 0;
      for (let step = 0; step < 300; step++) {
        dropped += HIDDEN - aliveCount(INIT_SEED, step, 0, 1, p);
        total += HIDDEN;
      }
      expect(Math.abs(dropped / total - p)).toBeLessThan(0.03);
    }
  });

  it('changes from one step to the next and from one layer to the other', () => {
    const row = (step: number, layer: number) => Array.from({ length: HIDDEN }, (_, u) => isDropped(INIT_SEED, step, 0, layer, u, 0.5));
    expect(row(1, 1)).not.toEqual(row(2, 1));
    expect(row(1, 1)).not.toEqual(row(1, 2));
  });

  it('keepScale is 1/(1 − p)', () => {
    expect(keepScale(0)).toBe(1);
    expect(keepScale(0.5)).toBe(2);
    expect(keepScale(0.8)).toBeCloseTo(5, 12);
  });

  it('inverted dropout keeps the expected activation: E[m·a/(1 − p)] = a', () => {
    const a = 1.7;
    for (const p of [0.2, 0.5, 0.8]) {
      let sum = 0;
      const N = 20000;
      for (let k = 0; k < N; k++) sum += isDropped(INIT_SEED, k, 0, 1, 0, p) ? 0 : a * keepScale(p);
      expect(Math.abs(sum / N - a)).toBeLessThan(0.06);
    }
  });
});

describe('training', () => {
  const ds = getDataset();

  it('is deterministic and records a frame every 10 steps', () => {
    const a = train(ds, { p: 0.5, scaled: true, seed: INIT_SEED });
    const b = train(ds, { p: 0.5, scaled: true, seed: INIT_SEED });
    expect(a.frames).toHaveLength(DEFAULT_SETTINGS.steps / DEFAULT_SETTINGS.stride + 1);
    expect(a.frames[a.frames.length - 1].valLoss).toBe(b.frames[b.frames.length - 1].valLoss);
    expect(a.frames[0].step).toBe(0);
    expect(a.frames[a.frames.length - 1].step).toBe(DEFAULT_SETTINGS.steps);
    expect(a.frames[3].fit).toHaveLength(GRID_SIZE);
  });

  it('chunked training gives exactly the same run as one call', () => {
    const trainer = new Trainer(ds, { p: 0.3, scaled: true, seed: INIT_SEED });
    while (!trainer.done) trainer.advance(100);
    const whole = train(ds, { p: 0.3, scaled: true, seed: INIT_SEED });
    expect(trainer.result().frames[80].valLoss).toBe(whole.frames[80].valLoss);
  });

  it('never produces NaN or Infinity, even without the scaling at p = 0.8', () => {
    for (const [p, scaled] of [
      [0, true],
      [0.8, true],
      [0.8, false],
    ] as const) {
      const run = runFor(p, scaled);
      for (const f of run.frames) {
        expect(Number.isFinite(f.trainLoss) && Number.isFinite(f.valLoss) && Number.isFinite(f.trainModeLoss)).toBe(true);
        expect(Array.from(f.fit).every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('memoizes runs, and p = 0 does not depend on the scaling toggle', () => {
    expect(runFor(0.5, true)).toBe(runFor(0.5, true));
    expect(runFor(0, true)).toBe(runFor(0, false));
    expect(runFor(0.5, true)).not.toBe(runFor(0.5, false));
  });

  it('p = 0 trains to a near-zero training loss: the network can memorize 12 points', () => {
    const last = runFor(0, true).frames.at(-1)!;
    expect(last.trainLoss).toBeLessThan(0.01);
    // With no dropout the loss Adam minimizes is the evaluation loss.
    expect(Math.abs(last.trainModeLoss - last.trainLoss)).toBeLessThan(0.01);
  });

  it('the gradient is right: a few steps decrease the training-mode loss at p = 0', () => {
    const frames = runFor(0, true).frames;
    expect(frames[10].trainLoss).toBeLessThan(frames[0].trainLoss);
    expect(frames[40].trainLoss).toBeLessThan(frames[10].trainLoss);
  });

  it('frameIndexAt picks the last frame at or before a step', () => {
    const run = runFor(0, true);
    expect(frameIndexAt(run, 0)).toBe(0);
    expect(frameIndexAt(run, 9)).toBe(0);
    expect(frameIndexAt(run, 10)).toBe(1);
    expect(frameIndexAt(run, 375)).toBe(37);
    expect(frameIndexAt(run, 800)).toBe(80);
    expect(frameIndexAt(run, 9999)).toBe(80);
  });
});

describe('diagnose', () => {
  const floor = 0.09;
  it('reads the three signals', () => {
    expect(diagnose({ trainLoss: 0.004, valLoss: 0.46, trainModeLoss: 0.004 }, floor)).toBe('overfit');
    expect(diagnose({ trainLoss: 0.066, valLoss: 0.118, trainModeLoss: 0.14 }, floor)).toBe('good');
    expect(diagnose({ trainLoss: 0.35, valLoss: 0.39, trainModeLoss: 0.54 }, floor)).toBe('underfit');
    expect(diagnose({ trainLoss: 0.84, valLoss: 1.27, trainModeLoss: 0.11 }, floor)).toBe('mismatch');
  });

  it('treats a non-finite loss as a disagreement, not as a good fit', () => {
    expect(diagnose({ trainLoss: NaN, valLoss: 1, trainModeLoss: 1 }, floor)).toBe('mismatch');
    expect(diagnose({ trainLoss: 1, valLoss: Infinity, trainModeLoss: 1 }, floor)).toBe('mismatch');
  });
});
