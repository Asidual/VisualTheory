/**
 * Normalization lab: BatchNorm, LayerNorm and RMSNorm on a small seeded activation matrix.
 *
 * The matrix has B rows (examples) and D columns (features). Feature j is drawn from a normal distribution with its
 * own offset and scale, so the columns live on very different scales: that is the situation normalization fixes.
 * Row i of mini-batch k always comes from the same seeded generator, whatever the batch size B is: changing B adds or
 * removes rows but never changes the rows that stay.
 *
 * Pure functions only: the React state (which norm, which mode, the running statistics) lives in Lab.tsx.
 */

export const D = 6;
export const MIN_B = 1;
export const MAX_B = 16;
export const EPS = 1e-5;
export const SEED = 2718;
/** Longest training stream the lab keeps (steps of "next mini-batch"). */
export const MAX_STEPS = 400;

/** Offset (population mean) and scale (population standard deviation) of every feature. */
export const FEATURES: readonly { offset: number; scale: number }[] = [
  { offset: 8, scale: 0.5 },
  { offset: -3, scale: 1 },
  { offset: 12, scale: 2 },
  { offset: 5, scale: 4 },
  { offset: -2, scale: 6 },
  { offset: 6, scale: 0.25 },
];

export const GAMMA_RANGE = { min: 0.1, max: 3 } as const;
export const BETA_RANGE = { min: -2, max: 2 } as const;
export const ALPHA_RANGE = { min: 0.01, max: 0.5 } as const;

export const normKinds = ['batch', 'layer', 'rms'] as const;
export type NormKind = (typeof normKinds)[number];
export const modes = ['train', 'infer'] as const;
export type Mode = (typeof modes)[number];

export type Matrix = number[][];

/** Everything a scenario (or a "Try it" prompt) can set. */
export interface LabParams {
  norm: NormKind;
  mode: Mode;
  /** Number of rows of the displayed mini-batch. */
  B: number;
  gamma: number;
  beta: number;
  /** Weight of the new batch in the running averages (PyTorch calls it "momentum", default 0.1). */
  alpha: number;
  /** Highlighted feature (1..D), used by BatchNorm. */
  feature: number;
  /** Highlighted example (1..B), used by LayerNorm and RMSNorm. */
  example: number;
  /** Training steps already done when the scenario starts, each with a mini-batch of `warmupB` rows. */
  warmup: number;
  warmupB: number;
}

// ---- Seeded numbers --------------------------------------------------------------------------------------------

/** Mulberry32: tiny seeded generator, uniform in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` independent N(0, 1) draws (Box-Muller) from one seed. */
export function gaussians(seed: number, count: number): number[] {
  const uniform = mulberry32(seed);
  const out: number[] = [];
  while (out.length < count) {
    const u1 = 1 - uniform(); // in (0, 1]: the logarithm is finite
    const u2 = uniform();
    const radius = Math.sqrt(-2 * Math.log(u1));
    out.push(radius * Math.cos(2 * Math.PI * u2));
    if (out.length < count) out.push(radius * Math.sin(2 * Math.PI * u2));
  }
  return out;
}

const rowCache = new Map<number, number[]>();

/** Row `i` (0-based) of mini-batch `k`: D values, feature j distributed as N(offset_j, scale_j^2). */
export function makeRow(k: number, i: number): number[] {
  const key = k * 64 + i;
  let row = rowCache.get(key);
  if (!row) {
    const seed = (SEED + Math.imul(k + 1, 0x9e3779b1) + Math.imul(i + 1, 0x85ebca6b)) >>> 0;
    const noise = gaussians(seed, D);
    row = noise.map((z, j) => FEATURES[j].offset + FEATURES[j].scale * z);
    rowCache.set(key, row);
  }
  return row;
}

/** Mini-batch number `k` with `B` rows (B x D). */
export function makeBatch(k: number, B: number): Matrix {
  return Array.from({ length: B }, (_, i) => makeRow(k, i).slice());
}

// ---- Statistics -------------------------------------------------------------------------------------------------

export const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

