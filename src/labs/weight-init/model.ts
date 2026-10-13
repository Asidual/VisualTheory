/**
 * Deep network without biases, evaluated live on a seeded random input batch.
 *
 * Every layer is n x n (n = WIDTH), the input batch has B = BATCH columns of independent N(0, 1) entries, and
 * the weights are  W^(l) = gain * s * Z^(l)  where Z^(l) is a FIXED matrix of standard normal draws (seeded by layer).
 * Changing the initialisation, the gain or the depth therefore never changes the underlying random numbers:
 * what you see move is the scale, not the luck of the draw.
 */

export const WIDTH = 100;
export const BATCH = 64;
export const MIN_DEPTH = 2;
export const MAX_DEPTH = 10;
export const SEED = 42;

export const initIds = ['zeros', 'constant', 'small', 'normal', 'xavier', 'he'] as const;
export type InitId = (typeof initIds)[number];
export const activationIds = ['tanh', 'relu'] as const;
export type ActivationId = (typeof activationIds)[number];

/** Value of every weight under the `constant` initialisation (1 / sqrt(WIDTH), so layer 1 sees a unit-variance sum). */
export const CONSTANT_WEIGHT = 0.1;
/** Standard deviation of the `small` initialisation. */
export const SMALL_STD = 0.01;
/** |tanh| above this counts as saturated. */
export const SATURATION = 0.99;
/** Histogram of ReLU outputs: bins of width 0.2 on (0, 4], one extra column for the exact zeros and one for the overflow. */
export const RELU_MAX = 4;
export const RELU_BINS = 20;
export const TANH_BINS = 31;
/** Regime thresholds on the standard deviation of the last layer (the input has standard deviation 1). */
export const VANISH_BELOW = 0.05;
export const EXPLODE_ABOVE = 20;
export const SATURATED_SHARE = 0.5;

export interface InitParams {
  init: InitId;
  activation: ActivationId;
  depth: number;
  /** Multiplier applied to the chosen initialisation (1 = as is). */
  gain: number;
}

export const GAIN_RANGE = { min: 0.1, max: 10 } as const;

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

/** `count` independent N(0, 1) draws (Box-Muller). */
export function gaussians(seed: number, count: number): Float64Array {
  const uniform = mulberry32(seed);
  const out = new Float64Array(count);
  for (let i = 0; i < count; i += 2) {
    const u1 = 1 - uniform(); // in (0, 1], so the logarithm is finite
    const u2 = uniform();
    const radius = Math.sqrt(-2 * Math.log(u1));
    out[i] = radius * Math.cos(2 * Math.PI * u2);
    if (i + 1 < count) out[i + 1] = radius * Math.sin(2 * Math.PI * u2);
  }
  return out;
}

const layerNoise = new Map<number, Float64Array>();
function noiseOf(layer: number): Float64Array {
  let z = layerNoise.get(layer);
  if (!z) {
    z = gaussians(SEED + 7919 * (layer + 1), WIDTH * WIDTH);
    layerNoise.set(layer, z);
  }
  return z;
}

let inputBatch: Float64Array | undefined;
function inputOf(): Float64Array {
  inputBatch ??= gaussians(SEED, WIDTH * BATCH);
  return inputBatch;
}

/** Standard deviation of the random part of the weights (fan-in = fan-out = WIDTH). Zero for `zeros` and `constant`. */
export function baseWeightStd(init: InitId): number {
  switch (init) {
    case 'zeros':
    case 'constant':
      return 0;
    case 'small':
      return SMALL_STD;
    case 'normal':
      return 1;
    case 'xavier':
      return Math.sqrt(2 / (WIDTH + WIDTH)); // Glorot: Var(w) = 2 / (n_in + n_out)
    case 'he':
      return Math.sqrt(2 / WIDTH); // He: Var(w) = 2 / n_in
  }
}

/** Standard deviation of a weight, as shown in the readout. */
export function weightStd(init: InitId, gain: number): number {
  return baseWeightStd(init) * gain;
}

export interface Histogram {
  /** tanh: share with a < -0.99. ReLU: share of exact zeros. */
  low: number;
  /** Shares of the middle bins (tanh: 31 bins on [-0.99, 0.99]; ReLU: 20 bins on (0, 4]). */
  bins: number[];
  /** tanh: share with a > 0.99. ReLU: share above 4. */
  high: number;
}

