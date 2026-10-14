/**
 * A tiny decoder-only (GPT-style) pre-LayerNorm Transformer, computed live with seeded random weights.
 *
 * The weights are random: the point is the data flow (what each sublayer reads from and adds to the residual
 * stream), not the meaning of the output. Notation as in lesson 7.1: tokens are rows, `n` tokens, `d` = d_model.
 *
 *   x⁽⁰⁾ = √d · embedding(token) + sinusoidal position   (the √d of Vaswani et al., §3.4, for tied weights)
 *   u⁽ˡ⁾ = x⁽ˡ⁻¹⁾ + MHA(LN(x⁽ˡ⁻¹⁾))       (masked multi-head attention)
 *   x⁽ˡ⁾ = u⁽ˡ⁾ + MLP(LN(u⁽ˡ⁾))           (d → 4d → d, GELU)
 *   output = softmax(LN(x⁽ᴸ⁾) Eᵀ)           (final LayerNorm, tied unembedding)
 */

export const D_MODEL = 8;
export const N_HEADS = 2;
export const D_HEAD = D_MODEL / N_HEADS;
export const D_FF = 4 * D_MODEL;
export const N_BLOCKS = 2;
export const SEED = 20240714;
export const LN_EPS = 1e-5;

/** The vocabulary: ids are language independent; the lab shows the word of the current language. */
export const VOCAB: readonly { it: string; en: string }[] = [
  { it: 'il', en: 'the' },
  { it: 'gatto', en: 'cat' },
  { it: 'cane', en: 'dog' },
  { it: 'beve', en: 'drinks' },
  { it: 'mangia', en: 'eats' },
  { it: 'latte', en: 'milk' },
  { it: 'acqua', en: 'water' },
];
export const VOCAB_SIZE = VOCAB.length;

/** “il gatto beve il latte”, the sentence of lesson 7.1. */
export const DEFAULT_TOKENS: readonly number[] = [0, 1, 3, 0, 5];

// ---- Random numbers --------------------------------------------------------------------------

/** Small deterministic generator (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): () => number {
  return () => {
    const u = Math.max(rand(), 1e-12);
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

// ---- Weights ---------------------------------------------------------------------------------

export type Matrix = number[][];

export interface BlockWeights {
  Wq: Matrix; // d × d (the columns of head h are h·d_k … (h+1)·d_k − 1)
  Wk: Matrix;
  Wv: Matrix;
  Wo: Matrix;
  bq: number[];
  bk: number[];
  bv: number[];
  bo: number[];
  W1: Matrix; // d × 4d
  b1: number[];
  W2: Matrix; // 4d × d
  b2: number[];
  gamma1: number[];
  beta1: number[];
  gamma2: number[];
  beta2: number[];
}

export interface Weights {
  E: Matrix; // vocab × d (also the unembedding: tied weights)
  blocks: BlockWeights[];
  gammaF: number[];
  betaF: number[];
}

function randomMatrix(rows: number, cols: number, std: number, normal: () => number): Matrix {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => std * normal()));
}

function randomVector(length: number, std: number, normal: () => number): number[] {
  return Array.from({ length }, () => std * normal());
}

/** Seeded random weights: std 1/√fan_in (a bit larger for the query and key, so the attention is not flat). */
export function makeWeights(seed = SEED): Weights {
  const normal = gaussian(mulberry32(seed));
  const d = D_MODEL;
  const E = randomMatrix(VOCAB_SIZE, d, 1 / Math.sqrt(d), normal);
  const blocks: BlockWeights[] = [];
  for (let b = 0; b < N_BLOCKS; b++) {
    blocks.push({
      Wq: randomMatrix(d, d, 1.2 / Math.sqrt(d), normal),
      Wk: randomMatrix(d, d, 1.2 / Math.sqrt(d), normal),
      Wv: randomMatrix(d, d, 1 / Math.sqrt(d), normal),
      Wo: randomMatrix(d, d, 1 / Math.sqrt(d), normal),
      bq: randomVector(d, 0.1, normal),
      bk: randomVector(d, 0.1, normal),
      bv: randomVector(d, 0.1, normal),
      bo: randomVector(d, 0.1, normal),
      W1: randomMatrix(d, D_FF, 1 / Math.sqrt(d), normal),
      b1: randomVector(D_FF, 0.1, normal),
      W2: randomMatrix(D_FF, d, 1 / Math.sqrt(D_FF), normal),
      b2: randomVector(d, 0.1, normal),
      gamma1: Array(d).fill(1),
      beta1: Array(d).fill(0),
      gamma2: Array(d).fill(1),
      beta2: Array(d).fill(0),
    });
  }
  return { E, blocks, gammaF: Array(d).fill(1), betaF: Array(d).fill(0) };
}

