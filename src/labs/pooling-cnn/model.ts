/**
 * Pure math of the pooling / CNN lab: four hand-made 16x16 images, four fixed 3x3 edge kernels,
 * convolution -> ReLU -> 2x2 pooling -> flatten -> one fully connected layer -> softmax,
 * the shape and parameter bookkeeping, and the comparison of an image with a shifted copy.
 * No React, no DOM: everything here is deterministic and unit-tested.
 *
 * The fully connected weights are NOT trained. They are built by hand from three prototype images
 * (see `classifier`): the real, trained network is the subject of lesson 4.4.
 */

export const IMAGE_SIZE = 16;
export const KERNEL_SIZE = 3;
/** Side of a valid 3x3 convolution of a 16x16 image: 16 - 3 + 1. */
export const CONV_SIZE = IMAGE_SIZE - KERNEL_SIZE + 1;
export const POOL_WINDOW = 2;
/** Side of the map after 2x2 pooling with stride 2. */
export const POOLED_SIZE = CONV_SIZE / POOL_WINDOW;
export const BACKGROUND = 0.1;
export const FOREGROUND = 0.9;
/** Largest shift (in pixels) the shift sliders allow: all images keep a margin of at least 2 pixels. */
export const MAX_SHIFT = 2;

/** Row-major list of rows. */
export type Matrix = number[][];
export type PoolMode = 'max' | 'avg' | 'none';
export const poolModes: readonly PoolMode[] = ['max', 'avg', 'none'];

export type ImageId = 'one' | 'plus' | 'slash' | 'seven';
export const imageIds: readonly ImageId[] = ['one', 'plus', 'slash', 'seven'];

export type KernelId = 'vertical' | 'horizontal' | 'slash' | 'backslash';
export const kernelIds: readonly KernelId[] = ['vertical', 'horizontal', 'slash', 'backslash'];
export const MIN_KERNELS = 2;
export const MAX_KERNELS = 4;

/** The 9 weights of each 3x3 kernel, row-major. `vertical` is the Sobel x kernel of lesson 4.1. */
export const kernels: Record<KernelId, readonly number[]> = {
  vertical: [-1, 0, 1, -2, 0, 2, -1, 0, 1],
  horizontal: [-1, -2, -1, 0, 0, 0, 1, 2, 1],
  slash: [-2, -1, 0, -1, 0, 1, 0, 1, 2],
  backslash: [0, 1, 2, -1, 0, 1, -2, -1, 0],
};

/** The three classes of the hand-built classifier; their prototype is the image with the same id. */
export const classIds = ['one', 'plus', 'slash'] as const;
export type ClassId = (typeof classIds)[number];
export const CLASS_COUNT = classIds.length;
export const classSymbols: Record<ClassId, string> = { one: '1', plus: '+', slash: '/' };

// ---- Images ------------------------------------------------------------------------------------

function blank(): Matrix {
  return Array.from({ length: IMAGE_SIZE }, () => Array.from({ length: IMAGE_SIZE }, () => BACKGROUND));
}

function rectangle(image: Matrix, rows: [number, number], cols: [number, number]): void {
  for (let r = rows[0]; r <= rows[1]; r++) for (let c = cols[0]; c <= cols[1]; c++) image[r][c] = FOREGROUND;
}

/** A 1: a vertical stroke two pixels wide with a small flag at the top left. */
function oneImage(): Matrix {
  const image = blank();
  rectangle(image, [3, 12], [7, 8]);
  for (let k = 0; k < 3; k++) image[3 + k][6 - k] = FOREGROUND;
  return image;
}

/** A +: a vertical and a horizontal bar, both two pixels thick. */
function plusImage(): Matrix {
  const image = blank();
  rectangle(image, [3, 12], [7, 8]);
  rectangle(image, [7, 8], [3, 12]);
  return image;
}

/** A /: a diagonal stripe two pixels wide going up to the right. */
function slashImage(): Matrix {
  const image = blank();
  for (let r = 2; r <= 13; r++) {
    const c = 15 - r;
    image[r][c - 1] = FOREGROUND;
    image[r][c] = FOREGROUND;
  }
  return image;
}

/** A 7: a horizontal bar on top and a diagonal stroke going down to the left. A mix of two classes. */
function sevenImage(): Matrix {
  const image = blank();
  rectangle(image, [3, 4], [4, 11]);
  for (let r = 5; r <= 12; r++) {
    const c = 11 - (r - 5);
    image[r][c - 1] = FOREGROUND;
    image[r][c] = FOREGROUND;
  }
  return image;
}

