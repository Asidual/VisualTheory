import { describe, expect, it } from 'vitest';
import {
  CUSTOM_POINTS,
  DEFAULT_POINTS,
  DOMAIN,
  M_MAX,
  M_MIN,
  classify,
  errorCurve,
  fitNetwork,
  gridXs,
  knots,
  leastSquares,
  networkCurve,
  pieceCurve,
  pointX,
  predict,
  sanitizePoints,
  targetCurve,
  targetValue,
  type TargetId,
} from './model';

describe('grid and knots', () => {
  it('has 401 grid points from −2 to 2 and contains x = 0 exactly', () => {
    expect(gridXs).toHaveLength(401);
    expect(gridXs[0]).toBe(-2);
    expect(gridXs[400]).toBe(2);
    expect(gridXs[200]).toBe(0);
  });

  it('puts the knots of m neurons at −2 + 4j/(m+1)', () => {
    expect(knots(3)).toEqual([-1, 0, 1]);
    expect(knots(7)).toEqual([-1.5, -1, -0.5, 0, 0.5, 1, 1.5]);
    expect(knots(1)).toEqual([0]);
  });
});

describe('targets', () => {
  it('triangle: 1 − |x| on [−1, 1], zero outside', () => {
    expect(targetValue('triangle', [], 0)).toBe(1);
    expect(targetValue('triangle', [], 0.5)).toBeCloseTo(0.5, 12);
    expect(targetValue('triangle', [], -1.5)).toBe(0);
    expect(targetValue('triangle', [], 2)).toBe(0);
  });

  it('sine: one full oscillation, flat at both ends', () => {
    expect(targetValue('sine', [], 0)).toBeCloseTo(1, 12);
    expect(targetValue('sine', [], -2)).toBeCloseTo(-1, 12);
    expect(targetValue('sine', [], 2)).toBeCloseTo(-1, 12);
  });

  it('step: 0 before x = 0 and 1 from x = 0 on, drawn with a vertical segment', () => {
    expect(targetValue('step', [], -0.01)).toBe(0);
    expect(targetValue('step', [], 0)).toBe(1);
    const curve = targetCurve('step', []);
    expect(curve).toHaveLength(402);
    expect(curve.filter(([x]) => x === 0)).toEqual([
      [0, 0],
      [0, 1],
    ]);
  });

  it('custom: passes through the control points', () => {
    for (let k = 0; k < CUSTOM_POINTS; k++) {
      expect(targetValue('custom', DEFAULT_POINTS, pointX(k))).toBeCloseTo(DEFAULT_POINTS[k], 12);
    }
  });

  it('sanitizePoints repairs bad input', () => {
    expect(sanitizePoints(undefined)).toEqual([...DEFAULT_POINTS]);
    expect(sanitizePoints([1, 2])).toEqual([...DEFAULT_POINTS]);
    expect(sanitizePoints([5, -5, NaN, 0, 0, 0, Infinity])).toEqual([1, -1, 0, 0, 0, 0, 0]);
  });
});

describe('least squares', () => {
  it('solves a small overdetermined system', () => {
    // y = 1 + 2x sampled at 4 points, with a column of ones and a column of x.
    const x = [0, 1, 2, 3];
    const w = leastSquares([Float64Array.from(x, () => 1), Float64Array.from(x)], Float64Array.from(x, (v) => 1 + 2 * v));
    expect(w[0]).toBeCloseTo(1, 12);
    expect(w[1]).toBeCloseTo(2, 12);
  });

  it('gives weight 0 to a column of zeros instead of NaN', () => {
    const w = leastSquares([Float64Array.from([1, 1, 1]), new Float64Array(3)], Float64Array.from([2, 2, 2]));
    expect(w[0]).toBeCloseTo(2, 12);
    expect(w[1]).toBe(0);
  });
});

