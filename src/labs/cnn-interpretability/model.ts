/**
 * Plain-TypeScript model of the `cnn-interpretability` lab: the attribution methods applied to the CNN of lesson 4.4.
 * The network, its forward pass and its types come from `../mnist-live/model` (read-only); what mnist-live does not
 * have (the backward pass, Grad-CAM, occlusion, gradient ascent on the input, weight randomization) lives here.
 * No DOM, no React: every function is pure and deterministic (random numbers come from a seeded generator).
 */
import {
  CLASSES,
  CONV1_CHANNELS,
  CONV1_SIZE,
  CONV2_CHANNELS,
  CONV2_SIZE,
  FLAT,
  INPUT,
  KERNEL,
  POOL1_SIZE,
  POOL2_SIZE,
  forward,
  ranking,
  type Activations,
  type Network,
} from '../mnist-live/model';

export { CLASSES, INPUT, forward, ranking };
export type { Activations, Network };

export const PIXELS = INPUT * INPUT;

// ---- Seeded random numbers ---------------------------------------------------------------------------

/** mulberry32: a small, fast, seedable generator with values in [0, 1). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One standard normal number (Box-Muller). */
export function gaussian(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ---- Backward pass -----------------------------------------------------------------------------------

export interface Backward {
  /** ∂z_c/∂x for the 784 pixels (row-major). */
  input: Float64Array;
  /** ∂z_c/∂A for the 16 post-ReLU maps of convolution 2, 8 x 8 each: [k * 64 + y * 8 + x]. */
  conv2: Float64Array;
}

/**
 * Index (within a pooled stack) of the winner of every 2 x 2 window: the first maximum in reading order, which is
 * where the gradient of a max pooling goes (the other three entries of the window receive 0).
 */
function poolWinners(values: Float64Array, size: number, channels: number): Int32Array {
  const out = size / 2;
  const winners = new Int32Array(channels * out * out);
  for (let c = 0; c < channels; c++) {
    for (let y = 0; y < out; y++) {
      for (let x = 0; x < out; x++) {
        const base = c * size * size + 2 * y * size + 2 * x;
        let best = base;
        for (const at of [base + 1, base + size, base + size + 1]) if (values[at] > values[best]) best = at;
        winners[c * out * out + y * out + x] = best;
      }
    }
  }
  return winners;
}

/** Gradient of the score (logit) of class `c` with respect to the input pixels and to the maps of convolution 2. */
export function backward(network: Network, act: Activations, c: number): Backward {
  // dense layer: ∂z_c/∂pool2 is the row c of the weights
  const dPool2 = network.wd.subarray(c * FLAT, (c + 1) * FLAT);

  // max pooling 2 and ReLU 2
  const win2 = poolWinners(act.conv2, CONV2_SIZE, CONV2_CHANNELS);
  const dConv2 = new Float64Array(CONV2_CHANNELS * CONV2_SIZE * CONV2_SIZE);
  for (let i = 0; i < FLAT; i++) dConv2[win2[i]] = dPool2[i];
  const dPre2 = Float64Array.from(dConv2, (g, i) => (act.conv2[i] > 0 ? g : 0));

  // convolution 2: each output (o, y, x) sends w2[o, c, u, v] * g to the input pixel (c, y + u, x + v)
  const dPool1 = new Float64Array(CONV1_CHANNELS * POOL1_SIZE * POOL1_SIZE);
  const filter2 = CONV1_CHANNELS * KERNEL * KERNEL;
  for (let o = 0; o < CONV2_CHANNELS; o++) {
    for (let y = 0; y < CONV2_SIZE; y++) {
      for (let x = 0; x < CONV2_SIZE; x++) {
        const g = dPre2[o * CONV2_SIZE * CONV2_SIZE + y * CONV2_SIZE + x];
        if (g === 0) continue;
        for (let c1 = 0; c1 < CONV1_CHANNELS; c1++) {
          for (let u = 0; u < KERNEL; u++) {
            const at = c1 * POOL1_SIZE * POOL1_SIZE + (y + u) * POOL1_SIZE + x;
            const w = o * filter2 + c1 * KERNEL * KERNEL + u * KERNEL;
            for (let v = 0; v < KERNEL; v++) dPool1[at + v] += network.w2[w + v] * g;
          }
        }
      }
    }
  }

  // max pooling 1 and ReLU 1
  const win1 = poolWinners(act.conv1, CONV1_SIZE, CONV1_CHANNELS);
  const dConv1 = new Float64Array(CONV1_CHANNELS * CONV1_SIZE * CONV1_SIZE);
  for (let i = 0; i < dPool1.length; i++) dConv1[win1[i]] = dPool1[i];

  // convolution 1 (one input channel)
  const input = new Float64Array(PIXELS);
  for (let o = 0; o < CONV1_CHANNELS; o++) {
    for (let y = 0; y < CONV1_SIZE; y++) {
      for (let x = 0; x < CONV1_SIZE; x++) {
        const at1 = o * CONV1_SIZE * CONV1_SIZE + y * CONV1_SIZE + x;
        const g = act.conv1[at1] > 0 ? dConv1[at1] : 0;
        if (g === 0) continue;
        for (let u = 0; u < KERNEL; u++) {
          for (let v = 0; v < KERNEL; v++) input[(y + u) * INPUT + x + v] += network.w1[o * KERNEL * KERNEL + u * KERNEL + v] * g;
        }
      }
    }
  }
  return { input, conv2: dConv2 };
}

/** Class scores of the head of the network (max pooling 2, flatten, dense) computed from the maps of convolution 2. */
export function headFromConv2(network: Network, conv2: ArrayLike<number>): Float64Array {
  const pooled = new Float64Array(FLAT);
  for (let c = 0; c < CONV2_CHANNELS; c++) {
    for (let y = 0; y < POOL2_SIZE; y++) {
      for (let x = 0; x < POOL2_SIZE; x++) {
        const at = c * CONV2_SIZE * CONV2_SIZE + 2 * y * CONV2_SIZE + 2 * x;
        pooled[c * POOL2_SIZE * POOL2_SIZE + y * POOL2_SIZE + x] = Math.max(conv2[at], conv2[at + 1], conv2[at + CONV2_SIZE], conv2[at + CONV2_SIZE + 1]);
      }
    }
  }
  const logits = new Float64Array(CLASSES);
  for (let k = 0; k < CLASSES; k++) {
    let sum = network.bd[k];
    for (let i = 0; i < FLAT; i++) sum += network.wd[k * FLAT + i] * pooled[i];
    logits[k] = sum;
  }
  return logits;
}

// ---- Attribution maps --------------------------------------------------------------------------------

export type Method = 'saliency' | 'gradxinput' | 'occlusion' | 'gradcam' | 'ascent';
export const METHODS: readonly Method[] = ['saliency', 'gradxinput', 'occlusion', 'gradcam', 'ascent'];

/** |∂z_c/∂x| and (∂z_c/∂x) · x for every pixel. */
export function saliencyMaps(network: Network, image: ArrayLike<number>, c: number): { saliency: Float64Array; gradxinput: Float64Array; gradient: Float64Array } {
  const act = forward(network, image);
  const { input } = backward(network, act, c);
  return {
    gradient: input,
    saliency: Float64Array.from(input, Math.abs),
    gradxinput: Float64Array.from(input, (g, i) => g * image[i]),
  };
}

/** Occlusion patch sizes (even, so that a patch is centred on a 2 x 2 cell of the 14 x 14 grid of positions). */
export const OCCLUSION_SIZES = [2, 4, 6, 8, 10] as const;
export const OCCLUSION_GRID = INPUT / 2;

/**
 * Occlusion sensitivity (Zeiler and Fergus): a square patch of side `size` set to 0 (background) slides over the
 * image on a grid with stride 2; the value of a cell is z_c(image) − z_c(occluded image): positive when covering the
 * patch lowers the score of c. Every 2 x 2 block of pixels takes the value of the patch centred on it.
 */
export function occlusionMap(network: Network, image: ArrayLike<number>, c: number, size: number): { map: Float64Array; base: number } {
  const base = forward(network, image).logits[c];
  const map = new Float64Array(PIXELS);
  const patched = Float64Array.from(image);
  for (let gy = 0; gy < OCCLUSION_GRID; gy++) {
    for (let gx = 0; gx < OCCLUSION_GRID; gx++) {
      const top = 2 * gy + 1 - size / 2;
      const left = 2 * gx + 1 - size / 2;
      const touched: number[] = [];
      for (let y = Math.max(0, top); y < Math.min(INPUT, top + size); y++) {
        for (let x = Math.max(0, left); x < Math.min(INPUT, left + size); x++) {
          touched.push(y * INPUT + x);
          patched[y * INPUT + x] = 0;
        }
      }
      const drop = base - forward(network, patched).logits[c];
      for (const at of touched) patched[at] = image[at];
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) map[(2 * gy + dy) * INPUT + 2 * gx + dx] = drop;
    }
  }
  return { map, base };
}

