import type { PrecomputedFile } from '../../components/lab-kit/precomputed';

/** Pure math of the overfitting lab: polynomial least squares, diagnosis of the fit, bias and variance. */

export type Point = readonly [number, number];

export const MIN_DEGREE = 1;
export const MAX_DEGREE = 15;
/** Inputs live in [-1, 1]. */
export const X_DOMAIN: readonly [number, number] = [-1, 1];
/** Vertical range of the fit chart: curves that leave it are clipped (and the lab says so). */
export const FIT_Y_DOMAIN: readonly [number, number] = [-2.2, 2.2];
/** A degree is a "good fit" when its validation error is within 15% of the best one in the scenario. */
export const GOOD_TOLERANCE = 1.15;

/** The unknown function behind the data: y = target(x) + noise. Must match scripts/precompute/overfitting.py. */
export function target(x: number): number {
  return Math.sin(2.6 * x + 0.6) + 0.3 * x;
}

/** Value of c_0 + c_1 x + … + c_d x^d (Horner's scheme). */
export function evalPoly(coeffs: readonly number[], x: number): number {
  let result = 0;
  for (let k = coeffs.length - 1; k >= 0; k--) result = result * x + coeffs[k];
  return result;
}

/** Mean squared error between two equally long arrays. */
export function mse(prediction: readonly number[], truth: readonly number[]): number {
  if (prediction.length !== truth.length || truth.length === 0) throw new Error('mse needs two non-empty arrays of equal length');
  let sum = 0;
  for (let i = 0; i < truth.length; i++) sum += (prediction[i] - truth[i]) ** 2;
  return sum / truth.length;
}

/** Number of parameters of a polynomial of the given degree. */
export function parameterCount(degree: number): number {
  return degree + 1;
}

/**
 * Ordinary least squares fit of a polynomial of the given degree, solved with Householder QR on the
 * Vandermonde matrix (never the normal equations: they square the condition number).
 * Returns the coefficients c_0..c_d in ascending powers. Needs at least degree + 1 points.
 */
export function polyfit(xs: readonly number[], ys: readonly number[], degree: number): number[] {
  const n = xs.length;
  const m = degree + 1;
  if (ys.length !== n) throw new Error('xs and ys must have the same length');
  if (n < m) throw new Error(`Cannot fit degree ${degree} with only ${n} points`);

  const a = xs.map((x) => {
    const row = new Array<number>(m);
    let power = 1;
    for (let j = 0; j < m; j++) {
      row[j] = power;
      power *= x;
    }
    return row;
  });
  const b = [...ys];

  for (let k = 0; k < m; k++) {
    let norm = 0;
    for (let i = k; i < n; i++) norm += a[i][k] ** 2;
    norm = Math.sqrt(norm);
    if (norm === 0) continue;
    const alpha = a[k][k] > 0 ? -norm : norm;
    const v: number[] = [];
    for (let i = k; i < n; i++) v.push(a[i][k]);
    v[0] -= alpha;
    const vv = v.reduce((s, e) => s + e * e, 0);
    if (vv === 0) continue;
    for (let j = k; j < m; j++) {
      let dot = 0;
      for (let i = k; i < n; i++) dot += v[i - k] * a[i][j];
      const f = (2 * dot) / vv;
      for (let i = k; i < n; i++) a[i][j] -= f * v[i - k];
    }
    let dotb = 0;
    for (let i = k; i < n; i++) dotb += v[i - k] * b[i];
    const fb = (2 * dotb) / vv;
    for (let i = k; i < n; i++) b[i] -= fb * v[i - k];
  }

  const coeffs = new Array<number>(m).fill(0);
  const scale = Math.abs(a[0][0]) || 1;
  for (let i = m - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < m; j++) s -= a[i][j] * coeffs[j];
    // A (numerically) zero pivot means a redundant column: leave that coefficient at 0.
    coeffs[i] = Math.abs(a[i][i]) < 1e-12 * scale ? 0 : s / a[i][i];
  }
  return coeffs;
}

/** Training or validation error of a polynomial on a set of points. */
export function lossOf(coeffs: readonly number[], points: readonly Point[]): number {
  return mse(
    points.map(([x]) => evalPoly(coeffs, x)),
    points.map(([, y]) => y),
  );
}

/** `count` equally spaced samples of the polynomial over `domain` (both ends included). */
export function sampleCurve(coeffs: readonly number[], count = 161, domain: readonly [number, number] = X_DOMAIN): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const x = domain[0] + ((domain[1] - domain[0]) * i) / (count - 1);
    points.push([x, evalPoly(coeffs, x)]);
  }
  return points;
}

/** `count` equally spaced inputs over [-1, 1]. */
export function gridPoints(count = 201): number[] {
  return Array.from({ length: count }, (_, i) => -1 + (2 * i) / (count - 1));
}

/**
 * Exact bias² and variance of the least-squares polynomial for a fixed set of training inputs `xs`
 * when the observations are y = f(x) + ε with ε of variance σ², averaged over the inputs in `grid`.
 *
 * The fit is linear in y: ŷ(x) = Σ_i h_i(x) y_i. Hence E[ŷ(x)] = Σ_i h_i(x) f(x_i) and Var[ŷ(x)] = σ² Σ_i h_i(x)².
 * The weights h_i(x) are the prediction at x of the fit to the i-th unit vector.
 */
