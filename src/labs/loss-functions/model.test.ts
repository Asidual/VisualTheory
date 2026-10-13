import { describe, expect, it } from 'vitest';
import {
  bce,
  bceGrad,
  bceLogit,
  bceLogitGrad,
  computeMetrics,
  crossEntropy,
  crossEntropyGrad,
  logSumExp,
  mae,
  maeGrad,
  mse,
  mseGrad,
  mseLogit,
  mseLogitGrad,
  sampleCurve,
  sigmoid,
  situation,
  situationOf,
  softmax,
  softplus,
  truthProbability,
  type LossParams,
} from './model';

const H = 1e-6;
/** Central finite difference of f at x. */
const numeric = (f: (x: number) => number, x: number): number => (f(x + H) - f(x - H)) / (2 * H);

describe('known values', () => {
  it('MSE and MAE of a single example', () => {
    expect(mse(0.9, 1)).toBeCloseTo(0.01, 12);
    expect(mse(0.1, 1)).toBeCloseTo(0.81, 12);
    expect(mae(0.1, 1)).toBeCloseTo(0.9, 12);
    expect(mae(2, 5)).toBe(3);
  });

  it('binary cross-entropy: prediction 0.9 versus 0.1 for y = 1', () => {
    expect(bce(0.9, 1)).toBeCloseTo(0.1053605, 6);
    expect(bce(0.1, 1)).toBeCloseTo(2.3025851, 6);
    expect(bce(0.1, 0)).toBeCloseTo(0.1053605, 6); // symmetric in (p, y) -> (1 - p, 1 - y)
    expect(bce(0.5, 1)).toBeCloseTo(Math.LN2, 12);
  });

  it('a batch of four examples (lesson exercise)', () => {
    const batch: [number, number][] = [
      [0.9, 1],
      [0.2, 0],
      [0.6, 1],
      [0.7, 0],
    ];
    const meanBce = batch.reduce((s, [p, y]) => s + bce(p, y), 0) / batch.length;
    const meanMse = batch.reduce((s, [p, y]) => s + mse(p, y), 0) / batch.length;
    expect(meanBce).toBeCloseTo(0.5108, 3);
    expect(meanMse).toBeCloseTo(0.175, 12);
  });

  it('softmax of (2, 1, 0) and its cross-entropy', () => {
    const p = softmax([2, 1, 0]);
    expect(p[0]).toBeCloseTo(0.66524, 5);
    expect(p[1]).toBeCloseTo(0.24473, 5);
    expect(p[2]).toBeCloseTo(0.09003, 5);
    expect(crossEntropy([2, 1, 0], 0)).toBeCloseTo(0.407606, 6);
    expect(crossEntropy([2, 1, 0], 2)).toBeCloseTo(2.407606, 6);
  });

  it('uniform logits give ln K, whatever their common value', () => {
    expect(crossEntropy([0, 0, 0], 1)).toBeCloseTo(Math.log(3), 12);
    expect(crossEntropy([10, 10, 10], 1)).toBeCloseTo(Math.log(3), 12);
  });
});

describe('analytic gradients match central finite differences', () => {
  const ps = [0.05, 0.3, 0.5, 0.77, 0.95];
  const zs = [-6, -2.5, -0.3, 0, 0.8, 3, 7];

  it('MSE on p', () => {
    for (const y of [0, 1, 0.4]) for (const p of ps) expect(mseGrad(p, y)).toBeCloseTo(numeric((x) => mse(x, y), p), 5);
  });

  it('MAE on p (away from the corner)', () => {
    for (const y of [0, 1]) {
      for (const p of ps) expect(maeGrad(p, y)).toBe(Math.round(numeric((x) => mae(x, y), p)));
    }
    expect(maeGrad(0.4, 0.4)).toBe(0);
  });

  it('BCE on p', () => {
    for (const y of [0, 1]) for (const p of ps) expect(bceGrad(p, y)).toBeCloseTo(numeric((x) => bce(x, y), p), 4);
  });

  it('BCE on the logit is sigma(z) - y', () => {
    for (const y of [0, 1]) for (const z of zs) expect(bceLogitGrad(z, y)).toBeCloseTo(numeric((x) => bceLogit(x, y), z), 6);
  });

  it('MSE on the logit has the extra sigma-prime factor', () => {
    for (const y of [0, 1]) for (const z of zs) expect(mseLogitGrad(z, y)).toBeCloseTo(numeric((x) => mseLogit(x, y), z), 6);
  });

  it('softmax cross-entropy on the logits is p - onehot', () => {
    const z = [0.4, -1.2, 2.1];
    for (const c of [0, 1, 2]) {
      const grad = crossEntropyGrad(z, c);
      for (let k = 0; k < 3; k++) {
        const f = (x: number) => crossEntropy(z.map((v, i) => (i === k ? x : v)), c);
        expect(grad[k]).toBeCloseTo(numeric(f, z[k]), 6);
      }
    }
  });
});

