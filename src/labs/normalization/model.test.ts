import { describe, expect, it } from 'vitest';
import {
  D,
  EPS,
  FEATURES,
  MAX_B,
  MAX_STEPS,
  advance,
  advanceMany,
  classify,
  evaluate,
  initialStream,
  makeBatch,
  makeRow,
  mean,
  niceHalfRange,
  normalize,
  rms,
  unbiasedVariance,
  variance,
  type LabParams,
  type Matrix,
} from './model';

const base: LabParams = {
  norm: 'batch',
  mode: 'train',
  B: 8,
  gamma: 1,
  beta: 0,
  alpha: 0.1,
  feature: 3,
  example: 2,
  warmup: 0,
  warmupB: 8,
};
const settings = (over: Partial<LabParams> = {}): LabParams => ({ ...base, ...over });
const column = (m: Matrix, j: number) => m.map((r) => r[j]);

describe('seeded data', () => {
  it('is deterministic', () => {
    expect(makeBatch(5, 4)).toEqual(makeBatch(5, 4));
    expect(makeRow(0, 0)).toHaveLength(D);
  });

  it('keeps row i when B changes: the first rows of a bigger batch are the smaller batch', () => {
    const small = makeBatch(3, 2);
    const big = makeBatch(3, 16);
    expect(big.slice(0, 2)).toEqual(small);
  });

  it('draws different rows for different batches and different examples', () => {
    expect(makeRow(1, 0)).not.toEqual(makeRow(2, 0));
    expect(makeRow(1, 0)).not.toEqual(makeRow(1, 1));
  });

  it('returns copies: editing a batch does not corrupt the cached rows', () => {
    const a = makeBatch(7, 3);
    a[0][0] = 1e9;
    expect(makeBatch(7, 3)[0][0]).not.toBe(1e9);
  });

  it('follows the feature offsets and scales over many batches', () => {
    const rows = Array.from({ length: 200 }, (_, k) => makeRow(k + 1000, 0));
    FEATURES.forEach((f, j) => {
      const col = rows.map((r) => r[j]);
      expect(Math.abs(mean(col) - f.offset)).toBeLessThan(0.35 * f.scale + 0.05);
      expect(Math.sqrt(variance(col)) / f.scale).toBeGreaterThan(0.75);
      expect(Math.sqrt(variance(col)) / f.scale).toBeLessThan(1.25);
    });
  });
});

