import { ADDITIVE, ENCODER_2D, PAIRS, type SentencePair } from './data';

// ---- Seeded random numbers -------------------------------------------------------------------------------------

/** mulberry32: 32-bit seeded generator, uniform in [0, 1). */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Attention step --------------------------------------------------------------------------------------------

export type ScoreKind = 'dot' | 'additive';

export const BETA_RANGE = { min: 0.25, max: 4 } as const;
export const COORD_RANGE = { min: -2.5, max: 2.5 } as const;

export const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, x, k) => sum + x * b[k], 0);

/** Softmax of β·e, computed with the maximum subtracted (the result does not change, the exponentials cannot overflow). */
export function softmax(scores: readonly number[], beta = 1): number[] {
  const scaled = scores.map((e) => beta * e);
  const max = Math.max(...scaled);
  const exps = scaled.map((v) => Math.exp(v - max));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((v) => v / total);
}

/** Weighted sum of the encoder states: c = Σ_j α_j h_j. */
export function context(alpha: readonly number[], states: readonly (readonly number[])[]): number[] {
  const out = new Array<number>(states[0].length).fill(0);
  alpha.forEach((a, j) => states[j].forEach((x, k) => (out[k] += a * x)));
  return out;
}

export interface AttentionStep {
  /** Scores e_j. */
  e: number[];
  /** Weights α_j = softmax_j(β e_j). */
  alpha: number[];
  /** Context c = Σ_j α_j h_j. */
  c: number[];
}

/** One attention step: dot-product scores of the query against every state. */
export function attendDot(query: readonly number[], states: readonly (readonly number[])[], beta = 1): AttentionStep {
  const e = states.map((h) => dot(query, h));
  const alpha = softmax(e, beta);
  return { e, alpha, c: context(alpha, states) };
}

// ---- Scenario "easy": alignment of a sentence pair ---------------------------------------------------------------

export interface Alignment {
  pair: SentencePair;
  steps: AttentionStep[];
  /** A[i][j]: the alignment matrix, target rows × source columns. */
  matrix: number[][];
  /** Index of the best source word for every target word. */
  best: number[];
}

const alignmentCache = new Map<string, Alignment>();

export function alignment(pairIndex: number, beta: number): Alignment {
  const key = `${pairIndex}|${beta}`;
  const cached = alignmentCache.get(key);
  if (cached) return cached;
  const pair = PAIRS[pairIndex];
  const steps = pair.s.map((s) => attendDot(s, pair.h, beta));
  const matrix = steps.map((step) => step.alpha);
  const best = matrix.map((row) => row.indexOf(Math.max(...row)));
  const result = { pair, steps, matrix, best };
  alignmentCache.set(key, result);
  return result;
}

export type OrderKind = 'none' | 'first' | 'next' | 'skip' | 'back';

/**
 * How the best source word of step i (1-based) relates to the one of the previous target word. Moving forward is 'next'
 * when every source word passed over was already used by an earlier target word (the cat's «dorme» after the crossing
 * «nero» → «gatto»), 'skip' when some word passed over has not been used yet; moving backward is 'back'.
 */
export function orderKind(best: readonly number[], step: number): OrderKind {
  if (step <= 0) return 'none';
  if (step === 1) return 'first';
  const previous = best[step - 2];
  const current = best[step - 1];
  if (current <= previous) return 'back';
  const used = new Set(best.slice(0, step - 1));
  for (let j = previous + 1; j < current; j++) if (!used.has(j)) return 'skip';
  return 'next';
}

/** Number of target-word pairs whose best source words appear in the opposite order (inversions of `best`). */
export function crossings(best: readonly number[]): number {
  let count = 0;
  for (let a = 0; a < best.length; a++) for (let b = a + 1; b < best.length; b++) if (best[a] > best[b]) count++;
  return count;
}

// ---- Scenario "medium": additive and dot-product scores on the plane -------------------------------------------------

export function additiveScore(s: readonly number[], h: readonly number[]): number {
  const { Wh, Ws, b, v } = ADDITIVE;
  let total = 0;
  for (let u = 0; u < v.length; u++) {
    total += v[u] * Math.tanh(dot(Ws[u], s) + dot(Wh[u], h) + b[u]);
  }
  return total;
}

