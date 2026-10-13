/**
 * Pure maths of the probability and information lab: discrete distributions, entropy, cross-entropy and KL divergence.
 *
 * Conventions (they match the lesson):
 * - P is the true distribution, Q is the model; `p[i]` and `q[i]` are the probabilities of outcome i.
 * - 0 log 0 = 0 (an impossible outcome adds nothing to a sum weighted by its own probability).
 * - If Q gives probability 0 to an outcome that P can produce, the cross-entropy and the KL divergence are
 *   infinite. The functions return `Infinity` (never NaN), and the UI shows it as "∞".
 * - `unit` picks the logarithm: 'bit' = log base 2, 'nat' = natural logarithm.
 */

export type Unit = 'bit' | 'nat';
/** Which of the two distributions the sliders edit. */
export type Which = 'p' | 'q';
export type Dist = readonly number[];

export const MIN_OUTCOMES = 2;
export const MAX_OUTCOMES = 6;

/** Probabilities at or below this are treated as exactly 0 (they only come from floating point noise). */
export const ZERO = 1e-12;

const isZero = (x: number): boolean => !(x > ZERO);

export function logOf(x: number, unit: Unit): number {
  return unit === 'bit' ? Math.log2(x) : Math.log(x);
}

/** Converts a quantity measured in bits to the given unit (1 bit = ln 2 nats). */
export function fromBits(bits: number, unit: Unit): number {
  return unit === 'bit' ? bits : bits * Math.LN2;
}

/** Scales non-negative weights so that they sum to 1; all-zero (or invalid) weights give the uniform distribution. */
export function normalize(weights: Dist): number[] {
  const clean = weights.map((w) => (Number.isFinite(w) && w > ZERO ? w : 0));
  const sum = clean.reduce((a, b) => a + b, 0);
  if (sum <= 0) return clean.map(() => 1 / clean.length);
  return clean.map((w) => w / sum);
}

/**
 * Sets the probability of outcome `index` to `value` and rescales the others proportionally so that the total stays 1.
 * If the others carry no mass at all (the distribution was concentrated on `index`), they share the rest equally.
 */
export function setProbability(dist: Dist, index: number, value: number): number[] {
  const n = dist.length;
  const v = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const others = dist.reduce((sum, d, i) => (i === index ? sum : sum + d), 0);
  return dist.map((d, i) => {
    if (i === index) return isZero(v) ? 0 : v;
    const share = others > ZERO ? (d / others) * (1 - v) : (1 - v) / (n - 1);
    return isZero(share) ? 0 : share;
  });
}

/** Changes the number of outcomes: extra outcomes start with the mass 1/n of a uniform share; the result sums to 1. */
export function resize(dist: Dist, n: number): number[] {
  if (n === dist.length) return [...dist];
  if (n < dist.length) return normalize(dist.slice(0, n));
  return normalize([...dist, ...Array.from({ length: n - dist.length }, () => 1 / n)]);
}

/** Self-information of an event of probability p: -log p. Zero for a certain event, infinite for an impossible one. */
export function surprisal(p: number, unit: Unit): number {
  if (isZero(p)) return Infinity;
  const s = -logOf(p, unit);
  return s === 0 ? 0 : s;
}

/** H(P) = -sum p_i log p_i. */
export function entropy(p: Dist, unit: Unit): number {
  let h = 0;
  for (const pi of p) if (!isZero(pi)) h -= pi * logOf(pi, unit);
  return Math.max(0, h);
}

/** H(P, Q) = -sum p_i log q_i; infinite when Q gives probability 0 to an outcome with p_i > 0. */
export function crossEntropy(p: Dist, q: Dist, unit: Unit): number {
  let h = 0;
  for (let i = 0; i < p.length; i++) {
    if (isZero(p[i])) continue;
    if (isZero(q[i])) return Infinity;
    h -= p[i] * logOf(q[i], unit);
  }
  return Math.max(0, h);
}

/** D_KL(P || Q) = sum p_i log(p_i / q_i); infinite when Q gives probability 0 to an outcome with p_i > 0. */
export function kl(p: Dist, q: Dist, unit: Unit): number {
  let d = 0;
  for (let i = 0; i < p.length; i++) {
    if (isZero(p[i])) continue;
    if (isZero(q[i])) return Infinity;
    d += p[i] * logOf(p[i] / q[i], unit);
  }
  return Math.max(0, d);
}

/** The three terms of one outcome: its share of H(P), of H(P, Q) and of D_KL(P || Q) (a KL term can be negative). */
export interface Contribution {
  entropy: number;
  cross: number;
  kl: number;
}

export function contributions(p: Dist, q: Dist, unit: Unit): Contribution[] {
  return p.map((pi, i) => {
    if (isZero(pi)) return { entropy: 0, cross: 0, kl: 0 };
    const entropyTerm = -pi * logOf(pi, unit);
    if (isZero(q[i])) return { entropy: entropyTerm, cross: Infinity, kl: Infinity };
    return {
      entropy: entropyTerm,
      cross: -pi * logOf(q[i], unit),
      kl: pi * logOf(pi / q[i], unit),
    };
  });
}

export interface Metrics {
  entropy: number;
  cross: number;
  kl: number;
  /** D_KL(Q || P): the same divergence with the roles swapped. */
  klReverse: number;
  /** log n: the largest entropy n outcomes can have (reached by the uniform distribution). */
  maxEntropy: number;
  /** H(P) + D_KL(P || Q): equal to the cross-entropy. */
  sum: number;
}

export function metrics(p: Dist, q: Dist, unit: Unit): Metrics {
  const h = entropy(p, unit);
  const d = kl(p, q, unit);
  return {
    entropy: h,
    cross: crossEntropy(p, q, unit),
    kl: d,
    klReverse: kl(q, p, unit),
    maxEntropy: logOf(p.length, unit),
    sum: h + d,
  };
}

/** How well the model Q describes P, judged by D_KL(P || Q) in bits. */
export type Regime = 'matched' | 'close' | 'far' | 'impossible';

export const REGIME_LIMITS = { matched: 0.005, close: 0.2 } as const;

export function regimeOf(p: Dist, q: Dist): Regime {
  const d = kl(p, q, 'bit');
  if (d === Infinity) return 'impossible';
  if (d < REGIME_LIMITS.matched) return 'matched';
  return d < REGIME_LIMITS.close ? 'close' : 'far';
}

/** True when some outcome is possible under P but has probability 0 under Q. */
export function hasImpossibleOutcome(p: Dist, q: Dist): boolean {
  return p.some((pi, i) => !isZero(pi) && isZero(q[i]));
}

/** Entropy of a coin that lands heads with probability x. */
export function binaryEntropy(x: number, unit: Unit): number {
  return entropy([x, 1 - x], unit);
}

/** Cross-entropy of a coin with P(heads) = p modelled by a coin with Q(heads) = x. */
export function binaryCrossEntropy(p: number, x: number, unit: Unit): number {
  return crossEntropy([p, 1 - p], [x, 1 - x], unit);
}
