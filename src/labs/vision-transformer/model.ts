/**
 * The tiny Vision Transformer of lesson 7.8, run in plain TypeScript, and the arithmetic of patches and tokens.
 *
 * The weights are trained offline by scripts/precompute/vision-transformer.py (NumPy, fixed seed). Here only the forward
 * pass lives. Matrices are stored [in][out] (y = x W + b), flattened row-major into Float64Arrays.
 *
 * Notation of the lesson: n tokens (the 16 patches plus the [CLS] token), d = d_model, h heads with d_k = d / h,
 * L blocks, patch side P.
 */

import type { Lang } from '../../i18n';

export const IMAGE = 28;
export const PATCH = 7;
export const GRID = IMAGE / PATCH; // 4
export const N_PATCH = GRID * GRID; // 16
export const N_TOKENS = N_PATCH + 1; // 17, [CLS] first
export const CLASSES = 10;
/** Patch sides offered by the first view: all of them divide 28. */
export const PATCH_SIZES = [4, 7, 14] as const;
export type PatchSize = (typeof PATCH_SIZES)[number];

// ---------------------------------------------------------------------------------------------------
// Patches and token counts (pure arithmetic)
// ---------------------------------------------------------------------------------------------------

/** Number of patches of a `size`-sided square image cut in `p`-sided squares; throws if p does not divide the side. */
export function patchCount(size: number, p: number): number {
  if (!Number.isInteger(size) || !Number.isInteger(p) || p < 1 || size % p !== 0) throw new RangeError(`patch side ${p} does not divide ${size}`);
  return (size / p) * (size / p);
}

/** Tokens seen by the Transformer: the patches, plus the [CLS] token when `cls` is true. */
export function tokenCount(size: number, p: number, cls = true): number {
  return patchCount(size, p) + (cls ? 1 : 0);
}

/** Entries of the n x n attention matrix of one head. */
export function attentionEntries(tokens: number): number {
  return tokens * tokens;
}

/** Cuts a square image (row-major, side `size`) in patches of side `p`; patches in row-major order, pixels of each patch in row-major order. */
export function patchify(image: ArrayLike<number>, p: number, size = IMAGE): Float64Array[] {
  patchCount(size, p);
  const per = size / p;
  const out: Float64Array[] = [];
  for (let pr = 0; pr < per; pr++) {
    for (let pc = 0; pc < per; pc++) {
      const patch = new Float64Array(p * p);
      for (let u = 0; u < p; u++) for (let v = 0; v < p; v++) patch[u * p + v] = image[(pr * p + u) * size + pc * p + v];
      out.push(patch);
    }
  }
  return out;
}

/** Puts patch perm[i] in position i and glues the patches back into an image: what "shuffle the patches" shows. */
export function shuffleImage(image: ArrayLike<number>, perm: readonly number[], p = PATCH, size = IMAGE): Float64Array {
  const patches = patchify(image, p, size);
  const per = size / p;
  const out = new Float64Array(size * size);
  for (let k = 0; k < patches.length; k++) {
    const source = patches[perm[k]];
    const pr = Math.floor(k / per);
    const pc = k % per;
    for (let u = 0; u < p; u++) for (let v = 0; v < p; v++) out[(pr * p + u) * size + pc * p + v] = source[u * p + v];
  }
  return out;
}

export interface ViTShape {
  dModel: number;
  heads: number;
  layers: number;
  mlpHidden: number;
  patch: number;
  image: number;
  channels: number;
  classes: number;
}

export interface ParameterCount {
  patchEmbedding: number;
  cls: number;
  positions: number;
  attentionPerBlock: number;
  mlpPerBlock: number;
  layerNormPerBlock: number;
  blockTotal: number;
  blocks: number;
  finalLayerNorm: number;
  head: number;
  total: number;
}

/** Parameters of the encoder of lesson 7.4 with a generic MLP width (the lesson's 12 d² + 13 d is mlpHidden = 4 d). */
export function countParameters(s: ViTShape): ParameterCount {
  const d = s.dModel;
  const tokens = tokenCount(s.image, s.patch, true);
  const patchEmbedding = s.patch * s.patch * s.channels * d + d;
  const attentionPerBlock = 4 * d * d + 4 * d;
  const mlpPerBlock = d * s.mlpHidden + s.mlpHidden + s.mlpHidden * d + d;
  const layerNormPerBlock = 4 * d;
  const blockTotal = attentionPerBlock + mlpPerBlock + layerNormPerBlock;
  const blocks = s.layers * blockTotal;
  const cls = d;
  const positions = tokens * d;
  const finalLayerNorm = 2 * d;
  const head = d * s.classes + s.classes;
  return {
    patchEmbedding,
    cls,
    positions,
    attentionPerBlock,
    mlpPerBlock,
    layerNormPerBlock,
    blockTotal,
    blocks,
    finalLayerNorm,
    head,
    total: patchEmbedding + cls + positions + blocks + finalLayerNorm + head,
  };
}