describe('relations between the formulas', () => {
  it('bce(sigma(z), y) equals the stable logit form', () => {
    for (const y of [0, 1]) for (const z of [-5, -1, 0, 2, 6]) expect(bce(sigmoid(z), y)).toBeCloseTo(bceLogit(z, y), 9);
  });

  it('the logit gradient of MSE is the BCE one times 2 sigma (1 - sigma), which is at most 1/2', () => {
    for (const z of [-7, -3, -0.5, 0, 1, 4]) {
      const s = sigmoid(z);
      expect(mseLogitGrad(z, 1)).toBeCloseTo(bceLogitGrad(z, 1) * 2 * s * (1 - s), 12);
      expect(2 * s * (1 - s)).toBeLessThanOrEqual(0.5 + 1e-12);
    }
  });

  it('with respect to p, the MSE gradient is 2 p (1 - p) times the BCE one', () => {
    // dBCE/dp = (p - y) / (p (1 - p)) and dMSE/dp = 2 (p - y).
    for (const p of [0.05, 0.4, 0.9]) expect(mseGrad(p, 1)).toBeCloseTo(2 * p * (1 - p) * bceGrad(p, 1), 12);
  });

  it('the gradient of softmax cross-entropy sums to zero', () => {
    for (const c of [0, 1, 2]) {
      const sum = crossEntropyGrad([3, -1, 0.5], c).reduce((a, b) => a + b, 0);
      expect(Math.abs(sum)).toBeLessThan(1e-12);
    }
  });
});

describe('numerical stability', () => {
  it('softplus and the logit BCE do not overflow', () => {
    expect(softplus(1000)).toBe(1000);
    expect(softplus(-1000)).toBe(0);
    expect(bceLogit(-1000, 1)).toBeCloseTo(1000, 9);
    expect(bceLogit(1000, 1)).toBeCloseTo(0, 9);
    expect(sigmoid(-1000)).toBe(0);
    expect(sigmoid(1000)).toBe(1);
  });

  it('softmax and cross-entropy survive huge logits', () => {
    expect(softmax([1000, 0, 0]).every(Number.isFinite)).toBe(true);
    expect(crossEntropy([1000, 0, 0], 0)).toBeCloseTo(0, 9);
    expect(crossEntropy([1000, 0, 0], 1)).toBeCloseTo(1000, 6);
    expect(logSumExp([1000, 1000])).toBeCloseTo(1000 + Math.LN2, 9);
  });

  it('BCE at the extremes is large but finite', () => {
    expect(Number.isFinite(bce(0, 1))).toBe(true);
    expect(Number.isFinite(bceGrad(1, 0))).toBe(true);
    expect(bce(0, 1)).toBeGreaterThan(20);
  });
});

describe('metrics and verdicts', () => {
  const base: LossParams = { view: 'prediction', target: 1, p: 0.5, z: 0, logits: [0, 0, 0], cls: 0 };

  it('prediction view exposes the three losses and gradients', () => {
    const m = computeMetrics({ ...base, p: 0.1 });
    expect(m.bce).toBeCloseTo(2.302585, 5);
    expect(m.dBce).toBeCloseTo(-10, 9);
    expect(m.dMse).toBeCloseTo(-1.8, 12);
    expect(m.dMae).toBe(-1);
  });

  it('classifier view: MSE gradient vanishes when confidently wrong, BCE does not', () => {
    const m = computeMetrics({ ...base, view: 'classifier', z: -6 });
    expect(m.p).toBeCloseTo(0.00247, 5);
    expect(m.dBce).toBeCloseTo(-0.99753, 5);
    expect(m.dMse).toBeCloseTo(-0.0049208, 6);
    expect(m.ratio).toBeLessThan(0.005);
  });

  it('multiclass view: probabilities sum to 1 and the gradient sums to 0', () => {
    const m = computeMetrics({ ...base, view: 'multiclass', logits: [0, 3, 0], cls: 0 });
    expect(m.p0 + m.p1 + m.p2).toBeCloseTo(1, 12);
    expect(m.ce).toBeCloseTo(3.094923, 6);
    expect(Math.abs(m.gradSum)).toBeLessThan(1e-12);
  });

  it('situation thresholds', () => {
    expect(situation(0.9, true)).toBe('good');
    expect(situation(0.6, true)).toBe('unsure');
    expect(situation(0.3, false)).toBe('wrong');
    expect(situation(0.05, false)).toBe('confidentlyWrong');
  });

  it('situationOf uses the probability given to the truth', () => {
    expect(situationOf({ ...base, p: 0.95 })).toBe('good');
    expect(situationOf({ ...base, p: 0.1 })).toBe('confidentlyWrong');
    expect(situationOf({ ...base, target: 0, p: 0.1 })).toBe('good');
    expect(situationOf({ ...base, view: 'classifier', z: -6 })).toBe('confidentlyWrong');
    expect(situationOf({ ...base, view: 'multiclass', logits: [1, 1.1, 0], cls: 0 })).toBe('wrong');
    expect(truthProbability({ ...base, view: 'multiclass', logits: [2, 0, 0] }).mostLikely).toBe(true);
  });
});

describe('sampleCurve', () => {
  it('samples both ends and drops non-finite values', () => {
    const pts = sampleCurve((x) => x * x, 0, 2, 4);
    expect(pts).toHaveLength(5);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[4]).toEqual([2, 4]);
    expect(sampleCurve((x) => 1 / x, 0, 1, 2).map((p) => p[0])).toEqual([0.5, 1]);
  });
});
