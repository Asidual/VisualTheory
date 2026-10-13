import { describe, expect, it } from 'vitest';
import {
  countZeros,
  dataGradient,
  dataLoss,
  elasticNetSolution,
  lambdaMax,
  lossLevelCurve,
  makeDataset,
  mixOf,
  norm2,
  olsSolution,
  penaltyBall,
  penaltyShape,
  regularizationPath,
  ridgeSolution,
  softThreshold,
  solve,
  solveLinear,
  weightDecayStep,
  type DatasetSpec,
} from './model';

const spec2: DatasetSpec = { id: 't2', seed: 6, n: 40, groups: [0, 0], rho: 0.95, beta: [1, 1], sigma: 1 };
const spec8: DatasetSpec = {
  id: 't8',
  seed: 3,
  n: 60,
  groups: [-1, -1, -1, -1, -1, -1, -1, -1],
  rho: 0,
  beta: [3, -1.5, 0.8, 0.4, 0, 0, 0, 0],
  sigma: 1.5,
};
const small = makeDataset(spec2);
const wide = makeDataset(spec8);

describe('softThreshold', () => {
  it('shrinks by t and clips to exactly zero inside [−t, t]', () => {
    expect(softThreshold(3, 1)).toBe(2);
    expect(softThreshold(-3, 1)).toBe(-2);
    expect(softThreshold(0.7, 1)).toBe(0);
    expect(softThreshold(-1, 1)).toBe(0);
  });
});

describe('datasets', () => {
  it('are reproducible', () => {
    expect(makeDataset(spec2).b).toEqual(small.b);
    expect(makeDataset(spec8).C).toEqual(wide.C);
  });

  it('have unit-variance features (ones on the diagonal of C) and correlations in [−1, 1]', () => {
    for (const data of [small, wide]) {
      for (let j = 0; j < data.p; j++) {
        expect(data.C[j][j]).toBeCloseTo(1, 12);
        for (let k = 0; k < data.p; k++) {
          expect(data.C[j][k]).toBeCloseTo(data.C[k][j], 12);
          expect(Math.abs(data.C[j][k])).toBeLessThanOrEqual(1 + 1e-12);
        }
      }
    }
  });

  it('give twin features a correlation near the requested one', () => {
    expect(small.C[0][1]).toBeGreaterThan(0.93);
    expect(small.C[0][1]).toBeLessThan(0.98);
  });
});

describe('least squares, ridge and lasso', () => {
  it('olsSolution makes the data-loss gradient zero', () => {
    const grad = dataGradient(wide, olsSolution(wide));
    for (const g of grad) expect(Math.abs(g)).toBeLessThan(1e-9);
  });

  it('solveLinear solves a small system', () => {
    expect(solveLinear([[2, 1], [1, 3]], [3, 5])[0]).toBeCloseTo(0.8, 12);
    expect(solveLinear([[2, 1], [1, 3]], [3, 5])[1]).toBeCloseTo(1.4, 12);
  });

  it('ridge satisfies the stationarity condition ∇ℒ + λθ = 0 and never gives an exact zero', () => {
    for (const lambda of [0.001, 0.1, 1, 10]) {
      const theta = ridgeSolution(wide, lambda);
      const grad = dataGradient(wide, theta);
      grad.forEach((g, j) => expect(Math.abs(g + lambda * theta[j])).toBeLessThan(1e-9));
      expect(countZeros(theta)).toBe(0);
    }
  });

  it('ridge shrinks the norm monotonically as λ grows', () => {
    let previous = Infinity;
    for (const lambda of [0.001, 0.01, 0.1, 1, 10]) {
      const n = norm2(ridgeSolution(small, lambda));
      expect(n).toBeLessThan(previous);
      previous = n;
    }
  });

  it('with uncorrelated features ridge divides the least-squares weights by 1 + λ', () => {
    const identity = { ...wide, C: wide.C.map((row, j) => row.map((_, k) => (j === k ? 1 : 0))) };
    const ols = olsSolution(identity);
    const ridge = ridgeSolution(identity, 0.5);
    ridge.forEach((v, j) => expect(v).toBeCloseTo(ols[j] / 1.5, 12));
    const lasso = elasticNetSolution(identity, 0.2, 1);
    lasso.forEach((v, j) => expect(v).toBeCloseTo(softThreshold(ols[j], 0.2), 12));
  });

  it('lasso and elastic net satisfy the subgradient (KKT) conditions', () => {
    for (const data of [small, wide]) {
      for (const alpha of [1, 0.5]) {
        for (const lambda of [0.05, 0.3, 1]) {
          const theta = elasticNetSolution(data, lambda, alpha);
          const grad = dataGradient(data, theta);
          theta.forEach((t, j) => {
            const smooth = grad[j] + lambda * (1 - alpha) * t;
            if (t !== 0) expect(Math.abs(smooth + lambda * alpha * Math.sign(t))).toBeLessThan(1e-8);
            else expect(Math.abs(smooth)).toBeLessThanOrEqual(lambda * alpha + 1e-8);
          });
        }
      }
    }
  });

  it('lasso is entirely zero from λmax = max|b_j| on, and not just below it', () => {
    for (const data of [small, wide]) {
      const lmax = lambdaMax(data);
      expect(countZeros(elasticNetSolution(data, lmax * 1.001, 1))).toBe(data.p);
      expect(countZeros(elasticNetSolution(data, lmax * 0.99, 1))).toBeLessThan(data.p);
    }
  });

  it('solve dispatches on the penalty', () => {
    expect(solve(small, 'l2', 0.4, 0.5)).toEqual(ridgeSolution(small, 0.4));
    expect(solve(small, 'l1', 0.4, 0.5)).toEqual(elasticNetSolution(small, 0.4, 1));
    expect(solve(small, 'elastic', 0.4, 0.3)).toEqual(elasticNetSolution(small, 0.4, 0.3));
    expect(mixOf('l1', 0.3)).toBe(1);
    expect(mixOf('l2', 0.3)).toBe(0);
    expect(mixOf('elastic', 0.3)).toBe(0.3);
  });

  it('the solution minimizes the regularized objective against random perturbations', () => {
    const lambda = 0.4;
    for (const [penalty, alpha] of [['l1', 1], ['l2', 0], ['elastic', 0.5]] as const) {
      const theta = solve(small, penalty, lambda, 0.5);
      const objective = (t: number[]) => dataLoss(small, t) + lambda * penaltyShape(t, alpha);
      const best = objective(theta);
      for (const d of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01], [0.02, -0.02], [-0.03, 0.02]]) {
        expect(objective([theta[0] + d[0], theta[1] + d[1]])).toBeGreaterThanOrEqual(best - 1e-12);
      }
    }
  });
});