describe('normalize', () => {
  const running = initialStream().running;

  it('BatchNorm in training: every column gets mean 0 and variance sigma^2 / (sigma^2 + eps)', () => {
    const x = makeBatch(4, 8);
    const y = normalize(x, settings(), running);
    for (let j = 0; j < D; j++) {
      const v = variance(column(x, j));
      expect(mean(column(y, j))).toBeCloseTo(0, 10);
      expect(variance(column(y, j))).toBeCloseTo(v / (v + EPS), 10);
    }
  });

  it('BatchNorm of the hand example [2, 4, 6, 8]: mean 5, variance 5, outputs +-1.342 and +-0.447', () => {
    const x: Matrix = [2, 4, 6, 8].map((v) => [v, 0, 0, 0, 0, 0]);
    expect(mean(column(x, 0))).toBe(5);
    expect(variance(column(x, 0))).toBe(5);
    expect(unbiasedVariance(column(x, 0))).toBeCloseTo(20 / 3, 12);
    const y = column(normalize(x, settings({ B: 4 }), running), 0);
    expect(y[0]).toBeCloseTo(-1.342, 3);
    expect(y[1]).toBeCloseTo(-0.447, 3);
    expect(y[2]).toBeCloseTo(0.447, 3);
    expect(y[3]).toBeCloseTo(1.342, 3);
  });

  it('gamma and beta rescale and shift: gamma 2, beta 1 on [2, 4, 6, 8]', () => {
    const x: Matrix = [2, 4, 6, 8].map((v) => [v, 0, 0, 0, 0, 0]);
    const y = column(normalize(x, settings({ gamma: 2, beta: 1 }), running), 0);
    [-1.683, 0.106, 1.894, 3.683].forEach((expected, i) => expect(y[i]).toBeCloseTo(expected, 3));
  });

  it('BatchNorm with B = 1 returns beta everywhere (variance 0, x-hat 0), without NaN', () => {
    const y = normalize(makeBatch(2, 1), settings({ beta: 1.5 }), running);
    expect(y[0].every((v) => v === 1.5)).toBe(true);
  });

  it('BatchNorm with B = 2 returns beta - gamma and beta + gamma whatever the values are', () => {
    const y = normalize(makeBatch(2, 2), settings({ gamma: 2, beta: 0.5 }), running);
    for (let j = 0; j < D; j++) {
      const pair = column(y, j).sort((a, b) => a - b);
      expect(pair[0]).toBeCloseTo(-1.5, 2);
      expect(pair[1]).toBeCloseTo(2.5, 2);
    }
  });

  it('BatchNorm output of a row depends on the other rows; LayerNorm output does not', () => {
    const rowOf = (m: Matrix) => m[1];
    const bn2 = rowOf(normalize(makeBatch(3, 2), settings({ B: 2 }), running));
    const bn8 = rowOf(normalize(makeBatch(3, 8), settings({ B: 8 }), running));
    expect(Math.max(...bn2.map((v, j) => Math.abs(v - bn8[j])))).toBeGreaterThan(0.1);
    const ln2 = rowOf(normalize(makeBatch(3, 2), settings({ norm: 'layer' }), running));
    const ln8 = rowOf(normalize(makeBatch(3, 8), settings({ norm: 'layer' }), running));
    expect(ln2).toEqual(ln8);
  });

  it('LayerNorm: every row has mean 0 and variance sigma^2 / (sigma^2 + eps)', () => {
    const x = makeBatch(9, 6);
    const y = normalize(x, settings({ norm: 'layer' }), running);
    x.forEach((row, i) => {
      const v = variance(row);
      expect(mean(y[i])).toBeCloseTo(0, 10);
      expect(variance(y[i])).toBeCloseTo(v / (v + EPS), 10);
    });
  });

  it('RMSNorm: root mean square 1, the mean is not removed, beta is ignored', () => {
    const x = makeBatch(9, 6);
    const y = normalize(x, settings({ norm: 'rms', beta: 1.5 }), running);
    x.forEach((row, i) => {
      const ms = row.reduce((a, b) => a + b * b, 0) / D;
      expect(rms(y[i]) ** 2).toBeCloseTo(ms / (ms + EPS), 10);
      expect(mean(y[i])).toBeCloseTo(mean(row) / Math.sqrt(ms + EPS), 10);
    });
    expect(Math.abs(mean(y[0]))).toBeGreaterThan(0.1);
  });

  it('RMSNorm divides each entry by sqrt(mean of squares + eps)', () => {
    const x: Matrix = [[2, 4, 6, 8, 0, 0]];
    const y = normalize(x, settings({ norm: 'rms' }), running)[0];
    const r = Math.sqrt((4 + 16 + 36 + 64) / 6 + EPS);
    [2, 4, 6, 8].forEach((v, i) => expect(y[i]).toBeCloseTo(v / r, 10));
  });

  it('RMSNorm and LayerNorm coincide when the row has mean 0, and rms^2 = mean^2 + variance', () => {
    const row = [-3, -1, 1, 3, -2, 2];
    const x: Matrix = [row];
    const ln = normalize(x, settings({ norm: 'layer' }), running)[0];
    const rn = normalize(x, settings({ norm: 'rms' }), running)[0];
    ln.forEach((v, j) => expect(rn[j]).toBeCloseTo(v, 10));
    const noisy = makeRow(1, 1);
    expect(rms(noisy) ** 2).toBeCloseTo(mean(noisy) ** 2 + variance(noisy), 9);
  });

  it('inference uses the running statistics, not the batch statistics', () => {
    const x = makeBatch(1, 8);
    const fake = { mean: Array(D).fill(10), variance: Array(D).fill(4) };
    const y = normalize(x, settings({ mode: 'infer' }), fake);
    expect(y[0][0]).toBeCloseTo((x[0][0] - 10) / Math.sqrt(4 + EPS), 10);
    // With the batch's own statistics as "running" statistics, inference equals training.
    const own = {
      mean: Array.from({ length: D }, (_, j) => mean(column(x, j))),
      variance: Array.from({ length: D }, (_, j) => variance(column(x, j))),
    };
    const a = normalize(x, settings({ mode: 'infer' }), own);
    const b = normalize(x, settings({ mode: 'train' }), own);
    a.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(b[i][j], 10)));
  });

  it('LayerNorm and RMSNorm ignore the mode and the running statistics', () => {
    const x = makeBatch(5, 4);
    const fake = { mean: Array(D).fill(99), variance: Array(D).fill(0.01) };
    for (const norm of ['layer', 'rms'] as const) {
      expect(normalize(x, settings({ norm, mode: 'infer' }), fake)).toEqual(normalize(x, settings({ norm, mode: 'train' }), running));
    }
  });

  it('does not modify its input', () => {
    const x = makeBatch(6, 4);
    const copy = x.map((r) => r.slice());
    for (const norm of ['batch', 'layer', 'rms'] as const) normalize(x, settings({ norm }), running);
    expect(x).toEqual(copy);
  });

  it('never returns NaN or Infinity, even for constant input and extreme gamma, beta', () => {
    const flat: Matrix = Array.from({ length: 4 }, () => Array(D).fill(7));
    const zero: Matrix = Array.from({ length: 4 }, () => Array(D).fill(0));
    for (const norm of ['batch', 'layer', 'rms'] as const) {
      for (const x of [flat, zero]) {
        const y = normalize(x, settings({ norm, gamma: 3, beta: -2 }), running);
        expect(y.flat().every(Number.isFinite)).toBe(true);
      }
    }
  });
});

