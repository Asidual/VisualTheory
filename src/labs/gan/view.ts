/**
 * Everything the charts draw, computed from a trainer: pure functions of the current state, so they can be tested
 * without a browser. All numbers are finite (non-finite values are replaced by neutral ones).
 */
import {
  GAUSS_1D,
  RING,
  gaussPdf,
  kde1d,
  modeCounts,
  ringCenters,
  type GanTrainer,
  type StepRecord,
} from './model';

/** Visible interval of the 1D charts. */
export const DOMAIN_1D: readonly [number, number] = [-3, 7];
/** Width of the histogram bins (1D). */
export const BIN_WIDTH = 0.25;
/** Resolution of the heat map (cells per side). */
export const HEAT_GRID = 40;
/** Number of generated points that get an arrow. */
export const ARROW_COUNT = 16;
/** Longest arrow, in data units, and the push at which an arrow reaches 76% of it. */
export const ARROW_MAX = 0.9;
export const ARROW_SCALE = 0.15;

const finite = (v: number, fallback = 0) => (Number.isFinite(v) ? v : fallback);

/** Arrow length in data units for a push of size `push`: compressed with tanh so that tiny and huge pushes both show. */
export function arrowLength(push: number): number {
  return ARROW_MAX * Math.tanh(finite(push) / ARROW_SCALE);
}

export interface Arrow {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface DensityView {
  xs: Float64Array;
  /** p_data at xs. */
  real: Float64Array;
  /** Histogram of the generated points: density per bin, bins of width BIN_WIDTH starting at DOMAIN_1D[0]. */
  hist: Float64Array;
  /** Generated points outside the visible interval. */
  outside: number;
  /** D(x). */
  d: Float64Array;
  /** The optimal discriminator for the current generator, p_data / (p_data + p_g) with p_g a kernel estimate; NaN where both densities vanish. */
  dStar: Float64Array;
  arrows: Arrow[];
  yMax: number;
}

export function densityView(trainer: GanTrainer, points = 160): DensityView {
  const [lo, hi] = DOMAIN_1D;
  const xs = Float64Array.from({ length: points }, (_, i) => lo + ((hi - lo) * i) / (points - 1));
  const gen = trainer.generated();
  const n = gen.length;
  const bins = Math.round((hi - lo) / BIN_WIDTH);
  const hist = new Float64Array(bins);
  let outside = 0;
  for (let i = 0; i < n; i++) {
    const b = Math.floor((gen[i] - lo) / BIN_WIDTH);
    if (b >= 0 && b < bins) hist[b] += 1 / (n * BIN_WIDTH);
    else outside += 1;
  }
  const real = Float64Array.from(xs, (x) => gaussPdf(x, GAUSS_1D.mean, GAUSS_1D.std));
  const d = trainer.discriminate(xs, points);

  let mean = 0;
  for (let i = 0; i < n; i++) mean += gen[i];
  mean /= n;
  let variance = 0;
  for (let i = 0; i < n; i++) variance += (gen[i] - mean) ** 2;
  const std = Math.sqrt(variance / n);
  const bandwidth = Math.max(0.08, 1.06 * std * n ** -0.2);
  const pg = kde1d(gen, xs, bandwidth);
  const dStar = Float64Array.from(xs, (_, i) => {
    const total = real[i] + pg[i];
    return total < 1e-4 ? Number.NaN : real[i] / total;
  });

  const m = Math.min(ARROW_COUNT, n);
  const pts = gen.subarray(0, m);
  const push = trainer.push(pts, m);
  const arrows: Arrow[] = [];
  for (let i = 0; i < m; i++) {
    const len = Math.sign(push[i]) * arrowLength(Math.abs(push[i]));
    if (Math.abs(len) > 0.02 && pts[i] >= lo && pts[i] <= hi) arrows.push({ x: pts[i], y: 0, dx: len, dy: 0 });
  }

  let yMax = 0.8;
  for (const v of hist) yMax = Math.max(yMax, v * 1.1);
  return { xs, real, hist, outside, d: Float64Array.from(d, (v) => finite(v, 0.5)), dStar, arrows, yMax: Math.min(yMax, 6) };
}

export interface PlaneView {
  extent: number;
  /** D on a HEAT_GRID × HEAT_GRID grid, row 0 at the top (largest y). */
  heat: Float64Array;
  real: Float64Array;
  gen: Float64Array;
  arrows: Arrow[];
  centers: [number, number][];
  /** Points of each mode among the generated ones (see modeCounts). */
  counts: number[];
}

export const REAL_SHOWN = 160;
export const GEN_SHOWN = 240;

export function planeView(trainer: GanTrainer): PlaneView {
  const extent = trainer.dataset.extent;
  const cells = HEAT_GRID * HEAT_GRID;
  const grid = new Float64Array(2 * cells);
  for (let r = 0; r < HEAT_GRID; r++) {
    for (let c = 0; c < HEAT_GRID; c++) {
      grid[2 * (r * HEAT_GRID + c)] = -extent + ((c + 0.5) / HEAT_GRID) * 2 * extent;
      grid[2 * (r * HEAT_GRID + c) + 1] = extent - ((r + 0.5) / HEAT_GRID) * 2 * extent;
    }
  }
  const heat = Float64Array.from(trainer.discriminate(grid, cells), (v) => finite(v, 0.5));
  const gen = trainer.generated();
  const m = Math.min(ARROW_COUNT + 8, gen.length / 2);
  const pts = gen.subarray(0, 2 * m);
  const push = trainer.push(pts, m);
  const arrows: Arrow[] = [];
  for (let i = 0; i < m; i++) {
    const px = finite(push[2 * i]);
    const py = finite(push[2 * i + 1]);
    const size = Math.hypot(px, py);
    if (size === 0) continue;
    const len = arrowLength(size);
    const x = pts[2 * i];
    const y = pts[2 * i + 1];
    if (len > 0.02 && Math.abs(x) <= extent && Math.abs(y) <= extent) arrows.push({ x, y, dx: (px / size) * len, dy: (py / size) * len });
  }
  return {
    extent,
    heat,
    real: trainer.evalReal.subarray(0, 2 * REAL_SHOWN),
    gen: gen.subarray(0, 2 * Math.min(GEN_SHOWN, gen.length / 2)),
    arrows,
    centers: ringCenters(),
    counts: modeCounts(gen),
  };
}

export interface Series {
  /** Generator step at the end of each bin. */
  steps: number[];
  lossD: number[];
  lossG: number[];
}

/** Averages the loss history in at most `bins` equal bins (so the lines are smooth and the SVG stays small). */
export function binnedLosses(history: readonly StepRecord[], bins = 100): Series {
  const steps: number[] = [];
  const lossD: number[] = [];
  const lossG: number[] = [];
  if (history.length === 0) return { steps, lossD, lossG };
  const size = Math.max(1, Math.ceil(history.length / bins));
  for (let i = 0; i < history.length; i += size) {
    const chunk = history.slice(i, i + size);
    steps.push(chunk[chunk.length - 1].step);
    lossD.push(chunk.reduce((a, r) => a + finite(r.lossD), 0) / chunk.length);
    lossG.push(chunk.reduce((a, r) => a + finite(r.lossG), 0) / chunk.length);
  }
  return { steps, lossD, lossG };
}

/** Value of the game at the optimum, −log 4, and the two losses it corresponds to. */
export const LOSS_D_EQUILIBRIUM = 2 * Math.LN2;
export const LOSS_G_EQUILIBRIUM = Math.LN2;
export { RING };
