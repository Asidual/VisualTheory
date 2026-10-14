/**
 * Maths of the positional-encoding lab: sinusoidal vectors, attention over a shuffled toy sentence, and RoPE.
 * Everything is pure and deterministic so scenarios.test.ts can check every claim a guided prompt makes.
 *
 * Notation (lesson 7.3): positions are numbered from 0 and written m, n; a pair of dimensions has index k;
 * omega_k = B^(-2k/d) is the frequency of pair k and B is the base (10000 in the papers).
 */

export type Matrix = number[][];
export type Vec2 = readonly [number, number];

// ---- Sinusoidal encoding -------------------------------------------------------------------------------------------

/** Positions drawn in the heat map and on the wave charts (0 ... POSITIONS - 1). */
export const POSITIONS = 64;
/** Vector sizes d offered by the slider (always even: dimensions come in sine/cosine pairs). */
export const D_CHOICES = [4, 8, 16, 32, 64] as const;
/** Bases B offered by the slider; the papers use 10000. */
export const BASE_CHOICES = [10, 100, 1000, 10000, 100000] as const;

export const pairCount = (d: number): number => Math.floor(d / 2);

/** omega_k = B^(-2k/d): radians per position of pair k. Pair 0 always turns at 1 radian per position. */
export function frequency(k: number, d: number, base: number): number {
  return Math.pow(base, (-2 * k) / d);
}

/** Positions per full turn of pair k, 2*pi/omega_k. */
export function period(k: number, d: number, base: number): number {
  return (2 * Math.PI) / frequency(k, d, base);
}

/** The sine/cosine pair of pair k at position m, read as a clock hand: x = sin(m*omega), y = cos(m*omega). */
export function pairAt(m: number, k: number, d: number, base: number): Vec2 {
  const angle = m * frequency(k, d, base);
  return [Math.sin(angle), Math.cos(angle)];
}

/** Position vector p_m in R^d: (sin(m w_0), cos(m w_0), sin(m w_1), cos(m w_1), ...). */
export function positionVector(m: number, d: number, base: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < pairCount(d); k++) {
    const [s, c] = pairAt(m, k, d, base);
    out.push(s, c);
  }
  return out;
}

/** Rows p_0 ... p_(count-1). */
export function positionMatrix(count: number, d: number, base: number): Matrix {
  return Array.from({ length: count }, (_, m) => positionVector(m, d, base));
}

export const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, x, i) => sum + x * b[i], 0);
export const norm = (a: readonly number[]): number => Math.sqrt(dot(a, a));

/** Closed form of p_m . p_n: sum over the pairs of cos((m - n) w_k). It only depends on the offset m - n. */
export function dotAtOffset(delta: number, d: number, base: number): number {
  let sum = 0;
  for (let k = 0; k < pairCount(d); k++) sum += Math.cos(delta * frequency(k, d, base));
  return sum;
}

/** Same number computed explicitly from the two vectors (used to show that the closed form is right). */
export function dotOfPositions(m: number, n: number, d: number, base: number): number {
  return dot(positionVector(m, d, base), positionVector(n, d, base));
}

/** The 2x2 matrix that turns the pair of position m into the pair of position m + delta (it does not depend on m). */
export function shiftMatrix(delta: number, k: number, d: number, base: number): [Vec2, Vec2] {
  const angle = delta * frequency(k, d, base);
  return [
    [Math.cos(angle), Math.sin(angle)],
    [-Math.sin(angle), Math.cos(angle)],
  ];
}

/** Value used for a heat-map cell, in [-1, 1]. */
export const cellValue = (m: number, j: number, d: number, base: number): number => {
  const k = Math.floor(j / 2);
  const [s, c] = pairAt(m, k, d, base);
  return j % 2 === 0 ? s : c;
};

// ---- Permutation: attention over a shuffled sentence -----------------------------------------------------------------

export interface Word {
  it: string;
  en: string;
}

/** "il gatto beve il latte": the same sentence as lesson 7.1. The two "il" share the same embedding on purpose. */
export const SENTENCE: readonly Word[] = [
  { it: 'il', en: 'the' },
  { it: 'gatto', en: 'cat' },
  { it: 'beve', en: 'drinks' },
  { it: 'il', en: 'the' },
  { it: 'latte', en: 'milk' },
];

/** Toy embeddings x in R^2 (d = 2, W_Q = W_K = W_V = identity, so the numbers can be checked by hand). */
export const EMBEDDINGS: Matrix = [
  [0.8, 0.4],
  [0.3, 1.2],
  [-0.9, 0.9],
  [0.8, 0.4],
  [1.1, -0.8],
];

export const IDENTITY_ORDER: readonly number[] = [0, 1, 2, 3, 4];

/** Fixed list the "Shuffle" button walks through; every entry is a real shuffle (not the identity). */
export const SHUFFLES: readonly (readonly number[])[] = [
  [4, 3, 2, 1, 0],
  [2, 0, 4, 1, 3],
  [1, 0, 3, 2, 4],
  [3, 1, 2, 0, 4],
  [2, 1, 0, 3, 4],
];

/** Index of the "the" at the start and the "the" in the middle of the sentence. */
export const TWINS = [0, 3] as const;

export function softmax(scores: readonly number[]): number[] {
  const max = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - max));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / total);
}

