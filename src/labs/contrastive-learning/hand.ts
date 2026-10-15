/**
 * The "by hand" scenario: N = 6 items on the unit circle. Item i has an anchor at angle a_i and a positive (its
 * augmented view) at angle b_i; the other items' positives are its negatives. The N×N matrix is s_ij = a_i · b_j.
 */
import { hardestNegative, infoNceRow, negativeShares, simMatrix, unit, type InfoNceRow } from './math';

export const HAND = {
  n: 6,
  /** Angles (degrees) of the anchors. */
  anchors: [20, 55, 140, 200, 262, 318],
  /** Angles (degrees) of the positives: each anchor moved by a small "augmentation" angle. */
  positives: [28, 45, 152, 194, 277, 309],
} as const;

export const HAND_TAU_RANGE = { min: 0.05, max: 1 } as const;

export interface HandParams {
  tau: number;
  /** Selected anchor (0-based). */
  row: number;
  anchors: number[];
  positives: number[];
}

export const defaultHand: HandParams = {
  tau: 0.5,
  row: 0,
  anchors: [...HAND.anchors],
  positives: [...HAND.positives],
};

/** Angle in [0, 360), rounded to whole degrees (for the sliders). */
export const wrapDeg = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360;

export interface HandAnalysis {
  sims: number[][];
  /** Row of the selected anchor. */
  rowSims: number[];
  info: InfoNceRow;
  hardest: number;
  shares: number[];
  /** Mean InfoNCE over all the rows of the batch. */
  batchLoss: number;
}

export function analyseHand(p: HandParams): HandAnalysis {
  const sims = simMatrix(p.anchors.map(unit), p.positives.map(unit));
  const rowSims = sims[p.row];
  const info = infoNceRow(rowSims, p.row, p.tau);
  const hardest = hardestNegative(info.probs, p.row);
  const shares = negativeShares(info.probs, p.row);
  const batchLoss = sims.reduce((acc, r, i) => acc + infoNceRow(r, i, p.tau).loss, 0) / sims.length;
  return { sims, rowSims, info, hardest, shares, batchLoss };
}
