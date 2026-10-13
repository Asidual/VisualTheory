/**
 * Model of the universal-approximation lab: a one-hidden-layer ReLU network
 *   ŷ(x) = c + Σ_j v_j · ReLU(x − t_j),   j = 1..m
 * with unit input weights, evenly spaced knots t_j (the biases are b_j = −t_j) and output weights fitted by
 * least squares on a fixed grid. Everything is deterministic (no randomness), so a seed is not needed.
 */

export type Vec2 = readonly [number, number];

/** The x range of every chart. */
export const DOMAIN: Vec2 = [-2, 2];
/** The vertical range of every chart (the targets live in [−1, 1]; fits may overshoot a little). */
export const Y_DOMAIN: Vec2 = [-1.5, 1.5];
/** Fit and error grid: 401 points, spacing 0.01, and x = 0 is a grid point. */
export const GRID_POINTS = 401;
export const M_MIN = 1;
export const M_MAX = 40;

export type TargetId = 'triangle' | 'sine' | 'step' | 'custom';
export const targetIds: readonly TargetId[] = ['triangle', 'sine', 'step', 'custom'];

/** Number of draggable control points of the "your curve" target, evenly spaced over the domain. */
export const CUSTOM_POINTS = 7;
export const POINT_RANGE: Vec2 = [-1, 1];
export const DEFAULT_POINTS: readonly number[] = [0, 0.6, -0.5, 0.8, -0.7, 0.5, 0];

/** x coordinate of control point k (0-based). */
export function pointX(k: number): number {
  return DOMAIN[0] + ((DOMAIN[1] - DOMAIN[0]) * k) / (CUSTOM_POINTS - 1);
}

/** Grid x values: −2, −1.99, …, 2 (computed from integers, so 0 is exactly 0). */
export const gridXs: readonly number[] = Array.from({ length: GRID_POINTS }, (_, i) => (i - (GRID_POINTS - 1) / 2) / 100);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Control points made safe: exactly CUSTOM_POINTS finite values inside POINT_RANGE. */
export function sanitizePoints(points: readonly number[] | undefined): number[] {
  const source = points && points.length === CUSTOM_POINTS ? points : DEFAULT_POINTS;
  return source.map((p) => (Number.isFinite(p) ? clamp(p, POINT_RANGE[0], POINT_RANGE[1]) : 0));
}

/** Smooth curve through the control points: cubic Hermite with Catmull-Rom slopes and flat ends. */
function customValue(points: readonly number[], x: number): number {
  const h = (DOMAIN[1] - DOMAIN[0]) / (CUSTOM_POINTS - 1);
  const u = clamp((x - DOMAIN[0]) / h, 0, CUSTOM_POINTS - 1);
  const k = Math.min(Math.floor(u), CUSTOM_POINTS - 2);
  const s = u - k;
  const slope = (i: number) => (i <= 0 || i >= CUSTOM_POINTS - 1 ? 0 : (points[i + 1] - points[i - 1]) / (2 * h));
  const h00 = 2 * s ** 3 - 3 * s ** 2 + 1;
  const h10 = s ** 3 - 2 * s ** 2 + s;
  const h01 = -2 * s ** 3 + 3 * s ** 2;
  const h11 = s ** 3 - s ** 2;
  return h00 * points[k] + h10 * h * slope(k) + h01 * points[k + 1] + h11 * h * slope(k + 1);
}

/** Value of the target function at x. */
export function targetValue(target: TargetId, points: readonly number[], x: number): number {
  switch (target) {
    case 'triangle':
      return Math.max(0, 1 - Math.abs(x));
    case 'sine':
      return Math.sin((Math.PI * (x + 1)) / 2);
    case 'step':
      return x >= 0 ? 1 : 0;
    case 'custom':
      return customValue(points, x);
  }
}

/** Jumps of a discontinuous target: the value tends to `left` from the left and is `right` from x on. */
export function targetJumps(target: TargetId): { x: number; left: number; right: number }[] {
  return target === 'step' ? [{ x: 0, left: 0, right: 1 }] : [];
}