/** Biased (1/n) variance: the one the forward pass of every normalization layer uses. */
export function variance(v: readonly number[]): number {
  const m = mean(v);
  return v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length;
}

/** Unbiased (1/(n-1)) variance, or null for a single value. */
export function unbiasedVariance(v: readonly number[]): number | null {
  if (v.length < 2) return null;
  const m = mean(v);
  return v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1);
}

export const rms = (v: readonly number[]): number => Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length);

export interface GroupStats {
  values: number[];
  mean: number;
  std: number;
  rms: number;
}

export function describe(values: readonly number[]): GroupStats {
  return { values: values.slice(), mean: mean(values), std: Math.sqrt(variance(values)), rms: rms(values) };
}

const column = (m: Matrix, j: number): number[] => m.map((row) => row[j]);

// ---- Running statistics (what BatchNorm keeps for inference) ----------------------------------------------------

export interface RunningStats {
  mean: number[];
  variance: number[];
}

export interface TracePoint {
  /** Mean of every feature over the batch of this step. */
  batchMean: number[];
  /** Unbiased variance of every feature over the batch of this step (null when the batch has one row). */
  batchVar: (number | null)[];
  /** Running estimates after this step. */
  runMean: number[];
  runVar: number[];
}

export interface StreamState {
  /** Number of mini-batches seen so far; the displayed batch is mini-batch number `k`. */
  k: number;
  running: RunningStats;
  /** trace[t - 1] describes step t. */
  trace: TracePoint[];
}

export function initialStream(): StreamState {
  return { k: 0, running: { mean: Array(D).fill(0), variance: Array(D).fill(1) }, trace: [] };
}

/**
 * Draws mini-batch k + 1 (B rows) and updates the running estimates: new = (1 - alpha) * old + alpha * batch.
 * The running variance uses the unbiased batch variance, as PyTorch does; with one row there is no variance, so the
 * running variance is left unchanged.
 */
export function advance(state: StreamState, B: number, alpha: number): StreamState {
  if (state.k >= MAX_STEPS) return state;
  const k = state.k + 1;
  const batch = makeBatch(k, B);
  const batchMean: number[] = [];
  const batchVar: (number | null)[] = [];
  const runMean: number[] = [];
  const runVar: number[] = [];
  for (let j = 0; j < D; j++) {
    const col = column(batch, j);
    const m = mean(col);
    const u = unbiasedVariance(col);
    batchMean.push(m);
    batchVar.push(u);
    runMean.push((1 - alpha) * state.running.mean[j] + alpha * m);
    runVar.push(u === null ? state.running.variance[j] : (1 - alpha) * state.running.variance[j] + alpha * u);
  }
  return {
    k,
    running: { mean: runMean, variance: runVar },
    trace: [...state.trace, { batchMean, batchVar, runMean, runVar }],
  };
}

export function advanceMany(state: StreamState, steps: number, B: number, alpha: number): StreamState {
  let next = state;
  for (let s = 0; s < steps; s++) next = advance(next, B, alpha);
  return next;
}

// ---- Normalization ---------------------------------------------------------------------------------------------

export interface NormSettings {
  norm: NormKind;
  mode: Mode;
  gamma: number;
  beta: number;
}

/**
 * Applies the chosen normalization to a B x D matrix. BatchNorm: one mean and variance per column (batch statistics
 * in training, running statistics at inference). LayerNorm: per row, mean and variance. RMSNorm: per row, only the
 * root mean square, and no shift beta.
 */
export function normalize(x: Matrix, s: NormSettings, running: RunningStats): Matrix {
  const B = x.length;
  const y: Matrix = x.map((row) => row.slice());
  if (s.norm === 'batch') {
    for (let j = 0; j < D; j++) {
      const col = column(x, j);
      const m = s.mode === 'train' ? mean(col) : running.mean[j];
      const v = s.mode === 'train' ? variance(col) : running.variance[j];
      const denom = Math.sqrt(v + EPS);
      for (let i = 0; i < B; i++) y[i][j] = s.gamma * ((x[i][j] - m) / denom) + s.beta;
    }
  } else if (s.norm === 'layer') {
    for (let i = 0; i < B; i++) {
      const m = mean(x[i]);
      const denom = Math.sqrt(variance(x[i]) + EPS);
      for (let j = 0; j < D; j++) y[i][j] = s.gamma * ((x[i][j] - m) / denom) + s.beta;
    }
  } else {
    for (let i = 0; i < B; i++) {
      const denom = Math.sqrt(x[i].reduce((a, b) => a + b * b, 0) / D + EPS);
      for (let j = 0; j < D; j++) y[i][j] = s.gamma * (x[i][j] / denom);
    }
  }
  return y;
}

