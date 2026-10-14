/**
 * Geometry of one convolution (output size, window positions, unused cells) and of a stack of convolutions
 * (receptive field, jump, which input cells reach one output cell). Pure functions: no React, no DOM.
 *
 * Notation (same as lesson 4.1): n input size, k kernel size, p padding, s stride, d dilation.
 * Per-axis quantities only: a 2D map is n x n and every formula applies to rows and columns independently.
 */

/** Slider ranges of the single-convolution view. */
export const LIMITS = {
  n: { min: 3, max: 12 },
  k: { min: 1, max: 7 },
  p: { min: 0, max: 4 },
  s: { min: 1, max: 4 },
  d: { min: 1, max: 3 },
} as const;

/** Slider ranges of the stack view (kernel sizes are odd so that "same" padding d(k-1)/2 is an integer). */
export const STACK_LIMITS = {
  layers: { min: 2, max: 5 },
  k: { min: 1, max: 7, step: 2 },
  s: { min: 1, max: 3 },
  d: { min: 1, max: 4 },
} as const;

/** Length of the 1D input row of the stack view. */
export const STACK_INPUT = 25;

export interface ConvConfig {
  n: number;
  k: number;
  p: number;
  s: number;
  d: number;
}

/** ok: all pixels are used (leftover cells, if any, are padding); lost: real pixels fall beyond the last window; empty: no window fits. */
export type SizeStatus = 'ok' | 'lost' | 'empty';

export interface ConvSize {
  /** Effective kernel size d(k-1)+1: the span of the k taps. */
  kEff: number;
  /** Input size with the padding ring: n + 2p. */
  padded: number;
  /** n + 2p - d(k-1) - 1: how far the window can still move to the right. May be negative. */
  numerator: number;
  /** floor(numerator / s) + 1 as the formula gives it; <= 0 when the kernel does not fit. */
  raw: number;
  /** Number of output rows (and columns): max(0, raw). */
  size: number;
  /** Cells of the padded input (per axis) after the last window, which the floor drops: numerator mod s. */
  leftover: number;
  /** Of those, the ones that are real pixels, not padding: max(0, leftover - p). */
  lostReal: number;
  status: SizeStatus;
}

/** floor(a / b) for b > 0 and any integer a (Math.floor handles negatives correctly). */
const floorDiv = (a: number, b: number): number => Math.floor(a / b);

/** Output size of one convolution along one axis: floor((n + 2p - d(k-1) - 1) / s) + 1. */
export function convSize({ n, k, p, s, d }: ConvConfig): ConvSize {
  const kEff = d * (k - 1) + 1;
  const padded = n + 2 * p;
  const numerator = padded - kEff;
  const raw = floorDiv(numerator, s) + 1;
  const size = Math.max(0, raw);
  const leftover = numerator >= 0 ? numerator % s : 0;
  const lostReal = Math.max(0, leftover - p);
  const status: SizeStatus = size === 0 ? 'empty' : lostReal > 0 ? 'lost' : 'ok';
  return { kEff, padded, numerator, raw, size, leftover, lostReal, status };
}

/** Index in [0, size*size) -> (row, col) of the output cell, row-major. */
export function outputCell(size: number, index: number): [row: number, col: number] {
  if (size <= 0) return [0, 0];
  const i = Math.min(Math.max(0, Math.floor(index)), size * size - 1);
  return [Math.floor(i / size), i % size];
}

/** Padded-grid coordinates of the k x k taps of the window that produces output cell (row, col). */
export function footprint(c: ConvConfig, row: number, col: number): Array<[row: number, col: number]> {
  const taps: Array<[number, number]> = [];
  for (let u = 0; u < c.k; u++) {
    for (let v = 0; v < c.k; v++) taps.push([row * c.s + c.d * u, col * c.s + c.d * v]);
  }
  return taps;
}

/** True for a padded-grid coordinate that falls on the zero ring. */
export function isPadding(c: ConvConfig, r: number, col: number): boolean {
  const inside = (x: number) => x >= c.p && x < c.p + c.n;
  return !(inside(r) && inside(col));
}

/** True for a padded-grid cell beyond the extent of the last window (last `leftover` rows or columns). */
export function isLeftover(c: ConvConfig, r: number, col: number): boolean {
  const { padded, leftover, size } = convSize(c);
  if (size === 0 || leftover === 0) return false;
  return r >= padded - leftover || col >= padded - leftover;
}

/**
 * Brute-force count of how many windows contain each real pixel of a 1D row (stride s, dilation d, padding p).
 * Used to show that padding evens out how often border pixels are seen.
 */
export function coverage1d(c: ConvConfig): number[] {
  const { size } = convSize(c);
  const counts = new Array<number>(c.n).fill(0);
  for (let o = 0; o < size; o++) {
    for (let u = 0; u < c.k; u++) {
      const x = o * c.s + c.d * u - c.p;
      if (x >= 0 && x < c.n) counts[x] += 1;
    }
  }
  return counts;
}

