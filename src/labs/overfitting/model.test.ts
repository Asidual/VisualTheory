import { describe, expect, it } from 'vitest';
import {
  GOOD_TOLERANCE,
  MAX_DEGREE,
  bestDegree,
  biasVariance,
  canInterpolate,
  diagnose,
  dominantError,
  evalPoly,
  expectedError,
  frameAt,
  gridPoints,
  lossOf,
  mse,
  optimism,
  parameterCount,
  parseDataset,
  polyfit,
  sampleCurve,
  target,
  type Frame,
} from './model';

const frame = (degree: number, trainLoss: number, valLoss: number, bias2 = 0, variance = 0): Frame => ({
  epoch: degree,
  trainLoss,
  valLoss,
  coeffs: new Array<number>(degree + 1).fill(0),
  weightNorm: 0,
  bias2,
  variance,
});

describe('evalPoly', () => {
  it('evaluates 1 + 2x + 3x² with Horner', () => {
    expect(evalPoly([1, 2, 3], 0)).toBe(1);
    expect(evalPoly([1, 2, 3], 2)).toBe(17);
    expect(evalPoly([1, 2, 3], -1)).toBe(2);
  });

  it('a constant and the empty polynomial', () => {
    expect(evalPoly([5], 123)).toBe(5);
    expect(evalPoly([], 3)).toBe(0);
  });
});

describe('mse', () => {
  it('averages the squared differences', () => {
    expect(mse([1, 2, 3], [1, 2, 3])).toBe(0);
    expect(mse([0, 0], [1, 3])).toBe(5);
  });

  it('rejects mismatched or empty input', () => {
    expect(() => mse([1], [1, 2])).toThrow();
    expect(() => mse([], [])).toThrow();
  });
});

describe('polyfit', () => {
  it('recovers a polynomial from noiseless data', () => {
    const xs = [-1, -0.6, -0.2, 0.2, 0.6, 1];
    const truth = [1, -2, 0.5, 3];
    const coeffs = polyfit(xs, xs.map((x) => evalPoly(truth, x)), 3);
    truth.forEach((c, i) => expect(coeffs[i]).toBeCloseTo(c, 9));
  });

  it('matches the textbook least-squares line', () => {
    // x = 0..3, y = 1, 2, 2, 4: mean x = 1.5, mean y = 2.25, Sxy = 4.5, Sxx = 5,
    // so slope = 0.9 and intercept = 2.25 − 0.9·1.5 = 0.9
    const [intercept, slope] = polyfit([0, 1, 2, 3], [1, 2, 2, 4], 1);
    expect(slope).toBeCloseTo(0.9, 12);
    expect(intercept).toBeCloseTo(0.9, 12);
  });

  it('degree 0 is the mean', () => {
    expect(polyfit([-1, 0, 2], [3, 6, 9], 0)[0]).toBeCloseTo(6, 12);
  });

  it('leaves residuals orthogonal to every power of x (normal equations)', () => {
    const xs = [-1, -0.7, -0.1, 0.3, 0.55, 0.9, 1];
    const ys = [0.3, -0.4, 0.8, 0.1, -0.2, 0.9, 0.5];
    const coeffs = polyfit(xs, ys, 3);
    for (let power = 0; power <= 3; power++) {
      const dot = xs.reduce((s, x, i) => s + x ** power * (ys[i] - evalPoly(coeffs, x)), 0);
      expect(Math.abs(dot)).toBeLessThan(1e-10);
    }
  });

  it('with as many parameters as points it interpolates (zero training error)', () => {
    const xs = [-1, -0.5, 0, 0.5, 1];
    const ys = [0.2, -0.7, 0.9, 0.1, -0.3];
    const coeffs = polyfit(xs, ys, 4);
    xs.forEach((x, i) => expect(evalPoly(coeffs, x)).toBeCloseTo(ys[i], 9));
  });

  it('never increases the training error when the degree grows', () => {
    const xs = Array.from({ length: 20 }, (_, i) => -1 + (2 * i) / 19);
    const ys = xs.map((x, i) => target(x) + (i % 2 === 0 ? 0.2 : -0.2));
    const points = xs.map((x, i) => [x, ys[i]] as const);
    let previous = Infinity;
    for (let degree = 0; degree <= 12; degree++) {
      const loss = lossOf(polyfit(xs, ys, degree), points);
      expect(loss).toBeLessThanOrEqual(previous + 1e-12);
      previous = loss;
    }
  });

  it('is stable at degree 15 on well spread points', () => {
    const xs = Array.from({ length: 40 }, (_, i) => -1 + (2 * i) / 39);
    const coeffs = polyfit(xs, xs.map(target), 15);
    expect(coeffs.every(Number.isFinite)).toBe(true);
    for (const x of [-0.95, -0.2, 0.4, 0.97]) expect(evalPoly(coeffs, x)).toBeCloseTo(target(x), 6);
  });

  it('refuses to fit more parameters than points', () => {
    expect(() => polyfit([0, 1], [0, 1], 2)).toThrow(/Cannot fit degree 2/);
    expect(() => polyfit([0, 1], [0], 1)).toThrow();
  });
});