export interface LayerStats {
  /** 1-based index of the layer. */
  layer: number;
  mean: number;
  std: number;
  /** tanh: share with |a| > 0.99. ReLU: share of exact zeros. */
  flagged: number;
  /** ReLU only: share above RELU_MAX (always 0 for tanh). */
  overflow: number;
  histogram: Histogram;
}

export interface ForwardResult {
  layers: LayerStats[];
  /** Number of different active units in the last layer (identical units count once, silent units not at all). */
  distinctUnits: number;
}

function histogramOf(values: Float64Array, activation: ActivationId): Histogram {
  const total = values.length;
  const bins = new Array<number>(activation === 'tanh' ? TANH_BINS : RELU_BINS).fill(0);
  let low = 0;
  let high = 0;
  if (activation === 'tanh') {
    const width = (2 * SATURATION) / TANH_BINS;
    for (const a of values) {
      if (a < -SATURATION) low += 1;
      else if (a > SATURATION) high += 1;
      else bins[Math.min(TANH_BINS - 1, Math.floor((a + SATURATION) / width))] += 1;
    }
  } else {
    const width = RELU_MAX / RELU_BINS;
    for (const a of values) {
      if (a === 0) low += 1;
      else if (a > RELU_MAX) high += 1;
      else bins[Math.min(RELU_BINS - 1, Math.floor(a / width))] += 1;
    }
  }
  return { low: low / total, bins: bins.map((c) => c / total), high: high / total };
}

function statsOf(values: Float64Array, layer: number, activation: ActivationId): LayerStats {
  const total = values.length;
  let sum = 0;
  for (const a of values) sum += a;
  const mean = sum / total;
  let squares = 0;
  for (const a of values) squares += (a - mean) * (a - mean);
  const histogram = histogramOf(values, activation);
  return {
    layer,
    mean,
    std: Math.sqrt(squares / total),
    flagged: activation === 'tanh' ? histogram.low + histogram.high : histogram.low,
    overflow: activation === 'relu' ? histogram.high : 0,
    histogram,
  };
}

/**
 * Counts the different units of an n x B activation matrix. A unit is identified by its response to the whole batch;
 * units that never fire (all zeros over the batch) are not counted: they are "dead", not "different".
 */
export function countDistinctUnits(a: Float64Array): number {
  const keys = new Set<string>();
  for (let j = 0; j < WIDTH; j++) {
    let key = '';
    let alive = false;
    for (let s = 0; s < BATCH; s++) {
      const value = a[j * BATCH + s];
      if (value !== 0) alive = true;
      key += `${value.toPrecision(8)},`;
    }
    if (alive) keys.add(key);
  }
  return keys.size;
}

/** Forward pass of `depth` layers a^(l) = f(W^(l) a^(l-1)), a^(0) = the input batch. */
export function forward({ init, activation, depth, gain }: InitParams): ForwardResult {
  const layers: LayerStats[] = [];
  let a = inputOf();
  const sigma = baseWeightStd(init) * gain;
  for (let l = 1; l <= depth; l++) {
    const z = noiseOf(l);
    const next = new Float64Array(WIDTH * BATCH);
    for (let j = 0; j < WIDTH; j++) {
      const row = j * BATCH;
      for (let k = 0; k < WIDTH; k++) {
        const w = init === 'constant' ? CONSTANT_WEIGHT * gain : sigma * z[j * WIDTH + k];
        if (w === 0) continue;
        const source = k * BATCH;
        for (let s = 0; s < BATCH; s++) next[row + s] += w * a[source + s];
      }
    }
    for (let i = 0; i < next.length; i++) next[i] = activation === 'tanh' ? Math.tanh(next[i]) : Math.max(0, next[i]);
    layers.push(statsOf(next, l, activation));
    a = next;
  }
  return { layers, distinctUnits: countDistinctUnits(a) };
}

export type Regime = 'stable' | 'vanishing' | 'saturated' | 'exploding' | 'symmetric';

/** Classifies the last layer. The order matters: identical units beat everything, then saturation or explosion. */
export function classifyRegime(result: ForwardResult, activation: ActivationId): Regime {
  const last = result.layers[result.layers.length - 1];
  if (result.distinctUnits <= 1) return 'symmetric';
  if (activation === 'tanh' && last.flagged >= SATURATED_SHARE) return 'saturated';
  if (activation === 'relu' && last.std > EXPLODE_ABOVE) return 'exploding';
  if (last.std < VANISH_BELOW) return 'vanishing';
  return 'stable';
}

/** Standard deviations of the layers, for quick assertions. */
export function stds(result: ForwardResult): number[] {
  return result.layers.map((layer) => layer.std);
}