/** Vertices of the polyline that draws the target (the step gets a vertical segment). */
export function targetCurve(target: TargetId, points: readonly number[]): Vec2[] {
  const curve: Vec2[] = [];
  for (const x of gridXs) {
    if (target === 'step' && x === 0) curve.push([0, 0]);
    curve.push([x, targetValue(target, points, x)]);
  }
  return curve;
}

/** Knots (kinks) of the m hidden neurons: evenly spaced in the interior of the domain. */
export function knots(m: number): number[] {
  const width = DOMAIN[1] - DOMAIN[0];
  return Array.from({ length: m }, (_, i) => DOMAIN[0] + (width * (i + 1)) / (m + 1));
}

export const relu = (z: number): number => (z > 0 ? z : 0);

/** Least squares by Householder QR; `columns` are the columns of the design matrix. Rank-deficient columns get weight 0. */
export function leastSquares(columns: readonly Float64Array[], y: Float64Array): Float64Array {
  const p = columns.length;
  const n = y.length;
  const a = columns.map((c) => Float64Array.from(c));
  const b = Float64Array.from(y);
  const diag = new Float64Array(p);
  for (let k = 0; k < p; k++) {
    let norm = 0;
    for (let i = k; i < n; i++) norm = Math.hypot(norm, a[k][i]);
    if (norm < 1e-12) {
      diag[k] = 0;
      continue;
    }
    const alpha = a[k][k] > 0 ? -norm : norm;
    const v0 = a[k][k] - alpha;
    let vtv = v0 * v0;
    for (let i = k + 1; i < n; i++) vtv += a[k][i] * a[k][i];
    const reflect = (col: Float64Array) => {
      let dot = v0 * col[k];
      for (let i = k + 1; i < n; i++) dot += a[k][i] * col[i];
      const s = (2 * dot) / vtv;
      col[k] -= s * v0;
      for (let i = k + 1; i < n; i++) col[i] -= s * a[k][i];
    };
    for (let j = k + 1; j < p; j++) reflect(a[j]);
    reflect(b);
    diag[k] = alpha;
  }
  const x = new Float64Array(p);
  for (let j = p - 1; j >= 0; j--) {
    if (Math.abs(diag[j]) < 1e-12) continue;
    let sum = b[j];
    for (let l = j + 1; l < p; l++) sum -= a[l][j] * x[l];
    x[j] = sum / diag[j];
  }
  return x;
}

export interface Fit {
  target: TargetId;
  m: number;
  knots: number[];
  /** Output bias. */
  c: number;
  /** Output weights v_j, one per neuron. */
  v: number[];
  /** Largest absolute error over the grid and over the one-sided limits at jumps (the sup-norm error). */
  maxError: number;
  /** x where `maxError` is attained. */
  maxErrorAt: number;
  /** Mean squared error over the grid. */
  mse: number;
  /** Largest |v_j|. */
  maxWeight: number;
}

/** Output of the network at x. */
export function predict(fit: Pick<Fit, 'c' | 'v' | 'knots'>, x: number): number {
  let y = fit.c;
  for (let j = 0; j < fit.knots.length; j++) y += fit.v[j] * relu(x - fit.knots[j]);
  return y;
}

const cache = new Map<string, Fit>();
const CACHE_LIMIT = 400;

