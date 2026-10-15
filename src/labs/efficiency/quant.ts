/**
 * Quantization part of the lab: symmetric absmax quantization of a seeded weight vector, per tensor or per group.
 * Integer range for b bits: −(2^(b−1) − 1) … 2^(b−1) − 1 (the value −2^(b−1) stays unused so that the range is symmetric).
 */
import { gaussian, mulberry32 } from './rng';

export const WEIGHT_COUNT = 256;
export const WEIGHT_STD = 0.02;
export const WEIGHT_SEED = 11;
/** Positions and values of the outlier weights (30 to 55 times the standard deviation). */
export const OUTLIERS: readonly { index: number; value: number }[] = [
  { index: 37, value: 0.9 },
  { index: 130, value: -1.1 },
  { index: 201, value: 0.7 },
];

export function makeWeights(outliers: boolean): number[] {
  const random = mulberry32(WEIGHT_SEED);
  const w = Array.from({ length: WEIGHT_COUNT }, () => Math.round(WEIGHT_STD * gaussian(random) * 1e6) / 1e6);
  if (outliers) for (const o of OUTLIERS) w[o.index] = o.value;
  return w;
}

export const qmaxOf = (bits: number): number => 2 ** (bits - 1) - 1;

const absmax = (xs: readonly number[]): number => xs.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

/** Symmetric absmax quantization of one block: scale = max|x| / qmax, q = clip(round(x / scale)). */
export function absmaxQuantize(values: readonly number[], bits: number): { ints: number[]; scale: number } {
  const qmax = qmaxOf(bits);
  const m = absmax(values);
  const scale = m > 0 ? m / qmax : 1;
  const ints = values.map((x) => Math.max(-qmax, Math.min(qmax, Math.round(x / scale))));
  return { ints, scale };
}

export const dequantize = (ints: readonly number[], scale: number): number[] => ints.map((q) => q * scale);

export interface QuantResult {
  bits: number;
  /** null = one scale for the whole tensor. */
  groupSize: number | null;
  ints: number[];
  scales: number[];
  dequantized: number[];
  /** Index of the scale used by each weight. */
  groupOf: number[];
}

export function quantize(values: readonly number[], bits: number, groupSize: number | null): QuantResult {
  const size = groupSize === null ? values.length : Math.max(1, Math.min(groupSize, values.length));
  const ints: number[] = [];
  const scales: number[] = [];
  const dequantized: number[] = [];
  const groupOf: number[] = [];
  for (let start = 0; start < values.length; start += size) {
    const block = values.slice(start, start + size);
    const q = absmaxQuantize(block, bits);
    ints.push(...q.ints);
    dequantized.push(...dequantize(q.ints, q.scale));
    for (let i = 0; i < block.length; i++) groupOf.push(scales.length);
    scales.push(q.scale);
  }
  return { bits, groupSize, ints, scales, dequantized, groupOf };
}

export interface QuantStats {
  mse: number;
  maxError: number;
  /**
   * RMS error on the ordinary weights (the outlier positions are left out) divided by their RMS value: how much the
   * quantization damages the weights that are not outliers.
   */
  bulkRelativeRmse: number;
  /** Fraction of the weights that became exactly 0. */
  zeroFraction: number;
}

const OUTLIER_INDEX = new Set(OUTLIERS.map((o) => o.index));

export function quantStats(values: readonly number[], result: QuantResult, skip: ReadonlySet<number> = OUTLIER_INDEX): QuantStats {
  const n = values.length;
  let se = 0;
  let maxError = 0;
  let bulkError = 0;
  let bulkEnergy = 0;
  let zeros = 0;
  for (let i = 0; i < n; i++) {
    const e = values[i] - result.dequantized[i];
    se += e * e;
    maxError = Math.max(maxError, Math.abs(e));
    if (!skip.has(i)) {
      bulkError += e * e;
      bulkEnergy += values[i] * values[i];
    }
    if (result.ints[i] === 0) zeros += 1;
  }
  return { mse: se / n, maxError, bulkRelativeRmse: Math.sqrt(bulkError / (bulkEnergy || 1)), zeroFraction: zeros / n };
}

export type QuantRegime = 'good' | 'degraded' | 'broken';
/** Bulk relative RMS error below 5% is "good", from 50% on it is "broken". */
export function quantRegime(relativeRmse: number): QuantRegime {
  return relativeRmse < 0.05 ? 'good' : relativeRmse < 0.5 ? 'degraded' : 'broken';
}
