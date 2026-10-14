/**
 * Plain-TypeScript model of the `mnist-live` lab: inference of the small CNN trained by
 * `scripts/precompute/mnist-live.py`, the MNIST-style preprocessing, and the brush that rasterises the drawing.
 * No DOM, no React: everything here is a pure function, so the tests run in Node.
 */

// ---- Sizes -----------------------------------------------------------------------------------------

export const INPUT = 28;
/** The drawing surface is DRAW x DRAW "canvas pixels"; one network pixel is CELL x CELL of them. */
export const DRAW = 280;
export const CELL = DRAW / INPUT;
export const KERNEL = 5;
export const CONV1_CHANNELS = 8;
export const CONV2_CHANNELS = 16;
export const CONV1_SIZE = INPUT - KERNEL + 1; // 24
export const POOL1_SIZE = CONV1_SIZE / 2; // 12
export const CONV2_SIZE = POOL1_SIZE - KERNEL + 1; // 8
export const POOL2_SIZE = CONV2_SIZE / 2; // 4
export const FLAT = CONV2_CHANNELS * POOL2_SIZE * POOL2_SIZE; // 256
export const CLASSES = 10;

/** MNIST digits fit a 20 x 20 box, centred in 28 x 28 by their centre of mass (see accuracy.json: preprocessing). */
export const BOX = 20;
/** Pixel-index coordinate where the centre of mass of an MNIST digit sits (the mean over the training set is 14.00). */
export const MASS_CENTRE = 14;
/** A pixel counts as "ink" above this level (25 / 255, the threshold used for the MNIST statistics). */
export const INK_THRESHOLD = 25 / 255;

/** Largest translation of the drawing the sliders allow, in network pixels. */
export const MAX_SHIFT = 8;
export const BRUSH_MIN = 2;
export const BRUSH_MAX = 16;
export const BRUSH_DEFAULT = 10;

// ---- The network -----------------------------------------------------------------------------------

export interface Network {
  /** conv1.w[o * 25 + u * 5 + v] */
  w1: Float64Array;
  b1: Float64Array;
  /** conv2.w[o * 200 + c * 25 + u * 5 + v] */
  w2: Float64Array;
  b2: Float64Array;
  /** dense.w[k * 256 + c * 16 + y * 4 + x] */
  wd: Float64Array;
  bd: Float64Array;
}

function isFiniteRow(row: unknown, length: number): row is number[] {
  return Array.isArray(row) && row.length === length && row.every((v) => typeof v === 'number' && Number.isFinite(v));
}

function flatten(rows: unknown, count: number, length: number): Float64Array | null {
  if (!Array.isArray(rows) || rows.length !== count || !rows.every((r) => isFiniteRow(r, length))) return null;
  return Float64Array.from((rows as number[][]).flat());
}

function vector(values: unknown, length: number): Float64Array | null {
  return isFiniteRow(values, length) ? Float64Array.from(values) : null;
}

/** Turns the content of `weights.json` into a network, or null when its shape is not the expected one. */
export function parseNetwork(raw: unknown): Network | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const file = raw as Record<string, Record<string, unknown> | undefined>;
  const w1 = flatten(file.conv1?.w, CONV1_CHANNELS, KERNEL * KERNEL);
  const b1 = vector(file.conv1?.b, CONV1_CHANNELS);
  const w2 = flatten(file.conv2?.w, CONV2_CHANNELS, CONV1_CHANNELS * KERNEL * KERNEL);
  const b2 = vector(file.conv2?.b, CONV2_CHANNELS);
  const wd = flatten(file.dense?.w, CLASSES, FLAT);
  const bd = vector(file.dense?.b, CLASSES);
  if (!w1 || !b1 || !w2 || !b2 || !wd || !bd) return null;
  return { w1, b1, w2, b2, wd, bd };
}

export interface Activations {
  /** 8 maps of 24 x 24 after ReLU, channel-major: [c * 576 + y * 24 + x]. */
  conv1: Float64Array;
  /** 8 maps of 12 x 12 after max pooling. */
  pool1: Float64Array;
  /** 16 maps of 8 x 8 after ReLU. */
  conv2: Float64Array;
  /** 16 maps of 4 x 4 after max pooling: the 256 inputs of the dense layer. */
  pool2: Float64Array;
  logits: Float64Array;
  probabilities: Float64Array;
}