export const weights: Weights = makeWeights();

/** Number of numbers actually stored in the weights of the toy model (for the cross-check with the formulas). */
export function countStoredParameters(w: Weights, nBlocks = w.blocks.length): { embedding: number; blocks: number; finalNorm: number } {
  const size = (m: Matrix) => m.length * m[0].length;
  let blocks = 0;
  for (const b of w.blocks.slice(0, nBlocks)) {
    blocks +=
      size(b.Wq) + size(b.Wk) + size(b.Wv) + size(b.Wo) + b.bq.length + b.bk.length + b.bv.length + b.bo.length +
      size(b.W1) + b.b1.length + size(b.W2) + b.b2.length +
      b.gamma1.length + b.beta1.length + b.gamma2.length + b.beta2.length;
  }
  return { embedding: size(w.E), blocks, finalNorm: w.gammaF.length + w.betaF.length };
}

// ---- Layers ----------------------------------------------------------------------------------

/** Sinusoidal position encoding (lesson 7.3): PE(p, 2i) = sin(p / 10000^(2i/d)), PE(p, 2i+1) = cos(…). */
export function positionEncoding(position: number, d = D_MODEL): number[] {
  return Array.from({ length: d }, (_, k) => {
    const angle = position / 10000 ** ((2 * Math.floor(k / 2)) / d);
    return k % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
  });
}

export function layerNorm(x: readonly number[], gamma: readonly number[], beta: readonly number[], eps = LN_EPS): number[] {
  const d = x.length;
  const mean = x.reduce((s, v) => s + v, 0) / d;
  const variance = x.reduce((s, v) => s + (v - mean) ** 2, 0) / d;
  const scale = 1 / Math.sqrt(variance + eps);
  return x.map((v, k) => gamma[k] * (v - mean) * scale + beta[k]);
}

/** Row vector times matrix, plus bias. */
function affine(x: readonly number[], W: Matrix, b: readonly number[]): number[] {
  const out = b.slice();
  for (let i = 0; i < x.length; i++) {
    const xi = x[i];
    const row = W[i];
    for (let j = 0; j < out.length; j++) out[j] += xi * row[j];
  }
  return out;
}

export function gelu(x: number): number {
  return 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x ** 3)));
}