const imageBuilders: Record<ImageId, () => Matrix> = { one: oneImage, plus: plusImage, slash: slashImage, seven: sevenImage };

/** A fresh copy of a 16x16 image (values 0.1 or 0.9). */
export function makeImage(id: ImageId): Matrix {
  return imageBuilders[id]();
}

/** The class an image belongs to, or null for the 7 (which is none of the three prototypes). */
export function trueClass(id: ImageId): ClassId | null {
  return (classIds as readonly string[]).includes(id) ? (id as ClassId) : null;
}

/** Moves the picture `dx` pixels right and `dy` pixels down; the uncovered part is background. */
export function shiftImage(image: Matrix, dx: number, dy: number): Matrix {
  return image.map((_, i) =>
    image[i].map((__, j) => {
      const si = i - dy;
      const sj = j - dx;
      return si >= 0 && si < IMAGE_SIZE && sj >= 0 && sj < IMAGE_SIZE ? image[si][sj] : BACKGROUND;
    }),
  );
}

// ---- Layers ------------------------------------------------------------------------------------

/** "Valid" cross-correlation of a square image with a 3x3 kernel (no padding, stride 1, no bias). */
export function convolve(image: Matrix, kernel: readonly number[]): Matrix {
  const side = image.length - KERNEL_SIZE + 1;
  return Array.from({ length: side }, (_, i) =>
    Array.from({ length: side }, (__, j) => {
      let sum = 0;
      for (let u = 0; u < KERNEL_SIZE; u++) for (let v = 0; v < KERNEL_SIZE; v++) sum += kernel[u * KERNEL_SIZE + v] * image[i + u][j + v];
      return sum;
    }),
  );
}

export function relu(map: Matrix): Matrix {
  return map.map((row) => row.map((v) => Math.max(0, v)));
}

/** The values of the 2x2 window with top-left corner (2i, 2j). */
export function windowValues(map: Matrix, i: number, j: number): number[][] {
  return [0, 1].map((u) => [0, 1].map((v) => map[POOL_WINDOW * i + u][POOL_WINDOW * j + v]));
}

/** One value for a window: its largest element, or its mean. */
export function reduceWindow(values: number[][], mode: 'max' | 'avg'): number {
  const flat = values.flat();
  return mode === 'max' ? Math.max(...flat) : flat.reduce((s, v) => s + v, 0) / flat.length;
}

/** 2x2 pooling with stride 2 (windows do not overlap). `none` returns a copy: no pooling at all. */
export function pool(map: Matrix, mode: PoolMode): Matrix {
  if (mode === 'none') return map.map((row) => [...row]);
  const side = Math.floor(map.length / POOL_WINDOW);
  return Array.from({ length: side }, (_, i) =>
    Array.from({ length: side }, (__, j) => reduceWindow(windowValues(map, i, j), mode)),
  );
}

/** Side of the map that feeds the flatten layer. */
export function pooledSide(mode: PoolMode): number {
  return mode === 'none' ? CONV_SIZE : POOLED_SIZE;
}

/** Window size, in cells of the ReLU map, that one cell of the pooled map comes from. */
export function windowSize(mode: PoolMode): number {
  return mode === 'none' ? 1 : POOL_WINDOW;
}

export function flatten(maps: Matrix[]): number[] {
  return maps.flatMap((m) => m.flat());
}

export function maxOf(values: readonly number[]): number {
  return values.reduce((m, v) => (v > m ? v : m), -Infinity);
}

export function minOf(values: readonly number[]): number {
  return values.reduce((m, v) => (v < m ? v : m), Infinity);
}

export function softmax(scores: readonly number[]): number[] {
  const top = maxOf(scores);
  const exps = scores.map((s) => Math.exp(s - top));
  const total = exps.reduce((s, e) => s + e, 0);
  return exps.map((e) => e / total);
}

// ---- Pipeline ----------------------------------------------------------------------------------

export interface Features {
  conv: Matrix[];
  act: Matrix[];
  pooled: Matrix[];
  flat: number[];
}

/** Convolution with the first `kernelCount` kernels, ReLU, pooling and flatten. */
export function features(image: Matrix, kernelCount: number, mode: PoolMode): Features {
  const conv = kernelIds.slice(0, kernelCount).map((id) => convolve(image, kernels[id]));
  const act = conv.map(relu);
  const pooled = act.map((m) => pool(m, mode));
  return { conv, act, pooled, flat: flatten(pooled) };
}

export interface Classifier {
  /** One row of weights per class, as long as the flattened feature vector. */
  weights: number[][];
  bias: number[];
}

