/**
 * Model of the `latent-spaces` lab (lesson 6.3): seeded datasets, PCA by power iteration with deflation, exact t-SNE and
 * the (deterministic) measures of how well a 2D map keeps the neighbourhoods of the original points.
 *
 * Everything is plain TypeScript with no randomness beyond the seeds below. The expensive work is a `LatentJob`, a
 * small state machine that advances in slices of a time budget (`advance(ms)`), so that the page stays responsive while
 * t-SNE runs. A job always does the same computations in the same order, whatever the slicing: the budget only decides
 * how many of them happen per animation frame.
 *
 * Symbols follow lesson 6.3: x_i high-dimensional points (n of them, d dimensions), y_i their 2D images, p_{j|i},
 * p_ij, q_ij the t-SNE affinities, sigma_i the Gaussian bandwidth of point i, perplexity = 2^H(P_i).
 */

export type DatasetId = 'cloud' | 'roll' | 'clusters' | 'digits';
export type Vec3 = readonly [number, number, number];

// ---------------------------------------------------------------------------------------------------
// Random numbers
// ---------------------------------------------------------------------------------------------------

/** mulberry32: a small seeded generator, uniform in [0, 1). */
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

/** Standard normal numbers from a uniform generator (Box-Muller, both values of each pair are used). */
export function gaussians(rng: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    let u = rng();
    while (u < 1e-12) u = rng();
    const v = rng();
    const radius = Math.sqrt(-2 * Math.log(u));
    spare = radius * Math.sin(2 * Math.PI * v);
    return radius * Math.cos(2 * Math.PI * v);
  };
}

const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

// ---------------------------------------------------------------------------------------------------
// Datasets
// ---------------------------------------------------------------------------------------------------

export interface Dataset {
  id: DatasetId;
  n: number;
  d: number;
  /** n x d, row-major. */
  x: Float64Array;
  /** Position in [0, 1] along the structure (colour of the points), or null for labelled data. */
  hue: Float64Array | null;
  /** Class of each point, or null. */
  labels: Int32Array | null;
  classes: number;
}

/**
 * Makes the sample covariance of `rows` (n x 3, already centred) equal to `target` exactly (population convention,
 * divide by n): multiplies each row by L^-T where C = L L^T is the Cholesky factor of the current covariance.
 */
function whiten3(rows: Float64Array, n: number): void {
  const c = new Float64Array(9);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) c[a * 3 + b] += rows[i * 3 + a] * rows[i * 3 + b] / n;
  const l = new Float64Array(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j <= i; j++) {
      let s = c[i * 3 + j];
      for (let k = 0; k < j; k++) s -= l[i * 3 + k] * l[j * 3 + k];
      l[i * 3 + j] = i === j ? Math.sqrt(s) : s / l[j * 3 + j];
    }
  }
  for (let r = 0; r < n; r++) {
    // solve L w = z (forward substitution): w = L^-1 z, and the new row is w
    const z = [rows[r * 3], rows[r * 3 + 1], rows[r * 3 + 2]];
    const w = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      let s = z[i];
      for (let k = 0; k < i; k++) s -= l[i * 3 + k] * w[k];
      w[i] = s / l[i * 3 + i];
    }
    rows[r * 3] = w[0];
    rows[r * 3 + 1] = w[1];
    rows[r * 3 + 2] = w[2];
  }
}

/** Gaussian draws, centred and whitened: sample mean 0 and sample covariance exactly the identity. */
function whiteGaussians(n: number, seed: number): Float64Array {
  const g = gaussians(mulberry32(seed));
  const z = new Float64Array(n * 3);
  for (let i = 0; i < z.length; i++) z[i] = g();
  for (let a = 0; a < 3; a++) {
    let mean = 0;
    for (let i = 0; i < n; i++) mean += z[i * 3 + a] / n;
    for (let i = 0; i < n; i++) z[i * 3 + a] -= mean;
  }
  whiten3(z, n);
  return z;
}

// ---- 1. the cloud (easy) ----

export const CLOUD_N = 400;
/** Standard deviations of the cloud along its first two axes; the third (the "thin" one) is a slider. */
export const CLOUD_STD = [3, 1.5] as const;
export const THIN_RANGE = { min: 0.1, max: 2, step: 0.05, default: 0.3 } as const;
const CLOUD_SEED = 6301;
/** A fixed rotation (yaw 35 degrees about y, then 25 degrees about x) so that the axes of the cloud are not those of the screen. */
const CLOUD_ROTATION: readonly (readonly [number, number, number])[] = (() => {
  const a = (35 * Math.PI) / 180;
  const b = (25 * Math.PI) / 180;
  const ry = [
    [Math.cos(a), 0, Math.sin(a)],
    [0, 1, 0],
    [-Math.sin(a), 0, Math.cos(a)],
  ];
  const rx = [
    [1, 0, 0],
    [0, Math.cos(b), -Math.sin(b)],
    [0, Math.sin(b), Math.cos(b)],
  ];
  return rx.map((row) => [0, 1, 2].map((j) => row[0] * ry[0][j] + row[1] * ry[1][j] + row[2] * ry[2][j]) as [number, number, number]);
})();
let cloudBase: Float64Array | null = null;

