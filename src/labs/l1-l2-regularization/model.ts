/**
 * Pure math of the L1/L2 regularization lab. No imports on purpose: the file can be run as it is by Node
 * (type stripping) when the numbers quoted in the lesson are recomputed.
 *
 * Linear model ŷ = Σ θ_j x_j on centered data whose features have unit variance, so that
 *   ℒ(θ) = (1/2N) Σ (ŷᵢ − yᵢ)² = ½ θᵀCθ − bᵀθ + ½ yᵀy/N,   C = XᵀX/N (correlations, C_jj = 1), b = Xᵀy/N,
 * and the regularized objective is  J(θ) = ℒ(θ) + λ·R(θ)  with the elastic-net penalty
 *   R(θ) = α‖θ‖₁ + (1 − α)·½‖θ‖₂²      (α = 1: lasso, α = 0: ridge / weight decay).
 */

export type Penalty = 'l1' | 'l2' | 'elastic';
export type Vec = number[];
export type Point = readonly [number, number];

// ---- Seeded random numbers ------------------------------------------------------------------------

/** mulberry32: small, fast, reproducible. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal draws (Box–Muller). */
export function gaussian(rand: () => number): () => number {
  return () => {
    const u = Math.max(rand(), 1e-12);
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

// ---- Datasets -------------------------------------------------------------------------------------

export interface DatasetSpec {
  id: string;
  seed: number;
  /** Number of examples N. */
  n: number;
  /** Feature j belongs to the correlated group `groups[j]` (−1 = independent of everything else). */
  groups: number[];
  /** Correlation between two features of the same group. */
  rho: number;
  /** True coefficients (before standardization the features already have unit variance). */
  beta: number[];
  /** Standard deviation of the noise added to y. */
  sigma: number;
}

export interface Dataset {
  spec: DatasetSpec;
  p: number;
  n: number;
  /** C = XᵀX/N: the correlation matrix, with ones on the diagonal. */
  C: number[][];
  /** b = Xᵀy/N. */
  b: Vec;
  /** yᵀy/N. */
  yy: number;
}

/** Builds N standardized examples: x_j = √ρ·z_g + √(1−ρ)·e_j inside a group, then centered and scaled to unit variance. */
export function makeDataset(spec: DatasetSpec): Dataset {
  const p = spec.beta.length;
  const rand = gaussian(mulberry32(spec.seed));
  const groupCount = Math.max(-1, ...spec.groups) + 1;
  const X: number[][] = [];
  const y: number[] = [];
  for (let i = 0; i < spec.n; i++) {
    const latent = Array.from({ length: groupCount }, () => rand());
    const row = spec.groups.map((g) =>
      g < 0 ? rand() : Math.sqrt(spec.rho) * latent[g] + Math.sqrt(1 - spec.rho) * rand(),
    );
    X.push(row);
    y.push(0);
  }
  // Column means and standard deviations (population, 1/N).
  for (let j = 0; j < p; j++) {
    let mean = 0;
    for (let i = 0; i < spec.n; i++) mean += X[i][j];
    mean /= spec.n;
    let variance = 0;
    for (let i = 0; i < spec.n; i++) variance += (X[i][j] - mean) ** 2;
    const sd = Math.sqrt(variance / spec.n);
    for (let i = 0; i < spec.n; i++) X[i][j] = (X[i][j] - mean) / sd;
  }
  for (let i = 0; i < spec.n; i++) {
    let target = 0;
    for (let j = 0; j < p; j++) target += spec.beta[j] * X[i][j];
    y[i] = target + spec.sigma * rand();
  }
  const yMean = y.reduce((s, v) => s + v, 0) / spec.n;
  for (let i = 0; i < spec.n; i++) y[i] -= yMean;

  const C = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  let yy = 0;
  for (let i = 0; i < spec.n; i++) {
    for (let j = 0; j < p; j++) {
      b[j] += (X[i][j] * y[i]) / spec.n;
      for (let k = 0; k < p; k++) C[j][k] += (X[i][j] * X[i][k]) / spec.n;
    }
    yy += (y[i] * y[i]) / spec.n;
  }
  return { spec, p, n: spec.n, C, b, yy };
}

// ---- Objective ------------------------------------------------------------------------------------

/** Data loss ℒ(θ) = (1/2N) Σ (ŷ − y)², computed from the sufficient statistics C, b and yᵀy/N. */
export function dataLoss(data: Dataset, theta: readonly number[]): number {
  let quad = 0;
  let lin = 0;
  for (let j = 0; j < data.p; j++) {
    lin += data.b[j] * theta[j];
    for (let k = 0; k < data.p; k++) quad += theta[j] * data.C[j][k] * theta[k];
  }
  return Math.max(0, 0.5 * quad - lin + 0.5 * data.yy);
}

/** Gradient of the data loss: Cθ − b. */
export function dataGradient(data: Dataset, theta: readonly number[]): Vec {
  return data.b.map((bj, j) => data.C[j].reduce((s, cjk, k) => s + cjk * theta[k], 0) - bj);
}

export function mixOf(penalty: Penalty, mix: number): number {
  return penalty === 'l1' ? 1 : penalty === 'l2' ? 0 : mix;
}

/** R(θ) = α‖θ‖₁ + (1 − α)·½‖θ‖₂², without the factor λ. */
export function penaltyShape(theta: readonly number[], alpha: number): number {
  let l1 = 0;
  let l2 = 0;
  for (const t of theta) {
    l1 += Math.abs(t);
    l2 += t * t;
  }
  return alpha * l1 + (1 - alpha) * 0.5 * l2;
}

export function norm1(theta: readonly number[]): number {
  return theta.reduce((s, t) => s + Math.abs(t), 0);
}

export function norm2(theta: readonly number[]): number {
  return Math.sqrt(theta.reduce((s, t) => s + t * t, 0));
}

/** Number of coefficients that are exactly zero. */
export function countZeros(theta: readonly number[]): number {
  return theta.filter((t) => t === 0).length;
}

// ---- Solvers --------------------------------------------------------------------------------------

/** Soft-thresholding S(c, t) = sign(c)·max(|c| − t, 0): the exact minimizer of ½(θ − c)² + t|θ|. */
export function softThreshold(c: number, t: number): number {
  if (c > t) return c - t;
  if (c < -t) return c + t;
  return 0;
}

/** Solves A x = rhs by Gaussian elimination with partial pivoting (A is small and positive definite here). */
export function solveLinear(A: readonly (readonly number[])[], rhs: readonly number[]): Vec {
  const n = rhs.length;
  const M = A.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const d = M[col][col];
    if (Math.abs(d) < 1e-14) throw new Error('Singular matrix');
    for (let r = col + 1; r < n; r++) {
      const f = M[r][col] / d;
      for (let k = col; k <= n; k++) M[r][k] -= f * M[col][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

/** Unregularized minimizer (ordinary least squares): θ̂ = C⁻¹ b. */
export function olsSolution(data: Dataset): Vec {
  return solveLinear(data.C, data.b);
}

/** Ridge in closed form: θ = (C + λI)⁻¹ b. */
export function ridgeSolution(data: Dataset, lambda: number): Vec {
  return solveLinear(
    data.C.map((row, j) => row.map((c, k) => c + (j === k ? lambda : 0))),
    data.b,
  );
}

/**
 * Coordinate descent for the elastic net (lasso when α = 1): each sweep sets, for every j,
 *   θ_j ← S(b_j − Σ_{k≠j} C_jk θ_k, λα) / (1 + λ(1 − α)).
 * `start` makes warm starts along a path cheap. Zeros are exact because S returns exactly 0.
 */
export function elasticNetSolution(
  data: Dataset,
  lambda: number,
  alpha: number,
  start?: readonly number[],
  tolerance = 1e-12,
  maxSweeps = 20000,
): Vec {
  const theta = start ? [...start] : new Array<number>(data.p).fill(0);
  const denominator = 1 + lambda * (1 - alpha);
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let change = 0;
    for (let j = 0; j < data.p; j++) {
      let c = data.b[j];
      for (let k = 0; k < data.p; k++) if (k !== j) c -= data.C[j][k] * theta[k];
      const next = softThreshold(c, lambda * alpha) / denominator;
      change = Math.max(change, Math.abs(next - theta[j]));
      theta[j] = next;
    }
    if (change < tolerance) break;
  }
  return theta;
}

/** Minimizer of J for the chosen penalty: ridge uses the closed form, the others coordinate descent. */
export function solve(data: Dataset, penalty: Penalty, lambda: number, mix: number, start?: readonly number[]): Vec {
  if (penalty === 'l2') return ridgeSolution(data, lambda);
  return elasticNetSolution(data, lambda, mixOf(penalty, mix), start);
}

/** Smallest λ for which the lasso solution is entirely zero: max_j |b_j| (features have unit variance). */
export function lambdaMax(data: Dataset): number {
  return Math.max(...data.b.map(Math.abs));
}

// ---- Regularization path --------------------------------------------------------------------------

export const LOG_LAMBDA_MIN = -3;
export const LOG_LAMBDA_MAX = 1;
export const LAMBDA_RANGE = { min: 10 ** LOG_LAMBDA_MIN, max: 10 ** LOG_LAMBDA_MAX } as const;

export interface PathResult {
  /** log₁₀ λ of every sample, increasing. */
  logLambdas: number[];
  /** thetas[i] is the minimizer for λ = 10^logLambdas[i]. */
  thetas: Vec[];
}

/** Minimizers on a log-spaced grid of λ, warm-started from the largest λ down to the smallest. */
export function regularizationPath(data: Dataset, penalty: Penalty, mix: number, count = 241): PathResult {
  const logLambdas = Array.from({ length: count }, (_, i) => LOG_LAMBDA_MIN + ((LOG_LAMBDA_MAX - LOG_LAMBDA_MIN) * i) / (count - 1));
  const thetas: Vec[] = new Array(count);
  let previous: Vec | undefined;
  for (let i = count - 1; i >= 0; i--) {
    const theta = solve(data, penalty, 10 ** logLambdas[i], mix, previous);
    thetas[i] = theta;
    previous = theta;
  }
  return { logLambdas, thetas };
}

// ---- Geometry of the 2-weight picture -------------------------------------------------------------

/** Points of the boundary {θ : R(θ) = t} sampled every 1.5° (the diamond's corners are sampled exactly). */
export function penaltyBall(alpha: number, t: number, count = 240): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const phi = (2 * Math.PI * i) / count;
    const ux = Math.cos(phi);
    const uy = Math.sin(phi);
    const s1 = Math.abs(ux) + Math.abs(uy);
    let r: number;
    if (!(t > 0)) r = 0;
    else if (alpha >= 1) r = t / s1;
    else r = (-alpha * s1 + Math.sqrt(alpha * alpha * s1 * s1 + 2 * (1 - alpha) * t)) / (1 - alpha);
    points.push([r * ux, r * uy]);
  }
  return points;
}

/** The level curve of ℒ through θ for a 2-feature dataset: an ellipse around the least-squares solution. */
export function lossLevelCurve(data: Dataset, theta: readonly number[], count = 240): Point[] {
  const center = olsSolution(data);
  const delta = Math.max(0, dataLoss(data, theta) - dataLoss(data, center));
  const [[c11, c12], [, c22]] = data.C;
  const points: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const phi = (2 * Math.PI * i) / count;
    const ux = Math.cos(phi);
    const uy = Math.sin(phi);
    const quad = c11 * ux * ux + 2 * c12 * ux * uy + c22 * uy * uy;
    const r = Math.sqrt((2 * delta) / quad);
    points.push([center[0] + r * ux, center[1] + r * uy]);
  }
  return points;
}

// ---- Weight decay (the training-loop view) --------------------------------------------------------

/** One gradient step on J = ℒ + (λ/2)‖θ‖²:  θ ← (1 − ηλ)θ − η∇ℒ. */
export function weightDecayStep(theta: readonly number[], grad: readonly number[], eta: number, lambda: number): Vec {
  return theta.map((t, j) => (1 - eta * lambda) * t - eta * grad[j]);
}