/** The lab's model. */
export const TINY_SHAPE: ViTShape = { dModel: 32, heads: 2, layers: 2, mlpHidden: 64, patch: PATCH, image: IMAGE, channels: 1, classes: CLASSES };

/** Parameters of the CNN of lesson 4.4 (mnist-live): conv 8 x 5 x 5, conv 16 x 8 x 5 x 5, dense 256 -> 10, with biases. */
export function cnnParameters(): number {
  return 8 * 25 + 8 + 16 * 8 * 25 + 16 + 256 * 10 + 10;
}

// ---------------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------------

export interface Block {
  ln1g: Float64Array;
  ln1b: Float64Array;
  wq: Float64Array;
  bq: Float64Array;
  wk: Float64Array;
  bk: Float64Array;
  wv: Float64Array;
  bv: Float64Array;
  wo: Float64Array;
  bo: Float64Array;
  ln2g: Float64Array;
  ln2b: Float64Array;
  w1: Float64Array;
  b1: Float64Array;
  w2: Float64Array;
  b2: Float64Array;
}

export interface Model {
  dModel: number;
  heads: number;
  mlpHidden: number;
  lnEps: number;
  embedW: Float64Array; // 49 x d
  embedB: Float64Array;
  cls: Float64Array;
  pos: Float64Array; // 17 x d
  blocks: Block[];
  lnfG: Float64Array;
  lnfB: Float64Array;
  headW: Float64Array; // d x 10
  headB: Float64Array;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function flat(value: unknown, rows: number, cols: number): Float64Array | null {
  if (!Array.isArray(value) || value.length !== rows) return null;
  const out = new Float64Array(rows * cols);
  for (let i = 0; i < rows; i++) {
    const row = value[i];
    if (!Array.isArray(row) || row.length !== cols) return null;
    for (let j = 0; j < cols; j++) {
      const x = row[j];
      if (typeof x !== 'number' || !Number.isFinite(x)) return null;
      out[i * cols + j] = x;
    }
  }
  return out;
}

function vec(value: unknown, n: number): Float64Array | null {
  const m = flat([value], 1, n);
  return m;
}

/** Builds the model from the parsed weights.json, or returns null if anything has an unexpected shape. */
export function parseModel(raw: unknown): Model | null {
  if (!isObject(raw) || !isObject(raw.architecture)) return null;
  const a = raw.architecture;
  const d = a.dModel;
  const heads = a.heads;
  const layers = a.layers;
  const hidden = a.mlpHidden;
  if (a.image !== IMAGE || a.patch !== PATCH || a.tokens !== N_TOKENS || a.classes !== CLASSES) return null;
  if (typeof d !== 'number' || typeof heads !== 'number' || typeof layers !== 'number' || typeof hidden !== 'number') return null;
  if (d % heads !== 0 || typeof a.lnEps !== 'number') return null;
  const embed = raw.embed;
  const lnf = raw.lnf;
  const head = raw.head;
  if (!isObject(embed) || !isObject(lnf) || !isObject(head) || !Array.isArray(raw.layers) || raw.layers.length !== layers) return null;
  const embedW = flat(embed.w, PATCH * PATCH, d);
  const embedB = vec(embed.b, d);
  const cls = vec(raw.cls, d);
  const pos = flat(raw.pos, N_TOKENS, d);
  const lnfG = vec(lnf.g, d);
  const lnfB = vec(lnf.b, d);
  const headW = flat(head.w, d, CLASSES);
  const headB = vec(head.b, CLASSES);
  if (!embedW || !embedB || !cls || !pos || !lnfG || !lnfB || !headW || !headB) return null;
  const blocks: Block[] = [];
  for (const layer of raw.layers) {
    if (!isObject(layer) || !isObject(layer.ln1) || !isObject(layer.ln2)) return null;
    const block = {
      ln1g: vec(layer.ln1.g, d),
      ln1b: vec(layer.ln1.b, d),
      wq: flat(layer.wq, d, d),
      bq: vec(layer.bq, d),
      wk: flat(layer.wk, d, d),
      bk: vec(layer.bk, d),
      wv: flat(layer.wv, d, d),
      bv: vec(layer.bv, d),
      wo: flat(layer.wo, d, d),
      bo: vec(layer.bo, d),
      ln2g: vec(layer.ln2.g, d),
      ln2b: vec(layer.ln2.b, d),
      w1: flat(layer.w1, d, hidden),
      b1: vec(layer.b1, hidden),
      w2: flat(layer.w2, hidden, d),
      b2: vec(layer.b2, d),
    };
    if (Object.values(block).some((x) => x === null)) return null;
    blocks.push(block as Block);
  }
  return { dModel: d, heads, mlpHidden: hidden, lnEps: a.lnEps, embedW, embedB, cls, pos, blocks, lnfG, lnfB, headW, headB };
}

/** y (rows x out) = x (rows x inp) W (inp x out) + b. */
function linear(x: Float64Array, w: Float64Array, b: Float64Array, rows: number, inp: number, out: number): Float64Array {
  const y = new Float64Array(rows * out);
  for (let r = 0; r < rows; r++) {
    for (let j = 0; j < out; j++) y[r * out + j] = b[j];
    for (let i = 0; i < inp; i++) {
      const xi = x[r * inp + i];
      if (xi === 0) continue;
      const wRow = i * out;
      for (let j = 0; j < out; j++) y[r * out + j] += xi * w[wRow + j];
    }
  }
  return y;
}

function layerNorm(x: Float64Array, g: Float64Array, b: Float64Array, rows: number, d: number, eps: number): Float64Array {
  const y = new Float64Array(rows * d);
  for (let r = 0; r < rows; r++) {
    let mean = 0;
    for (let j = 0; j < d; j++) mean += x[r * d + j];
    mean /= d;
    let variance = 0;
    for (let j = 0; j < d; j++) variance += (x[r * d + j] - mean) ** 2;
    variance /= d;
    const rstd = 1 / Math.sqrt(variance + eps);
    for (let j = 0; j < d; j++) y[r * d + j] = (x[r * d + j] - mean) * rstd * g[j] + b[j];
  }
  return y;
}

const GELU_C = Math.sqrt(2 / Math.PI);
const gelu = (z: number): number => 0.5 * z * (1 + Math.tanh(GELU_C * (z + 0.044715 * z * z * z)));

export function softmax(values: ArrayLike<number>): Float64Array {
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) max = Math.max(max, values[i]);
  const out = new Float64Array(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    out[i] = Math.exp(values[i] - max);
    sum += out[i];
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

export interface ForwardOptions {
  /** Patch placed in position i is patch perm[i] (16 values). The position embeddings stay attached to the positions. */
  perm?: readonly number[];
  /** With `perm`, the position embedding travels WITH its patch instead of staying in place (the whole token is moved). */
  positionsFollow?: boolean;
}

export interface ForwardResult {
  logits: Float64Array;
  probabilities: Float64Array;
  /** attention[layer][head]: the n x n matrix of weights, row-major (row i = query i, row 0 = [CLS]). */
  attention: Float64Array[][];
  /** Index of the largest logit. */
  prediction: number;
}

/** Runs the Transformer on a 28 x 28 image with values in [0, 1] (row-major, 784 values). */
export function forward(model: Model, image: ArrayLike<number>, options: ForwardOptions = {}): ForwardResult {
  const { dModel: d, heads, mlpHidden, lnEps } = model;
  const dk = d / heads;
  const n = N_TOKENS;
  const patches = patchify(image, PATCH);
  const perm = options.perm;
  const x = new Float64Array(n * d);
  for (let j = 0; j < d; j++) x[j] = model.cls[j] + model.pos[j];
  for (let i = 0; i < N_PATCH; i++) {
    const source = perm ? perm[i] : i;
    const patch = patches[source];
    const posRow = options.positionsFollow && perm ? 1 + source : 1 + i;
    const tok = linear(patch, model.embedW, model.embedB, 1, PATCH * PATCH, d);
    for (let j = 0; j < d; j++) x[(1 + i) * d + j] = tok[j] + model.pos[posRow * d + j];
  }

  const attention: Float64Array[][] = [];
  let seq = x;
  const scale = 1 / Math.sqrt(dk);
  for (const block of model.blocks) {
    const h1 = layerNorm(seq, block.ln1g, block.ln1b, n, d, lnEps);
    const q = linear(h1, block.wq, block.bq, n, d, d);
    const k = linear(h1, block.wk, block.bk, n, d, d);
    const v = linear(h1, block.wv, block.bv, n, d, d);
    const merged = new Float64Array(n * d);
    const layerAttention: Float64Array[] = [];
    for (let h = 0; h < heads; h++) {
      const a = new Float64Array(n * n);
      const row = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          let s = 0;
          for (let c = 0; c < dk; c++) s += q[i * d + h * dk + c] * k[j * d + h * dk + c];
          row[j] = s * scale;
        }
        a.set(softmax(row), i * n);
      }
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < dk; c++) {
          let s = 0;
          for (let j = 0; j < n; j++) s += a[i * n + j] * v[j * d + h * dk + c];
          merged[i * d + h * dk + c] = s;
        }
      }
      layerAttention.push(a);
    }
    attention.push(layerAttention);
    const attnOut = linear(merged, block.wo, block.bo, n, d, d);
    const u = new Float64Array(n * d);
    for (let i = 0; i < u.length; i++) u[i] = seq[i] + attnOut[i];
    const h2 = layerNorm(u, block.ln2g, block.ln2b, n, d, lnEps);
    const z1 = linear(h2, block.w1, block.b1, n, d, mlpHidden);
    for (let i = 0; i < z1.length; i++) z1[i] = gelu(z1[i]);
    const f = linear(z1, block.w2, block.b2, n, mlpHidden, d);
    const next = new Float64Array(n * d);
    for (let i = 0; i < next.length; i++) next[i] = u[i] + f[i];
    seq = next;
  }
  const clsFinal = layerNorm(seq.subarray(0, d), model.lnfG, model.lnfB, 1, d, lnEps);
  const logits = linear(clsFinal, model.headW, model.headB, 1, d, CLASSES);
  let prediction = 0;
  for (let c = 1; c < CLASSES; c++) if (logits[c] > logits[prediction]) prediction = c;
  return { logits, probabilities: softmax(logits), attention, prediction };
}

