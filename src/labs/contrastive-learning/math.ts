/**
 * Pure maths of the contrastive lab: softmax with a temperature, the InfoNCE loss of one row of similarities, the
 * N×N matrix of a batch, the symmetric CLIP loss, alignment and uniformity (Wang & Isola, 2020).
 * Everything works with the log-sum-exp trick, so that a small temperature never overflows.
 */

export type Vec2 = readonly [number, number];

/** Unit vector at `deg` degrees from the positive x axis. */
export function unit(deg: number): [number, number] {
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), Math.sin(r)];
}

export const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];

/** ln Σ exp(v_k), computed as m + ln Σ exp(v_k − m). */
export function logSumExp(values: readonly number[]): number {
  const m = Math.max(...values);
  if (!Number.isFinite(m)) return m;
  let sum = 0;
  for (const v of values) sum += Math.exp(v - m);
  return m + Math.log(sum);
}

/** softmax(s / τ), stable. */
export function softmax(sims: readonly number[], tau: number): number[] {
  const scaled = sims.map((s) => s / tau);
  const lse = logSumExp(scaled);
  return scaled.map((v) => Math.exp(v - lse));
}

export interface InfoNceRow {
  /** Softmax of the row at temperature τ. */
  probs: number[];
  /** ℓ = −ln p_pos. */
  loss: number;
  /** ∂ℓ/∂s_j = (p_j − 1[j = pos]) / τ. */
  grad: number[];
}

/** InfoNCE of one anchor: its row of similarities `sims`, the index of the positive, the temperature. */
export function infoNceRow(sims: readonly number[], pos: number, tau: number): InfoNceRow {
  const scaled = sims.map((s) => s / tau);
  const lse = logSumExp(scaled);
  const probs = scaled.map((v) => Math.exp(v - lse));
  return { probs, loss: lse - scaled[pos], grad: probs.map((p, j) => (p - (j === pos ? 1 : 0)) / tau) };
}

/** Index of the negative with the largest probability (the hardest one). */
export function hardestNegative(probs: readonly number[], pos: number): number {
  let best = -1;
  probs.forEach((p, j) => {
    if (j !== pos && (best === -1 || p > probs[best])) best = j;
  });
  return best;
}

/** Shares of the total push taken by each negative: p_j / Σ_{k≠pos} p_k (0 for the positive). */
export function negativeShares(probs: readonly number[], pos: number): number[] {
  const total = probs.reduce((acc, p, j) => (j === pos ? acc : acc + p), 0);
  return probs.map((p, j) => (j === pos || total === 0 ? 0 : p / total));
}

/** N×N matrix s_ij = a_i · b_j between two lists of unit vectors. */
export function simMatrix(rows: readonly Vec2[], cols: readonly Vec2[]): number[][] {
  return rows.map((a) => cols.map((b) => dot(a, b)));
}

/** Symmetric CLIP loss of a similarity matrix (rows = images, columns = texts): loss per row, per column and their mean. */
export function clipLoss(sims: readonly (readonly number[])[], tau: number) {
  const n = sims.length;
  let rows = 0;
  let cols = 0;
  for (let i = 0; i < n; i++) {
    rows += infoNceRow(sims[i], i, tau).loss;
    cols += infoNceRow(
      sims.map((r) => r[i]),
      i,
      tau,
    ).loss;
  }
  rows /= n;
  cols /= n;
  return { rows, cols, loss: (rows + cols) / 2 };
}

/** Value of the uniformity loss for points spread evenly on the circle: −4 + ln I₀(4) with t = 2 (Wang & Isola, 2020). */
export const UNIFORM_CIRCLE = -1.5750;

/** Alignment: mean squared distance between the two views of each item (α = 2). */
export function alignment(a: readonly Vec2[], b: readonly Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i][0] - b[i][0]) ** 2 + (a[i][1] - b[i][1]) ** 2;
  return sum / a.length;
}

/** Uniformity: ln of the mean of exp(−t‖z − z′‖²) over all pairs of different points (t = 2). */
export function uniformity(z: readonly Vec2[], t = 2): number {
  const terms: number[] = [];
  for (let i = 0; i < z.length; i++) {
    for (let j = i + 1; j < z.length; j++) terms.push(-t * ((z[i][0] - z[j][0]) ** 2 + (z[i][1] - z[j][1]) ** 2));
  }
  return logSumExp(terms) - Math.log(terms.length);
}

/** Leave-one-out k-nearest-neighbour accuracy of 2D points with their hidden labels (majority vote, ties to the nearest). */
export function knnAccuracy(z: readonly Vec2[], labels: readonly number[], k = 5): number {
  const n = z.length;
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const order: { d: number; j: number }[] = [];
    for (let j = 0; j < n; j++) {
      if (j !== i) order.push({ d: (z[i][0] - z[j][0]) ** 2 + (z[i][1] - z[j][1]) ** 2, j });
    }
    order.sort((p, q) => p.d - q.d || p.j - q.j);
    const votes = new Map<number, number>();
    for (const { j } of order.slice(0, k)) votes.set(labels[j], (votes.get(labels[j]) ?? 0) + 1);
    let best = labels[order[0].j];
    let bestVotes = votes.get(best) ?? 0;
    for (const [label, v] of votes) {
      if (v > bestVotes) {
        best = label;
        bestVotes = v;
      }
    }
    if (best === labels[i]) hits++;
  }
  return hits / n;
}