/** Bilinear enlargement of a size x size map to INPUT x INPUT (pixel centres aligned, edges clamped). */
export function upsample(map: ArrayLike<number>, size: number): Float64Array {
  const out = new Float64Array(PIXELS);
  const at = (y: number, x: number) => map[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))];
  for (let y = 0; y < INPUT; y++) {
    const sy = ((y + 0.5) * size) / INPUT - 0.5;
    const y0 = Math.floor(sy);
    const fy = sy - y0;
    for (let x = 0; x < INPUT; x++) {
      const sx = ((x + 0.5) * size) / INPUT - 0.5;
      const x0 = Math.floor(sx);
      const fx = sx - x0;
      out[y * INPUT + x] = (1 - fy) * ((1 - fx) * at(y0, x0) + fx * at(y0, x0 + 1)) + fy * ((1 - fx) * at(y0 + 1, x0) + fx * at(y0 + 1, x0 + 1));
    }
  }
  return out;
}

export interface GradCam {
  /** α_k: spatial mean of ∂z_c/∂A_k, one per channel of convolution 2. */
  alpha: Float64Array;
  /** Σ_k α_k A_k, 8 x 8, before the ReLU (signed). */
  raw: Float64Array;
  /** ReLU of `raw`, 8 x 8. */
  map: Float64Array;
  /** `map` enlarged to 28 x 28. */
  big: Float64Array;
}