/** Softmax of one row; entries equal to −∞ get weight exactly 0. */
export function softmaxRow(scores: readonly number[]): number[] {
  const max = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

/**
 * Masked multi-head attention for all tokens. Returns the output (after W_O) and the weights `A[head][i][j]`.
 * With `masked`, the score s_ij is replaced by −∞ for j > i before the softmax.
 */
export function multiHeadAttention(
  H: readonly (readonly number[])[],
  b: BlockWeights,
  masked: boolean,
): { output: number[][]; weights: number[][][] } {
  const n = H.length;
  const Q = H.map((h) => affine(h, b.Wq, b.bq));
  const K = H.map((h) => affine(h, b.Wk, b.bk));
  const V = H.map((h) => affine(h, b.Wv, b.bv));
  const concat: number[][] = Array.from({ length: n }, () => Array(D_MODEL).fill(0));
  const A: number[][][] = [];
  for (let head = 0; head < N_HEADS; head++) {
    const lo = head * D_HEAD;
    const heads: number[][] = [];
    for (let i = 0; i < n; i++) {
      const scores = Array.from({ length: n }, (_, j) => {
        if (masked && j > i) return -Infinity;
        let dot = 0;
        for (let t = lo; t < lo + D_HEAD; t++) dot += Q[i][t] * K[j][t];
        return dot / Math.sqrt(D_HEAD);
      });
      const row = softmaxRow(scores);
      heads.push(row);
      for (let j = 0; j < n; j++) {
        if (row[j] === 0) continue;
        for (let t = lo; t < lo + D_HEAD; t++) concat[i][t] += row[j] * V[j][t];
      }
    }
    A.push(heads);
  }
  return { output: concat.map((c) => affine(c, b.Wo, b.bo)), weights: A };
}

// ---- Stages ----------------------------------------------------------------------------------

export type StageKind = 'embed' | 'ln1' | 'attn' | 'res1' | 'ln2' | 'mlp' | 'res2' | 'lnf' | 'out';

export interface Stage {
  kind: StageKind;
  /** 1-based block number; 0 for the stages outside the blocks. */
  block: number;
}

export function stagesFor(nBlocks: number): Stage[] {
  const list: Stage[] = [{ kind: 'embed', block: 0 }];
  for (let b = 1; b <= nBlocks; b++) {
    for (const kind of ['ln1', 'attn', 'res1', 'ln2', 'mlp', 'res2'] as const) list.push({ kind, block: b });
  }
  list.push({ kind: 'lnf', block: 0 }, { kind: 'out', block: 0 });
  return list;
}

export function stageCount(nBlocks: number): number {
  return 3 + 6 * nBlocks;
}

/** Stage kinds that add something to the stream, and the stage kinds where the stream itself is available. */
export const SUBLAYER_KINDS: readonly StageKind[] = ['attn', 'mlp'];
export const STREAM_KINDS: readonly StageKind[] = ['embed', 'res1', 'res2'];

export interface Trace {
  tokens: readonly number[];
  masked: boolean;
  nBlocks: number;
  stages: Stage[];
  /** vectors[stage][token]: d numbers, except at the `out` stage (vocabulary-sized probabilities). */
  vectors: number[][][];
  /** attention[block − 1][head][i][j] */
  attention: number[][][][];
}

export function forward(tokens: readonly number[], opts: { masked?: boolean; blocks?: number; w?: Weights } = {}): Trace {
  const w = opts.w ?? weights;
  const masked = opts.masked ?? true;
  const nBlocks = Math.min(opts.blocks ?? w.blocks.length, w.blocks.length);
  const stages = stagesFor(nBlocks);
  const vectors: number[][][] = [];
  const attention: number[][][][] = [];

  let x = tokens.map((id, pos) => w.E[id].map((v, k) => Math.sqrt(D_MODEL) * v + positionEncoding(pos)[k]));
  vectors.push(x);
  for (let l = 0; l < nBlocks; l++) {
    const b = w.blocks[l];
    const ln1 = x.map((row) => layerNorm(row, b.gamma1, b.beta1));
    const attn = multiHeadAttention(ln1, b, masked);
    const res1 = x.map((row, i) => row.map((v, k) => v + attn.output[i][k]));
    const ln2 = res1.map((row) => layerNorm(row, b.gamma2, b.beta2));
    const mlp = ln2.map((row) => affine(row, b.W1, b.b1).map(gelu)).map((hidden) => affine(hidden, b.W2, b.b2));
    const res2 = res1.map((row, i) => row.map((v, k) => v + mlp[i][k]));
    vectors.push(ln1, attn.output, res1, ln2, mlp, res2);
    attention.push(attn.weights);
    x = res2;
  }
  const lnf = x.map((row) => layerNorm(row, w.gammaF, w.betaF));
  const probs = lnf.map((row) => softmaxRow(w.E.map((e) => row.reduce((s, v, k) => s + v * e[k], 0))));
  vectors.push(lnf, probs);
  return { tokens: [...tokens], masked, nBlocks, stages, vectors, attention };
}

// ---- Measurements ----------------------------------------------------------------------------

export const norm = (v: readonly number[]) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
export const mean = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;
export const std = (v: readonly number[]) => {
  const m = mean(v);
  return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length);
};

/** Removes the rounding noise around zero (a mean of 1e-17 would otherwise print as 1.23e-17). */
export const clean = (v: number, tol = 1e-9) => (Math.abs(v) < tol ? 0 : v);

