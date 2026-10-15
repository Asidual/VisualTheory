import { formatNumber } from '../../components/lab-kit/format';
import { forward, type Activations, type Network } from '../mnist-live/model';
import type { Sample } from '../mnist-live/scene';
import {
  PIXELS,
  absRankCorrelation,
  gradCam,
  occlusionMap,
  randomizeNetwork,
  rankCorrelation,
  saliencyMaps,
  ranking,
  type AscentStart,
  type GradCam,
  type MapKind,
  type Method,
} from './model';

export type { Sample };

/** Steps of the gradient ascent of the class-model view, and its step size (see model.ascent). */
export const ASCENT_STEPS = 60;
export const ASCENT_ETA = 0.02;

export type Compare = 'abs' | 'signed';

/** Everything a guided prompt can set. */
export interface CnnParams {
  /** Id of the test digit (d0..d9, a1..a6) shown at the start. */
  sample: string;
  method: Method;
  /** Class whose score is explained; null = the predicted class. */
  cls: number | null;
  /** Side of the occlusion patch, in pixels (even). */
  patch: number;
  /** L2 penalty λ of the gradient ascent. */
  lambda: number;
  /** Largest random shift of the gradient ascent, in pixels. */
  jitter: number;
  start: AscentStart;
  /** Step of the gradient ascent shown (0 = the starting image, nothing computed yet). */
  step: number;
  /** Layers re-initialized with random weights, counted from the output (0 none, 3 all). */
  randomize: number;
  /** Seed of every random process (ascent jitter and noise, randomized weights). */
  seed: number;
  /** Compare the maps of the sanity check with their absolute values or with their signs. */
  compare: Compare;
}

export const DEFAULTS = {
  patch: 6,
  lambda: 0.1,
  jitter: 2,
  start: 'blank' as AscentStart,
  step: 0,
  randomize: 0,
  seed: 1,
  compare: 'abs' as Compare,
};

export function makeParams(base: Pick<CnnParams, 'sample' | 'method'> & Partial<CnnParams>): CnnParams {
  return { cls: null, ...DEFAULTS, ...base };
}

export const findSample = (samples: readonly Sample[], id: string): Sample | null => samples.find((s) => s.id === id) ?? null;

/** The 28 x 28 picture of a test digit, values in [0, 1], exactly as stored in samples.json. */
export const sampleImage = (sample: Sample): Float64Array => Float64Array.from(sample.pixels, (v) => v / 255);

/** The class explained: the chosen one, or the predicted one. */
export function classOf(act: Activations, params: Pick<CnnParams, 'cls'>): number {
  return params.cls ?? ranking(act.probabilities)[0];
}

export const MAP_KINDS: readonly MapKind[] = ['saliency', 'gradxinput', 'occlusion', 'gradcam'];

export interface Maps {
  saliency: Float64Array;
  gradxinput: Float64Array;
  gradcam: GradCam;
  /** Null when it was not asked for (it costs 196 forward passes). */
  occlusion: { map: Float64Array; base: number } | null;
}

export function computeMaps(network: Network, image: ArrayLike<number>, c: number, patch: number, withOcclusion: boolean): Maps {
  const { saliency, gradxinput } = saliencyMaps(network, image, c);
  return {
    saliency,
    gradxinput,
    gradcam: gradCam(network, forward(network, image), c),
    occlusion: withOcclusion ? occlusionMap(network, image, c, patch) : null,
  };
}

export function mapOf(maps: Maps, kind: MapKind): Float64Array | null {
  switch (kind) {
    case 'saliency':
      return maps.saliency;
    case 'gradxinput':
      return maps.gradxinput;
    case 'occlusion':
      return maps.occlusion?.map ?? null;
    case 'gradcam':
      return maps.gradcam.big;
  }
}

export interface Sanity {
  network: Network;
  act: Activations;
  maps: Maps;
  /** Rank correlation between the map of the trained network and the one of the randomized network; NaN when undefined. */
  rho: Record<MapKind, number>;
}

/** The maps of the same image and class on a network whose last `level` layers are random, and how much they changed. */
export function computeSanity(network: Network, image: ArrayLike<number>, c: number, params: Pick<CnnParams, 'randomize' | 'seed' | 'patch' | 'compare'>, trained: Maps): Sanity {
  const random = randomizeNetwork(network, params.randomize, params.seed);
  const maps = computeMaps(random, image, c, params.patch, true);
  const correlate = params.compare === 'abs' ? absRankCorrelation : rankCorrelation;
  const rho = {} as Record<MapKind, number>;
  for (const kind of MAP_KINDS) {
    const a = mapOf(trained, kind);
    const b = mapOf(maps, kind);
    rho[kind] = a && b ? correlate(a, b) : NaN;
  }
  return { network: random, act: forward(random, image), maps, rho };
}

/** Pixels above this level count as ink (for outlines and for the share of a map that lies on the digit). */
export const INK = 0.25;

export function inkMask(image: ArrayLike<number>): Uint8Array {
  return Uint8Array.from({ length: PIXELS }, (_, i) => (image[i] > INK ? 1 : 0));
}

/** Cosine similarity of two images; 0 when one of them is blank. */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

/** Advance (px) of one character of the cell numbers of the kit Heatmap (10.5px monospace, `.lk-heat-value`). */
const HEAT_CHAR = 6.4;

/**
 * Whether the numbers of a `cols`-wide kit Heatmap drawn in a box `width` px wide fit in their cells. The kit prints
 * the numbers whenever a cell is 30px wide, whatever their length (`−0.0029`, `7.3e-4`), so on a phone neighbouring
 * numbers overlap. Same cell size as the kit: no row labels, clamp at 56px.
 */
export function cellValuesFit(values: ArrayLike<number>, cols: number, width: number, digits = 2): boolean {
  const cell = Math.max(8, Math.min(56, (width - 6) / Math.max(cols, 1)));
  let longest = 0;
  for (let i = 0; i < values.length; i++) longest = Math.max(longest, formatNumber(values[i], digits).length);
  return cell >= longest * HEAT_CHAR + 4;
}