/** Attention of the [CLS] token to the 16 patches in one head (row 0 of the matrix without its first entry). */
export function clsAttention(result: ForwardResult, layer: number, head: number): Float64Array {
  return result.attention[layer][head].slice(1, N_TOKENS);
}

/** Cosine similarity of the learned position embeddings of the 16 patches ([CLS]'s own position left out): 16 x 16. */
export function positionSimilarity(model: Model): number[][] {
  const d = model.dModel;
  const rows: Float64Array[] = [];
  for (let k = 0; k < N_PATCH; k++) rows.push(model.pos.subarray((1 + k) * d, (2 + k) * d));
  const norm = rows.map((r) => Math.sqrt(r.reduce((s, v) => s + v * v, 0)));
  return rows.map((a, i) =>
    rows.map((b, j) => {
      let dot = 0;
      for (let c = 0; c < d; c++) dot += a[c] * b[c];
      return dot / (norm[i] * norm[j] || 1);
    }),
  );
}

/** Manhattan distance between two patches on the 4 x 4 grid. */
export function gridDistance(a: number, b: number): number {
  return Math.abs(Math.floor(a / GRID) - Math.floor(b / GRID)) + Math.abs((a % GRID) - (b % GRID));
}

/** Mean similarity of the pairs of distinct patches whose grid distance satisfies `keep`. */
export function meanSimilarity(sim: readonly (readonly number[])[], keep: (distance: number) => boolean): number {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < N_PATCH; i++) {
    for (let j = i + 1; j < N_PATCH; j++) {
      if (keep(gridDistance(i, j))) {
        sum += sim[i][j];
        count++;
      }
    }
  }
  return count === 0 ? 0 : sum / count;
}

/** Entropy in bits of a probability vector (0 for a one-hot distribution). */
export function entropyBits(p: ArrayLike<number>): number {
  let h = 0;
  for (let i = 0; i < p.length; i++) if (p[i] > 0) h -= p[i] * Math.log2(p[i]);
  return h;
}

export function argmax(values: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}

/** Digits sorted by probability, largest first. */
export function ranking(p: ArrayLike<number>): number[] {
  return Array.from({ length: p.length }, (_, i) => i).sort((a, b) => p[b] - p[a]);
}

export function percent(p: number): string {
  return `${(p * 100).toFixed(1)}%`;
}

/** Whole numbers with a thousands separator: a non-breaking space in Italian (as in the theory), a comma in English. */
export function formatInt(n: number, lang: Lang): string {
  const digits = String(Math.round(n));
  if (lang === 'it' && digits.length < 4) return digits;
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'it' ? '\u00a0' : ',');
}