/** Unit direction, in space, of the k-th generating axis of the cloud (0: longest, 1: second, 2: the thin one). */
export function cloudAxis(k: 0 | 1 | 2): Vec3 {
  return [CLOUD_ROTATION[0][k], CLOUD_ROTATION[1][k], CLOUD_ROTATION[2][k]];
}

/**
 * A 3D Gaussian cloud whose sample covariance is exactly diag(3^2, 1.5^2, thin^2) in its own axes, rotated in space.
 * Colour (`hue`) is the position along the first axis. Because the sample is whitened, the variance explained by each
 * principal component is known in closed form: 9 / (9 + 2.25 + thin^2) for the first one, and so on.
 */
export function makeCloud(thin: number): Dataset {
  cloudBase ??= whiteGaussians(CLOUD_N, CLOUD_SEED);
  const scales = [CLOUD_STD[0], CLOUD_STD[1], thin];
  const x = new Float64Array(CLOUD_N * 3);
  const hue = new Float64Array(CLOUD_N);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < CLOUD_N; i++) {
    const s = [0, 1, 2].map((a) => cloudBase![i * 3 + a] * scales[a]);
    for (let r = 0; r < 3; r++) x[i * 3 + r] = round4(CLOUD_ROTATION[r][0] * s[0] + CLOUD_ROTATION[r][1] * s[1] + CLOUD_ROTATION[r][2] * s[2]);
    hue[i] = s[0];
    lo = Math.min(lo, s[0]);
    hi = Math.max(hi, s[0]);
  }
  for (let i = 0; i < CLOUD_N; i++) hue[i] = round4((hue[i] - lo) / (hi - lo));
  return { id: 'cloud', n: CLOUD_N, d: 3, x, hue, labels: null, classes: 0 };
}

/** Exact variance shares (PC1, PC2, PC3) of the cloud for a given thin-axis standard deviation. */
export function cloudVarianceShares(thin: number): [number, number, number] {
  const variances = [CLOUD_STD[0] ** 2, CLOUD_STD[1] ** 2, thin ** 2].sort((a, b) => b - a);
  const total = variances[0] + variances[1] + variances[2];
  return [variances[0] / total, variances[1] / total, variances[2] / total];
}

// ---- 2. the swiss roll (medium) ----

export const ROLL_N = 500;
export const NOISE_RANGE = { min: 0, max: 0.6, step: 0.05, default: 0.05 } as const;
const ROLL_SEED = 6302;
/** t runs over one turn of the spiral (from 1.5 pi to 3.5 pi) and the height over [0, 21], the classic proportions. */
export const ROLL_SHAPE = { tStart: 1.5 * Math.PI, tEnd: 3.5 * Math.PI, height: 21 } as const;
let rollBase: { t: Float64Array; h: Float64Array; noise: Float64Array } | null = null;

/** A swiss roll: (t cos t, h, t sin t) / 5 with t in [1.5 pi, 3.5 pi] and h in [0, 21], plus Gaussian noise of the given std. Colour = position along the roll. */
export function makeRoll(noise: number): Dataset {
  if (!rollBase) {
    const rng = mulberry32(ROLL_SEED);
    const g = gaussians(rng);
    const t = new Float64Array(ROLL_N);
    const h = new Float64Array(ROLL_N);
    const e = new Float64Array(ROLL_N * 3);
    for (let i = 0; i < ROLL_N; i++) {
      t[i] = ROLL_SHAPE.tStart + (ROLL_SHAPE.tEnd - ROLL_SHAPE.tStart) * rng();
      h[i] = ROLL_SHAPE.height * rng();
    }
    for (let i = 0; i < e.length; i++) e[i] = g();
    rollBase = { t, h, noise: e };
  }
  const { t, h, noise: e } = rollBase;
  const x = new Float64Array(ROLL_N * 3);
  const hue = new Float64Array(ROLL_N);
  for (let i = 0; i < ROLL_N; i++) {
    x[i * 3] = round4((t[i] * Math.cos(t[i])) / 5 + noise * e[i * 3]);
    x[i * 3 + 1] = round4(h[i] / 5 + noise * e[i * 3 + 1]);
    x[i * 3 + 2] = round4((t[i] * Math.sin(t[i])) / 5 + noise * e[i * 3 + 2]);
    hue[i] = round4((t[i] - ROLL_SHAPE.tStart) / (ROLL_SHAPE.tEnd - ROLL_SHAPE.tStart));
  }
  return { id: 'roll', n: ROLL_N, d: 3, x, hue, labels: null, classes: 0 };
}

// ---- 3. Gaussian clusters of different sizes and distances (hard) ----

export interface ClusterSpec {
  n: number;
  /** Standard deviation along each axis (the cluster is an isotropic Gaussian, whitened to exactly this). */
  sigma: number;
  centre: Vec3;
}

