/**
 * Pure math of the sampling lab: temperature, top-k, top-p (nucleus) and seeded sampling over a fixed set of logits.
 * No React, no DOM.
 *
 * Pipeline (the order used by common libraries): logits z -> p = softmax(z / T) -> keep the k most probable tokens
 * -> renormalise -> keep the smallest nucleus whose cumulative probability reaches p -> renormalise -> sample.
 */

export interface SamplingSettings {
  /** Temperature T >= 0. T = 0 means greedy decoding (argmax). */
  temperature: number;
  /** Keep only the k most probable tokens. k >= number of tokens switches the filter off. */
  topK: number;
  /** Keep the smallest set of top tokens whose cumulative probability is at least p. p >= 1 switches the filter off. */
  topP: number;
}

export interface PipelineResult {
  /** softmax(z / T) before any filter (one-hot when T = 0). */
  probs: number[];
  /** Tokens kept by top-k. */
  keptByK: boolean[];
  /** Cumulative probability, in decreasing order of probability, among the tokens kept by top-k and renormalised (NaN for removed tokens). */
  cumulative: number[];
  /** Tokens that survive both filters. */
  kept: boolean[];
  /** Sum of `probs` over the surviving tokens: the share of probability the filters leave in place. */
  keptMass: number;
  /** Renormalised distribution actually used for sampling (0 for removed tokens). */
  final: number[];
  /** Number of surviving tokens. */
  survivors: number;
}

export type Regime = 'deterministic' | 'balanced' | 'risky';

/** The top token counts as "certain" when it takes at least this much of the final distribution. */
export const DETERMINISTIC_AT = 0.99;
/** Probability of nonsensical tokens above which sampling is flagged as risky. */
export const RISKY_AT = 0.1;

/** Index of the largest value (first one on ties). */
export function argmax(xs: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (xs[i] > xs[best]) best = i;
  return best;
}

/** softmax(z / T). T = 0 returns the one-hot vector of the argmax; T > 0 is computed stably. */
export function softmaxT(logits: readonly number[], temperature: number): number[] {
  if (logits.length === 0) return [];
  if (!(temperature >= 0)) throw new Error(`softmaxT: temperature must be >= 0, got ${temperature}`);
  if (temperature === 0) return logits.map((_, i) => (i === argmax(logits) ? 1 : 0));
  const max = Math.max(...logits);
  const exps = logits.map((z) => Math.exp((z - max) / temperature));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / total);
}

/** Indices sorted by decreasing probability; ties keep the original order (so the result is deterministic). */
export function rankDescending(p: readonly number[]): number[] {
  return p.map((_, i) => i).sort((a, b) => p[b] - p[a] || a - b);
}

/** Runs temperature, top-k and top-p, in this order, and renormalises. */
export function pipeline(logits: readonly number[], { temperature, topK, topP }: SamplingSettings): PipelineResult {
  const n = logits.length;
  const probs = softmaxT(logits, temperature);
  const order = rankDescending(probs);

  // Top-k
  const k = Math.max(1, Math.min(n, Math.floor(topK)));
  const keptByK = new Array<boolean>(n).fill(false);
  order.slice(0, k).forEach((i) => (keptByK[i] = true));
  const massK = order.slice(0, k).reduce((sum, i) => sum + probs[i], 0);

  // Top-p on the renormalised top-k distribution
  const cumulative = new Array<number>(n).fill(NaN);
  const kept = new Array<boolean>(n).fill(false);
  let running = 0;
  let nucleusDone = false;
  for (const i of order.slice(0, k)) {
    running += probs[i] / massK;
    cumulative[i] = running;
    if (!nucleusDone) {
      kept[i] = true;
      // A small tolerance keeps p = 0.9 from missing a cumulative sum of 0.9 that is 0.8999999999 in floating point.
      if (topP < 1 && running >= topP - 1e-12) nucleusDone = true;
    }
  }
  if (topP >= 1) order.slice(0, k).forEach((i) => (kept[i] = true));
  // A token with probability exactly 0 (greedy decoding, or underflow) never survives: it could never be drawn.
  probs.forEach((p, i) => {
    if (p <= 0) kept[i] = false;
  });

  const keptMass = probs.reduce((sum, p, i) => (kept[i] ? sum + p : sum), 0);
  const final = probs.map((p, i) => (kept[i] ? p / keptMass : 0));
  return { probs, keptByK, cumulative, kept, keptMass, final, survivors: kept.filter(Boolean).length };
}

/** Shannon entropy in bits. */
export function entropyBits(p: readonly number[]): number {
  let h = 0;
  for (const x of p) if (x > 0) h -= x * Math.log2(x);
  return h;
}

/** Total probability on the tokens flagged as nonsense. */
export function riskMass(final: readonly number[], junk: readonly boolean[]): number {
  return final.reduce((sum, p, i) => (junk[i] ? sum + p : sum), 0);
}

export function classifyRegime(final: readonly number[], junk: readonly boolean[]): Regime {
  if (Math.max(...final) >= DETERMINISTIC_AT) return 'deterministic';
  if (riskMass(final, junk) >= RISKY_AT) return 'risky';
  return 'balanced';
}

// ---- Seeded sampling -----------------------------------------------------------------------------------------------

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

/** The `count` uniform numbers that follow the first `start` ones of the seeded stream. */
export function uniformSequence(seed: number, count: number, start = 0): number[] {
  const rng = mulberry32(seed);
  for (let i = 0; i < start; i++) rng();
  return Array.from({ length: count }, () => rng());
}

/**
 * Inverse-CDF sampling: the smallest index whose cumulative probability exceeds u (u in [0, 1)).
 * Tokens with probability 0 are never returned.
 */
export function sampleIndex(p: readonly number[], u: number): number {
  let cumulative = 0;
  let lastPositive = 0;
  for (let i = 0; i < p.length; i++) {
    if (p[i] <= 0) continue;
    lastPositive = i;
    cumulative += p[i];
    if (u < cumulative) return i;
  }
  return lastPositive; // u fell in the rounding gap at the top of the CDF
}

/** Draws `count` tokens, resuming a seeded stream after `start` earlier draws. */
export function drawTokens(p: readonly number[], seed: number, count: number, start = 0): number[] {
  return uniformSequence(seed, count, start).map((u) => sampleIndex(p, u));
}

export function countDraws(draws: readonly number[], size: number): number[] {
  const counts = new Array<number>(size).fill(0);
  for (const i of draws) counts[i] += 1;
  return counts;
}