/** Self-attention with identity projections: A = softmax(X X^T / sqrt(d)), O = A X. One row per slot. */
export function selfAttention(X: Matrix): { weights: Matrix; output: Matrix } {
  const d = X[0].length;
  const weights = X.map((xi) => softmax(X.map((xj) => dot(xi, xj) / Math.sqrt(d))));
  const output = weights.map((row) => X[0].map((_, c) => row.reduce((sum, w, j) => sum + w * X[j][c], 0)));
  return { weights, output };
}

/** True when `order` is a permutation of 0 ... n-1. */
export function isPermutation(order: readonly number[], n = SENTENCE.length): boolean {
  return order.length === n && [...order].sort((a, b) => a - b).every((v, i) => v === i);
}

export interface SentenceRun {
  /** Attention weights between slots (row = query slot). */
  weights: Matrix;
  /** Output of the word with each original index (so a word can be followed through the shuffle). */
  byWord: Matrix;
}

/**
 * Runs attention on the sentence written in `order` (order[r] = which word sits in slot r).
 * With `positions` the vector p_r of the slot is added to the embedding of the word in it (d = 2, base 10000).
 */
export function runSentence(order: readonly number[], positions: boolean): SentenceRun {
  const X = order.map((word, slot) => {
    const x = EMBEDDINGS[word];
    if (!positions) return [...x];
    const p = positionVector(slot, 2, 10000);
    return [x[0] + p[0], x[1] + p[1]];
  });
  const { weights, output } = selfAttention(X);
  const byWord: Matrix = SENTENCE.map(() => [0, 0]);
  order.forEach((word, slot) => {
    byWord[word] = output[slot];
  });
  return { weights, byWord };
}

export interface Comparison {
  run: SentenceRun;
  reference: SentenceRun;
  /** ||o_word(this order) - o_word(original order)|| for each word. */
  deltas: number[];
  maxDelta: number;
  /** Distance between the outputs of the two "the" in this order. */
  twinGap: number;
}

export function compare(order: readonly number[], positions: boolean): Comparison {
  const run = runSentence(order, positions);
  const reference = runSentence(IDENTITY_ORDER, positions);
  const deltas = SENTENCE.map((_, w) => norm(run.byWord[w].map((v, c) => v - reference.byWord[w][c])));
  return {
    run,
    reference,
    deltas,
    maxDelta: Math.max(...deltas),
    twinGap: norm(run.byWord[TWINS[0]].map((v, c) => v - run.byWord[TWINS[1]][c])),
  };
}

// ---- RoPE ---------------------------------------------------------------------------------------------------------------

/** Head size of the toy query/key of the RoPE view: four 2D pairs. */
export const ROPE_D = 8;
/** Base used in the lab. The papers use 10000; 100 makes the slow pairs turn visibly within 31 positions. */
export const ROPE_BASE = 100;
/** Largest position of the RoPE sliders. */
export const ROPE_MAX = 31;

/** omega_k = 100^(-2k/8) = 1, 0.316, 0.1, 0.0316. */
export const ROPE_OMEGA: readonly number[] = Array.from({ length: ROPE_D / 2 }, (_, k) => frequency(k, ROPE_D, ROPE_BASE));

/** The same q and k at every position: only the rotation changes. */
export const ROPE_Q: readonly Vec2[] = [
  [1.0, 0.5],
  [1.0, 1.0],
  [0.5, 1.5],
  [1.5, 0.5],
];
export const ROPE_K: readonly Vec2[] = [
  [1.0, 0.0],
  [1.0, 0.5],
  [0.5, 1.0],
  [1.0, 0.5],
];

/** Counter-clockwise rotation by `phi` radians. */
export function rotate(v: Vec2, phi: number): Vec2 {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
}

export interface RopePair {
  omega: number;
  q: Vec2;
  k: Vec2;
  /** Rotated by m*omega and n*omega. */
  qRot: Vec2;
  kRot: Vec2;
  /** Dot product of the rotated pair. */
  contribution: number;
}

export function ropePairs(m: number, n: number): RopePair[] {
  return ROPE_OMEGA.map((omega, i) => {
    const qRot = rotate(ROPE_Q[i], m * omega);
    const kRot = rotate(ROPE_K[i], n * omega);
    return { omega, q: ROPE_Q[i], k: ROPE_K[i], qRot, kRot, contribution: dot(qRot, kRot) };
  });
}

/** Score between the query at position m and the key at position n (before the 1/sqrt(d) scaling). */
export function ropeScore(m: number, n: number): number {
  return ropePairs(m, n).reduce((sum, p) => sum + p.contribution, 0);
}

/** The score with no positions at all: q . k. */
export function plainScore(): number {
  return ROPE_Q.reduce((sum, q, i) => sum + dot(q, ROPE_K[i]), 0);
}

/** The score as a function of the offset only: put the query at delta and the key at 0. */
export const ropeScoreAtOffset = (delta: number): number => ropeScore(delta, 0);

/** Same number from the closed form: sum of |q||k| cos(angle(q) - angle(k) + (m - n) omega). */
export function ropeScoreClosedForm(delta: number): number {
  return ROPE_Q.reduce((sum, q, i) => {
    const k = ROPE_K[i];
    const alpha = Math.atan2(q[1], q[0]) - Math.atan2(k[1], k[0]);
    return sum + norm(q) * norm(k) * Math.cos(alpha + delta * ROPE_OMEGA[i]);
  }, 0);
}
