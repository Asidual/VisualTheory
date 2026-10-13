/**
 * Pure math of the convolution lab: procedural 16x16 images, the 3x3 kernel presets, the
 * cross-correlation ("convolution" in deep learning) in "valid" mode, and a few statistics.
 * No React, no DOM: everything here is deterministic and unit-tested.
 */

export const IMAGE_SIZE = 16;
export const KERNEL_SIZE = 3;
/** Output side for a 16x16 image and a 3x3 kernel without padding: 16 - 3 + 1. */
export const OUT_SIZE = IMAGE_SIZE - KERNEL_SIZE + 1;

/** Row-major list of rows. */
export type Matrix = number[][];
/** The 9 weights of a 3x3 kernel, row-major: [k00, k01, k02, k10, ...]. */
export type Kernel = readonly number[];
export type Position = readonly [row: number, col: number];

export type ImageId = 'square' | 'shapes' | 'noisy';
export type PresetId = 'identity' | 'sobelX' | 'sobelY' | 'laplacian' | 'box' | 'gaussian' | 'sharpen';

export const presetIds: readonly PresetId[] = ['identity', 'sobelX', 'sobelY', 'laplacian', 'box', 'gaussian', 'sharpen'];

export const presets: Record<PresetId, Kernel> = {
  identity: [0, 0, 0, 0, 1, 0, 0, 0, 0],
  sobelX: [-1, 0, 1, -2, 0, 2, -1, 0, 1],
  sobelY: [-1, -2, -1, 0, 0, 0, 1, 2, 1],
  laplacian: [0, -1, 0, -1, 4, -1, 0, -1, 0],
  box: Array.from({ length: 9 }, () => 1 / 9),
  gaussian: [1 / 16, 2 / 16, 1 / 16, 2 / 16, 4 / 16, 2 / 16, 1 / 16, 2 / 16, 1 / 16],
  sharpen: [0, -1, 0, -1, 5, -1, 0, -1, 0],
};

/** A kernel that responds to diagonal edges (the hidden kernel of the hard scenario). */
export const DIAGONAL_KERNEL: Kernel = [0, 1, 1, -1, 0, 1, -1, -1, 0];

// ---- Images ------------------------------------------------------------------------------------

/** Small deterministic PRNG (mulberry32), so every visitor sees the same noisy image. */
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

/** Standard normal sample (Box-Muller) from a uniform generator. */
function gaussianSample(random: () => number): number {
  const u = 1 - random(); // (0, 1]
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Gray levels are stored in tenths (0, 0.1, ..., 1) so the arithmetic of the lab can be followed by hand. */
const tenths = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 10) / 10;

export function constantMatrix(rows: number, cols: number, value: number): Matrix {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => value));
}

/** A bright square (6x6) on a dark background: two vertical and two horizontal edges. */
function squareImage(): Matrix {
  const image = constantMatrix(IMAGE_SIZE, IMAGE_SIZE, 0.1);
  for (let r = 5; r <= 10; r++) for (let c = 5; c <= 10; c++) image[r][c] = 0.9;
  return image;
}

/** A rectangle, a disc and a two-pixel-wide diagonal bar on a mid-dark background. */
function shapesImage(): Matrix {
  const image = constantMatrix(IMAGE_SIZE, IMAGE_SIZE, 0.3);
  for (let r = 2; r <= 6; r++) for (let c = 2; c <= 7; c++) image[r][c] = 0.8;
  for (let r = 0; r < IMAGE_SIZE; r++) {
    for (let c = 0; c < IMAGE_SIZE; c++) {
      if ((r - 11) ** 2 + (c - 5) ** 2 <= 10) image[r][c] = 0.9;
    }
  }
  for (let r = 1; r <= 8; r++) {
    image[r][r + 6] = 0.7;
    image[r][r + 7] = 0.7;
  }
  return image;
}

export const NOISE_SIGMA = 0.1;
/**
 * Fixed seed. Among the first few hundred seeds this one was picked because the noise measured on the small
 * flat background region behaves like the theory (std x ||K||) for the box, Gaussian and sharpen presets:
 * with only 42 pixels a random seed can be off by 30% and would contradict the lesson's numbers.
 */
export const NOISE_SEED = 23;

/** The `shapes` image plus Gaussian noise (sigma 0.1, fixed seed). */
function noisyImage(): Matrix {
  const random = mulberry32(NOISE_SEED);
  return shapesImage().map((row) => row.map((v) => tenths(v + NOISE_SIGMA * gaussianSample(random))));
}

const imageBuilders: Record<ImageId, () => Matrix> = { square: squareImage, shapes: shapesImage, noisy: noisyImage };

export const imageIds: readonly ImageId[] = ['square', 'shapes', 'noisy'];

/** A fresh copy of the 16x16 image (values in [0, 1], multiples of 0.1). */
export function makeImage(id: ImageId): Matrix {
  return imageBuilders[id]();
}

// ---- Kernels -----------------------------------------------------------------------------------

/** The same kernel rotated by 180 degrees: reading the 9 weights backwards. */
export function rot180(kernel: Kernel): Kernel {
  return [...kernel].reverse();
}