/** How sharp the hand-built softmax is: the largest squared prototype norm divided by this. */
export const SHARPNESS = 8;

const classifierCache = new Map<string, Classifier>();

/**
 * The hand-built fully connected layer. For each class take the flattened features T of its prototype image
 * (computed with the same kernels and pooling), and set w = T / tau and b = -|T|^2 / (2 tau). Then
 * w.x + b = (|x|^2 - |x - T|^2) / (2 tau): the score is higher the closer x is to the prototype.
 */
export function classifier(kernelCount: number, mode: PoolMode): Classifier {
  const key = `${kernelCount}-${mode}`;
  const cached = classifierCache.get(key);
  if (cached) return cached;
  const prototypes = classIds.map((id) => features(makeImage(id), kernelCount, mode).flat);
  const norms = prototypes.map((t) => t.reduce((s, v) => s + v * v, 0));
  const tau = maxOf(norms) / SHARPNESS;
  const built: Classifier = {
    weights: prototypes.map((t) => t.map((v) => v / tau)),
    bias: norms.map((n) => -n / (2 * tau)),
  };
  classifierCache.set(key, built);
  return built;
}

export interface NetParams {
  image: ImageId;
  pool: PoolMode;
  kernels: number;
  /** Shift of the input picture, in pixels (right and down). */
  dx: number;
  dy: number;
}

export interface Pipeline extends Features {
  image: Matrix;
  scores: number[];
  probs: number[];
  predicted: ClassId;
}

export function run(p: NetParams): Pipeline {
  const image = shiftImage(makeImage(p.image), p.dx, p.dy);
  const f = features(image, p.kernels, p.pool);
  const { weights, bias } = classifier(p.kernels, p.pool);
  const scores = weights.map((w, c) => bias[c] + w.reduce((s, wi, k) => s + wi * f.flat[k], 0));
  const probs = softmax(scores);
  const best = probs.indexOf(maxOf(probs));
  return { image, ...f, scores, probs, predicted: classIds[best] };
}

// ---- Shapes and parameters ---------------------------------------------------------------------

export const stageIds = ['input', 'conv', 'relu', 'pool', 'flatten', 'fc'] as const;
export type StageId = (typeof stageIds)[number];
export const LAST_STAGE = stageIds.length - 1;

/** Tensor shape after a stage: [channels, height, width], or [length] for the flattened vector and the scores. */
export function stageShape(stage: number, kernelCount: number, mode: PoolMode): number[] {
  const side = pooledSide(mode);
  switch (stageIds[stage]) {
    case 'input':
      return [1, IMAGE_SIZE, IMAGE_SIZE];
    case 'conv':
    case 'relu':
      return [kernelCount, CONV_SIZE, CONV_SIZE];
    case 'pool':
      return [kernelCount, side, side];
    case 'flatten':
      return [kernelCount * side * side];
    default:
      return [CLASS_COUNT];
  }
}

/** Trainable parameters of a stage: kernels with bias for the convolution, weights with bias for the FC layer. */
export function stageParams(stage: number, kernelCount: number, mode: PoolMode): number {
  switch (stageIds[stage]) {
    case 'conv':
      return kernelCount * (KERNEL_SIZE * KERNEL_SIZE + 1);
    case 'fc':
      return CLASS_COUNT * (kernelCount * pooledSide(mode) ** 2 + 1);
    default:
      return 0;
  }
}

/** Parameters of all the stages up to and including `stage`. */
export function cumulativeParams(stage: number, kernelCount: number, mode: PoolMode): number {
  let total = 0;
  for (let s = 0; s <= stage; s++) total += stageParams(s, kernelCount, mode);
  return total;
}

export interface ParamSplit {
  conv: number;
  fc: number;
  total: number;
  /** Fraction of the parameters that sit in the fully connected layer. */
  fcShare: number;
}

export function paramSplit(kernelCount: number, mode: PoolMode): ParamSplit {
  const conv = stageParams(1, kernelCount, mode);
  const fc = stageParams(LAST_STAGE, kernelCount, mode);
  return { conv, fc, total: conv + fc, fcShare: fc / (conv + fc) };
}

// ---- LeNet-5 (the d2l.ai variant) ---------------------------------------------------------------

export interface LenetLayer {
  id: 'c1' | 's2' | 'c3' | 's4' | 'f5' | 'f6' | 'out';
  kind: 'conv' | 'pool' | 'fc';
  /** Output shape [channels, height, width] or [length]. */
  shape: number[];
  params: number;
}