describe('regularization path', () => {
  it('has a warm-started solution equal to an independent solve at every λ', () => {
    for (const penalty of ['l1', 'l2', 'elastic'] as const) {
      const path = regularizationPath(wide, penalty, 0.5, 31);
      path.logLambdas.forEach((ll, i) => {
        const direct = solve(wide, penalty, 10 ** ll, 0.5);
        direct.forEach((v, j) => expect(path.thetas[i][j]).toBeCloseTo(v, 6));
      });
    }
  });

  it('the lasso number of zeros never decreases when λ grows by a notch on this dataset', () => {
    const path = regularizationPath(wide, 'l1', 0.5, 81);
    let previous = -1;
    path.thetas.forEach((theta) => {
      const zeros = countZeros(theta);
      expect(zeros).toBeGreaterThanOrEqual(previous - 0);
      previous = zeros;
    });
    expect(countZeros(path.thetas[0])).toBeLessThanOrEqual(1);
    expect(countZeros(path.thetas[path.thetas.length - 1])).toBe(wide.p);
  });

  it('the logarithmic grid has the right ends', () => {
    const path = regularizationPath(small, 'l2', 0.5, 5);
    expect(path.logLambdas).toEqual([-3, -2, -1, 0, 1]);
  });
});

describe('geometry of the two-weight picture', () => {
  it('penaltyBall lies exactly on {R(θ) = t} for ridge, lasso and elastic net', () => {
    for (const alpha of [0, 0.3, 0.5, 1]) {
      for (const point of penaltyBall(alpha, 1.7)) {
        expect(penaltyShape([point[0], point[1]], alpha)).toBeCloseTo(1.7, 9);
      }
    }
  });

  it('the L1 ball is a diamond with corners on the axes, the L2 ball a circle', () => {
    const diamond = penaltyBall(1, 2);
    expect(Math.hypot(diamond[0][0] - 2, diamond[0][1])).toBeLessThan(1e-12); // angle 0: corner (2, 0)
    expect(Math.abs(diamond[60][0]) + Math.abs(diamond[60][1] - 2)).toBeLessThan(1e-9); // 90°: corner (0, 2)
    const circle = penaltyBall(0, 2);
    for (const p of circle) expect(Math.hypot(p[0], p[1])).toBeCloseTo(2, 9);
  });

  it('a degenerate ball (t = 0) is a single finite point', () => {
    for (const p of penaltyBall(1, 0)) {
      expect(p[0]).toBeCloseTo(0, 12);
      expect(p[1]).toBeCloseTo(0, 12);
    }
  });

  it('the loss level curve has constant loss and touches the ball at the minimizer', () => {
    for (const [penalty, alpha] of [['l1', 1], ['l2', 0]] as const) {
      const theta = solve(small, penalty, 0.4, 0.5);
      const level = lossLevelCurve(small, theta);
      const target = dataLoss(small, theta);
      for (const p of level) expect(dataLoss(small, [p[0], p[1]])).toBeCloseTo(target, 9);
      // The minimizer of ℒ on the ball boundary is θ*: no point of the ball has a lower loss.
      const t = penaltyShape(theta, alpha);
      for (const p of penaltyBall(alpha, t, 720)) expect(dataLoss(small, [p[0], p[1]])).toBeGreaterThanOrEqual(target - 1e-9);
    }
  });
});

describe('weight decay', () => {
  it('one gradient step on ℒ + (λ/2)‖θ‖² equals θ ← (1 − ηλ)θ − η∇ℒ', () => {
    const theta = [1.3, -0.4];
    const grad = dataGradient(small, theta);
    const eta = 0.05;
    const lambda = 0.8;
    const direct = theta.map((t, j) => t - eta * (grad[j] + lambda * t));
    weightDecayStep(theta, grad, eta, lambda).forEach((v, j) => expect(v).toBeCloseTo(direct[j], 12));
  });

  it('the worked example of the lesson: x = (1, 2), y = (2, 3), θ = 1, η = 0.1, λ = 0.5', () => {
    // ℒ(θ) = (1/2N) Σ (θ x − y)², N = 2: ∇ℒ = (1/N) Σ x (θ x − y) = (1·(−1) + 2·(−1))/2 = −1.5.
    const grad = [(1 * (1 * 1 - 2) + 2 * (1 * 2 - 3)) / 2];
    expect(grad[0]).toBeCloseTo(-1.5, 12);
    expect(weightDecayStep([1], grad, 0.1, 0.5)[0]).toBeCloseTo(1.1, 12);
    expect(weightDecayStep([1], grad, 0.1, 0)[0]).toBeCloseTo(1.15, 12);
  });
});
