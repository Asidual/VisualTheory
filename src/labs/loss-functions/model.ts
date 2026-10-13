/**
 * Pure math of the loss-functions lab: per-example losses, their gradients, and the derived numbers
 * the lab shows. No React, no DOM.
 *
 * Conventions (same as the lesson): `p` is a predicted probability or value (written ŷ in the text),
 * `y` the target, `z` a logit, `c` the index of the true class.
 */

/** Probabilities are kept inside [EPS, 1 − EPS] before taking logs, so a loss is never ∞. */
export const EPS = 1e-12;

const clampProb = (p: number): number => Math.min(1 - EPS, Math.max(EPS, p));

/** Logistic function, numerically stable for large |z|. */
export function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const e = Math.exp(z);
  return e / (1 + e);
}

/** ln(1 + eᶻ) without overflow. */
export function softplus(z: number): number {
  return Math.max(z, 0) + Math.log1p(Math.exp(-Math.abs(z)));
}

// ---- Losses on a prediction p (regression value, or probability) ---------------------------------

export const mse = (p: number, y: number): number => (p - y) ** 2;
export const mseGrad = (p: number, y: number): number => 2 * (p - y);

export const mae = (p: number, y: number): number => Math.abs(p - y);
/** Subgradient: 0 at p = y, where |·| has a corner. */
export const maeGrad = (p: number, y: number): number => Math.sign(p - y);

/** Binary cross-entropy −[y ln p + (1 − y) ln(1 − p)]. */
export function bce(p: number, y: number): number {
  const q = clampProb(p);
  return -(y * Math.log(q) + (1 - y) * Math.log(1 - q));
}
/** ∂BCE/∂p = (p − y) / (p (1 − p)). */
export function bceGrad(p: number, y: number): number {
  const q = clampProb(p);
  return (q - y) / (q * (1 - q));
}

// ---- Losses on a logit z (the classifier view) ----------------------------------------------------

/** BCE written on the logit: softplus(z) − y z (equal to bce(σ(z), y), but stable for large |z|). */
export const bceLogit = (z: number, y: number): number => softplus(z) - y * z;
/** ∂BCE/∂z = σ(z) − y: the factor σ′(z) cancels the denominator of bceGrad. */
export const bceLogitGrad = (z: number, y: number): number => sigmoid(z) - y;

/** MSE applied to σ(z). */
export const mseLogit = (z: number, y: number): number => mse(sigmoid(z), y);
/** ∂MSE/∂z = 2 (σ − y) σ (1 − σ): the extra σ′(z) factor vanishes when the neuron saturates. */
export function mseLogitGrad(z: number, y: number): number {
  const s = sigmoid(z);
  return 2 * (s - y) * s * (1 - s);
}

// ---- Softmax and categorical cross-entropy ---------------------------------------------------------

/** ln Σ exp(zₖ), computed as max + ln Σ exp(zₖ − max). */
export function logSumExp(z: readonly number[]): number {
  const m = Math.max(...z);
  return m + Math.log(z.reduce((sum, v) => sum + Math.exp(v - m), 0));
}

export function softmax(z: readonly number[]): number[] {
  const m = Math.max(...z);
  const exps = z.map((v) => Math.exp(v - m));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / total);
}

/** Cross-entropy of softmax(z) against the one-hot target c: ln Σ eᶻ − z_c. */
export const crossEntropy = (z: readonly number[], c: number): number => logSumExp(z) - z[c];

/** ∂CE/∂zₖ = pₖ − 1[k = c]. */
export const crossEntropyGrad = (z: readonly number[], c: number): number[] =>
  softmax(z).map((p, k) => p - (k === c ? 1 : 0));

// ---- Lab state -------------------------------------------------------------------------------------

export type LossView = 'prediction' | 'classifier' | 'multiclass';
export type Logits3 = [number, number, number];

export interface LossParams {
  view: LossView;
  /** True value / label y of the two binary views. */
  target: 0 | 1;
  /** Prediction ŷ ∈ (0, 1) of the "prediction" view. */
  p: number;
  /** Logit of the "classifier" view. */
  z: number;
  /** Logits of the three-class view. */
  logits: Logits3;
  /** True class of the three-class view. */
  cls: 0 | 1 | 2;
}

export const RANGES = {
  p: { min: 0.01, max: 0.99, step: 0.01 },
  z: { min: -8, max: 8, step: 0.1 },
  logit: { min: -4, max: 6, step: 0.1 },
} as const;

export type Metrics = Record<string, number>;

/** Every number the lab can show for a parameter set; keys depend on the view. */
export function computeMetrics(params: LossParams): Metrics {
  const { view, target: y } = params;
  if (view === 'prediction') {
    const p = params.p;
    return {
      p,
      y,
      mse: mse(p, y),
      mae: mae(p, y),
      bce: bce(p, y),
      dMse: mseGrad(p, y),
      dMae: maeGrad(p, y),
      dBce: bceGrad(p, y),
    };
  }
  if (view === 'classifier') {
    const z = params.z;
    const dMse = mseLogitGrad(z, y);
    const dBce = bceLogitGrad(z, y);
    return {
      z,
      p: sigmoid(z),
      y,
      mse: mseLogit(z, y),
      bce: bceLogit(z, y),
      dMse,
      dBce,
      ratio: dBce === 0 ? 1 : Math.abs(dMse) / Math.abs(dBce),
    };
  }
  const probs = softmax(params.logits);
  const grad = crossEntropyGrad(params.logits, params.cls);
  return {
    p0: probs[0],
    p1: probs[1],
    p2: probs[2],
    ce: crossEntropy(params.logits, params.cls),
    g0: grad[0],
    g1: grad[1],
    g2: grad[2],
    gradSum: grad.reduce((a, b) => a + b, 0),
  };
}

// ---- Qualitative verdict -----------------------------------------------------------------------------

export type Situation = 'good' | 'unsure' | 'wrong' | 'confidentlyWrong';

/**
 * How the model stands on this example, from the probability `q` it gives to the true outcome:
 * good (q ≥ 0.8), unsure (the true outcome is the most likely one but q < 0.8), wrong (q ≥ 0.2 but not the
 * most likely), confidently wrong (q < 0.2 and not the most likely).
 */
export function situation(q: number, isMostLikely: boolean): Situation {
  if (q >= 0.8) return 'good';
  if (isMostLikely) return 'unsure';
  return q >= 0.2 ? 'wrong' : 'confidentlyWrong';
}

/** Probability given to the true outcome, and whether it is the most likely one. */
export function truthProbability(params: LossParams): { q: number; mostLikely: boolean } {
  if (params.view === 'multiclass') {
    const probs = softmax(params.logits);
    const q = probs[params.cls];
    return { q, mostLikely: probs.every((p) => p <= q) };
  }
  const p = params.view === 'prediction' ? params.p : sigmoid(params.z);
  const q = params.target === 1 ? p : 1 - p;
  return { q, mostLikely: q >= 0.5 };
}

export const situationOf = (params: LossParams): Situation => {
  const { q, mostLikely } = truthProbability(params);
  return situation(q, mostLikely);
};

// ---- Curves for the charts -----------------------------------------------------------------------------

export type Point = readonly [number, number];

/** n + 1 evenly spaced samples of f on [x0, x1]; non-finite values are dropped. */
export function sampleCurve(f: (x: number) => number, x0: number, x1: number, n = 160): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = f(x);
    if (Number.isFinite(y)) points.push([x, y]);
  }
  return points;
}