export const CLUSTERS: readonly ClusterSpec[] = [
  { n: 100, sigma: 0.3, centre: [-5, 1, 0] },
  { n: 100, sigma: 1.2, centre: [0, 0, 0] },
  { n: 100, sigma: 0.6, centre: [12, 0, 3] },
];
const CLUSTER_SEED = 6303;
let clustersCache: Dataset | null = null;

/** Three clusters whose sample means and sample covariances are exactly centre and sigma^2 I: their true sizes and distances are known. */
export function makeClusters(): Dataset {
  if (clustersCache) return clustersCache;
  const n = CLUSTERS.reduce((s, c) => s + c.n, 0);
  const x = new Float64Array(n * 3);
  const labels = new Int32Array(n);
  let row = 0;
  CLUSTERS.forEach((spec, index) => {
    const z = whiteGaussians(spec.n, CLUSTER_SEED + index);
    for (let i = 0; i < spec.n; i++) {
      for (let a = 0; a < 3; a++) x[(row + i) * 3 + a] = round4(spec.centre[a] + spec.sigma * z[i * 3 + a]);
      labels[row + i] = index;
    }
    row += spec.n;
  });
  clustersCache = { id: 'clusters', n, d: 3, x, hue: null, labels, classes: CLUSTERS.length };
  return clustersCache;
}

// ---- 4. the MNIST digits (hard) ----

export const DIGITS_N = 600;
export const DIGITS_DIM = 784;

export interface DigitsFile {
  count: number;
  dim: number;
  levels: number;
  labels: number[];
  /** base64 of count x dim/2 bytes, two 4-bit pixels per byte (the first in the high nibble). */
  pixels: string;
}

export function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Validates the parsed JSON and builds the dataset (pixels scaled to [0, 1]); null when the file is not what the lab expects. */
export function parseDigits(raw: unknown): Dataset | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const file = raw as Partial<DigitsFile>;
  const { count, dim, levels, labels, pixels } = file;
  if (count !== DIGITS_N || dim !== DIGITS_DIM || typeof levels !== 'number' || levels < 2 || levels > 16) return null;
  if (!Array.isArray(labels) || labels.length !== count || !labels.every((v) => Number.isInteger(v) && v >= 0 && v <= 9)) return null;
  if (typeof pixels !== 'string') return null;
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(pixels);
  } catch {
    return null;
  }
  if (bytes.length !== (count * dim) / 2) return null;
  const x = new Float64Array(count * dim);
  const top = levels - 1;
  for (let i = 0; i < bytes.length; i++) {
    x[2 * i] = Math.min(1, (bytes[i] >> 4) / top);
    x[2 * i + 1] = Math.min(1, (bytes[i] & 15) / top);
  }
  return { id: 'digits', n: count, d: dim, x, hue: null, labels: Int32Array.from(labels), classes: 10 };
}

// ---------------------------------------------------------------------------------------------------
// Neighbourhoods and map-quality measures
// ---------------------------------------------------------------------------------------------------

export const K_NEIGHBOURS = 10;

/** Indices of the k nearest points of each point (Euclidean distance, itself excluded), n x k; ties go to the lower index. */
export function nearestNeighbours(points: ArrayLike<number>, n: number, dim: number, k: number = K_NEIGHBOURS): Int32Array {
  const out = new Int32Array(n * k);
  const bestD = new Float64Array(k);
  const bestI = new Int32Array(k);
  for (let i = 0; i < n; i++) {
    let filled = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      let dist = 0;
      for (let a = 0; a < dim; a++) {
        const diff = points[i * dim + a] - points[j * dim + a];
        dist += diff * diff;
      }
      if (filled === k && dist >= bestD[k - 1]) continue;
      let p = filled < k ? filled++ : k - 1;
      while (p > 0 && bestD[p - 1] > dist) {
        bestD[p] = bestD[p - 1];
        bestI[p] = bestI[p - 1];
        p--;
      }
      bestD[p] = dist;
      bestI[p] = j;
    }
    out.set(bestI.subarray(0, k), i * k);
  }
  return out;
}

/** Same as `nearestNeighbours`, from a precomputed n x n matrix of squared distances. */
export function nearestFromDistances(dist: Float64Array, n: number, k: number = K_NEIGHBOURS): Int32Array {
  const out = new Int32Array(n * k);
  const bestD = new Float64Array(k);
  const bestI = new Int32Array(k);
  for (let i = 0; i < n; i++) {
    let filled = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const value = dist[i * n + j];
      if (filled === k && value >= bestD[k - 1]) continue;
      let p = filled < k ? filled++ : k - 1;
      while (p > 0 && bestD[p - 1] > value) {
        bestD[p] = bestD[p - 1];
        bestI[p] = bestI[p - 1];
        p--;
      }
      bestD[p] = value;
      bestI[p] = j;
    }
    out.set(bestI.subarray(0, k), i * k);
  }
  return out;
}

