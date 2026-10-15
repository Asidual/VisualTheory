import { interpolateViridis } from 'd3';
import {
  LatentJob,
  PCS,
  centred3,
  makeClusters,
  makeCloud,
  makeRoll,
  type Dataset,
  type JobOptions,
  type Vec3,
} from './model';
import type { Axis3 } from './Cloud3D';
import type { LsParams } from './scenarios';

/** Colour of a point that is placed along a structure: the viridis scale, kept away from its two extremes. */
export function hueColors(hue: Float64Array): string[] {
  return Array.from(hue, (h) => interpolateViridis(0.02 + 0.96 * h));
}

/** Colour of a class: viridis samples spaced so that consecutive classes do not get similar colours. */
export function classColor(index: number, classes: number): string {
  const stride = classes % 3 === 0 ? 1 : 3;
  const step = (index * stride) % classes;
  return interpolateViridis(0.04 + (0.9 * step) / Math.max(1, classes - 1));
}

export function pointColors(data: Dataset): string[] {
  if (data.hue) return hueColors(data.hue);
  const labels = data.labels as Int32Array;
  const palette = Array.from({ length: data.classes }, (_, c) => classColor(c, data.classes));
  return Array.from(labels, (c) => palette[c]);
}

/** Opacity multiplier of each point when one class is highlighted (all 1 otherwise). */
export function fadeFor(data: Dataset | null, highlight: number | null): number[] {
  if (!data) return [];
  const labels = data.labels;
  return Array.from({ length: data.n }, (_, i) => (highlight === null || !labels || labels[i] === highlight ? 1 : 0.15));
}

/** The data set selected by the parameters (the digits come from the loader). Null while the digits are loading. */
export function buildDataset(params: Pick<LsParams, 'dataset' | 'thin' | 'noise'>, digits: Dataset | null): Dataset | null {
  switch (params.dataset) {
    case 'cloud':
      return makeCloud(params.thin);
    case 'roll':
      return makeRoll(params.noise);
    case 'clusters':
      return makeClusters();
    default:
      return digits;
  }
}

/** The value of the parameter that, for each data set, requires a new data set when it changes. */
export function datasetKey(params: Pick<LsParams, 'dataset' | 'thin' | 'noise'>): number {
  return params.dataset === 'cloud' ? params.thin : params.dataset === 'roll' ? params.noise : 0;
}

/** A job for a data set; the PCA part runs at once for 3D data (it takes a few milliseconds) so that the first render already has the variances. */
export function makeJob(data: Dataset, perplexity: number, options: Partial<JobOptions> = {}): LatentJob {
  const job = new LatentJob(data, { perplexity, ...options });
  if (data.d <= 3) job.runPca();
  return job;
}

/** Points shown in the 3D chart: the data itself for 3D data sets, the first three principal components for the digits. */
export function cloudPoints(data: Dataset, job: LatentJob | null): Float64Array | null {
  if (data.d === 3) return centred3(data.x, data.n);
  return job?.pca ? job.pca.scores : null;
}

const UNIT: readonly Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** The principal axes drawn in the 3D chart (two standard deviations long on each side of the centre). */
export function principalAxes(data: Dataset, job: LatentJob | null): Axis3[] {
  const pca = job?.pca;
  if (!pca) return [];
  return Array.from({ length: PCS }, (_, k) => {
    const dir: Vec3 = data.d === 3 ? [pca.axes[k * 3], pca.axes[k * 3 + 1], pca.axes[k * 3 + 2]] : UNIT[k];
    return { dir, length: 2 * Math.sqrt(Math.max(0, pca.variances[k])), label: `PC${k + 1}`, className: `ls-axis-${k + 1}` };
  });
}

export const percent = (fraction: number, digits = 1): string => (100 * fraction).toFixed(digits);