/** Valid cross-correlation of `channels` maps of `size` x `size` with one filter, plus bias, then ReLU. */
function convRelu(
  input: Float64Array,
  size: number,
  inChannels: number,
  weights: Float64Array,
  bias: Float64Array,
  outChannels: number,
): Float64Array {
  const out = size - KERNEL + 1;
  const result = new Float64Array(outChannels * out * out);
  const filterLength = inChannels * KERNEL * KERNEL;
  for (let o = 0; o < outChannels; o++) {
    for (let y = 0; y < out; y++) {
      for (let x = 0; x < out; x++) {
        let sum = bias[o];
        for (let c = 0; c < inChannels; c++) {
          for (let u = 0; u < KERNEL; u++) {
            const inputRow = c * size * size + (y + u) * size + x;
            const weightRow = o * filterLength + c * KERNEL * KERNEL + u * KERNEL;
            for (let v = 0; v < KERNEL; v++) sum += weights[weightRow + v] * input[inputRow + v];
          }
        }
        result[o * out * out + y * out + x] = sum > 0 ? sum : 0;
      }
    }
  }
  return result;
}

function maxPool(input: Float64Array, size: number, channels: number): Float64Array {
  const out = size / 2;
  const result = new Float64Array(channels * out * out);
  for (let c = 0; c < channels; c++) {
    for (let y = 0; y < out; y++) {
      for (let x = 0; x < out; x++) {
        const at = c * size * size + 2 * y * size + 2 * x;
        result[c * out * out + y * out + x] = Math.max(input[at], input[at + 1], input[at + size], input[at + size + 1]);
      }
    }
  }
  return result;
}

export function softmax(logits: ArrayLike<number>): Float64Array {
  let max = -Infinity;
  for (let i = 0; i < logits.length; i++) max = Math.max(max, logits[i]);
  const result = new Float64Array(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    result[i] = Math.exp(logits[i] - max);
    sum += result[i];
  }
  for (let i = 0; i < logits.length; i++) result[i] /= sum;
  return result;
}

/** Full forward pass on a 28 x 28 image with values in [0, 1] (row-major, 784 numbers). */
export function forward(network: Network, image: ArrayLike<number>): Activations {
  const input = Float64Array.from(image);
  const conv1 = convRelu(input, INPUT, 1, network.w1, network.b1, CONV1_CHANNELS);
  const pool1 = maxPool(conv1, CONV1_SIZE, CONV1_CHANNELS);
  const conv2 = convRelu(pool1, POOL1_SIZE, CONV1_CHANNELS, network.w2, network.b2, CONV2_CHANNELS);
  const pool2 = maxPool(conv2, CONV2_SIZE, CONV2_CHANNELS);
  const logits = new Float64Array(CLASSES);
  for (let k = 0; k < CLASSES; k++) {
    let sum = network.bd[k];
    for (let i = 0; i < FLAT; i++) sum += network.wd[k * FLAT + i] * pool2[i];
    logits[k] = sum;
  }
  return { conv1, pool1, conv2, pool2, logits, probabilities: softmax(logits) };
}

/** Class indices sorted from the most to the least probable (ties keep the lower digit first). */
export function ranking(probabilities: ArrayLike<number>): number[] {
  return Array.from({ length: probabilities.length }, (_, i) => i).sort((a, b) => probabilities[b] - probabilities[a] || a - b);
}

export type Verdict = 'empty' | 'confident' | 'competing' | 'unsure';

/** Confident: the best class has at least 90 % of the probability. Competing: it does not and the runner-up has at least 25 %. */
export const CONFIDENT_FROM = 0.9;
export const COMPETING_FROM = 0.25;

export function verdict(probabilities: ArrayLike<number>, empty = false): Verdict {
  if (empty) return 'empty';
  const [first, second] = ranking(probabilities);
  if (probabilities[first] >= CONFIDENT_FROM) return 'confident';
  if (probabilities[second] >= COMPETING_FROM) return 'competing';
  return 'unsure';
}

/** Largest value of a map-stack, never 0 (so that dividing by it is safe). */
export function maxOf(values: ArrayLike<number>): number {
  let max = 0;
  for (let i = 0; i < values.length; i++) if (values[i] > max) max = values[i];
  return max > 0 ? max : 1;
}

// ---- Brush and drawing -----------------------------------------------------------------------------

export type Point = readonly [number, number];
export interface Stroke {
  /** Brush radius in canvas pixels (the stroke is 2 * r wide). */
  r: number;
  points: Point[];
}

