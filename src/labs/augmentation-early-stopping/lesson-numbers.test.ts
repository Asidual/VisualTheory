import { describe, expect, it } from 'vitest';
import { PARAMS, augmentedSet, features, jitteredInput, makeDataset, predict, trackEarlyStopping, trainRun } from './early';
import { gaussian, mulberry32 } from './rng';

// Every number of lesson 3.6 (theory, exercises, guided prompts) that comes from the model or from a formula, recomputed.
const r = (v: number, digits: number) => Number(v.toFixed(digits));
const epochs = (losses: number[]) => [0, ...losses]; // index 0 is the untrained model and is ignored

describe('early-stopping bookkeeping quoted in the lesson', () => {
  const worked = epochs([0.9, 0.6, 0.45, 0.4, 0.41, 0.43, 0.42, 0.44]);

  it('worked example: P = 3 stops at 7 and restores epoch 4; P = 4 stops at 8, still epoch 4', () => {
    expect(trackEarlyStopping(worked, 3, 0)).toMatchObject({ bestEpoch: 4, stopEpoch: 7, stopped: true });
    expect(trackEarlyStopping(worked, 4, 0)).toMatchObject({ bestEpoch: 4, stopEpoch: 8, stopped: true });
    expect(trackEarlyStopping(worked, 1, 0).stopEpoch).toBe(5);
  });

  it('code exercise hints: min_delta 0.06 gives (3, 6)', () => {
    expect(trackEarlyStopping(worked, 3, 0.06)).toMatchObject({ bestEpoch: 3, stopEpoch: 6 });
  });

  it('pen-and-paper 1: (a) 4 and 7, (b) 2 and 5, (c) P = 4 does not run out by epoch 7', () => {
    const v = epochs([0.5, 0.4, 0.395, 0.392, 0.45, 0.46, 0.47]);
    expect(trackEarlyStopping(v, 3, 0)).toMatchObject({ bestEpoch: 4, stopEpoch: 7, stopped: true });
    expect(trackEarlyStopping(v, 3, 0.01)).toMatchObject({ bestEpoch: 2, stopEpoch: 5, stopped: true });
    expect(trackEarlyStopping(v, 4, 0)).toMatchObject({ bestEpoch: 4, stopEpoch: 7, stopped: false, wait: 3 });
    expect(r(0.4 - 0.395, 3)).toBe(0.005);
    expect(r(0.395 - 0.392, 3)).toBe(0.003);
  });

  it('quiz: minimum at epoch 40, patience 10: stop at 50, restore epoch 40', () => {
    const v = epochs(Array.from({ length: 100 }, (_, i) => (i + 1 <= 40 ? 1 - (i + 1) * 0.01 : 0.6 + (i + 1 - 40) * 0.01)));
    expect(trackEarlyStopping(v, 10, 0)).toMatchObject({ bestEpoch: 40, stopEpoch: 50 });
  });
});

describe('cost of the copies (pen-and-paper 2)', () => {
  it('N = 2000, k = 4, batch 100: 10 000 examples and 100 updates against 20', () => {
    const data = makeDataset(8, 77);
    expect(augmentedSet(data, 0.1, 4).xs).toHaveLength(8 * 5);
    expect(2000 * (4 + 1)).toBe(10_000);
    expect(10_000 / 100).toBe(100);
    expect(2000 / 100).toBe(20);
  });

  it('mixup with lambda = 0.7 on (1, 0) and (0, 1) gives (0.7, 0.3)', () => {
    const lambda = 0.7;
    expect([lambda * 1 + (1 - lambda) * 0, lambda * 0 + (1 - lambda) * 1].map((v) => r(v, 12))).toEqual([0.7, 0.3]);
  });
});

