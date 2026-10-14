/**
 * Multi-head attention for the lab. Everything is plain arithmetic on small arrays, with the shapes of lesson 7.1:
 * X is n x d_model (one row per token), Q = X W_Q, scores s_ij = q_i . k_j / sqrt(d_k), weights alpha_ij (softmax over keys).
 * Heads are column blocks of the big projections (the "reshape view"): head t uses columns t*d_k .. (t+1)*d_k - 1.
 */

export type Matrix = number[][];

export function matMul(a: Matrix, b: Matrix): Matrix {
  const inner = b.length;
  const cols = b[0]?.length ?? 0;
  return a.map((row) => {
    const out = new Array<number>(cols).fill(0);
    for (let k = 0; k < inner; k++) {
      const x = row[k];
      if (x === 0) continue;
      for (let c = 0; c < cols; c++) out[c] += x * b[k][c];
    }
    return out;
  });
}

export function transpose(m: Matrix): Matrix {
  const cols = m[0]?.length ?? 0;
  return Array.from({ length: cols }, (_, c) => m.map((row) => row[c]));
}

/** Columns [from, to) of every row. */
export function sliceColumns(m: Matrix, from: number, to: number): Matrix {
  return m.map((row) => row.slice(from, to));
}

/** Glues matrices with the same number of rows side by side. */
export function concatColumns(parts: Matrix[]): Matrix {
  return parts[0].map((_, i) => parts.flatMap((part) => part[i]));
}

/** Softmax of every row (the maximum is subtracted first, which does not change the result). */
export function softmaxRows(m: Matrix): Matrix {
  return m.map((row) => {
    const top = Math.max(...row);
    const exps = row.map((x) => Math.exp(x - top));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sum);
  });
}

export interface MultiHeadResult {
  h: number;
  dModel: number;
  dK: number;
  dV: number;
  /** Per head: n x d_k, n x d_k, n x d_v. */
  Q: Matrix[];
  K: Matrix[];
  V: Matrix[];
  /** Per head: n x n scores (already divided by sqrt(d_k)) and weights (rows sum to 1). */
  scores: Matrix[];
  weights: Matrix[];
  /** Per head: A V, n x d_v. */
  heads: Matrix[];
  /** n x (h d_v). */
  concat: Matrix;
  /** n x d_model: concat W_O. */
  output: Matrix;
}

/** MultiHead(X) = Concat(head_1, ..., head_h) W_O with head_t = softmax(Q_t K_t^T / sqrt(d_k)) V_t. */
export function multiHeadAttention(X: Matrix, WQ: Matrix, WK: Matrix, WV: Matrix, WO: Matrix, h: number): MultiHeadResult {
  const dModel = WQ[0].length;
  if (!Number.isInteger(h) || h < 1 || dModel % h !== 0) throw new Error(`h = ${h} must divide d_model = ${dModel}`);
  const dK = dModel / h;
  const dV = WV[0].length / h;
  const Qall = matMul(X, WQ);
  const Kall = matMul(X, WK);
  const Vall = matMul(X, WV);
  const Q: Matrix[] = [];
  const K: Matrix[] = [];
  const V: Matrix[] = [];
  const scores: Matrix[] = [];
  const weights: Matrix[] = [];
  const heads: Matrix[] = [];
  for (let t = 0; t < h; t++) {
    const q = sliceColumns(Qall, t * dK, (t + 1) * dK);
    const k = sliceColumns(Kall, t * dK, (t + 1) * dK);
    const v = sliceColumns(Vall, t * dV, (t + 1) * dV);
    const s = matMul(q, transpose(k)).map((row) => row.map((x) => x / Math.sqrt(dK)));
    const a = softmaxRows(s);
    Q.push(q);
    K.push(k);
    V.push(v);
    scores.push(s);
    weights.push(a);
    heads.push(matMul(a, v));
  }
  const concat = concatColumns(heads);
  return { h, dModel, dK, dV, Q, K, V, scores, weights, heads, concat, output: matMul(concat, WO) };
}

/** Index of the largest entry (first one on ties). */
export function argmax(xs: readonly number[]): number {
  let best = 0;
  xs.forEach((x, i) => {
    if (x > xs[best]) best = i;
  });
  return best;
}

/** Indices of the weights of a row that are at least `min`, largest first. */
export function favorites(row: readonly number[], min: number): number[] {
  return row
    .map((w, j) => ({ w, j }))
    .filter(({ w }) => w >= min)
    .sort((a, b) => b.w - a.w || a.j - b.j)
    .map(({ j }) => j);
}

/** Shannon entropy in bits. */
export function entropy(p: readonly number[]): number {
  let total = 0;
  for (const x of p) if (x > 0) total -= x * Math.log2(x);
  return total;
}

/* ---- Tensor shapes and costs --------------------------------------------------------------------------------- */

export interface ShapeSummary {
  n: number;
  dModel: number;
  h: number;
  dK: number;
  dV: number;
  params: { wq: number; wk: number; wv: number; wo: number; biases: number; weightsOnly: number; total: number };
  /** Attention weights stored for one layer: h matrices of n x n. */
  weightsStored: number;
  /** Multiply-adds of Q K^T over all heads: h n^2 d_k = n^2 d_model. */
  scoreMacs: number;
}

/** True when d_model can be split in h equal heads. */
export function isValidSplit(dModel: number, h: number): boolean {
  return Number.isInteger(h) && h >= 1 && dModel % h === 0;
}

/** Shapes and counts of one multi-head attention layer with d_k = d_v = d_model / h. */
export function shapeSummary(n: number, dModel: number, h: number): ShapeSummary {
  if (!isValidSplit(dModel, h)) throw new Error(`h = ${h} must divide d_model = ${dModel}`);
  const dK = dModel / h;
  const dV = dK;
  const wq = dModel * (h * dK);
  const wk = dModel * (h * dK);
  const wv = dModel * (h * dV);
  const wo = h * dV * dModel;
  const biases = h * dK + h * dK + h * dV + dModel;
  const weightsOnly = wq + wk + wv + wo;
  return {
    n,
    dModel,
    h,
    dK,
    dV,
    params: { wq, wk, wv, wo, biases, weightsOnly, total: weightsOnly + biases },
    weightsStored: h * n * n,
    scoreMacs: h * n * n * dK,
  };
}

/** Integer with a narrow no-break space between groups of three digits (1 050 624). */
export function formatInt(value: number): string {
  const digits = String(Math.round(value));
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Weight printed in a heat-map cell: ".83", "1" or "0" (no leading zero, so it fits a 26 px cell). */
export function formatWeight(w: number): string {
  if (w >= 0.995) return '1';
  if (w < 0.005) return '0';
  return `.${String(Math.round(w * 100)).padStart(2, '0')}`;
}