/** Distance from (px, py) to the segment (x0, y0)-(x1, y1). */
function distanceToSegment(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / lengthSq));
  return Math.hypot(px - (x0 + t * dx), py - (y0 + t * dy));
}

/** Paints a round-capped, anti-aliased segment of radius `r` into a square raster of side `n` (keeps the maximum). */
export function stampSegment(raster: Float32Array, n: number, x0: number, y0: number, x1: number, y1: number, r: number): void {
  const left = Math.max(0, Math.floor(Math.min(x0, x1) - r - 1));
  const right = Math.min(n - 1, Math.ceil(Math.max(x0, x1) + r + 1));
  const top = Math.max(0, Math.floor(Math.min(y0, y1) - r - 1));
  const bottom = Math.min(n - 1, Math.ceil(Math.max(y0, y1) + r + 1));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const value = Math.min(1, Math.max(0, r + 0.5 - distanceToSegment(x + 0.5, y + 0.5, x0, y0, x1, y1)));
      const at = y * n + x;
      if (value > raster[at]) raster[at] = value;
    }
  }
}

export interface Shift {
  /** Whole network pixels (1 network pixel = CELL canvas pixels). */
  dx: number;
  dy: number;
}

/**
 * The picture on the drawing surface: an optional 28 x 28 base digit (0..255, enlarged without smoothing) plus the
 * strokes, everything translated by `shift`. Returns DRAW x DRAW values in [0, 1].
 */
export function renderDrawing(base: ArrayLike<number> | null, strokes: readonly Stroke[], shift: Shift = { dx: 0, dy: 0 }): Float32Array {
  const raster = new Float32Array(DRAW * DRAW);
  const ox = Math.round(shift.dx) * CELL;
  const oy = Math.round(shift.dy) * CELL;
  if (base) {
    for (let y = 0; y < DRAW; y++) {
      const sy = y - oy;
      if (sy < 0 || sy >= DRAW) continue;
      for (let x = 0; x < DRAW; x++) {
        const sx = x - ox;
        if (sx < 0 || sx >= DRAW) continue;
        raster[y * DRAW + x] = base[Math.floor(sy / CELL) * INPUT + Math.floor(sx / CELL)] / 255;
      }
    }
  }
  for (const stroke of strokes) {
    const pts = stroke.points;
    if (pts.length === 0) continue;
    const first = pts[0];
    if (pts.length === 1) stampSegment(raster, DRAW, first[0] + ox, first[1] + oy, first[0] + ox, first[1] + oy, stroke.r);
    for (let i = 1; i < pts.length; i++) {
      stampSegment(raster, DRAW, pts[i - 1][0] + ox, pts[i - 1][1] + oy, pts[i][0] + ox, pts[i][1] + oy, stroke.r);
    }
  }
  return raster;
}

// ---- Preprocessing ---------------------------------------------------------------------------------

export interface InkBox {
  x0: number;
  y0: number;
  /** Inclusive. */
  x1: number;
  y1: number;
}

/** Smallest rectangle (inclusive pixel indices) containing every pixel above the ink threshold, or null. */
export function inkBox(raster: ArrayLike<number>, n: number, threshold = INK_THRESHOLD): InkBox | null {
  let x0 = n;
  let y0 = n;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (raster[y * n + x] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

/** True when some ink touches the outermost ring of pixels: whatever goes beyond is cut off. */
export function touchesEdge(raster: ArrayLike<number>, n: number, threshold = INK_THRESHOLD): boolean {
  for (let i = 0; i < n; i++) {
    if (raster[i] > threshold || raster[(n - 1) * n + i] > threshold || raster[i * n] > threshold || raster[i * n + n - 1] > threshold) return true;
  }
  return false;
}

/** Centre of mass of a w x h image in pixel-index coordinates, or null when it has no ink. */
export function centreOfMass(image: ArrayLike<number>, w: number, h: number): { x: number; y: number } | null {
  let mass = 0;
  let mx = 0;
  let my = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = image[y * w + x];
      mass += v;
      mx += v * x;
      my += v * y;
    }
  }
  return mass > 0 ? { x: mx / mass, y: my / mass } : null;
}