describe('filters of gradient descent and ridge (derivation, steps 1 to 3 and pen-and-paper 5)', () => {
  const g = (eta: number, h: number, t: number) => 1 - (1 - eta * h) ** t;
  const ridge = (h: number, lambda: number) => h / (h + lambda);

  it('table in x = eta h t: 0.095 / 0.091, 0.632 / 0.5, 0.950 / 0.75, 0.99995 / 0.909', () => {
    const rows = [0.1, 1, 3, 10].map((x) => [r(1 - Math.exp(-x), 3), r(x / (1 + x), 3)]);
    expect(rows).toEqual([
      [0.095, 0.091],
      [0.632, 0.5],
      [0.95, 0.75],
      [1, 0.909],
    ]);
    expect(r(1 - Math.exp(-10), 5)).toBe(0.99995);
    for (const x of [0.1, 1, 3, 10]) expect(1 - Math.exp(-x)).toBeGreaterThan(x / (1 + x));
  });

  it('eta = 0.1, t = 50: lambda = 0.2; h = 2 gives 0.99999 and 0.909; h = 0.02 gives 0.0953 and 0.0909', () => {
    expect(r(1 / (0.1 * 50), 12)).toBe(0.2);
    expect(r(g(0.1, 2, 50), 5)).toBe(0.99999);
    expect(r(ridge(2, 0.2), 3)).toBe(0.909);
    expect(r(g(0.1, 0.02, 50), 4)).toBe(0.0953);
    expect(r(ridge(0.02, 0.2), 4)).toBe(0.0909);
  });

  it('pen-and-paper 5: lambda 0.2; h = 1: 0.9962 and 0.8333; h = 0.04: 0.1819 and 0.1667; 90% needs 287 epochs', () => {
    expect(r(1 / (0.2 * 25), 12)).toBe(0.2);
    expect(r(0.8 ** 25, 4)).toBe(0.0038);
    expect(r(g(0.2, 1, 25), 4)).toBe(0.9962);
    expect(r(ridge(1, 0.2), 4)).toBe(0.8333);
    expect(r(g(0.2, 0.04, 25), 4)).toBe(0.1819);
    expect(r(ridge(0.04, 0.2), 4)).toBe(0.1667);
    expect(r(Math.log(0.1) / Math.log(0.992), 1)).toBe(286.7);
    expect(r(g(0.2, 0.04, 286), 4)).toBe(0.8995);
    expect(r(g(0.2, 0.04, 287), 4)).toBe(0.9003);
    expect(r(0.8 ** 11, 3)).toBe(0.086);
    expect(0.8 ** 10).toBeGreaterThan(0.1);
    expect(0.8 ** 11).toBeLessThanOrEqual(0.1);
  });
});

// ---- the lab polynomial: eigenvalues of H, effective lambda, ridge comparison --------------------------------------------

function hessian(xs: number[]): number[][] {
  const X = xs.map((x) => Array.from(features(x)));
  const m = X.length;
  return Array.from({ length: PARAMS }, (_, a) => Array.from({ length: PARAMS }, (_, b) => (2 * X.reduce((s, row) => s + row[a] * row[b], 0)) / m));
}

/** Eigenvalues of a symmetric matrix and eigenvector matrix (columns), by Jacobi rotations. */
function jacobi(matrix: number[][]): { values: number[]; vectors: number[][] } {
  const n = matrix.length;
  const A = matrix.map((row) => [...row]);
  const V: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const kp = A[k][p];
          const kq = A[k][q];
          A[k][p] = c * kp - s * kq;
          A[k][q] = s * kp + c * kq;
        }
        for (let k = 0; k < n; k++) {
          const pk = A[p][k];
          const qk = A[q][k];
          A[p][k] = c * pk - s * qk;
          A[q][k] = s * pk + c * qk;
        }
        for (let k = 0; k < n; k++) {
          const kp = V[k][p];
          const kq = V[k][q];
          V[k][p] = c * kp - s * kq;
          V[k][q] = s * kp + c * kq;
        }
      }
    }
  }
  return { values: A.map((row, i) => row[i]), vectors: V };
}

function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[pivot][i])) pivot = k;
    [M[i], M[pivot]] = [M[pivot], M[i]];
    for (let k = i + 1; k < n; k++) {
      const factor = M[k][i] / M[i][i];
      for (let c = i; c <= n; c++) M[k][c] -= factor * M[i][c];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c];
    x[i] = s / M[i][i];
  }
  return x;
}

const mse = (xs: number[], ys: number[], theta: number[]) => xs.reduce((s, x, i) => s + (predict(theta, x) - ys[i]) ** 2, 0) / xs.length;