/** Grad-CAM (Selvaraju et al. 2017) on the last convolutional layer: the 16 post-ReLU maps of convolution 2. */
export function gradCam(network: Network, act: Activations, c: number): GradCam {
  const cells = CONV2_SIZE * CONV2_SIZE;
  const { conv2: dA } = backward(network, act, c);
  const alpha = new Float64Array(CONV2_CHANNELS);
  const raw = new Float64Array(cells);
  for (let k = 0; k < CONV2_CHANNELS; k++) {
    let sum = 0;
    for (let i = 0; i < cells; i++) sum += dA[k * cells + i];
    alpha[k] = sum / cells;
    for (let i = 0; i < cells; i++) raw[i] += alpha[k] * act.conv2[k * cells + i];
  }
  const map = Float64Array.from(raw, (v) => (v > 0 ? v : 0));
  return { alpha, raw, map, big: upsample(map, CONV2_SIZE) };
}

// ---- Class-model visualization (gradient ascent on the input) ---------------------------------------

export type AscentStart = 'blank' | 'noise';

export interface AscentParams {
  c: number;
  start: AscentStart;
  /** L2 penalty λ in z_c(x) − λ‖x‖². */
  lambda: number;
  /** Step size of the ascent. */
  eta: number;
  /** Largest random shift (pixels) applied to the image before every gradient; 0 = no jitter. */
  jitter: number;
  seed: number;
  steps: number;
}

export interface AscentRun {
  /** images[t] is the image after t steps (t = 0 is the start), each of 784 values in [0, 1]. */
  images: Float64Array[];
  /** z_c after t steps. */
  scores: number[];
  /** p_c after t steps. */
  probs: number[];
}