/** Index of the last stage at or before `stage` where the full residual stream is available. */
export function streamStage(stages: readonly Stage[], stage: number): number {
  for (let s = Math.min(stage, stages.length - 1); s >= 0; s--) if (STREAM_KINDS.includes(stages[s].kind)) return s;
  return 0;
}

export interface StageReadout {
  /** ‖v‖, or null at the `out` stage. */
  norm: number | null;
  mean: number | null;
  std: number | null;
  /** ‖x‖ of the residual stream at (or just before) this stage. */
  stream: number;
  /** ‖sublayer output‖ / ‖stream before the sublayer‖, only at the attn and mlp stages. */
  added: number | null;
}

export function readoutAt(trace: Trace, stage: number, token: number): StageReadout {
  const kind = trace.stages[stage].kind;
  const v = trace.vectors[stage][token];
  const stream = norm(trace.vectors[streamStage(trace.stages, stage)][token]);
  let added: number | null = null;
  if (kind === 'attn' || kind === 'mlp') {
    const before = norm(trace.vectors[streamStage(trace.stages, stage)][token]);
    added = before > 0 ? norm(v) / before : null;
  }
  if (kind === 'out') return { norm: null, mean: null, std: null, stream, added };
  return { norm: norm(v), mean: clean(mean(v)), std: std(v), stream, added };
}

/** Largest absolute difference between two traces for one token, over every stage and component. */
export function tokenDifference(a: Trace, b: Trace, token: number): number {
  let diff = 0;
  for (let s = 0; s < a.vectors.length; s++) {
    for (let k = 0; k < a.vectors[s][token].length; k++) {
      diff = Math.max(diff, Math.abs(a.vectors[s][token][k] - b.vectors[s][token][k]));
    }
  }
  return diff;
}

/** Per token: how much its vectors differ from those of the original sentence (same mask, same weights). */
export function differences(tokens: readonly number[], masked: boolean, blocks = N_BLOCKS): number[] {
  const original = forward(DEFAULT_TOKENS, { masked, blocks });
  const edited = forward(tokens, { masked, blocks });
  return tokens.map((_, i) => tokenDifference(edited, original, i));
}

/** Largest |component| of any d-dimensional vector in the trace, for a common vertical scale. */
export function largestComponent(trace: Trace): number {
  let m = 0;
  trace.vectors.forEach((stageVectors, s) => {
    if (trace.stages[s].kind === 'out') return;
    for (const v of stageVectors) for (const x of v) m = Math.max(m, Math.abs(x));
  });
  return m;
}

/** Differences below this are “identical” (with the causal mask they are exactly 0). */
export const SAME = 1e-12;

export type EditStatus = 'original' | 'causal' | 'leak';

export interface EditAnalysis {
  /** original: nothing edited; causal: the tokens before the first edit are identical; leak: they changed too. */
  status: EditStatus;
  /** Position of the first token that differs from the original sentence, or null. */
  firstEdit: number | null;
  diffs: number[];
  identical: number;
  changed: number;
}

export function analyzeEdit(tokens: readonly number[], masked: boolean, blocks = N_BLOCKS): EditAnalysis {
  const diffs = differences(tokens, masked, blocks);
  const firstEdit = tokens.findIndex((id, i) => id !== DEFAULT_TOKENS[i]);
  const identical = diffs.filter((d) => d < SAME).length;
  const base = { firstEdit: firstEdit === -1 ? null : firstEdit, diffs, identical, changed: tokens.length - identical };
  if (firstEdit === -1) return { status: 'original', ...base };
  const prefixSame = diffs.slice(0, firstEdit).every((d) => d < SAME);
  return { status: prefixSame ? 'causal' : 'leak', ...base };
}

/** Stage whose vector is drawn as an outline behind the bars (what the stream was before this stage), or null. */
export function ghostStage(stages: readonly Stage[], stage: number): number | null {
  const kind = stages[stage].kind;
  if (kind === 'res1' || kind === 'res2') return streamStage(stages, stage - 1);
  if (kind === 'ln1' || kind === 'ln2' || kind === 'lnf') return streamStage(stages, stage);
  return null;
}