/** Fits the network (memoised: the same target, width and control points give the same object). */
export function fitNetwork(target: TargetId, m: number, points: readonly number[] = DEFAULT_POINTS): Fit {
  const width = clamp(Math.round(Number.isFinite(m) ? m : M_MIN), M_MIN, M_MAX);
  const safe = target === 'custom' ? sanitizePoints(points).map((p) => Math.round(p * 1000) / 1000) : [];
  const key = `${target}|${width}|${safe.join(',')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const t = knots(width);
  const n = gridXs.length;
  const columns: Float64Array[] = [new Float64Array(n).fill(1)];
  for (const tj of t) columns.push(Float64Array.from(gridXs, (x) => relu(x - tj)));
  const y = Float64Array.from(gridXs, (x) => targetValue(target, safe, x));
  const w = leastSquares(columns, y);
  const finite = w.every(Number.isFinite);
  const c = finite ? w[0] : 0;
  const v = finite ? Array.from(w.subarray(1)) : new Array<number>(width).fill(0);
  const partial = { c, v, knots: t };

  let maxError = 0;
  let maxErrorAt = 0;
  let sq = 0;
  for (let i = 0; i < n; i++) {
    const e = Math.abs(predict(partial, gridXs[i]) - y[i]);
    sq += e * e;
    if (e > maxError) {
      maxError = e;
      maxErrorAt = gridXs[i];
    }
  }
  // Sup-norm error at a jump: the target takes both `left` and `right` arbitrarily close to x, the network is continuous.
  for (const jump of targetJumps(target)) {
    const out = predict(partial, jump.x);
    const e = Math.max(Math.abs(out - jump.left), Math.abs(out - jump.right));
    if (e > maxError) {
      maxError = e;
      maxErrorAt = jump.x;
    }
  }
  const fit: Fit = {
    target,
    m: width,
    knots: t,
    c,
    v,
    maxError,
    maxErrorAt,
    mse: sq / n,
    maxWeight: v.reduce((acc, value) => Math.max(acc, Math.abs(value)), 0),
  };
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, fit);
  return fit;
}

/** Exact vertices of the network output (it is piecewise linear with kinks at the knots only). */
export function networkCurve(fit: Fit): Vec2[] {
  return [DOMAIN[0], ...fit.knots, DOMAIN[1]].map((x) => [x, predict(fit, x)] as const);
}

/** Vertices of the scaled piece v_j · ReLU(x − t_j). */
export function pieceCurve(fit: Fit, j: number): Vec2[] {
  const t = fit.knots[j];
  return [
    [DOMAIN[0], 0],
    [t, 0],
    [DOMAIN[1], fit.v[j] * (DOMAIN[1] - t)],
  ];
}

export interface ErrorPoint {
  m: number;
  maxError: number;
  rmse: number;
}

/** Errors for m = 1..M_MAX (for the error-versus-width chart). */
export function errorCurve(target: TargetId, points: readonly number[] = DEFAULT_POINTS): ErrorPoint[] {
  return Array.from({ length: M_MAX }, (_, i) => {
    const fit = fitNetwork(target, i + 1, points);
    return { m: i + 1, maxError: fit.maxError, rmse: Math.sqrt(fit.mse) };
  });
}

export type Outcome = 'exact' | 'close' | 'rough' | 'stuck';

/** Errors below this are treated as exact (rounding noise of the least-squares solve). */
export const EXACT_TOLERANCE = 1e-6;
/** Maximum error below which the fit is called close. */
export const CLOSE_TOLERANCE = 0.1;

export function classify(fit: Fit): Outcome {
  if (fit.maxError < EXACT_TOLERANCE) return 'exact';
  if (fit.target === 'step') return 'stuck';
  return fit.maxError < CLOSE_TOLERANCE ? 'close' : 'rough';
}

/** The two ends [target value, network value] of the vertical segment that marks the largest error. */
export function maxErrorSegment(fit: Fit, points: readonly number[] = DEFAULT_POINTS): Vec2 {
  const x = fit.maxErrorAt;
  const out = predict(fit, x);
  const jump = targetJumps(fit.target).find((j) => j.x === x);
  if (jump) {
    // At a jump the target is both `left` and `right`: mark the one that is farther from the network.
    const far = Math.abs(out - jump.left) >= Math.abs(out - jump.right) ? jump.left : jump.right;
    return [far, out];
  }
  return [targetValue(fit.target, sanitizePoints(points), x), out];
}