describe('lossOf, sampleCurve, gridPoints', () => {
  it('lossOf is the mean squared residual', () => {
    expect(lossOf([0, 1], [[0, 1], [2, 1]])).toBe(1); // y = x, residuals 1 and −1
  });

  it('sampleCurve includes both ends of the domain', () => {
    const curve = sampleCurve([0, 1], 5);
    expect(curve).toHaveLength(5);
    expect(curve[0]).toEqual([-1, -1]);
    expect(curve[4]).toEqual([1, 1]);
  });

  it('gridPoints spans [-1, 1]', () => {
    const grid = gridPoints(201);
    expect(grid[0]).toBe(-1);
    expect(grid[200]).toBe(1);
    expect(grid[100]).toBeCloseTo(0, 12);
  });
});

describe('parameters and interpolation', () => {
  it('a degree-d polynomial has d + 1 parameters', () => {
    expect(parameterCount(0)).toBe(1);
    expect(parameterCount(15)).toBe(16);
  });

  it('can interpolate once parameters ≥ points', () => {
    expect(canInterpolate(14, 16)).toBe(false);
    expect(canInterpolate(15, 16)).toBe(true);
    expect(canInterpolate(15, 18)).toBe(false);
  });
});

describe('biasVariance', () => {
  const xs = Array.from({ length: 12 }, (_, i) => -1 + (2 * i) / 11);

  it('degree 0 has variance σ²/N exactly (it is the sample mean)', () => {
    const { variance } = biasVariance(xs, 0.5, 0, gridPoints(51));
    expect(variance).toBeCloseTo(0.25 / 12, 12);
  });

  it('on the training inputs the variance is σ² p / N (trace of the hat matrix)', () => {
    for (const degree of [1, 3, 6]) {
      const { variance } = biasVariance(xs, 0.4, degree, xs);
      expect(variance).toBeCloseTo((0.16 * (degree + 1)) / xs.length, 10);
    }
  });

  it('variance scales with σ²', () => {
    const a = biasVariance(xs, 0.1, 4).variance;
    const b = biasVariance(xs, 0.2, 4).variance;
    expect(b / a).toBeCloseTo(4, 10);
  });

  it('bias is zero on the training inputs when the model interpolates', () => {
    const { bias2 } = biasVariance(xs, 0.3, 11, xs);
    expect(bias2).toBeLessThan(1e-12);
  });

  it('bias² falls and variance rises as the degree grows', () => {
    const results = [1, 2, 3, 5, 8].map((d) => biasVariance(xs, 0.3, d));
    for (let i = 1; i < results.length; i++) {
      expect(results[i].bias2).toBeLessThan(results[i - 1].bias2);
      expect(results[i].variance).toBeGreaterThan(results[i - 1].variance);
    }
  });

  it('the expected error adds the three terms', () => {
    expect(expectedError(0.16, 0.05, 0.02)).toBeCloseTo(0.23, 12);
  });
});

describe('optimism of the training error', () => {
  const xs = Array.from({ length: 14 }, (_, i) => -1 + (2 * i) / 13);

  it('is 2 σ² p / N', () => {
    expect(optimism(0.16, 16, 18)).toBeCloseTo(0.2844, 4);
    expect(optimism(0.16, 4, 18)).toBeCloseTo(0.0711, 4);
    expect(optimism(0.0625, 6, 28)).toBeCloseTo(0.0268, 4);
  });

  it('equals the gap between the expected new error and the expected training error computed from their parts', () => {
    const sigma = 0.3;
    const floor = sigma ** 2;
    for (const degree of [1, 3, 6, 9]) {
      const p = degree + 1;
      // On the training inputs: b = bias², and the variance is computed from unit-vector fits.
      const { bias2: b, variance } = biasVariance(xs, sigma, degree, xs);
      const expectedNew = floor + b + variance;
      const expectedTrain = b + floor * (1 - p / xs.length);
      expect(expectedNew - expectedTrain).toBeCloseTo(optimism(floor, p, xs.length), 10);
    }
  });

  it('scales inversely with the number of points and linearly with the noise', () => {
    expect(optimism(0.16, 16, 36)).toBeCloseTo(optimism(0.16, 16, 18) / 2, 12);
    expect(optimism(0.32, 16, 18)).toBeCloseTo(2 * optimism(0.16, 16, 18), 12);
  });
});