// ---- Layout (pixels) --------------------------------------------------------------------------------

export const MAX_CELL = 32;
export const GRID_GAP = 16;
/** Side-by-side grids are used only when each cell can still be at least this wide. */
export const MIN_SIDE_CELL = 16;

export interface GridLayout {
  /** Side of one square cell, in px. */
  cell: number;
  /** True when the input and output grids sit next to each other. */
  sideBySide: boolean;
}

/** Cell size for a measured container width, so that the grids never overflow it. */
export function gridLayout(width: number, padded: number, out: number): GridLayout {
  const w = Math.max(1, Math.floor(width));
  const p = Math.max(1, padded);
  if (out > 0) {
    const side = Math.floor((w - GRID_GAP) / (p + out));
    if (side >= MIN_SIDE_CELL) return { cell: Math.min(MAX_CELL, side), sideBySide: true };
  }
  return { cell: Math.max(1, Math.min(MAX_CELL, Math.floor(w / p))), sideBySide: false };
}

/** Cell size of the 1D rows of the stack view. */
export function rowCell(width: number, n: number): number {
  return Math.max(3, Math.min(24, Math.floor(Math.max(1, width) / Math.max(1, n))));
}

// ---- Stack of convolutions ------------------------------------------------------------------------

export interface Layer {
  k: number;
  s: number;
  d: number;
}

/** Padding of the "same" convolutions used in the stack view: d(k-1)/2 (k odd). */
export const samePadding = (l: Layer): number => (l.d * (l.k - 1)) / 2;

/** Row lengths [n_0, ..., n_L] with "same" padding: n_l = floor((n_{l-1} - 1)/s_l) + 1 = ceil(n_{l-1}/s_l). */
export function stackSizes(n: number, layers: readonly Layer[]): number[] {
  const sizes = [n];
  for (const l of layers) {
    const prev = sizes[sizes.length - 1];
    sizes.push(convSize({ n: prev, k: l.k, p: samePadding(l), s: l.s, d: l.d }).size);
  }
  return sizes;
}

export interface FieldInfo {
  /** r[l]: receptive field (span, in input pixels) of one unit of layer l. r[0] = 1. */
  r: number[];
  /** j[l]: jump, the distance in input pixels between neighbouring units of layer l. j[0] = 1. */
  j: number[];
}

/** r_l = r_{l-1} + (k_l - 1) d_l j_{l-1}, j_l = j_{l-1} s_l. */
export function receptiveField(layers: readonly Layer[]): FieldInfo {
  const r = [1];
  const j = [1];
  for (const l of layers) {
    const jPrev = j[j.length - 1];
    r.push(r[r.length - 1] + (l.k - 1) * l.d * jPrev);
    j.push(jPrev * l.s);
  }
  return { r, j };
}

export interface FieldCells {
  /** sets[l]: sorted indices of the cells of layer l that influence the picked output cell. sets[L] = [pick]. */
  sets: number[][];
  /** Some window tap fell outside the row (it was zero padding): the field is cut by the border. */
  clipped: boolean;
  /** Distinct input cells in the field. */
  seen: number;
  /** Cells strictly between the first and the last seen input cell that are never seen. */
  holes: number;
}

/** Walks back from output cell `pick` of the last layer to the input, keeping the cells that can influence it. */
export function fieldCells(n: number, layers: readonly Layer[], pick: number): FieldCells {
  const sizes = stackSizes(n, layers);
  const L = layers.length;
  const sets: number[][] = new Array<number[]>(L + 1);
  sets[L] = [Math.min(Math.max(0, Math.floor(pick)), sizes[L] - 1)];
  let clipped = false;
  for (let l = L; l >= 1; l--) {
    const layer = layers[l - 1];
    const pad = samePadding(layer);
    const found = new Set<number>();
    for (const i of sets[l]) {
      for (let u = 0; u < layer.k; u++) {
        const x = i * layer.s - pad + layer.d * u;
        if (x >= 0 && x < sizes[l - 1]) found.add(x);
        else clipped = true;
      }
    }
    sets[l - 1] = [...found].sort((a, b) => a - b);
  }
  const input = sets[0];
  const seen = input.length;
  const holes = seen === 0 ? 0 : input[seen - 1] - input[0] + 1 - seen;
  return { sets, clipped, seen, holes };
}

/** The cell picked when the learner has not clicked yet: the middle of the last row. */
export function middleCell(n: number, layers: readonly Layer[]): number {
  const sizes = stackSizes(n, layers);
  return Math.floor(sizes[sizes.length - 1] / 2);
}

export function clampLayer(l: Layer): Layer {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));
  let k = clamp(l.k, STACK_LIMITS.k.min, STACK_LIMITS.k.max);
  if (k % 2 === 0) k -= 1;
  return { k, s: clamp(l.s, STACK_LIMITS.s.min, STACK_LIMITS.s.max), d: clamp(l.d, STACK_LIMITS.d.min, STACK_LIMITS.d.max) };
}