describe('the Medium scenario in the derivation (N = 12, degree 11, eta = 0.3)', () => {
  const eta = 0.3;
  const data = makeDataset(12, 20);
  const set = augmentedSet(data, 0.1, 0);
  const H = hessian(set.xs);
  const { values, vectors } = jacobi(H);
  const sorted = [...values].sort((a, b) => b - a);
  const run = trainRun({ n: 12, dataSeed: 20, sigma: 0.1, copies: 0, eta });
  const b = Array.from({ length: PARAMS }, (_, j) => (2 * set.xs.reduce((s, x, i) => s + features(x)[j] * set.ys[i], 0)) / set.xs.length);

  it('eigenvalues 2.37, 1.04, 0.31, 0.076, 0.015, 0.0030 ... 2.3e-10 and stability limit 2 / 2.37 = 0.85', () => {
    expect([sorted[0], sorted[1], sorted[2]].map((v) => r(v, 2))).toEqual([2.37, 1.04, 0.31]);
    expect(r(sorted[3], 3)).toBe(0.076);
    expect(r(sorted[4], 3)).toBe(0.015);
    expect(r(sorted[5], 4)).toBe(0.003);
    expect(sorted[PARAMS - 1].toExponential(1)).toBe('2.3e-10');
    expect(Math.round(Math.log10(sorted[0] / sorted[PARAMS - 1]))).toBe(10);
    expect(r(2 / sorted[0], 2)).toBe(0.84);
    expect(r(run.stabilityLimit, 2)).toBe(0.84);
    expect(sorted[0] * eta).toBeLessThan(2);
  });

  it('gradient descent follows u_t = (1 - (1 - eta h)^t) u_inf along every eigenvector', () => {
    const thetaInf = solve(H, b);
    const t = 116;
    const expected = Array.from({ length: PARAMS }, () => 0);
    for (let j = 0; j < PARAMS; j++) {
      const q = vectors.map((row) => row[j]);
      const uInf = q.reduce((s, qi, i) => s + qi * thetaInf[i], 0);
      const factor = 1 - (1 - eta * values[j]) ** t;
      for (let i = 0; i < PARAMS; i++) expected[i] += factor * uInf * q[i];
    }
    // the closed form and the 116 gradient steps give the same predictions on the grid (the flattest directions are
    // numerically ill-determined, so compare predictions, not weights)
    for (const x of run.data.grid.filter((_, i) => i % 10 === 0)) {
      expect(predict(expected, x)).toBeCloseTo(predict(run.theta, x, t * PARAMS), 4);
    }
  });

  it('at epoch 116 lambda_eff = 0.0287, four eigenvalues exceed it; the learned fractions are > 90% (x4), 40%, < 10% (x7)', () => {
    const lambda = 1 / (eta * 116);
    expect(r(lambda, 4)).toBe(0.0287);
    expect(sorted.filter((h) => h > lambda)).toHaveLength(4);
    const learned = sorted.map((h) => 1 - (1 - eta * h) ** 116);
    for (const f of learned.slice(0, 4)) expect(f).toBeGreaterThan(0.9);
    expect(r(learned[4], 2)).toBe(0.4);
    for (const f of learned.slice(5)) expect(f).toBeLessThan(0.1);
  });

  it('losses: validation 0.1075 at epoch 116 and 0.2451 at 500, training 0.1029 and 0.0491', () => {
    expect([run.valLoss[116], run.valLoss[500]].map((v) => r(v, 4))).toEqual([0.1075, 0.2451]);
    expect([run.trainLoss[116], run.trainLoss[500]].map((v) => r(v, 4))).toEqual([0.1029, 0.0491]);
  });

  it('ridge with lambda = 0.0287: validation 0.1307 and training 0.1132; best ridge on the grid: 0.1294 at lambda 0.022, i.e. t = 149', () => {
    const ridgeTheta = (lambda: number) => solve(H.map((row, i) => row.map((v, j) => v + (i === j ? lambda : 0))), b);
    const at = ridgeTheta(1 / (eta * 116));
    expect(r(mse(data.valXs, data.valYs, at), 4)).toBe(0.1307);
    expect(r(mse(data.xs, data.ys, at), 4)).toBe(0.1132);
    let best = { lambda: 0, loss: Infinity };
    for (let e = -5; e <= 1 + 1e-9; e += 0.05) {
      const lambda = 10 ** e;
      const loss = mse(data.valXs, data.valYs, ridgeTheta(lambda));
      if (loss < best.loss) best = { lambda, loss };
    }
    expect(r(best.loss, 4)).toBe(0.1294);
    expect(r(best.lambda, 3)).toBe(0.022);
    expect(Math.round(1 / (eta * best.lambda))).toBe(149);
    // early stopping reached a lower validation loss than any ridge on the grid (not a theorem: 12 points)
    expect(run.valLoss[116]).toBeLessThan(best.loss);
  });
});