describe('fitNetwork', () => {
  it('builds the triangle exactly with 3 neurons: ReLU(x+1) − 2 ReLU(x) + ReLU(x−1)', () => {
    const fit = fitNetwork('triangle', 3);
    expect(fit.c).toBeCloseTo(0, 9);
    expect(fit.v[0]).toBeCloseTo(1, 9);
    expect(fit.v[1]).toBeCloseTo(-2, 9);
    expect(fit.v[2]).toBeCloseTo(1, 9);
    expect(fit.maxError).toBeLessThan(1e-9);
    expect(classify(fit)).toBe('exact');
  });

  it('matches the numpy least-squares fit (reference values computed with numpy.linalg.lstsq)', () => {
    const reference: [TargetId, number, number, number][] = [
      ['triangle', 1, 0.65074, 8.744e-2],
      ['triangle', 4, 0.30261, 9.665e-3],
      ['sine', 6, 0.19845, 3.802e-3],
      ['sine', 12, 0.06216, 1.895e-4],
      ['sine', 24, 0.01766, 8.764e-6],
      ['sine', 40, 0.00626, 8.871e-7],
      ['custom', 8, 0.2997, 1.642e-2],
      ['custom', 24, 0.0521, 1.443e-4],
    ];
    for (const [target, m, maxError, mse] of reference) {
      const fit = fitNetwork(target, m);
      expect(fit.maxError).toBeCloseTo(maxError, 3);
      expect(fit.mse / mse).toBeCloseTo(1, 2);
    }
  });

  it('step: the sup-norm error never drops below 1/2, whatever the number of neurons', () => {
    for (let m = M_MIN; m <= M_MAX; m++) {
      expect(fitNetwork('step', m).maxError).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('step: the mean squared error keeps shrinking overall', () => {
    expect(fitNetwork('step', 40).mse).toBeLessThan(fitNetwork('step', 20).mse);
    expect(fitNetwork('step', 20).mse).toBeLessThan(fitNetwork('step', 10).mse);
    expect(fitNetwork('step', 10).mse).toBeLessThan(fitNetwork('step', 5).mse);
  });

  it('sine: the maximum error shrinks as neurons are added (m = 3, 6, 12, 24, 40)', () => {
    const errors = [3, 6, 12, 24, 40].map((m) => fitNetwork('sine', m).maxError);
    for (let i = 1; i < errors.length; i++) expect(errors[i]).toBeLessThan(errors[i - 1]);
  });

  it('is memoised: the same arguments give the same object, a different curve a different one', () => {
    expect(fitNetwork('sine', 9)).toBe(fitNetwork('sine', 9));
    const moved = [...DEFAULT_POINTS];
    moved[3] = 0.1;
    expect(fitNetwork('custom', 9, moved)).not.toBe(fitNetwork('custom', 9, DEFAULT_POINTS));
  });

  it('clamps m and repairs non-finite input', () => {
    expect(fitNetwork('sine', 0).m).toBe(M_MIN);
    expect(fitNetwork('sine', 1000).m).toBe(M_MAX);
    expect(fitNetwork('sine', NaN).m).toBe(M_MIN);
  });

  it('never produces non-finite numbers, for any target and any m', () => {
    for (const target of ['triangle', 'sine', 'step', 'custom'] as const) {
      for (let m = M_MIN; m <= M_MAX; m++) {
        const fit = fitNetwork(target, m);
        expect(Number.isFinite(fit.c)).toBe(true);
        expect(fit.v.every(Number.isFinite)).toBe(true);
        expect(Number.isFinite(fit.maxError)).toBe(true);
        expect(Number.isFinite(fit.mse)).toBe(true);
        expect(fit.v).toHaveLength(m);
      }
    }
  });

  it('handles extreme control points', () => {
    const fit = fitNetwork('custom', 12, [1, -1, 1, -1, 1, -1, 1]);
    expect(Number.isFinite(fit.maxError)).toBe(true);
    expect(fit.maxError).toBeGreaterThan(0.1);
  });
});

describe('curves', () => {
  it('network vertices lie on the prediction, with a vertex at every knot', () => {
    const fit = fitNetwork('sine', 6);
    const curve = networkCurve(fit);
    expect(curve).toHaveLength(8);
    expect(curve[0][0]).toBe(DOMAIN[0]);
    expect(curve[7][0]).toBe(DOMAIN[1]);
    for (const [x, y] of curve) expect(y).toBeCloseTo(predict(fit, x), 12);
  });

  it('the pieces plus the bias add up to the network output', () => {
    const fit = fitNetwork('custom', 10);
    for (const x of [-1.7, -0.3, 0, 0.9, 1.99]) {
      let sum = fit.c;
      for (let j = 0; j < fit.m; j++) {
        const [, p1, p2] = pieceCurve(fit, j);
        // the piece is 0 up to its knot, then a straight line to the right end of the domain
        sum += x <= p1[0] ? 0 : p1[1] + ((x - p1[0]) * (p2[1] - p1[1])) / (p2[0] - p1[0]);
      }
      expect(sum).toBeCloseTo(predict(fit, x), 9);
    }
  });

  it('errorCurve covers m = 1..M_MAX', () => {
    const curve = errorCurve('sine');
    expect(curve).toHaveLength(M_MAX);
    expect(curve[0].m).toBe(1);
    expect(curve[M_MAX - 1].m).toBe(M_MAX);
    for (const p of curve) expect(p.rmse).toBeLessThanOrEqual(p.maxError + 1e-12);
  });
});