/** Mean over the points of (number of the k true neighbours that are also among the k nearest in the map) / k, in [0, 1]. */
export function neighbourhoodPreserved(truth: Int32Array, map: Int32Array, n: number, k: number = K_NEIGHBOURS): number {
  let kept = 0;
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < k; a++) {
      const target = truth[i * k + a];
      for (let b = 0; b < k; b++) {
        if (map[i * k + b] === target) {
          kept++;
          break;
        }
      }
    }
  }
  return kept / (n * k);
}

/** Share of the k nearest neighbours (in whatever space `neighbours` was computed) that have the same label as the point. */
export function sameLabelShare(neighbours: Int32Array, labels: Int32Array, n: number, k: number = K_NEIGHBOURS): number {
  let same = 0;
  for (let i = 0; i < n; i++) for (let a = 0; a < k; a++) if (labels[neighbours[i * k + a]] === labels[i]) same++;
  return same / (n * k);
}

/** How many of the point's k true neighbours are among its k nearest in the map (for the probe point). */
export function keptForPoint(truth: Int32Array, map: Int32Array, i: number, k: number = K_NEIGHBOURS): number {
  let kept = 0;
  for (let a = 0; a < k; a++) {
    for (let b = 0; b < k; b++) {
      if (map[i * k + b] === truth[i * k + a]) {
        kept++;
        break;
      }
    }
  }
  return kept;
}

/** Root-mean-square distance to the centroid of the rows `from..to-1` of an n x dim array (a 2D map by default). */
export function rmsRadius(points: ArrayLike<number>, from: number, to: number, dim: number = 2): number {
  const c = centroid(points, dim, from, to);
  let s = 0;
  for (let i = from; i < to; i++) for (let a = 0; a < dim; a++) s += (points[i * dim + a] - c[a]) ** 2;
  return Math.sqrt(s / (to - from));
}

export function centroid(map: ArrayLike<number>, dim: number, from: number, to: number): number[] {
  const m = to - from;
  const c = new Array<number>(dim).fill(0);
  for (let i = from; i < to; i++) for (let a = 0; a < dim; a++) c[a] += map[i * dim + a] / m;
  return c;
}

/**
 * Sizes and gaps of the three clusters of `makeClusters`, in the data (`dim` 3) or in a 2D map (`dim` 2): the ratio of the
 * RMS radii wide / tight (B over A) and the ratio of the distances between centroids (B-C) / (A-B).
 */
export function clusterGeometry(points: ArrayLike<number>, dim: number): { radiusRatio: number; gapRatio: number } {
  const bounds: [number, number][] = [];
  let row = 0;
  for (const cluster of CLUSTERS) {
    bounds.push([row, row + cluster.n]);
    row += cluster.n;
  }
  const radius = (k: number) => rmsRadius(points, bounds[k][0], bounds[k][1], dim);
  const centre = (k: number) => centroid(points, dim, bounds[k][0], bounds[k][1]);
  const dist = (u: number[], v: number[]) => Math.hypot(...u.map((value, i) => value - v[i]));
  return { radiusRatio: radius(1) / radius(0), gapRatio: dist(centre(1), centre(2)) / dist(centre(0), centre(1)) };
}

// ---------------------------------------------------------------------------------------------------
// The job: PCA (power iteration with deflation) and exact t-SNE, in slices
// ---------------------------------------------------------------------------------------------------

export const PCS = 3;
export const PERPLEXITY_RANGE = { min: 2, max: 100, step: 1 } as const;
/** Total t-SNE iterations; the first EXAGGERATION_ITERATIONS use early exaggeration. */
export const TSNE_ITERATIONS = 500;
export const EXAGGERATION_ITERATIONS = 100;
export const EXAGGERATION = 12;
const LEARNING_RATE = 200;
const MIN_GAIN = 0.01;
const POWER_MAX_ITERATIONS = 500;
const POWER_TOLERANCE = 1e-13;

export interface PcaResult {
  /** Eigenvalues of the covariance matrix (divide by n), largest first: the variance along each principal component. */
  variances: number[];
  /** Total variance = trace of the covariance matrix = sum of all eigenvalues. */
  total: number;
  /** n x 3 coordinates along PC1, PC2, PC3 (centred data). */
  scores: Float64Array;
  /** 3 x d unit vectors: the principal axes (directions in the original space). */
  axes: Float64Array;
  /** Power iterations used for each component. */
  iterations: number[];
}

export type Phase = 'gram' | 'pca' | 'affinities' | 'optimise' | 'done';

export interface JobOptions {
  perplexity: number;
  iterations?: number;
  /** Keep a copy of the map every `frameEvery` iterations (iteration 0 included): used by the preview slider. */
  frameEvery?: number;
  seed?: number;
}

export class LatentJob {
  readonly n: number;
  readonly d: number;
  /** Effective perplexity (capped at a third of the number of points). Changed by `restart`. */
  perplexity: number;
  readonly iterations: number;
  readonly frames: { iteration: number; map: Float64Array }[] = [];
  private readonly frameEvery: number;
  private readonly seed: number;