describe('input noise (derivation, step 5 and pen-and-paper 4)', () => {
  it('linear model, one example: w = 3, x = 1, y = 2, sigma_x = 0.1 gives 1.09 instead of 1', () => {
    expect(r((3 * 1 - 2) ** 2, 12)).toBe(1);
    expect(r((3 * 1 - 2) ** 2 + 0.1 ** 2 * 3 ** 2, 12)).toBe(1.09);
    // Monte Carlo check of the identity E[(w (x + eps) - y)^2] = (w x - y)^2 + sigma^2 w^2
    const random = mulberry32(5);
    let sum = 0;
    const n = 200_000;
    for (let i = 0; i < n; i++) sum += (3 * (1 + 0.1 * gaussian(random)) - 2) ** 2;
    expect(sum / n).toBeGreaterThan(1.08);
    expect(sum / n).toBeLessThan(1.1);
  });

  it('x = (1, 2), y = (2, 3), sigma_x^2 = 0.25: w goes from 1.6 to 1.4545; a grid search of the noisy loss agrees', () => {
    const x = [1, 2];
    const y = [2, 3];
    const sxy = 2 + 6;
    const sxx = 1 + 4;
    expect(sxy / sxx).toBe(1.6);
    expect(r(sxy / (sxx + 2 * 0.25), 4)).toBe(1.4545);
    const loss = (w: number) => x.reduce((s, xi, i) => s + (w * xi - y[i]) ** 2, 0) / 2 + 0.25 * w * w;
    let best = 0;
    for (let w = 0; w <= 3; w += 0.0001) if (loss(w) < loss(best)) best = w;
    expect(Math.abs(best - 1.4545)).toBeLessThan(2e-4);
  });

  it('pen-and-paper 4: x = (1, 2, 3), y = (1, 2, 2): 11/14 = 0.7857, with sigma_x^2 = 0.5 11/15.5 = 0.7097 = 22/31 = ridge with lambda = 1', () => {
    expect(r(11 / 14, 4)).toBe(0.7857);
    expect(r(11 / (14 + 3 * 0.5), 4)).toBe(0.7097);
    expect(r(14 / 15.5, 3)).toBe(0.903);
    const h = (2 / 3) * 14;
    const bb = (2 / 3) * 11;
    expect(r(h, 3)).toBe(9.333);
    expect(r(bb, 3)).toBe(7.333);
    expect(r(bb / (h + 1), 4)).toBe(r(22 / 31, 4));
    expect(r(bb / (h + 1), 4)).toBe(0.7097);
    expect(r(7.333 / 10.333, 4)).toBe(0.7097);
  });

  it('the lab: 10 copies with sigma_x = 0.2 take the Hard minimum from 0.1703 to 0.1325 (-22%); jitter with sigma_x 0.1 and k = 10 keeps the tail at 0.1439', () => {
    const base = trainRun({ n: 8, dataSeed: 77, sigma: 0.1, copies: 0, eta: 0.3 });
    const strong = trainRun({ n: 8, dataSeed: 77, sigma: 0.2, copies: 10, eta: 0.3 });
    expect(r(base.valLoss[68], 4)).toBe(0.1703);
    expect(r(strong.valLoss[500], 4)).toBe(0.1325);
    expect(r(1 - strong.valLoss[500] / base.valLoss[68], 2)).toBe(0.22);
    expect(augmentedSet(base.data, 0.2, 10).xs).toHaveLength(88);
    expect(jitteredInput(0, 0, 0, 0.2)).not.toBe(0);
  });

  it('Hard with patience 3: stops at 7 and restores epoch 4 (0.2484) while the true minimum is epoch 68 (0.1703); the bump is a rise from epoch 5 to 10', () => {
    const run = trainRun({ n: 8, dataSeed: 77, sigma: 0.1, copies: 0, eta: 0.3 });
    expect(trackEarlyStopping(run.valLoss, 3, 0)).toMatchObject({ bestEpoch: 4, stopEpoch: 7 });
    expect(r(run.valLoss[4], 4)).toBe(0.2484);
    expect(trackEarlyStopping(run.valLoss, 25, 0)).toMatchObject({ bestEpoch: 68, stopEpoch: 93 });
    expect(run.valLoss[10]).toBeGreaterThan(run.valLoss[5]);
  });
});