/** The kernel that is actually slid over the image: true convolution flips it, cross-correlation does not. */
export function effectiveKernel(kernel: Kernel, flip: boolean): Kernel {
  return flip ? rot180(kernel) : kernel;
}

export function kernelSum(kernel: Kernel): number {
  return kernel.reduce((s, k) => s + k, 0);
}

/** Euclidean norm of the weights, ||K||_2. */
export function kernelNorm(kernel: Kernel): number {
  return Math.sqrt(kernel.reduce((s, k) => s + k * k, 0));
}

export function sameKernel(a: Kernel, b: Kernel, tolerance = 1e-9): boolean {
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
}

/** The preset a kernel equals, or null for a custom kernel. */
export function matchPreset(kernel: Kernel): PresetId | null {
  return presetIds.find((id) => sameKernel(kernel, presets[id], 1e-6)) ?? null;
}

export type KernelKind = 'zero' | 'identity' | 'smooth' | 'edge' | 'sharpen' | 'other';

/**
 * Rough family of a kernel, from its sum and signs:
 * sum 0 -> edge/derivative detector (flat regions give 0); non-negative -> smoothing (averaging);
 * mixed signs with positive sum -> sharpening-like (boosts differences and keeps the average level).
 */
export function classifyKernel(kernel: Kernel): KernelKind {
  const eps = 1e-6;
  if (kernel.every((k) => Math.abs(k) < eps)) return 'zero';
  if (sameKernel(kernel, presets.identity, eps)) return 'identity';
  const sum = kernelSum(kernel);
  if (Math.abs(sum) < eps) return 'edge';
  if (kernel.every((k) => k > -eps) && sum > 0) return 'smooth';
  if (sum > 0) return 'sharpen';
  return 'other';
}

// ---- Convolution -------------------------------------------------------------------------------

export function patchAt(image: Matrix, row: number, col: number): number[] {
  const patch: number[] = [];
  for (let u = 0; u < KERNEL_SIZE; u++) for (let v = 0; v < KERNEL_SIZE; v++) patch.push(image[row + u][col + v]);
  return patch;
}

export function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((s, x, i) => s + x * b[i], 0);
}

/**
 * Output pixel (row, col) of the "valid" cross-correlation:
 * Y[i][j] = sum_{u,v} K[u][v] * X[i+u][j+v]. With `flip` the kernel is rotated by 180 degrees first
 * (true convolution).
 */
export function outputAt(image: Matrix, kernel: Kernel, row: number, col: number, flip = false): number {
  return dot(patchAt(image, row, col), effectiveKernel(kernel, flip));
}

/** The whole feature map: (H - 2) x (W - 2) with no padding and stride 1. */
export function correlate2d(image: Matrix, kernel: Kernel, flip = false): Matrix {
  const outRows = image.length - KERNEL_SIZE + 1;
  const outCols = image[0].length - KERNEL_SIZE + 1;
  const k = effectiveKernel(kernel, flip);
  return Array.from({ length: outRows }, (_, i) => Array.from({ length: outCols }, (_, j) => dot(patchAt(image, i, j), k)));
}

/** The element-wise products shown in the step-by-step panel: patch[u][v] * K[u][v]. */
export function products(patch: readonly number[], kernel: Kernel): number[] {
  return patch.map((p, i) => p * kernel[i]);
}

// ---- Statistics --------------------------------------------------------------------------------

export function flatten(matrix: Matrix): number[] {
  return matrix.flat();
}

export function valueRange(matrix: Matrix): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const row of matrix) {
    for (const v of row) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return { min, max };
}

/** Mean squared difference between two matrices of the same shape. */
export function mse(a: Matrix, b: Matrix): number {
  let total = 0;
  let count = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a[i].length; j++) {
      total += (a[i][j] - b[i][j]) ** 2;
      count++;
    }
  }
  return total / count;
}

export interface Region {
  top: number;
  left: number;
  height: number;
  width: number;
}

/** Background region of `shapes`/`noisy` with no objects, in input pixel coordinates. */
export const FLAT_INPUT: Region = { top: 10, left: 9, height: 6, width: 7 };
/** The output pixels whose 3x3 window lies entirely inside FLAT_INPUT. */
export const FLAT_OUTPUT: Region = { top: 10, left: 9, height: 4, width: 5 };

/** Population standard deviation of a rectangular region. */
export function regionStd(matrix: Matrix, region: Region): number {
  const values: number[] = [];
  for (let i = region.top; i < region.top + region.height; i++) {
    for (let j = region.left; j < region.left + region.width; j++) values.push(matrix[i][j]);
  }
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length);
}

/** Mean absolute value of a region (0 means the kernel does not respond there). */
export function regionMeanAbs(matrix: Matrix, region: Region): number {
  let total = 0;
  for (let i = region.top; i < region.top + region.height; i++) {
    for (let j = region.left; j < region.left + region.width; j++) total += Math.abs(matrix[i][j]);
  }
  return total / (region.height * region.width);
}

/** Step index <-> output position (row-major scan). */
export const toStep = (row: number, col: number): number => row * OUT_SIZE + col;
export const fromStep = (step: number): Position => [Math.floor(step / OUT_SIZE), step % OUT_SIZE];

export const clampIndex = (v: number, max = OUT_SIZE - 1): number => Math.min(max, Math.max(0, Math.round(v)));