  phase: Phase = 'gram';
  pca: PcaResult | null = null;
  /** n x k indices of the true (original-space) neighbours of each point, after the PCA phase. */
  truth: Int32Array | null = null;
  /** Current t-SNE map (n x 2); null until the optimisation starts. */
  map: Float64Array | null = null;
  /** Iterations done (0 = the initial map, the PCA scores) and the KL divergence of the current map (null before the first iteration). */
  iteration = 0;
  kl: number | null = null;

  private xc: Float64Array;
  private gram: Float64Array;
  private rowsDone = 0;
  private total = 0;
  private dist: Float64Array | null = null;
  private pcIndex = 0;
  private vec: Float64Array | null = null;
  private mu = 0;
  private powerIteration = 0;
  private eigenvalues: number[] = [];
  private eigenvectors: Float64Array[] = [];
  private powerCounts: number[] = [];
  private condP: Float64Array | null = null;
  private initMap: Float64Array | null = null;
  private affinityRow = 0;
  private p: Float64Array | null = null;
  private pLogP = 0;
  private update: Float64Array | null = null;
  private gains: Float64Array | null = null;
  private w: Float64Array | null = null;
  private grad: Float64Array | null = null;

  constructor(data: { n: number; d: number; x: Float64Array }, options: JobOptions) {
    this.n = data.n;
    this.d = data.d;
    this.perplexity = effectivePerplexity(options.perplexity, data.n);
    this.iterations = options.iterations ?? TSNE_ITERATIONS;
    this.frameEvery = options.frameEvery ?? 0;
    this.seed = options.seed ?? 6300;
    const { n, d, x } = data;
    const mean = new Float64Array(d);
    for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) mean[a] += x[i * d + a] / n;
    this.xc = new Float64Array(n * d);
    for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) this.xc[i * d + a] = x[i * d + a] - mean[a];
    this.gram = new Float64Array(n * n);
  }

  get done(): boolean {
    return this.phase === 'done';
  }

  /** Progress in [0, 1] through the whole job (for a loading indicator). */
  get progress(): number {
    switch (this.phase) {
      case 'gram':
        return (0.4 * this.rowsDone) / this.n;
      case 'pca':
        return 0.4 + (0.1 * (this.pcIndex + this.powerIteration / POWER_MAX_ITERATIONS)) / PCS;
      case 'affinities':
        return 0.5 + (0.1 * this.affinityRow) / this.n;
      case 'optimise':
        return 0.6 + (0.4 * this.iteration) / this.iterations;
      default:
        return 1;
    }
  }

  /**
   * Runs for about `budgetMs` milliseconds (at least one unit of work) and at most `maxIterations` t-SNE iterations.
   * Returns true when the job is finished.
   */
  advance(budgetMs: number, maxIterations: number = Infinity, clock: () => number = () => performance.now()): boolean {
    const start = clock();
    let iterations = 0;
    do {
      const before = this.iteration;
      this.unit();
      if (this.iteration !== before) iterations++;
    } while (this.phase !== 'done' && clock() - start < budgetMs && iterations < maxIterations);
    return this.phase === 'done';
  }

  /** True while the part that does not depend on the perplexity (Gram matrix, PCA) is still to do. */
  get basePending(): boolean {
    return this.phase === 'gram' || this.phase === 'pca';
  }

  /** Runs only the part that does not depend on the perplexity (Gram matrix, PCA), for about `budgetMs`. */
  advanceBase(budgetMs: number, clock: () => number = () => performance.now()): void {
    const start = clock();
    do {
      this.unit();
    } while (this.basePending && clock() - start < budgetMs);
  }

  /** Changes the perplexity: restarts t-SNE from the initial map once the PCA part is done, otherwise just records it. */
  setPerplexity(perplexity: number): void {
    if (this.basePending) this.perplexity = effectivePerplexity(perplexity, this.n);
    else this.restart(perplexity);
  }

  /** Runs the PCA part to the end (cheap for 3D data). */
  runPca(): this {
    while (this.basePending) this.unit();
    return this;
  }

  /**
   * Starts the t-SNE part again from the initial map (and with a new perplexity if given), keeping the Gram matrix and
   * the PCA. Needs the PCA part to be finished.
   */
  restart(perplexity: number = this.perplexity): void {
    if (this.basePending || !this.initMap) throw new Error('restart() needs the PCA part to be finished');
    this.perplexity = effectivePerplexity(perplexity, this.n);
    this.map = this.initMap.slice();
    this.iteration = 0;
    this.kl = null;
    this.affinityRow = 0;
    this.condP = null;
    this.p = null;
    this.w = null;
    this.frames.length = 0;
    if (this.frameEvery > 0) this.frames.push({ iteration: 0, map: this.initMap.slice() });
    this.phase = 'affinities';
  }

  /** Runs `count` t-SNE iterations at most (the earlier phases run to completion). Returns true when finished. */
  advanceIterations(count: number): boolean {
    while (this.phase !== 'optimise' && this.phase !== 'done') this.unit();
    for (let i = 0; i < count && this.phase === 'optimise'; i++) this.unit();
    return this.phase === 'done';
  }

  /** Runs everything (tests, reduced motion). */
  runToEnd(): this {
    while (this.phase !== 'done') this.unit();
    return this;
  }

  private unit(): void {
    switch (this.phase) {
      case 'gram':
        return this.gramRow();
      case 'pca':
        return this.powerStep();
      case 'affinities':
        return this.affinityStep();
      case 'optimise':
        return this.tsneStep();
      default:
    }
  }

  // ---- phase 1: Gram matrix G = Xc Xc^T of the centred data ----

  private gramRow(): void {
    const { n, d, xc, gram } = this;
    const i = this.rowsDone;
    for (let j = i; j < n; j++) {
      let s = 0;
      for (let a = 0; a < d; a++) s += xc[i * d + a] * xc[j * d + a];
      gram[i * n + j] = s;
      gram[j * n + i] = s;
    }
    this.total += gram[i * n + i];
    this.rowsDone++;
    if (this.rowsDone === n) {
      this.total /= n;
      const dist = new Float64Array(n * n);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dist[r * n + c] = Math.max(0, gram[r * n + r] + gram[c * n + c] - 2 * gram[r * n + c]);
      this.dist = dist;
      this.truth = nearestFromDistances(dist, n);
      this.startComponent();
      this.phase = 'pca';
    }
  }

  // ---- phase 2: principal components by power iteration with deflation on G (the "efficient method" for d >> n) ----
  //
  // G = Xc Xc^T (n x n) has the same non-zero eigenvalues mu_k as n times the covariance matrix Xc^T Xc / n (d x d),
  // and its unit eigenvectors u_k give the scores (coordinates along PC_k) as sqrt(mu_k) u_k. Power iteration on G
  // costs n^2 per step instead of d^2 (784^2 = 614 656 for digits; n^2 = 360 000 for 600 points) and never builds the covariance.

  private startComponent(): void {
    const { n } = this;
    const g = gaussians(mulberry32(this.seed + 17 * (this.pcIndex + 1)));
    const v = new Float64Array(n);
    for (let i = 0; i < n; i++) v[i] = g();
    this.orthogonalise(v);
    this.normalise(v);
    this.vec = v;
    this.mu = 0;
    this.powerIteration = 0;
  }

  private orthogonalise(v: Float64Array): void {
    for (const u of this.eigenvectors) {
      let dot = 0;
      for (let i = 0; i < v.length; i++) dot += u[i] * v[i];
      for (let i = 0; i < v.length; i++) v[i] -= dot * u[i];
    }
  }

  private normalise(v: Float64Array): number {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * v[i];
    const norm = Math.sqrt(s);
    if (norm > 0) for (let i = 0; i < v.length; i++) v[i] /= norm;
    return norm;
  }

  private powerStep(): void {
    const { n, gram } = this;
    const v = this.vec as Float64Array;
    const next = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      const base = i * n;
      for (let j = 0; j < n; j++) s += gram[base + j] * v[j];
      next[i] = s;
    }
    // deflation: remove the part of G that belongs to the components already found
    this.orthogonalise(next);
    let rayleigh = 0;
    for (let i = 0; i < n; i++) rayleigh += v[i] * next[i];
    this.powerIteration++;
    const length = this.normalise(next);
    const converged =
      length < 1e-12 * Math.max(1, this.total * n) ||
      (this.powerIteration >= 3 && Math.abs(rayleigh - this.mu) <= POWER_TOLERANCE * Math.abs(rayleigh)) ||
      this.powerIteration >= POWER_MAX_ITERATIONS;
    this.mu = rayleigh;
    this.vec = next;
    if (converged) this.finishComponent(length < 1e-12 * Math.max(1, this.total * n) ? 0 : rayleigh);
  }

  private finishComponent(mu: number): void {
    const u = this.vec as Float64Array;
    // sign convention: the entry of largest magnitude is positive
    let big = 0;
    for (let i = 1; i < u.length; i++) if (Math.abs(u[i]) > Math.abs(u[big])) big = i;
    if (u[big] < 0) for (let i = 0; i < u.length; i++) u[i] = -u[i];
    this.eigenvalues.push(Math.max(0, mu));
    this.eigenvectors.push(u);
    this.powerCounts.push(this.powerIteration);
    this.pcIndex++;
    const k = Math.min(PCS, this.n - 1);
    if (this.pcIndex >= k) {
      this.finishPca();
      this.phase = 'affinities';
    } else {
      this.startComponent();
    }
  }

  private finishPca(): void {
    const { n, d, xc } = this;
    const scores = new Float64Array(n * PCS);
    const axes = new Float64Array(PCS * d);
    const variances: number[] = [];
    for (let k = 0; k < PCS; k++) {
      const mu = this.eigenvalues[k] ?? 0;
      const u = this.eigenvectors[k];
      variances.push(mu / n);
      if (!u || mu <= 0) continue;
      const root = Math.sqrt(mu);
      for (let i = 0; i < n; i++) scores[i * PCS + k] = root * u[i];
      // principal axis in the original space: Xc^T u / sqrt(mu)
      for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) axes[k * d + a] += (xc[i * d + a] * u[i]) / root;
    }
    this.pca = { variances, total: this.total, scores, axes, iterations: this.powerCounts.slice() };
    // initial map: the first two PCs, rescaled to a standard deviation of 1e-4 on PC1 (as scikit-learn does)
    let sd = 0;
    for (let i = 0; i < n; i++) sd += scores[i * PCS] ** 2 / n;
    sd = Math.sqrt(sd) || 1;
    const map = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) {
      map[2 * i] = (scores[i * PCS] / sd) * 1e-4;
      map[2 * i + 1] = (scores[i * PCS + 1] / sd) * 1e-4;
    }
    this.initMap = map.slice();
    this.map = map;
    if (this.frameEvery > 0) this.frames.push({ iteration: 0, map: map.slice() });
  }

  // ---- phase 3: conditional affinities p_{j|i}, with sigma_i found by binary search so that 2^H = perplexity ----

  private affinityStep(): void {
    this.condP ??= new Float64Array(this.n * this.n); // allocated only if t-SNE is really run
    this.conditional(this.affinityRow, this.condP, this.affinityRow * this.n, 1e-6);
    this.affinityRow++;
    if (this.affinityRow === this.n) this.finishAffinities();
  }

  /**
   * Writes p_{j|i} (j = 0..n-1, zero for j = i) into `out` from `offset`. The bandwidth sigma_i is found by bisection
   * on beta = 1 / (2 sigma_i^2) until the entropy of the row is ln(perplexity) nats, i.e. 2^H = perplexity with H in bits.
   * Returns beta. Distances are shifted by the smallest one in the row (the shift cancels in the normalisation).
   */
  private conditional(i: number, out: Float64Array, offset: number, tolerance: number): number {
    const { n } = this;
    const dist = this.dist as Float64Array;
    const target = Math.log(this.perplexity);
    let dmin = Infinity;
    for (let j = 0; j < n; j++) if (j !== i && dist[i * n + j] < dmin) dmin = dist[i * n + j];
    let beta = 1 / Math.max(dmin, 1e-12); // a start that is not absurd for any scale of the data
    let lo = 0;
    let hi = Infinity;
    for (let step = 0; step < 100; step++) {
      let sum = 0;
      let weighted = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const shifted = dist[i * n + j] - dmin;
        const e = Math.exp(-beta * shifted);
        sum += e;
        weighted += e * shifted;
      }
      const diff = Math.log(sum) + (beta * weighted) / sum - target;
      if (Math.abs(diff) < tolerance) break;
      if (diff > 0) {
        // entropy too high: the Gaussian is too wide, raise beta
        lo = beta;
        beta = hi === Infinity ? beta * 2 : (beta + hi) / 2;
      } else {
        hi = beta;
        beta = (beta + lo) / 2;
      }
    }
    let sum = 0;
    for (let j = 0; j < n; j++) if (j !== i) sum += Math.exp(-beta * (dist[i * n + j] - dmin));
    for (let j = 0; j < n; j++) out[offset + j] = j === i ? 0 : Math.exp(-beta * (dist[i * n + j] - dmin)) / sum;
    return beta;
  }

  private finishAffinities(): void {
    const { n } = this;
    const cond = this.condP as Float64Array;
    const p = new Float64Array(n * n);
    let pLogP = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const v = Math.max((cond[i * n + j] + cond[j * n + i]) / (2 * n), 1e-12);
        p[i * n + j] = v;
        pLogP += v * Math.log(v);
      }
    }
    this.p = p;
    this.pLogP = pLogP;
    this.condP = null;
    this.update = new Float64Array(n * 2);
    this.gains = new Float64Array(n * 2).fill(1);
    this.w = new Float64Array(n * n);
    this.grad = new Float64Array(n * 2);
    this.phase = 'optimise';
  }

  /** p_{.|i} of one point, recomputed on demand (after the PCA phase): the row, its sigma_i and its entropy in bits. */
  conditionalRow(i: number): { p: Float64Array; sigma: number; entropyBits: number } {
    const row = new Float64Array(this.n);
    const beta = this.conditional(i, row, 0, 1e-9);
    let h = 0;
    for (let j = 0; j < this.n; j++) if (row[j] > 0) h -= row[j] * Math.log2(row[j]);
    return { p: row, sigma: Math.sqrt(1 / (2 * beta)), entropyBits: h };
  }

  // ---- phase 4: t-SNE, exact gradient descent with momentum and adaptive gains ----

  private tsneStep(): void {
    const { n } = this;
    const y = this.map as Float64Array;
    const p = this.p as Float64Array;
    const w = this.w as Float64Array;
    const grad = this.grad as Float64Array;
    const update = this.update as Float64Array;
    const gains = this.gains as Float64Array;
    const exaggeration = this.iteration < EXAGGERATION_ITERATIONS ? EXAGGERATION : 1;
    const momentum = this.iteration < EXAGGERATION_ITERATIONS ? 0.5 : 0.8;

    // Student-t kernel w_ij = 1 / (1 + |y_i - y_j|^2), q_ij = w_ij / Z
    let z = 0;
    let pLogW = 0;
    for (let i = 0; i < n; i++) {
      const yi0 = y[2 * i];
      const yi1 = y[2 * i + 1];
      for (let j = i + 1; j < n; j++) {
        const dx = yi0 - y[2 * j];
        const dy = yi1 - y[2 * j + 1];
        const v = 1 / (1 + dx * dx + dy * dy);
        w[i * n + j] = v;
        w[j * n + i] = v;
        z += 2 * v;
        pLogW += 2 * p[i * n + j] * Math.log(v);
      }
    }
    // KL(P || Q) = sum p ln p - sum p ln w + ln Z   (sum p = 1)
    this.kl = this.pLogP - pLogW + Math.log(z);

    grad.fill(0);
    for (let i = 0; i < n; i++) {
      let g0 = 0;
      let g1 = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const v = w[i * n + j];
        const mult = (exaggeration * p[i * n + j] - v / z) * v;
        g0 += mult * (y[2 * i] - y[2 * j]);
        g1 += mult * (y[2 * i + 1] - y[2 * j + 1]);
      }
      grad[2 * i] = 4 * g0;
      grad[2 * i + 1] = 4 * g1;
    }
    for (let k = 0; k < 2 * n; k++) {
      gains[k] = Math.max(MIN_GAIN, Math.sign(grad[k]) !== Math.sign(update[k]) ? gains[k] + 0.2 : gains[k] * 0.8);
      update[k] = momentum * update[k] - LEARNING_RATE * gains[k] * grad[k];
      y[k] += update[k];
    }
    let m0 = 0;
    let m1 = 0;
    for (let i = 0; i < n; i++) {
      m0 += y[2 * i] / n;
      m1 += y[2 * i + 1] / n;
    }
    for (let i = 0; i < n; i++) {
      y[2 * i] -= m0;
      y[2 * i + 1] -= m1;
    }
    this.iteration++;
    if (this.frameEvery > 0 && (this.iteration % this.frameEvery === 0 || this.iteration === this.iterations)) {
      this.frames.push({ iteration: this.iteration, map: y.slice() });
    }
    if (this.iteration >= this.iterations) {
      this.phase = 'done';
      this.w = null;
    }
  }

  /** The first two principal components as a n x 2 map (the PCA view). Null before the PCA phase ends. */
  pcaMap(): Float64Array | null {
    if (!this.pca) return null;
    const { n } = this;
    const out = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) {
      out[2 * i] = this.pca.scores[i * PCS];
      out[2 * i + 1] = this.pca.scores[i * PCS + 1];
    }
    return out;
  }
}

