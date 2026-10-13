/**
 * Loss-landscape data of the lab (public/data/residual-connections/*.json, written by
 * scripts/precompute/residual-connections.py) and the numbers the lab reads from a slice. Pure, no React.
 */
import type { PrecomputedFile } from '../../components/lab-kit/precomputed';

export type Activation = 'sigmoid' | 'tanh' | 'relu';

/** A slice ℒ(θ* + a d₁ + b d₂), a and b in [−halfRange, halfRange]; `loss[j * gridSize + i]`, i along a, j along b. */
export interface Surface {
  kind: 'plain' | 'residual';
  beta: number;
  finalLoss: number;
  accuracy: number;
  center: number;
  median: number;
  loss: number[];
}

export interface Meta {
  activation: Activation;
  depth: number;
  width: number;
  nData: number;
  steps: number;
  learningRate: number;
  optimizer: string;
  betas: number[];
  gridSize: number;
  halfRange: number;
  dataSeed: number;
  directionSeed: number;
  surfaces: { plain: Surface; residual: Surface[] };
}

export interface Frame {
  epoch: number;
  trainLoss: number;
  residual: number[];
}

export interface Dataset {
  meta: Meta;
  frames: Frame[];
}

/** Loss levels (equal in every plot, so that a contour line means the same loss everywhere). */
export const LEVELS: readonly number[] = [0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 1, 1.5, 2, 3, 4, 6];
/** A point of the slice is "good" when the network still fits the data about as well as this loss. */
export const GOOD_LOSS = 0.3;
/** ln 2: the loss of a network whose output is constant (a random guess between two classes). */
export const CHANCE_LOSS = Math.LN2;

const isNumbers = (v: unknown, length?: number): v is number[] =>
  Array.isArray(v) && (length === undefined || v.length === length) && v.every((e) => typeof e === 'number' && Number.isFinite(e));

const isSurface = (s: unknown, size: number): s is Surface => {
  if (typeof s !== 'object' || s === null) return false;
  const surface = s as Surface;
  return (
    (surface.kind === 'plain' || surface.kind === 'residual') &&
    [surface.beta, surface.finalLoss, surface.accuracy, surface.center, surface.median].every((v) => typeof v === 'number' && Number.isFinite(v)) &&
    isNumbers(surface.loss, size * size)
  );
};

/** Light structural check of a loaded file (strict validation lives in data.schema.ts, used by the tests). */
export function parseDataset(file: PrecomputedFile<unknown> | null): Dataset | null {
  if (!file || !Array.isArray(file.frames) || file.frames.length < 2) return null;
  const meta = file.meta as unknown as Meta | undefined;
  if (!meta || !Number.isInteger(meta.gridSize) || meta.gridSize < 3 || !(meta.halfRange > 0) || !isNumbers(meta.betas) || meta.betas.length < 1) return null;
  if (typeof meta.depth !== 'number' || !['sigmoid', 'tanh', 'relu'].includes(meta.activation)) return null;
  const surfaces = meta.surfaces as Meta['surfaces'] | undefined;
  if (!surfaces || !isSurface(surfaces.plain, meta.gridSize)) return null;
  if (!Array.isArray(surfaces.residual) || surfaces.residual.length !== meta.betas.length) return null;
  if (!surfaces.residual.every((s) => isSurface(s, meta.gridSize))) return null;
  const frames = file.frames as unknown as Frame[];
  for (const frame of frames) {
    if (!Number.isFinite(frame.epoch) || !Number.isFinite(frame.trainLoss) || !isNumbers(frame.residual, meta.betas.length)) return null;
  }
  return { meta, frames };
}

/** The stored residual surface whose β is closest to `beta`, comparing on a log scale (β is a scale factor). */
export function nearestResidual(meta: Meta, beta: number): Surface {
  const target = Math.log(Math.max(beta, 1e-12));
  let best = meta.surfaces.residual[0];
  for (const surface of meta.surfaces.residual) {
    if (Math.abs(Math.log(surface.beta) - target) < Math.abs(Math.log(best.beta) - target)) best = surface;
  }
  return best;
}

/** Index of the frame/curve that belongs to a residual surface. */
export function residualIndex(meta: Meta, surface: Surface): number {
  return Math.max(0, meta.surfaces.residual.indexOf(surface));
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface SliceStats {
  /** ℒ at the trained point (the middle of the slice). */
  center: number;
  /** Median of ℒ over the whole slice: how high the loss typically is around the trained point. */
  median: number;
  /** Fraction (0..1) of the slice where ℒ ≤ GOOD_LOSS. */
  goodShare: number;
  /** Largest ℒ in the slice. */
  max: number;
}

export function sliceStats(loss: readonly number[], size: number): SliceStats {
  const mid = size >> 1;
  return {
    center: loss[mid * size + mid],
    median: median(loss),
    goodShare: loss.filter((v) => v <= GOOD_LOSS).length / loss.length,
    max: loss.reduce((m, v) => Math.max(m, v), -Infinity),
  };
}

/** Band index (0 = below the first level) of a loss value: used for the colour of a contour band. */
export function bandOf(value: number, levels: readonly number[] = LEVELS): number {
  let band = 0;
  while (band < levels.length && value >= levels[band]) band += 1;
  return band;
}