describe('running statistics', () => {
  it('start at mean 0 and variance 1 with t = 0', () => {
    const s = initialStream();
    expect(s.k).toBe(0);
    expect(s.running.mean).toEqual(Array(D).fill(0));
    expect(s.running.variance).toEqual(Array(D).fill(1));
  });

  it('one step is (1 - alpha) * old + alpha * batch statistic, with the unbiased batch variance', () => {
    const s = advance(initialStream(), 4, 0.1);
    const col = column(makeBatch(1, 4), 2);
    expect(s.k).toBe(1);
    expect(s.running.mean[2]).toBeCloseTo(0.1 * mean(col), 12);
    expect(s.running.variance[2]).toBeCloseTo(0.9 + 0.1 * (unbiasedVariance(col) as number), 12);
    expect(s.trace).toHaveLength(1);
    expect(s.trace[0].batchVar[2]).toBeCloseTo(unbiasedVariance(col) as number, 12);
  });

  it('matches the closed form: mean_t = (1 - a)^t * mean_0 + a * sum (1 - a)^(t - j) * batch mean_j', () => {
    const a = 0.2;
    const t = 7;
    const s = advanceMany(initialStream(), t, 5, a);
    let closed = 0;
    for (let j = 1; j <= t; j++) closed += a * (1 - a) ** (t - j) * mean(column(makeBatch(j, 5), 0));
    expect(s.running.mean[0]).toBeCloseTo(closed, 10);
  });

  it('with B = 1 the mean moves but the variance is left unchanged (no variance of one value)', () => {
    const s = advance(initialStream(), 1, 0.1);
    expect(s.running.variance).toEqual(Array(D).fill(1));
    expect(s.running.mean[0]).not.toBe(0);
    expect(s.trace[0].batchVar.every((v) => v === null)).toBe(true);
  });

  it('is a pure function: the previous state is not changed', () => {
    const s0 = initialStream();
    const s1 = advance(s0, 8, 0.1);
    expect(s0.k).toBe(0);
    expect(s0.trace).toHaveLength(0);
    expect(s0.running.mean).toEqual(Array(D).fill(0));
    expect(s1.k).toBe(1);
  });

  it('after many steps the estimates are close to the true offsets and variances', () => {
    const s = advanceMany(initialStream(), 150, 16, 0.1);
    FEATURES.forEach((f, j) => {
      expect(Math.abs(s.running.mean[j] - f.offset)).toBeLessThan(0.5 * f.scale + 0.1);
      expect(s.running.variance[j] / f.scale ** 2).toBeGreaterThan(0.6);
      expect(s.running.variance[j] / f.scale ** 2).toBeLessThan(1.6);
    });
  });

  it('stops at MAX_STEPS', () => {
    const s = advanceMany(initialStream(), MAX_STEPS + 5, 2, 0.1);
    expect(s.k).toBe(MAX_STEPS);
  });
});

describe('evaluate', () => {
  it('picks a column for BatchNorm and a row for LayerNorm and RMSNorm', () => {
    const bn = evaluate(settings({ feature: 4 }), initialStream());
    expect(bn.axis).toBe('column');
    expect(bn.group).toBe(3);
    expect(bn.before.values).toEqual(column(bn.x, 3));
    const ln = evaluate(settings({ norm: 'layer', example: 5 }), initialStream());
    expect(ln.axis).toBe('row');
    expect(ln.group).toBe(4);
    expect(ln.before.values).toEqual(ln.x[4]);
  });

  it('clamps the highlighted example to the rows that exist, and B to its range', () => {
    expect(evaluate(settings({ norm: 'layer', example: 9, B: 3 }), initialStream()).group).toBe(2);
    expect(evaluate(settings({ B: 99 }), initialStream()).B).toBe(MAX_B);
    expect(evaluate(settings({ B: 0 }), initialStream()).B).toBe(1);
  });

  it('reports the largest absolute entries', () => {
    const ev = evaluate(settings(), initialStream());
    expect(ev.maxAbsIn).toBe(Math.max(...ev.x.flat().map(Math.abs)));
    expect(ev.maxAbsOut).toBe(Math.max(...ev.y.flat().map(Math.abs)));
  });
});

describe('classify', () => {
  it('names the situations of the lab', () => {
    const init = initialStream();
    const check = (over: Partial<LabParams>, stream = init) => classify(settings(over), evaluate(settings(over), stream));
    expect(check({ B: 8 })).toBe('batchStats');
    expect(check({ B: 2 })).toBe('pair');
    expect(check({ B: 1 })).toBe('single');
    expect(check({ norm: 'layer', B: 1 })).toBe('perExample');
    expect(check({ norm: 'rms', mode: 'infer' })).toBe('perExample');
    expect(check({ mode: 'infer' })).toBe('stale');
    expect(check({ mode: 'infer' }, advanceMany(init, 120, 16, 0.1))).toBe('runningOk');
  });
});

describe('niceHalfRange', () => {
  it('returns 4 times a power of two that holds the data, and is finite for bad input', () => {
    expect(niceHalfRange(0)).toBe(4);
    expect(niceHalfRange(3.9)).toBe(4);
    expect(niceHalfRange(4.5)).toBe(8);
    expect(niceHalfRange(17)).toBe(32);
    expect(niceHalfRange(NaN)).toBe(4);
    expect(Number.isFinite(niceHalfRange(Infinity))).toBe(true);
  });
});