/** Largest possible additive score: Σ_u |v_u| (tanh never exceeds 1). */
export const ADDITIVE_MAX = ADDITIVE.v.reduce((sum, x) => sum + Math.abs(x), 0);

export interface PlaneResult extends AttentionStep {
  kind: ScoreKind;
  best: number;
  maxAlpha: number;
}

export function plane(kind: ScoreKind, sx: number, sy: number, beta: number): PlaneResult {
  const s = [sx, sy];
  const e = ENCODER_2D.map((h) => (kind === 'dot' ? dot(s, h) : additiveScore(s, h)));
  const alpha = softmax(e, beta);
  const maxAlpha = Math.max(...alpha);
  return { kind, e, alpha, c: context(alpha, ENCODER_2D), best: alpha.indexOf(maxAlpha), maxAlpha };
}

// ---- Scenario "hard": one fixed vector against attention over all vectors --------------------------------------------

/** Words of the toy vocabulary, longest sequence, sequences averaged per length, and the seed of everything below. */
export const VOCAB = 16;
export const N_MAX = 32;
export const TRIALS = 24;
export const SEED = 53;
/** Sharpness of the attention readout: e_j = γ · (p_k·p_j)/d, so the matching position scores γ and the others about ±γ/√d. */
export const ATTN_SHARPNESS = 8;
export const DIM_EXPONENT_RANGE = { min: 4, max: 7 } as const;
export const LENGTH_RANGE = { min: 1, max: N_MAX } as const;

interface Trial {
  d: number;
  /** words[v]: bipolar vector (±1) of word v. */
  words: Int8Array[];
  /** positions[k]: bipolar position vector of position k. */
  positions: Int8Array[];
  tokens: number[];
  /** G[k][j] = p_k·p_j (integer). */
  gram: number[][];
  /** S[u][v] = w_u·w_v. */
  wordGram: number[][];
}

function bipolar(rand: () => number, d: number): Int8Array {
  const out = new Int8Array(d);
  for (let c = 0; c < d; c++) out[c] = rand() < 0.5 ? -1 : 1;
  return out;
}

const dotI = (a: Int8Array, b: Int8Array): number => {
  let sum = 0;
  for (let c = 0; c < a.length; c++) sum += a[c] * b[c];
  return sum;
};

export function makeTrial(d: number, r: number): Trial {
  const rand = mulberry32(SEED + 7919 * d + 101 * r);
  const words = Array.from({ length: VOCAB }, () => bipolar(rand, d));
  const positions = Array.from({ length: N_MAX }, () => bipolar(rand, d));
  const tokens = Array.from({ length: N_MAX }, () => Math.floor(rand() * VOCAB));
  const gram = positions.map((p) => positions.map((q) => dotI(p, q)));
  const wordGram = words.map((w) => words.map((x) => dotI(w, x)));
  return { d, words, positions, tokens, gram, wordGram };
}

export interface Recall {
  /** Position k of the first n recovered correctly, by the single vector. */
  single: boolean[];
  attention: boolean[];
}

/** True when `scores[target]` is strictly larger than every other score (a tie counts as a mistake). */
function strictWinner(scores: readonly number[], target: number): boolean {
  for (let v = 0; v < scores.length; v++) if (v !== target && scores[v] >= scores[target]) return false;
  return true;
}

/**
 * Stores the first n tokens of the trial in one vector m = Σ_k p_k ⊙ w_{t_k} (binding by elementwise product), and in
 * parallel keeps all n pairs for attention. Then asks for every position k: "which word was at position k?".
 * Single vector: unbind with p_k and pick the closest word. Attention: query p_k against the keys p_1..p_n, softmax,
 * average the stored words, pick the closest word.
 */