/** Shifts a 28 x 28 image by (dx, dy) pixels filling with zeros (positive = right/down). */
export function shiftImage(image: ArrayLike<number>, dx: number, dy: number): Float64Array {
  const out = new Float64Array(PIXELS);
  for (let y = 0; y < INPUT; y++) {
    const sy = y - dy;
    if (sy < 0 || sy >= INPUT) continue;
    for (let x = 0; x < INPUT; x++) {
      const sx = x - dx;
      if (sx >= 0 && sx < INPUT) out[y * INPUT + x] = image[sy * INPUT + sx];
    }
  }
  return out;
}

export function startImage(start: AscentStart, seed: number): Float64Array {
  const image = new Float64Array(PIXELS);
  if (start === 'noise') {
    const rng = makeRng(seed + 1000);
    for (let i = 0; i < PIXELS; i++) image[i] = 0.2 * rng();
  }
  return image;
}

/**
 * Gradient ascent on the pixels (Simonyan et al. 2013): x ← clip(x + η (∂z_c/∂x − 2λx), 0, 1), where the gradient is
 * computed on a randomly shifted copy of x (the shift is undone on the gradient). The pixels stay in [0, 1], so every
 * image of the run is a legal input. The whole run is deterministic given the seed.
 */
export function ascent(network: Network, params: AscentParams): AscentRun {
  const rng = makeRng(params.seed);
  let x = startImage(params.start, params.seed);
  const record = (image: Float64Array) => {
    const act = forward(network, image);
    return { score: act.logits[params.c], prob: act.probabilities[params.c] };
  };
  const first = record(x);
  const images = [x];
  const scores = [first.score];
  const probs = [first.prob];
  const span = 2 * params.jitter + 1;
  for (let t = 0; t < params.steps; t++) {
    const dx = params.jitter > 0 ? Math.floor(rng() * span) - params.jitter : 0;
    const dy = params.jitter > 0 ? Math.floor(rng() * span) - params.jitter : 0;
    const moved = shiftImage(x, dx, dy);
    const { input } = backward(network, forward(network, moved), params.c);
    const gradient = shiftImage(input, -dx, -dy);
    const next = new Float64Array(PIXELS);
    for (let i = 0; i < PIXELS; i++) {
      const v = x[i] + params.eta * (gradient[i] - 2 * params.lambda * x[i]);
      next[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
    x = next;
    const now = record(x);
    images.push(x);
    scores.push(now.score);
    probs.push(now.prob);
  }
  return { images, scores, probs };
}

// ---- Sanity check: randomized weights ----------------------------------------------------------------

/** Levels of the cascading randomization of Adebayo et al.: 0 none, 1 dense layer, 2 + convolution 2, 3 + convolution 1. */
export const RANDOMIZE_LEVELS = [0, 1, 2, 3] as const;

function heWeights(count: number, fanIn: number, rng: () => number): Float64Array {
  const std = Math.sqrt(2 / fanIn);
  return Float64Array.from({ length: count }, () => std * gaussian(rng));
}

/**
 * The same network with the last `level` layers (counted from the output) re-initialized as before training: Gaussian
 * weights with standard deviation sqrt(2 / fan-in) (He) and zero biases. The first layers keep their trained weights.
 */
export function randomizeNetwork(network: Network, level: number, seed: number): Network {
  const rng = makeRng(seed);
  const result: Network = { ...network };
  if (level >= 1) {
    result.wd = heWeights(network.wd.length, FLAT, rng);
    result.bd = new Float64Array(network.bd.length);
  }
  if (level >= 2) {
    result.w2 = heWeights(network.w2.length, CONV1_CHANNELS * KERNEL * KERNEL, rng);
    result.b2 = new Float64Array(network.b2.length);
  }
  if (level >= 3) {
    result.w1 = heWeights(network.w1.length, KERNEL * KERNEL, rng);
    result.b1 = new Float64Array(network.b1.length);
  }
  return result;
}

/** Ranks with ties sharing the average rank (1-based). */
function averageRanks(values: ArrayLike<number>): Float64Array {
  const order = Array.from({ length: values.length }, (_, i) => i).sort((a, b) => values[a] - values[b]);
  const ranks = new Float64Array(values.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && values[order[j + 1]] === values[order[i]]) j++;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[order[k]] = rank;
    i = j + 1;
  }
  return ranks;
}

/** Pearson correlation, or NaN when one of the two series is constant. */
export function pearson(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = a.length;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= n;
  mb /= n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return saa > 1e-24 && sbb > 1e-24 ? sab / Math.sqrt(saa * sbb) : NaN;
}

/** Spearman rank correlation (Pearson correlation of the average ranks), or NaN when one series is constant. */
export function rankCorrelation(a: ArrayLike<number>, b: ArrayLike<number>): number {
  return pearson(averageRanks(a), averageRanks(b));
}

/** Spearman rank correlation of the absolute values of two maps (the comparison used by Adebayo et al.), or NaN. */
export function absRankCorrelation(a: ArrayLike<number>, b: ArrayLike<number>): number {
  return rankCorrelation(Float64Array.from(a, Math.abs), Float64Array.from(b, Math.abs));
}

// ---- One entry point for the lab ---------------------------------------------------------------------

/**
 * Integrated gradients (Sundararajan et al. 2017) from a black baseline: (x − 0) times the average of ∂z_c/∂x along the
 * straight path from 0 to x, with the midpoint rule on `steps` points. The lab does not draw it; the tests use it to
 * check the completeness property (the sum is z_c(x) − z_c(0)) that gradient × input lacks.
 */
export function integratedGradients(network: Network, image: ArrayLike<number>, c: number, steps: number): Float64Array {
  const mean = new Float64Array(PIXELS);
  for (let k = 0; k < steps; k++) {
    const a = (k + 0.5) / steps;
    const { input } = backward(network, forward(network, Float64Array.from(image, (v) => a * v)), c);
    for (let i = 0; i < PIXELS; i++) mean[i] += input[i] / steps;
  }
  return Float64Array.from(mean, (g, i) => g * image[i]);
}

export type MapKind = 'saliency' | 'gradxinput' | 'occlusion' | 'gradcam';
export type Scheme = 'sequential' | 'diverging';

export const SCHEME: Record<MapKind, Scheme> = { saliency: 'sequential', gradxinput: 'diverging', occlusion: 'diverging', gradcam: 'sequential' };

/** The 28 x 28 map of one method for class `c`. `size` is the occlusion patch. */
export function attributionMap(network: Network, image: ArrayLike<number>, c: number, kind: MapKind, size: number): Float64Array {
  switch (kind) {
    case 'saliency':
      return saliencyMaps(network, image, c).saliency;
    case 'gradxinput':
      return saliencyMaps(network, image, c).gradxinput;
    case 'occlusion':
      return occlusionMap(network, image, c, size).map;
    case 'gradcam':
      return gradCam(network, forward(network, image), c).big;
  }
}

/** Largest absolute value of a map, never 0. */
export function peak(map: ArrayLike<number>): number {
  let m = 0;
  for (let i = 0; i < map.length; i++) m = Math.max(m, Math.abs(map[i]));
  return m > 0 ? m : 1;
}

/** Index of the largest value (first one on ties). */
export function argMax(map: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < map.length; i++) if (map[i] > map[best]) best = i;
  return best;
}

/** Sum of a map. */
export function total(map: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < map.length; i++) s += map[i];
  return s;
}

/** Centre of mass (x, y) of the non-negative part of a map, or null when it is all zero. */
export function centroid(map: ArrayLike<number>): { x: number; y: number } | null {
  let mass = 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < map.length; i++) {
    const v = map[i] > 0 ? map[i] : 0;
    mass += v;
    mx += v * (i % INPUT);
    my += v * Math.floor(i / INPUT);
  }
  return mass > 0 ? { x: mx / mass, y: my / mass } : null;
}

/** Percentage with one decimal. */
export function percent(p: number): string {
  return `${(p * 100).toFixed(1)}%`;
}