describe('best degree and diagnosis', () => {
  // A textbook U-shape: best at degree 3.
  const frames = [
    frame(1, 0.9, 1.0),
    frame(2, 0.5, 0.6),
    frame(3, 0.2, 0.25),
    frame(4, 0.15, 0.27),
    frame(5, 0.1, 0.4),
    frame(6, 0.05, 1.2),
  ];

  it('bestDegree is the argmin of the validation error, smallest on ties', () => {
    expect(bestDegree(frames)).toBe(3);
    expect(bestDegree([frame(1, 1, 0.5), frame(2, 1, 0.5)])).toBe(1);
  });

  it('frameAt looks a degree up and rejects unknown ones', () => {
    expect(frameAt(frames, 4).trainLoss).toBe(0.15);
    expect(() => frameAt(frames, 9)).toThrow();
  });

  it('simple models underfit, the best one is good, complex ones overfit', () => {
    expect(diagnose(frames, 1).diagnosis).toBe('underfit');
    expect(diagnose(frames, 2).diagnosis).toBe('underfit');
    expect(diagnose(frames, 3).diagnosis).toBe('good');
    expect(diagnose(frames, 5).diagnosis).toBe('overfit');
    expect(diagnose(frames, 6).diagnosis).toBe('overfit');
  });

  it('a degree within the tolerance of the best one is still good, on either side', () => {
    const near = [frame(1, 1, 1), frame(2, 0.5, 0.5), frame(3, 0.4, 0.5 * GOOD_TOLERANCE), frame(4, 0.3, 0.5 * GOOD_TOLERANCE * 1.01)];
    expect(diagnose(near, 3).diagnosis).toBe('good');
    expect(diagnose(near, 4).diagnosis).toBe('overfit');
    const before = [frame(1, 1, 0.5 * GOOD_TOLERANCE), frame(2, 0.5, 0.5)];
    expect(diagnose(before, 1).diagnosis).toBe('good');
  });

  it('reports the ratios the badge shows', () => {
    const d = diagnose(frames, 6);
    expect(d.best).toBe(3);
    expect(d.valOverBest).toBeCloseTo(1.2 / 0.25, 12);
    expect(d.valOverTrain).toBeCloseTo(1.2 / 0.05, 12);
  });

  it('dominantError compares bias² with variance', () => {
    expect(dominantError({ bias2: 0.3, variance: 0.1 })).toBe('bias');
    expect(dominantError({ bias2: 0.01, variance: 0.1 })).toBe('variance');
  });
});

describe('parseDataset', () => {
  const good = () => ({
    lab: 'overfitting',
    scenario: 'easy' as const,
    seed: 1,
    version: 1,
    meta: {
      target: 't',
      sigma: 0.1,
      noiseFloor: 0.01,
      nTrain: 3,
      nVal: 2,
      bestDegree: 2,
      train: { x: [-1, 0, 1], y: [0, 1, 0] },
      val: { x: [-0.5, 0.5], y: [0.5, 0.5] },
    },
    frames: Array.from({ length: MAX_DEGREE }, (_, i) => ({
      epoch: i + 1,
      trainLoss: 1,
      valLoss: 1,
      coeffs: new Array<number>(i + 2).fill(0),
      weightNorm: 0,
      bias2: 0,
      variance: 0,
    })),
  });

  it('accepts a well-formed file and builds the point lists', () => {
    const dataset = parseDataset(good());
    expect(dataset?.train).toEqual([[-1, 0], [0, 1], [1, 0]]);
    expect(dataset?.val).toHaveLength(2);
    expect(dataset?.frames).toHaveLength(MAX_DEGREE);
  });

  it('rejects null, missing frames and malformed frames', () => {
    expect(parseDataset(null)).toBeNull();
    const short = good();
    short.frames.pop();
    expect(parseDataset(short)).toBeNull();
    const wrongCoeffs = good();
    wrongCoeffs.frames[3].coeffs = [1];
    expect(parseDataset(wrongCoeffs)).toBeNull();
    const nan = good();
    nan.frames[0].valLoss = Number.NaN;
    expect(parseDataset(nan)).toBeNull();
    const badPoints = good();
    badPoints.meta.train.y = [1];
    expect(parseDataset(badPoints)).toBeNull();
  });
});
