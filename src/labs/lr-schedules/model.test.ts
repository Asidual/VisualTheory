import { describe, expect, it } from 'vitest';
import {
  CONVERGED_BELOW,
  DIM,
  FINAL_WINDOW,
  TOTAL_STEPS,
  classify,
  comparisonSchedule,
  gaussians,
  learningRate,
  lossAt,
  mulberry32,
  noiseFloor,
  schedule,
  simulate,
  type Problem,
  type ScheduleParams,
} from './model';

const base: ScheduleParams = { kind: 'constant', etaMax: 1, warmup: 0, gamma: 0.5, interval: 40, etaMin: 0 };
const plain: Problem = { a: 0.1, b: 0, theta0: 6, sigma: 0.5 };
const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;

describe('learningRate', () => {
  it('constant: eta_max at every step', () => {
    expect(schedule(base).every((v) => v === 1)).toBe(true);
    expect(schedule(base)).toHaveLength(TOTAL_STEPS);
  });

  it('linear warmup reaches eta_max at step W - 1 and the decay starts at eta_max', () => {
    const p = { ...base, kind: 'cosine' as const, etaMax: 0.1, warmup: 4 };
    [0.025, 0.05, 0.075, 0.1].forEach((v, t) => expect(learningRate(t, p, 24)).toBeCloseTo(v, 12));
    expect(learningRate(4, p, 24)).toBeCloseTo(0.1, 12); // s = 0
  });

  it('cosine with warmup: the values quoted in the lesson (eta_max 0.1, eta_min 0, W 4, T 24)', () => {
    const p = { ...base, kind: 'cosine' as const, etaMax: 0.1, warmup: 4 };
    expect(learningRate(9, p, 24)).toBeCloseTo(0.0853553, 6); // s = 5, T' = 20
    expect(learningRate(14, p, 24)).toBeCloseTo(0.05, 12); // s = 10
    expect(learningRate(19, p, 24)).toBeCloseTo(0.0146447, 6); // s = 15
    expect(learningRate(23, p, 24)).toBeCloseTo(0.000616, 6); // s = 19
  });

  it('cosine with warmup: the values of the pen-and-paper exercise (eta_max 0.2, eta_min 0.02, W 5, T 25)', () => {
    const p = { ...base, kind: 'cosine' as const, etaMax: 0.2, etaMin: 0.02, warmup: 5 };
    [0.04, 0.08, 0.12, 0.16, 0.2].forEach((v, t) => expect(learningRate(t, p, 25)).toBeCloseTo(v, 12));
    expect(learningRate(5, p, 25)).toBeCloseTo(0.2, 12);
    expect(learningRate(10, p, 25)).toBeCloseTo(0.17364, 5);
    expect(learningRate(15, p, 25)).toBeCloseTo(0.11, 12);
    expect(learningRate(20, p, 25)).toBeCloseTo(0.04636, 5);
  });

  it('cosine decreases monotonically after the warmup and ends near eta_min', () => {
    const etas = schedule({ ...base, kind: 'cosine', warmup: 10 });
    for (let t = 10; t < etas.length - 1; t++) expect(etas[t + 1]).toBeLessThanOrEqual(etas[t]);
    expect(etas[etas.length - 1]).toBeLessThan(1e-3);
  });

  it('step: multiplies by gamma every S steps; exponential: smoothly, same value at multiples of S', () => {
    const step = { ...base, kind: 'step' as const };
    const exp = { ...base, kind: 'exponential' as const };
    expect(learningRate(39, step)).toBe(1);
    expect(learningRate(40, step)).toBe(0.5);
    expect(learningRate(80, step)).toBe(0.25);
    expect(learningRate(40, exp)).toBeCloseTo(0.5, 12);
    expect(learningRate(20, exp)).toBeCloseTo(Math.SQRT1_2, 12);
    expect(learningRate(20, step)).toBe(1);
  });

  it('decay starts after the warmup', () => {
    const p = { ...base, kind: 'step' as const, warmup: 10 };
    expect(learningRate(49, p)).toBe(1);
    expect(learningRate(50, p)).toBe(0.5);
  });

  it('never returns NaN or a negative value for values inside the slider ranges', () => {
    for (const kind of ['constant', 'step', 'exponential', 'cosine'] as const) {
      for (const warmup of [0, 1, 20, 60]) {
        for (const v of schedule({ ...base, kind, warmup, etaMax: 3, gamma: 0.1, interval: 2 })) {
          expect(Number.isFinite(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});

describe('seeded noise', () => {
  it('is reproducible and has mean ~0 and variance ~1', () => {
    expect(gaussians(3, 50)).toEqual(gaussians(3, 50));
    expect(gaussians(3, 50)).not.toEqual(gaussians(4, 50));
    const xs = gaussians(1, 20000);
    expect(Math.abs(mean(xs))).toBeLessThan(0.03);
    expect(mean(xs.map((v) => v * v))).toBeGreaterThan(0.95);
    expect(mean(xs.map((v) => v * v))).toBeLessThan(1.05);
  });

  it('mulberry32 stays in [0, 1)', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('simulate', () => {
  it('is deterministic for a given seed and uses the same noise for two schedules', () => {
    expect(simulate(plain, base, 1)).toEqual(simulate(plain, base, 1));
    const a = simulate(plain, base, 1);
    const b = simulate(plain, { ...base, kind: 'step' }, 1);
    // Identical until the first learning-rate change (step 40): same noise, same eta.
    expect(a.loss.slice(0, 41)).toEqual(b.loss.slice(0, 41));
    expect(a.loss[60]).not.toBe(b.loss[60]);
  });

  it('starts at the true loss of theta_0: the mean of D copies of a/2 theta^2', () => {
    expect(DIM).toBe(10);
    expect(simulate(plain, base, 1).loss[0]).toBeCloseTo(0.05 * 36, 12);
    expect(lossAt(plain, 6)).toBeCloseTo(1.8, 12);
  });

  it('constant eta settles on the noise floor eta sigma^2 / (2 (2 - eta a))', () => {
    const floor = noiseFloor(0.1, 0.5, 1);
    expect(floor).toBeCloseTo(0.0658, 4);
    // Average of the last window over many noise draws.
    const finals = Array.from({ length: 40 }, (_, s) => simulate(plain, base, s + 1).finalLoss);
    expect(mean(finals)).toBeGreaterThan(0.8 * floor);
    expect(mean(finals)).toBeLessThan(1.25 * floor);
    expect(noiseFloor(0.1, 0.5, 0.1)).toBeCloseTo(0.00628, 5);
    expect(noiseFloor(0.1, 0.5, 2)).toBeCloseTo(0.1389, 4);
  });

  it('progress follows the area under the schedule: deterministic loss = L0 exp(-2 a sum eta)', () => {
    const noiseless: Problem = { ...plain, sigma: 0 };
    const p = { ...base, kind: 'step' as const, interval: 3 };
    const area = schedule(p).reduce((s, v) => s + v, 0);
    expect(area).toBeCloseTo(6, 2);
    const final = simulate(noiseless, p, 1).loss.at(-1)!;
    expect(final / 1.8).toBeCloseTo(Math.exp(-2 * 0.1 * area), 1);
    expect(Math.exp(-2 * 0.1 * 6)).toBeCloseTo(0.3012, 4);
    expect(Math.exp(-2 * 0.1 * 20)).toBeCloseTo(0.0183, 4);
  });

  it('flags divergence and stops, without NaN in the recorded values', () => {
    const sharp: Problem = { a: 0.1, b: 0.1, theta0: 6, sigma: 0.5 };
    const r = simulate(sharp, { ...base, kind: 'cosine' }, 1);
    expect(r.diverged).toBe(true);
    expect(r.divergedAt).toBeLessThanOrEqual(3);
    expect(r.loss.length).toBe(r.divergedAt! + 1);
    expect(r.loss.every((v) => Number.isFinite(v))).toBe(true);
    expect(r.finalLoss).toBe(Infinity);
    expect(classify(r)).toBe('diverged');
  });

  it('the final loss is the mean of the last FINAL_WINDOW values', () => {
    const r = simulate(plain, base, 2);
    expect(r.finalLoss).toBeCloseTo(mean(r.loss.slice(-FINAL_WINDOW)), 12);
    expect(r.loss).toHaveLength(TOTAL_STEPS + 1);
  });

  it('classifies converged and noisy runs around the threshold', () => {
    expect(classify(simulate(plain, { ...base, kind: 'cosine' }, 1))).toBe('converged');
    expect(classify(simulate(plain, base, 1))).toBe('noisy');
    expect(CONVERGED_BELOW).toBe(0.015);
  });
});

describe('comparisonSchedule', () => {
  it('builds the constant and the no-warmup comparisons, or nothing', () => {
    const p = { ...base, kind: 'cosine' as const, warmup: 20 };
    expect(comparisonSchedule(p, 'none')).toBeNull();
    expect(comparisonSchedule(p, 'constant')).toMatchObject({ kind: 'constant', warmup: 0 });
    expect(comparisonSchedule(p, 'noWarmup')).toMatchObject({ kind: 'cosine', warmup: 0 });
  });
});
