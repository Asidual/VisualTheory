/**
 * Live model of the SGD / mini-batch lab: linear regression y ≈ w·x + b on a small synthetic, seeded dataset.
 *
 * The full loss ℒ(θ) = (1/N) Σ (w·xᵢ + b − yᵢ)² is a paraboloid in θ = (w, b), so it is evaluated in closed form
 * from five sums (the contour plot needs thousands of evaluations). The inputs are standardised (mean 0, variance 1),
 * hence the Hessian is exactly 2·I: round contours, ℒ(θ) − ℒ(θ*) = ‖θ − θ*‖², and the full-batch method is stable
 * for η < 1. Everything is deterministic: same seeds, same paths.
 */

export type Vec2 = readonly [number, number];
export type Outcome = 'converged' | 'noisy' | 'slow' | 'diverged';

/** Small, fast, seedable PRNG (mulberry32): returns numbers in [0, 1). */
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

/** Standard normal sample (Box–Muller). */
export function gaussian(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

export interface DatasetSpec {
  seed: number;
  n: number;
  /** Standard deviation σ of the noise added to the line. */
  noise: number;
  wTrue: number;
  bTrue: number;
}

export interface Dataset {
  spec: DatasetSpec;
  n: number;
  x: number[];
  y: number[];
  /** Least-squares solution θ* = (w*, b*): the minimum of ℒ. */
  thetaStar: Vec2;
  /** ℒ(θ*): the loss that no choice of θ can beat (the noise in the data). */
  lossStar: number;
  /** Means of x², x·y, y² and y (x has mean 0): the sufficient statistics of ℒ. */
  sums: { xx: number; xy: number; y: number; yy: number };
}

export function makeDataset(spec: DatasetSpec): Dataset {
  const rng = mulberry32(spec.seed);
  const n = spec.n;
  const raw = Array.from({ length: n }, () => gaussian(rng));
  const mean = raw.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(raw.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  const x = raw.map((v) => (v - mean) / sd);
  const y = x.map((xi) => spec.wTrue * xi + spec.bTrue + spec.noise * gaussian(rng));

  const sums = {
    xx: x.reduce((s, v) => s + v * v, 0) / n,
    xy: x.reduce((s, v, i) => s + v * y[i], 0) / n,
    y: y.reduce((s, v) => s + v, 0) / n,
    yy: y.reduce((s, v) => s + v * v, 0) / n,
  };
  // x has exactly mean 0 (up to rounding), so the normal equations decouple.
  const thetaStar: Vec2 = [sums.xy / sums.xx, sums.y];
  const dataset: Dataset = { spec, n, x, y, thetaStar, lossStar: 0, sums };
  dataset.lossStar = lossAt(dataset, thetaStar);
  return dataset;
}

/** ℒ(θ) on the whole dataset, in closed form (x has mean 0). */
export function lossAt(ds: Dataset, [w, b]: Vec2): number {
  const { xx, xy, y, yy } = ds.sums;
  return xx * w * w + b * b - 2 * xy * w - 2 * y * b + yy;
}

/** Direct O(N) evaluation of ℒ (used by the tests to check the closed form). */
export function lossDirect(ds: Dataset, [w, b]: Vec2): number {
  let s = 0;
  for (let i = 0; i < ds.n; i++) s += (w * ds.x[i] + b - ds.y[i]) ** 2;
  return s / ds.n;
}

/** Gradient of the mean over `indices` of the per-example loss (w·xᵢ + b − yᵢ)². */
export function batchGradient(ds: Dataset, [w, b]: Vec2, indices: readonly number[]): Vec2 {
  let gw = 0;
  let gb = 0;
  for (const i of indices) {
    const r = w * ds.x[i] + b - ds.y[i];
    gw += 2 * r * ds.x[i];
    gb += 2 * r;
  }
  return [gw / indices.length, gb / indices.length];
}

/** Gradient of the full loss ∇ℒ(θ), in closed form. */
export function fullGradient(ds: Dataset, [w, b]: Vec2): Vec2 {
  const { xx, xy, y } = ds.sums;
  return [2 * (xx * w - xy), 2 * (b - y)];
}

/** Number of iterations every run of the lab performs (an epoch of B = 1 is N = 100 of them). */
export const STEPS = 150;

/** Window of the contour chart: a square centred on the minimum, wide enough to hold the start. */
export function domainFor(ds: Dataset): { x: [number, number]; y: [number, number] } {
  const half = 2.2;
  return {
    x: [ds.thetaStar[0] - half, ds.thetaStar[0] + half],
    y: [ds.thetaStar[1] - half, ds.thetaStar[1] + half],
  };
}

/** Common starting point of all the paths: up and to the left of the minimum. */
export function startFor(ds: Dataset): Vec2 {
  return [ds.thetaStar[0] - 1.6, ds.thetaStar[1] + 1.5];
}

/** Iterations in one epoch: ⌈N/B⌉ (the last batch of the epoch is smaller when B does not divide N). */
export const itersPerEpoch = (n: number, batch: number): number => Math.ceil(n / batch);

/** Batch sizes offered by the slider: 1, 2, 4, 8, … below N, then N itself. */
export function batchSizes(n: number): number[] {
  const sizes: number[] = [];
  for (let b = 1; b < n; b *= 2) sizes.push(b);
  sizes.push(n);
  return sizes;
}

/**
 * Noise floor predicted by the theory for this lab (round paraboloid, per-example gradient noise of variance
 * 4σ² per coordinate, σ² ≈ ℒ*): the expected gap ℒ − ℒ* once the run has settled,
 * `2·η·ℒ* / (B·(1 − η))`. It ignores the finite-population correction (N − B)/(N − 1), so it is an upper bound
 * for B close to N; for B = N the real floor is zero.
 */
export function predictedFloor(ds: Dataset, lr: number, batch: number): number {
  if (batch >= ds.n || lr >= 1) return 0;
  return (2 * lr * ds.lossStar) / (batch * (1 - lr));
}

export interface RunOptions {
  lr: number;
  batch: number;
  /** Selects the shuffling stream; "new shuffle" in the lab increments it. */
  shuffle: number;
  start: Vec2;
  /** Number of iterations (parameter updates). */
  steps: number;
}

export interface BatchRun {
  batch: number;
  itersPerEpoch: number;
  /** θ₀ … θ_K (shorter if the run diverged and was stopped). */
  points: Vec2[];
  /** ℒ(θ_k) on the whole dataset. */
  losses: number[];
  /** ‖g_k − ∇ℒ(θ_k)‖, the size of the gradient noise of update k (one entry per update). */
  noise: number[];
  /** Mean of ℒ − ℒ* over the last iterations (or Infinity if diverged). */
  tailGap: number;
  outcome: Outcome;
}

export const RUN_LIMITS = {
  /** Loss above which the run is declared diverged and stopped. */
  divergenceLoss: 1e4,
  /** ℒ − ℒ* below which a run counts as settled at the minimum. */
  convergedGap: 0.02,
  /** Length of the final window used to judge a run. */
  tailWindow: 50,
} as const;

/** Derives the shuffle stream of a run from the lab seed and the batch size (B = 1 is the same run everywhere). */
function streamSeed(shuffle: number, batch: number): number {
  return (Math.imul(shuffle + 1, 1000003) + Math.imul(batch, 9176) + 12345) >>> 0;
}

/** Fisher–Yates shuffle of 0 … n−1. */
function permutation(n: number, rng: () => number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / Math.max(1, values.length);

/**
 * Mini-batch SGD on the dataset: the data are reshuffled at the start of every epoch and cut into consecutive
 * batches of B examples (the last one smaller). B = N is plain gradient descent (no shuffling needed).
 */
export function runSgd(ds: Dataset, { lr, batch, shuffle, start, steps }: RunOptions): BatchRun {
  const n = ds.n;
  const b = Math.min(Math.max(1, Math.round(batch)), n);
  const rng = mulberry32(streamSeed(shuffle, b));
  const full = b === n;
  const everyone = Array.from({ length: n }, (_, i) => i);

  let theta: Vec2 = start;
  const points: Vec2[] = [theta];
  const losses: number[] = [lossAt(ds, theta)];
  const noise: number[] = [];

  let order = full ? everyone : permutation(n, rng);
  let cursor = 0;
  let diverged = false;

  for (let k = 0; k < steps; k++) {
    if (cursor >= n) {
      order = full ? everyone : permutation(n, rng);
      cursor = 0;
    }
    const g = full ? fullGradient(ds, theta) : batchGradient(ds, theta, order.slice(cursor, cursor + b));
    cursor += b;
    const exact = fullGradient(ds, theta);
    noise.push(Math.hypot(g[0] - exact[0], g[1] - exact[1]));

    theta = [theta[0] - lr * g[0], theta[1] - lr * g[1]];
    const loss = lossAt(ds, theta);
    points.push(theta);
    losses.push(loss);
    if (!Number.isFinite(loss) || loss > RUN_LIMITS.divergenceLoss) {
      diverged = true;
      break;
    }
  }

  const gaps = losses.map((l) => l - ds.lossStar);
  const window = Math.min(RUN_LIMITS.tailWindow, Math.max(1, Math.floor(gaps.length / 3)));
  const tailGap = diverged ? Infinity : mean(gaps.slice(-window));
  const earlierGap = mean(gaps.slice(-2 * window, -window));

  let outcome: Outcome;
  if (diverged) outcome = 'diverged';
  else if (tailGap < RUN_LIMITS.convergedGap) outcome = 'converged';
  else if (earlierGap > 3 * tailGap) outcome = 'slow';
  // Full batch has no gradient noise: if it has not converged it is only slow, never "noisy". For B < N, a gap
  // far above the theoretical noise floor cannot be noise either: the run is still on its way down (tiny η).
  else if (full || (lr < 1 && tailGap > 10 * predictedFloor(ds, lr, b))) outcome = 'slow';
  else outcome = 'noisy';

  return { batch: b, itersPerEpoch: itersPerEpoch(n, b), points, losses, noise, tailGap, outcome };
}

/** The three runs the lab draws on the same surface: the whole dataset, the learner's batch size, and B = 1. */
export interface Trio {
  full: BatchRun;
  mini: BatchRun;
  single: BatchRun;
}

export function runTrio(ds: Dataset, options: Omit<RunOptions, 'batch'> & { batch: number }): Trio {
  const { batch, ...rest } = options;
  return {
    full: runSgd(ds, { ...rest, batch: ds.n }),
    mini: runSgd(ds, { ...rest, batch }),
    single: runSgd(ds, { ...rest, batch: 1 }),
  };
}