/** The perplexity actually used: at least 1.5 and at most a third of the points (beyond that every point "sees" the whole data set). */
export function effectivePerplexity(perplexity: number, n: number): number {
  return Math.max(1.5, Math.min(perplexity, n / 3));
}

/** Convenience for tests and tools: the whole job at once. */
export function runJob(data: Dataset, perplexity: number, iterations?: number): LatentJob {
  return new LatentJob(data, { perplexity, iterations }).runToEnd();
}

// ---------------------------------------------------------------------------------------------------
// Orthographic view of a 3D cloud
// ---------------------------------------------------------------------------------------------------

export const PITCH_RANGE = { min: -80, max: 80 } as const;

/** Rotates by `yaw` degrees about the vertical axis, then by `pitch` degrees about the horizontal one. Returns screen (x right, y up) and depth (larger = nearer). */
export function rotate(v: Vec3, yawDeg: number, pitchDeg: number): Vec3 {
  const a = (yawDeg * Math.PI) / 180;
  const b = (pitchDeg * Math.PI) / 180;
  const x1 = v[0] * Math.cos(a) + v[2] * Math.sin(a);
  const z1 = -v[0] * Math.sin(a) + v[2] * Math.cos(a);
  const y2 = v[1] * Math.cos(b) - z1 * Math.sin(b);
  const z2 = v[1] * Math.sin(b) + z1 * Math.cos(b);
  return [x1, y2, z2];
}

/** Largest distance of a point from the centroid of the rows of `points` (n x 3): the radius that fits every rotation. */
export function cloudRadius(points: ArrayLike<number>, n: number): number {
  let r = 0;
  for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(points[3 * i], points[3 * i + 1], points[3 * i + 2]));
  return r || 1;
}

/** Subtracts the centroid of an n x 3 array. */
export function centred3(points: ArrayLike<number>, n: number): Float64Array {
  const c = centroid(points, 3, 0, n);
  const out = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) out[3 * i + a] = points[3 * i + a] - c[a];
  return out;
}

export function fitBounds(map: ArrayLike<number>, n: number): { cx: number; cy: number; half: number } {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = map[2 * i];
    const y = map[2 * i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (!Number.isFinite(x0)) return { cx: 0, cy: 0, half: 1 };
  const half = Math.max(x1 - x0, y1 - y0, 1e-9) / 2;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, half };
}