export function recall(trial: Trial, n: number): Recall {
  const { d, words, positions, tokens, gram, wordGram } = trial;
  const m = new Int32Array(d);
  for (let k = 0; k < n; k++) {
    const p = positions[k];
    const w = words[tokens[k]];
    for (let c = 0; c < d; c++) m[c] += p[c] * w[c];
  }
  const single: boolean[] = [];
  const attention: boolean[] = [];
  for (let k = 0; k < n; k++) {
    const p = positions[k];
    const scores = new Array<number>(VOCAB);
    for (let v = 0; v < VOCAB; v++) {
      const w = words[v];
      let sum = 0;
      for (let c = 0; c < d; c++) sum += p[c] * m[c] * w[c];
      scores[v] = sum;
    }
    single.push(strictWinner(scores, tokens[k]));

    const e = Array.from({ length: n }, (_, j) => (ATTN_SHARPNESS * gram[k][j]) / d);
    const alpha = softmax(e);
    const readout = new Array<number>(VOCAB).fill(0);
    for (let j = 0; j < n; j++) for (let v = 0; v < VOCAB; v++) readout[v] += alpha[j] * wordGram[tokens[j]][v];
    attention.push(strictWinner(readout, tokens[k]));
  }
  return { single, attention };
}

export interface BottleneckCurves {
  d: number;
  /** Fraction of positions recovered, for n = 1..N_MAX (index n − 1), averaged over TRIALS sequences. */
  single: number[];
  attention: number[];
}

const curveCache = new Map<number, BottleneckCurves>();

export function bottleneckCurves(d: number): BottleneckCurves {
  const cached = curveCache.get(d);
  if (cached) return cached;
  const hitsSingle = new Array<number>(N_MAX).fill(0);
  const hitsAttention = new Array<number>(N_MAX).fill(0);
  for (let r = 0; r < TRIALS; r++) {
    const trial = makeTrial(d, r);
    for (let n = 1; n <= N_MAX; n++) {
      const result = recall(trial, n);
      hitsSingle[n - 1] += result.single.filter(Boolean).length;
      hitsAttention[n - 1] += result.attention.filter(Boolean).length;
    }
  }
  const out = {
    d,
    single: hitsSingle.map((h, i) => h / (TRIALS * (i + 1))),
    attention: hitsAttention.map((h, i) => h / (TRIALS * (i + 1))),
  };
  curveCache.set(d, out);
  return out;
}

export interface BottleneckResult {
  d: number;
  n: number;
  curves: BottleneckCurves;
  /** The displayed sequence (trial 0): which positions each memory got right. */
  strip: Recall;
  accSingle: number;
  accAttention: number;
  /** Numbers kept by each memory: d for the single vector, n·d for attention. */
  storedSingle: number;
  storedAttention: number;
}

export function bottleneck(exponent: number, n: number): BottleneckResult {
  const d = 2 ** Math.round(exponent);
  const length = Math.min(N_MAX, Math.max(1, Math.round(n)));
  const curves = bottleneckCurves(d);
  return {
    d,
    n: length,
    curves,
    strip: recall(makeTrial(d, 0), length),
    accSingle: curves.single[length - 1],
    accAttention: curves.attention[length - 1],
    storedSingle: d,
    storedAttention: d * length,
  };
}

export type BottleneckRegime = 'holds' | 'degrading' | 'broken';

export function bottleneckRegime(accSingle: number): BottleneckRegime {
  return accSingle >= 0.9 ? 'holds' : accSingle >= 0.5 ? 'degrading' : 'broken';
}

// ---- Parameters shared by the three scenarios ------------------------------------------------------------------------

export interface Params {
  /** easy: sentence pair, current target word (0 = before the first), sharpness β. */
  pair: 0 | 1;
  step: number;
  beta: number;
  /** medium: score function and decoder state s = (sx, sy). */
  score: ScoreKind;
  sx: number;
  sy: number;
  /** hard: the vector size is d = 2^dimExp, n is the number of tokens to store. */
  dimExp: number;
  n: number;
}

export const stepsOf = (pair: number): number => PAIRS[pair].target.length;

export type WeightRegime = 'sharp' | 'mixed' | 'flat';

/** How concentrated a set of four weights is, from its largest value (uniform would be 0.25). */
export function weightRegime(maxAlpha: number): WeightRegime {
  return maxAlpha >= 0.6 ? 'sharp' : maxAlpha < 0.35 ? 'flat' : 'mixed';
}

/** Rounds to 6 decimals: values handed to SVG charts then give the same pixels in Node and in the browser. */
export const round6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : v);