const convCount = (outChannels: number, inChannels: number, k: number) => outChannels * (inChannels * k * k + 1);
const denseCount = (outputs: number, inputs: number) => outputs * (inputs + 1);

/**
 * LeNet-5 as in d2l.ai: 28x28 input with padding 2 (same size as LeCun's 32x32), C1 6@5x5, 2x2 pooling,
 * C3 16@5x5 connected to all 6 maps, 2x2 pooling, flatten (400), 120, 84, 10 outputs. Pooling has no parameters.
 */
export const lenet5: readonly LenetLayer[] = [
  { id: 'c1', kind: 'conv', shape: [6, 28, 28], params: convCount(6, 1, 5) },
  { id: 's2', kind: 'pool', shape: [6, 14, 14], params: 0 },
  { id: 'c3', kind: 'conv', shape: [16, 10, 10], params: convCount(16, 6, 5) },
  { id: 's4', kind: 'pool', shape: [16, 5, 5], params: 0 },
  { id: 'f5', kind: 'fc', shape: [120], params: denseCount(120, 16 * 5 * 5) },
  { id: 'f6', kind: 'fc', shape: [84], params: denseCount(84, 120) },
  { id: 'out', kind: 'fc', shape: [10], params: denseCount(10, 84) },
];

export function lenetSplit(): ParamSplit {
  const sum = (kind: LenetLayer['kind']) => lenet5.filter((l) => l.kind === kind).reduce((s, l) => s + l.params, 0);
  const convParams = sum('conv');
  const fc = sum('fc');
  return { conv: convParams, fc, total: convParams + fc, fcShare: fc / (convParams + fc) };
}

// ---- Shift comparison --------------------------------------------------------------------------

/** `off`: zero in both versions; `same`: non-zero and equal; `changed`: different. */
export type CellState = 'off' | 'same' | 'changed';

export interface MapComparison {
  /** One grid of states per channel. */
  cells: CellState[][][];
  /** Cells that are non-zero in at least one of the two versions. */
  active: number;
  same: number;
}

const TOLERANCE = 1e-9;

export function compareMaps(before: Matrix[], after: Matrix[]): MapComparison {
  let active = 0;
  let same = 0;
  const cells = before.map((map, c) =>
    map.map((row, i) =>
      row.map((v, j): CellState => {
        const w = after[c][i][j];
        if (Math.abs(v) < TOLERANCE && Math.abs(w) < TOLERANCE) return 'off';
        active += 1;
        if (Math.abs(v - w) < TOLERANCE) {
          same += 1;
          return 'same';
        }
        return 'changed';
      }),
    ),
  );
  return { cells, active, same };
}

export interface ShiftComparison {
  /** The ReLU maps, before pooling. */
  map: MapComparison;
  /** The maps after pooling (identical to `map` when pooling is off). */
  pool: MapComparison;
  /** Class predicted for the unshifted picture. */
  baseClass: ClassId;
  /** Probability of the base class after the shift. */
  baseProb: number;
}

/** Compares the shifted picture with the unshifted one, with the same kernels and pooling. */
export function compareShift(p: NetParams): ShiftComparison {
  const base = run({ ...p, dx: 0, dy: 0 });
  const shifted = run(p);
  return {
    map: compareMaps(base.act, shifted.act),
    pool: compareMaps(base.pooled, shifted.pooled),
    baseClass: base.predicted,
    baseProb: shifted.probs[classIds.indexOf(base.predicted)],
  };
}

// ---- Readout helpers ---------------------------------------------------------------------------

/** All the values of the tensor after `stage` (only the selected channel for the maps, everything for the vectors). */
export function stageValues(pipeline: Pipeline, stage: number, channel: number): number[] {
  switch (stageIds[stage]) {
    case 'input':
      return pipeline.image.flat();
    case 'conv':
      return pipeline.conv[channel].flat();
    case 'relu':
      return pipeline.act[channel].flat();
    case 'pool':
      return pipeline.pooled[channel].flat();
    case 'flatten':
      return pipeline.flat;
    default:
      return pipeline.scores;
  }
}

/** Smallest and largest value after `stage` (see `stageValues`). */
export function stageRange(pipeline: Pipeline, stage: number, channel: number): { min: number; max: number } {
  const values = stageValues(pipeline, stage, channel);
  return { min: minOf(values), max: maxOf(values) };
}

/** Clamps a pooled-map cell to the grid of the current pooling mode. */
export function clampCell(cell: readonly [number, number], mode: PoolMode): [number, number] {
  const last = pooledSide(mode) - 1;
  return [Math.min(last, Math.max(0, cell[0])), Math.min(last, Math.max(0, cell[1]))];
}