export function biasVariance(
  xs: readonly number[],
  sigma: number,
  degree: number,
  grid: readonly number[] = gridPoints(),
): { bias2: number; variance: number } {
  const meanCoeffs = polyfit(xs, xs.map(target), degree);
  let bias2 = 0;
  for (const x of grid) bias2 += (evalPoly(meanCoeffs, x) - target(x)) ** 2;

  const sumSquares = new Array<number>(grid.length).fill(0);
  for (let i = 0; i < xs.length; i++) {
    const unit = xs.map((_, j) => (j === i ? 1 : 0));
    const h = polyfit(xs, unit, degree);
    grid.forEach((x, g) => {
      sumSquares[g] += evalPoly(h, x) ** 2;
    });
  }
  const variance = sigma ** 2 * (sumSquares.reduce((s, e) => s + e, 0) / grid.length);
  return { bias2: bias2 / grid.length, variance };
}

/** Expected squared error on new data: irreducible noise + bias² + variance. */
export function expectedError(noiseFloor: number, bias2: number, variance: number): number {
  return noiseFloor + bias2 + variance;
}

/**
 * How much the training error underestimates the error on new observations at the same inputs, on average:
 * 2 σ² p / N for a least-squares fit with p parameters on N points (derivation, step 6).
 */
export function optimism(noiseFloor: number, parameters: number, n: number): number {
  return (2 * noiseFloor * parameters) / n;
}

// ---- Precomputed data ----------------------------------------------------------------------------

export interface Payload {
  coeffs: number[];
  weightNorm: number;
  bias2: number;
  variance: number;
}

export interface Frame extends Payload {
  /** The polynomial degree (the generic PrecomputedFile calls it `epoch`). */
  epoch: number;
  trainLoss: number;
  valLoss: number;
}

export interface Meta {
  target: string;
  sigma: number;
  noiseFloor: number;
  nTrain: number;
  nVal: number;
  bestDegree: number;
  train: { x: number[]; y: number[] };
  val: { x: number[]; y: number[] };
}

export interface Dataset {
  meta: Meta;
  /** One frame per degree, index = degree − 1. */
  frames: Frame[];
  train: Point[];
  val: Point[];
}

const isNumbers = (v: unknown, length?: number): v is number[] =>
  Array.isArray(v) && (length === undefined || v.length === length) && v.every((e) => typeof e === 'number' && Number.isFinite(e));

/** Light structural check of a loaded file (strict validation lives in data.schema.ts, used by the tests). */
export function parseDataset(file: PrecomputedFile<Payload> | null): Dataset | null {
  if (!file || !Array.isArray(file.frames) || file.frames.length !== MAX_DEGREE - MIN_DEGREE + 1) return null;
  const meta = file.meta as unknown as Meta | undefined;
  if (!meta || typeof meta.noiseFloor !== 'number' || !meta.train || !meta.val) return null;
  if (!isNumbers(meta.train.x) || !isNumbers(meta.train.y, meta.train.x.length)) return null;
  if (!isNumbers(meta.val.x) || !isNumbers(meta.val.y, meta.val.x.length)) return null;
  for (const [i, frame] of file.frames.entries()) {
    const degree = MIN_DEGREE + i;
    if (frame.epoch !== degree || !isNumbers(frame.coeffs, degree + 1)) return null;
    if (![frame.trainLoss, frame.valLoss, frame.weightNorm, frame.bias2, frame.variance].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  }
  return {
    meta,
    // The loop above checked that every frame has a numeric valLoss (the generic type makes it optional).
    frames: file.frames.map((frame) => ({ ...frame, valLoss: frame.valLoss as number })),
    train: meta.train.x.map((x, i) => [x, meta.train.y[i]] as const),
    val: meta.val.x.map((x, i) => [x, meta.val.y[i]] as const),
  };
}

export function frameAt(frames: readonly Frame[], degree: number): Frame {
  const frame = frames[degree - MIN_DEGREE];
  if (!frame) throw new Error(`No frame for degree ${degree}`);
  return frame;
}

/** Degree with the lowest validation error (the smallest one on ties). */
export function bestDegree(frames: readonly Frame[]): number {
  let best = frames[0];
  for (const frame of frames) if (frame.valLoss < best.valLoss) best = frame;
  return best.epoch;
}

export type Diagnosis = 'underfit' | 'good' | 'overfit';

export interface Diagnostic {
  diagnosis: Diagnosis;
  /** Degree with the lowest validation error. */
  best: number;
  /** Validation error of this degree divided by the best validation error (≥ 1). */
  valOverBest: number;
  /** Validation error divided by training error. */
  valOverTrain: number;
}

/**
 * Reads the two curves like a practitioner would. A degree is a good fit when its validation error is within
 * GOOD_TOLERANCE of the minimum; otherwise it is underfitting if it is simpler than the best degree and
 * overfitting if it is more complex.
 */
export function diagnose(frames: readonly Frame[], degree: number): Diagnostic {
  const best = bestDegree(frames);
  const frame = frameAt(frames, degree);
  const valOverBest = frame.valLoss / frameAt(frames, best).valLoss;
  const diagnosis: Diagnosis = valOverBest <= GOOD_TOLERANCE ? 'good' : degree < best ? 'underfit' : 'overfit';
  return { diagnosis, best, valOverBest, valOverTrain: frame.valLoss / frame.trainLoss };
}

/** Which of bias² and variance is larger at a degree. */
export function dominantError(frame: Pick<Frame, 'bias2' | 'variance'>): 'bias' | 'variance' {
  return frame.bias2 > frame.variance ? 'bias' : 'variance';
}

/** True when the model has at least as many parameters as training points: it can pass through every point. */
export function canInterpolate(degree: number, nTrain: number): boolean {
  return parameterCount(degree) >= nTrain;
}