// ---- Evaluation of the lab state --------------------------------------------------------------------------------

export interface Evaluation {
  B: number;
  /** Which values share one mean and variance: a column (BatchNorm) or a row (LayerNorm, RMSNorm). */
  axis: 'column' | 'row';
  /** Highlighted group, 0-based (feature j for a column, example i for a row). */
  group: number;
  x: Matrix;
  y: Matrix;
  before: GroupStats;
  after: GroupStats;
  /** Largest absolute entry of x and y. */
  maxAbsIn: number;
  maxAbsOut: number;
  /** Largest gap between the output of the highlighted column and the ideal one (true population statistics). */
  inferenceError: number;
}

const clampInt = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));

export function evaluate(p: LabParams, stream: StreamState): Evaluation {
  const B = clampInt(p.B, MIN_B, MAX_B);
  const x = makeBatch(stream.k, B);
  const y = normalize(x, p, stream.running);
  const axis = p.norm === 'batch' ? 'column' : 'row';
  const group = axis === 'column' ? clampInt(p.feature, 1, D) - 1 : clampInt(p.example, 1, B) - 1;
  const pick = (m: Matrix) => (axis === 'column' ? column(m, group) : m[group].slice());
  const maxAbs = (m: Matrix) => Math.max(...m.flat().map((v) => Math.abs(v)));

  // BatchNorm only: gap between the output of the highlighted feature and the ideal one,
  // gamma * (x - population mean) / population std + beta.
  let inferenceError = 0;
  if (axis === 'column') {
    const f = FEATURES[group];
    const ideal = column(x, group).map((v) => p.gamma * ((v - f.offset) / f.scale) + p.beta);
    inferenceError = Math.max(...column(y, group).map((v, i) => Math.abs(v - ideal[i])));
  }

  return {
    B,
    axis,
    group,
    x,
    y,
    before: describe(pick(x)),
    after: describe(pick(y)),
    maxAbsIn: maxAbs(x),
    maxAbsOut: maxAbs(y),
    inferenceError,
  };
}

/** Initial stream of a scenario: `warmup` steps with mini-batches of `warmupB` rows. */
export function streamFor(p: Pick<LabParams, 'warmup' | 'warmupB' | 'alpha'>): StreamState {
  return advanceMany(initialStream(), p.warmup, p.warmupB, p.alpha);
}

// ---- Status -----------------------------------------------------------------------------------------------------

export type StatusKind = 'perExample' | 'batchStats' | 'pair' | 'single' | 'runningOk' | 'stale';

/** An inference-mode output farther than this (times gamma) from the ideal standardized value counts as "stale". */
export const STALE_ERROR = 0.5;

export function classify(p: LabParams, ev: Evaluation): StatusKind {
  if (p.norm !== 'batch') return 'perExample';
  if (p.mode === 'train') {
    if (ev.B === 1) return 'single';
    if (ev.B === 2) return 'pair';
    return 'batchStats';
  }
  return ev.inferenceError > STALE_ERROR * p.gamma ? 'stale' : 'runningOk';
}

// ---- Display helpers --------------------------------------------------------------------------------------------

/** Smallest symmetric half-range among 1, 2, 4, 8, 16, ... (times 1 or 1.5 is avoided on purpose) holding `maxAbs`. */
export function niceHalfRange(maxAbs: number): number {
  if (!Number.isFinite(maxAbs) || maxAbs <= 0) return 4;
  let r = 4;
  while (r < maxAbs * 1.02 && r < 1e6) r *= 2;
  return r;
}
