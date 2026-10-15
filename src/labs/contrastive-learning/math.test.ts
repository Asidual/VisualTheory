import { describe, expect, it } from 'vitest';
import { analyseHand, defaultHand } from './hand';
import {
  UNIFORM_CIRCLE,
  alignment,
  clipLoss,
  hardestNegative,
  infoNceRow,
  knnAccuracy,
  logSumExp,
  negativeShares,
  softmax,
  uniformity,
  unit,
} from './math';

describe('softmax and InfoNCE', () => {
  it('softmax sums to 1 and survives a tiny temperature', () => {
    const p = softmax([1, -1, 0.5], 1e-4);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(p.every(Number.isFinite)).toBe(true);
    expect(p[0]).toBeCloseTo(1, 12);
  });

  it('logSumExp does not overflow', () => {
    expect(logSumExp([1000, 1000])).toBeCloseTo(1000 + Math.LN2, 9);
  });

  it('the loss of one row matches the hand computation (0.9, 0.5, 0.1, −0.3)', () => {
    const sims = [0.9, 0.5, 0.1, -0.3];
    const e = sims.map((s) => Math.exp(s));
    const manual = -Math.log(e[0] / e.reduce((a, b) => a + b, 0));
    expect(infoNceRow(sims, 0, 1).loss).toBeCloseTo(manual, 12);
    expect(infoNceRow(sims, 0, 1).loss).toBeCloseTo(0.884, 3);
    expect(infoNceRow(sims, 0, 0.1).loss).toBeCloseTo(0.0185, 4);
  });

  it('a perfectly uninformative row costs ln N', () => {
    expect(infoNceRow([0.3, 0.3, 0.3, 0.3, 0.3], 2, 0.5).loss).toBeCloseTo(Math.log(5), 12);
  });

  it('the gradient is (p − 1[pos]) / τ, it sums to 0 and matches finite differences', () => {
    const sims = [0.9, 0.5, 0.1, -0.3];
    const tau = 0.3;
    const { grad, probs } = infoNceRow(sims, 0, tau);
    expect(grad[0]).toBeCloseTo((probs[0] - 1) / tau, 12);
    expect(grad[2]).toBeCloseTo(probs[2] / tau, 12);
    expect(grad.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 12);
    sims.forEach((_, j) => {
      const h = 1e-6;
      const up = [...sims];
      const down = [...sims];
      up[j] += h;
      down[j] -= h;
      const numeric = (infoNceRow(up, 0, tau).loss - infoNceRow(down, 0, tau).loss) / (2 * h);
      expect(grad[j]).toBeCloseTo(numeric, 6);
    });
  });

  it('the hardest negative and the shares', () => {
    const { probs } = infoNceRow([0.9, 0.5, 0.1, -0.3], 0, 1);
    expect(hardestNegative(probs, 0)).toBe(1);
    const shares = negativeShares(probs, 0);
    expect(shares[0]).toBe(0);
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(shares[1]).toBeCloseTo(0.4718, 3);
  });
});

describe('CLIP loss', () => {
  const sims = [
    [0.9, 0.3],
    [0.5, 0.6],
  ];
  it('is the mean of the row loss and the column loss, and they differ here', () => {
    const { rows, cols, loss } = clipLoss(sims, 0.5);
    expect(rows).toBeCloseTo(0.4307, 3);
    expect(cols).toBeCloseTo(0.4042, 3);
    expect(loss).toBeCloseTo((rows + cols) / 2, 12);
  });
  it('the transpose swaps rows and columns and keeps the symmetric loss', () => {
    const t = [
      [0.9, 0.5],
      [0.3, 0.6],
    ];
    const a = clipLoss(sims, 0.5);
    const b = clipLoss(t, 0.5);
    expect(b.rows).toBeCloseTo(a.cols, 12);
    expect(b.cols).toBeCloseTo(a.rows, 12);
    expect(b.loss).toBeCloseTo(a.loss, 12);
  });
});

describe('alignment, uniformity, k-NN', () => {
  it('uniformity of evenly spaced points is close to the closed form −4 + ln I₀(4)', () => {
    const z = Array.from({ length: 360 }, (_, i) => unit(i));
    // the pairs of a point with itself are left out: the mean over i ≠ j is (n·E − 1) / (n − 1), E = exp(−4)·I₀(4)
    expect(uniformity(z)).toBeCloseTo(Math.log((360 * Math.exp(UNIFORM_CIRCLE) - 1) / 359), 3);
    // I₀(4) = Σ (4/2)^(2k) / (k!)² : the closed form of the constant
    let i0 = 0;
    let term = 1;
    for (let k = 0; k < 60; k++) {
      i0 += term;
      term *= 4 / ((k + 1) * (k + 1));
    }
    expect(-4 + Math.log(i0)).toBeCloseTo(UNIFORM_CIRCLE, 4);
  });
  it('uniformity of a single point is 0 and alignment of identical views is 0', () => {
    const z = Array.from({ length: 10 }, () => unit(30));
    expect(uniformity(z)).toBeCloseTo(0, 12);
    expect(alignment(z, z)).toBe(0);
  });
  it('alignment of two views 90° apart is 2', () => {
    expect(alignment([unit(0)], [unit(90)])).toBeCloseTo(2, 12);
  });
  it('k-NN is perfect on separated groups and ignores the point itself', () => {
    const z = [...Array.from({ length: 8 }, (_, i) => unit(10 + i)), ...Array.from({ length: 8 }, (_, i) => unit(190 + i))];
    const labels = [...Array(8).fill(0), ...Array(8).fill(1)];
    expect(knnAccuracy(z, labels, 3)).toBe(1);
  });
});

describe('the by-hand batch', () => {
  it('has the positive on the diagonal as the most similar item for the first row', () => {
    const a = analyseHand(defaultHand);
    expect(a.sims).toHaveLength(6);
    expect(a.sims[0][0]).toBeGreaterThan(a.sims[0][1]);
    expect(a.sims[0][0]).toBeCloseTo(Math.cos((8 * Math.PI) / 180), 12);
  });
  it('the mean batch loss is the mean of the six row losses', () => {
    const a = analyseHand({ ...defaultHand, tau: 0.2 });
    const manual = a.sims.reduce((acc, r, i) => acc + infoNceRow(r, i, 0.2).loss, 0) / 6;
    expect(a.batchLoss).toBeCloseTo(manual, 12);
  });
});