/** Weights of the box filter that resamples `from` samples into `to`: for each output, the overlap with every input. */
function areaWeights(from: number, to: number): { start: number; weights: number[] }[] {
  const ratio = from / to;
  return Array.from({ length: to }, (_, o) => {
    const lo = o * ratio;
    const hi = (o + 1) * ratio;
    const start = Math.floor(lo);
    const weights: number[] = [];
    for (let i = start; i < Math.min(from, Math.ceil(hi)); i++) weights.push((Math.min(hi, i + 1) - Math.max(lo, i)) / ratio);
    return { start, weights };
  });
}

/** Area-average resampling of a sw x sh image to dw x dh (exact box filter in both directions). */
export function resampleArea(src: ArrayLike<number>, sw: number, sh: number, dw: number, dh: number): Float64Array {
  const cols = areaWeights(sw, dw);
  const rows = areaWeights(sh, dh);
  const result = new Float64Array(dw * dh);
  for (let oy = 0; oy < dh; oy++) {
    for (let ox = 0; ox < dw; ox++) {
      let sum = 0;
      rows[oy].weights.forEach((wy, j) => {
        cols[ox].weights.forEach((wx, i) => {
          sum += wy * wx * src[(rows[oy].start + j) * sw + cols[ox].start + i];
        });
      });
      result[oy * dw + ox] = sum;
    }
  }
  return result;
}

/** What the network is fed with, plus what the preprocessing found (for the overlays and the readout). */
export interface NetworkInput {
  /** 28 x 28 values in [0, 1]. */
  image: Float64Array;
  /** True when the drawing has no ink at all. */
  empty: boolean;
  /** Bounding box of the ink in canvas pixels, or null. */
  box: InkBox | null;
  /** Centre of mass of `image` in network pixels, or null when empty. */
  mass: { x: number; y: number } | null;
}

/** Without preprocessing: the drawing is only reduced to 28 x 28 (every network pixel averages CELL x CELL canvas pixels). */
export function downscale(raster: ArrayLike<number>, n: number): Float64Array {
  return resampleArea(raster, n, n, INPUT, INPUT);
}

/**
 * The MNIST recipe, applied to a drawing raster of side `n`: crop the ink box, scale it (keeping the aspect ratio)
 * so that its longer side is BOX = 20 pixels, paste it in the middle of a 28 x 28 image, then translate by a whole
 * number of pixels so that the centre of mass lands on MASS_CENTRE.
 */
export function preprocess(raster: ArrayLike<number>, n: number, enabled: boolean): NetworkInput {
  const box = inkBox(raster, n);
  if (!box) return { image: new Float64Array(INPUT * INPUT), empty: true, box: null, mass: null };

  if (!enabled) {
    const image = downscale(raster, n);
    return { image, empty: false, box, mass: centreOfMass(image, INPUT, INPUT) };
  }

  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  const crop = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) crop[y * w + x] = raster[(box.y0 + y) * n + box.x0 + x];

  const scale = BOX / Math.max(w, h);
  const dw = Math.max(1, Math.round(w * scale));
  const dh = Math.max(1, Math.round(h * scale));
  const small = resampleArea(crop, w, h, dw, dh);

  const left = Math.floor((INPUT - dw) / 2);
  const top = Math.floor((INPUT - dh) / 2);
  const pasted = new Float64Array(INPUT * INPUT);
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) pasted[(top + y) * INPUT + left + x] = small[y * dw + x];

  const mass = centreOfMass(pasted, INPUT, INPUT);
  const image = new Float64Array(INPUT * INPUT);
  const tx = mass ? Math.round(MASS_CENTRE - mass.x) : 0;
  const ty = mass ? Math.round(MASS_CENTRE - mass.y) : 0;
  for (let y = 0; y < INPUT; y++) {
    for (let x = 0; x < INPUT; x++) {
      const sx = x - tx;
      const sy = y - ty;
      if (sx >= 0 && sx < INPUT && sy >= 0 && sy < INPUT) image[y * INPUT + x] = pasted[sy * INPUT + sx];
    }
  }
  return { image, empty: false, box, mass: centreOfMass(image, INPUT, INPUT) };
}

// ---- Misc ------------------------------------------------------------------------------------------

/** A probability as a percentage with one decimal. */
export function percent(p: number): string {
  return `${(p * 100).toFixed(1)}%`;
}

/** Top-1 / top-2 summary of a probability vector. */
export function topTwo(probabilities: ArrayLike<number>): { first: number; second: number; pFirst: number; pSecond: number } {
  const [first, second] = ranking(probabilities);
  return { first, second, pFirst: probabilities[first], pSecond: probabilities[second] };
}
