/**
 * Pure math of the self-attention lab: scaled dot-product attention on small matrices.
 * No React, no DOM. Matrices are arrays of rows: `Q[i]` is the query vector of token i.
 */

export type Vec = readonly number[];
export type Matrix = readonly Vec[];

export interface AttentionOptions {
  /** true: divide the scores by sqrt(d); false: use the raw dot products. */
  scaled: boolean;
}

export interface AttentionRow {
  /** Raw dot products q_i · k_j. */
  raw: number[];
  /** Scores that enter the softmax: raw / sqrt(d) when scaled, raw otherwise. */
  scores: number[];
  /** Softmax of the scores: non-negative, sums to 1. */
  weights: number[];
  /** Weighted sum of the value vectors. */
  output: number[];
}

export type Regime = 'selective' | 'saturated' | 'uniform';

/** A weight vector counts as saturated when one key takes at least this share. */
export const SATURATED_AT = 0.95;
/** A weight vector counts as uniform when its entropy is at least this fraction of the maximum. */
export const UNIFORM_AT = 0.95;

export function dot(a: Vec, b: Vec): number {
  if (a.length !== b.length) throw new Error(`dot: length mismatch (${a.length} vs ${b.length})`);
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

/** Numerically stable softmax: subtracts the maximum before exponentiating. */
export function softmax(xs: Vec): number[] {
  if (xs.length === 0) return [];
  const max = Math.max(...xs);
  const exps = xs.map((x) => Math.exp(x - max));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / total);
}

/** First `d` columns of every row (the lab lets the learner shrink the dimension). */
export function truncate(m: Matrix, d: number): number[][] {
  return m.map((row) => row.slice(0, d));
}

/** Attention of token `i`: scores, softmax weights and the weighted sum of the values. */
export function attentionRow(Q: Matrix, K: Matrix, V: Matrix, i: number, { scaled }: AttentionOptions): AttentionRow {
  if (i < 0 || i >= Q.length) throw new Error(`attentionRow: token index ${i} out of range`);
  if (K.length !== V.length) throw new Error('attentionRow: K and V need the same number of rows');
  const d = Q[i].length;
  const raw = K.map((k) => dot(Q[i], k));
  const divisor = scaled ? Math.sqrt(d) : 1;
  const scores = raw.map((s) => s / divisor);
  const weights = softmax(scores);
  const dv = V[0]?.length ?? 0;
  const output = new Array<number>(dv).fill(0);
  weights.forEach((w, j) => {
    for (let c = 0; c < dv; c++) output[c] += w * V[j][c];
  });
  return { raw, scores, weights, output };
}

/** Whole attention matrix A = softmax(Q K^T / sqrt(d)) (rows sum to 1) and the output A V. */
export function attention(Q: Matrix, K: Matrix, V: Matrix, options: AttentionOptions): { weights: number[][]; output: number[][] } {
  const rows = Q.map((_, i) => attentionRow(Q, K, V, i, options));
  return { weights: rows.map((r) => r.weights), output: rows.map((r) => r.output) };
}

/** Shannon entropy in bits. */
export function entropy(p: Vec): number {
  let h = 0;
  for (const x of p) if (x > 0) h -= x * Math.log2(x);
  return h;
}

/** Entropy divided by its maximum log2(n): 0 for one-hot, 1 for uniform (n = 1 gives 0). */
export function normalizedEntropy(p: Vec): number {
  return p.length > 1 ? entropy(p) / Math.log2(p.length) : 0;
}

/** Population standard deviation. */
export function stdev(xs: Vec): number {
  if (xs.length === 0) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
}

/**
 * Frobenius norm of the softmax Jacobian diag(a) − a a^T: how much the weights react to a change of the scores.
 * It is 0 for a one-hot vector (saturated softmax) and sqrt(n − 1)/n for the uniform one.
 */
export function softmaxJacobianNorm(a: Vec): number {
  let sum = 0;
  for (let j = 0; j < a.length; j++) {
    for (let l = 0; l < a.length; l++) {
      const entry = (j === l ? a[j] : 0) - a[j] * a[l];
      sum += entry * entry;
    }
  }
  return Math.sqrt(sum);
}

export function classifyRegime(weights: Vec): Regime {
  if (Math.max(...weights) >= SATURATED_AT) return 'saturated';
  if (normalizedEntropy(weights) >= UNIFORM_AT) return 'uniform';
  return 'selective';
}

/** Index of the largest value (first one on ties). */
export function argmax(xs: Vec): number {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (xs[i] > xs[best]) best = i;
  return best;
}

// ---- Deterministic pseudo-random numbers (for the hand-seeded dataset) ---------------------------------------------

/** mulberry32: small seeded generator returning floats in [0, 1). */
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

/** Standard normal samples via Box–Muller from a uniform generator. */
export function gaussian(rng: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u === 0) u = rng();
    const v = rng();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
}

export function randomMatrix(rows: number, cols: number, normal: () => number): number[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => normal()));
}
