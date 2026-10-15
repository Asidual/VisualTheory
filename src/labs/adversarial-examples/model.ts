/**
 * Attacks on the CNN of lesson 4.4 for the `adversarial-examples` lab. The network, its forward pass and the
 * input-gradient code come from `../mnist-live/model` and `../cnn-interpretability/model` (both read-only); what they
 * do not have lives here: the gradient of the cross-entropy loss with respect to the pixels, FGSM, random sign noise,
 * PGD (untargeted and targeted) with the projection onto the L∞ ball, and the accuracy-versus-ε curves.
 * No DOM, no React: every function is pure and deterministic (random numbers come from a seeded generator).
 */
import { backward, makeRng } from '../cnn-interpretability/model';
import { CLASSES, forward, ranking, type Network } from '../mnist-live/model';
import type { Sample } from '../mnist-live/scene';

export const PIXELS = 784;
export { CLASSES, makeRng, forward, ranking };
export type { Network, Sample };

/** The image of a stored test sample, with pixels in [0, 1]. */
export const sampleImage = (sample: Sample): Float64Array => Float64Array.from(sample.pixels, (v) => v / 255);

// ---- Loss and its gradient with respect to the pixels ------------------------------------------------

/** Cross-entropy of the softmax of `logits` against the class `label`: log Σ_k e^{z_k} − z_label (stable). */
export function crossEntropy(logits: ArrayLike<number>, label: number): number {
  let max = -Infinity;
  for (let i = 0; i < logits.length; i++) max = Math.max(max, logits[i]);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) sum += Math.exp(logits[i] - max);
  return max + Math.log(sum) - logits[label];
}

export interface Evaluation {
  /** Cross-entropy against `label`. */
  loss: number;
  probabilities: Float64Array;
  logits: Float64Array;
  prediction: number;
  confidence: number;
}

/** Forward pass and the quantities the lab shows from it. */
export function evaluate(network: Network, x: ArrayLike<number>, label: number): Evaluation {
  const act = forward(network, x);
  const best = ranking(act.probabilities)[0];
  return { loss: crossEntropy(act.logits, label), probabilities: act.probabilities, logits: act.logits, prediction: best, confidence: act.probabilities[best] };
}

/**
 * ∇ₓ ℒ(x, label) = Σ_k (p_k − y_k) ∂z_k/∂x, with y the one-hot vector of `label`. The backward pass of the
 * interpretability lab gives the gradient of ONE score z_c, starting from the dense row c; it is linear in that row, so
 * the weighted sum over the ten classes is a single backward pass started from the row Σ_k (p_k − y_k) W_k, which is
 * ten times cheaper (the tests check it against the sum of ten separate passes and against finite differences).
 */
export function lossGradient(network: Network, x: ArrayLike<number>, label: number): { grad: Float64Array; evaluation: Evaluation } {
  const act = forward(network, x);
  const flat = network.wd.length / CLASSES;
  const row = new Float64Array(flat);
  for (let k = 0; k < CLASSES; k++) {
    const weight = act.probabilities[k] - (k === label ? 1 : 0);
    if (weight === 0) continue;
    for (let i = 0; i < flat; i++) row[i] += weight * network.wd[k * flat + i];
  }
  const grad = backward({ ...network, wd: row }, act, 0).input;
  const best = ranking(act.probabilities)[0];
  const evaluation: Evaluation = {
    loss: crossEntropy(act.logits, label),
    probabilities: act.probabilities,
    logits: act.logits,
    prediction: best,
    confidence: act.probabilities[best],
  };
  return { grad, evaluation };
}

// ---- Perturbations ------------------------------------------------------------------------------------

export const clip01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** FGSM (Goodfellow et al. 2015): x + ε sign(∇ₓℒ), clipped to the legal pixel range [0, 1]. */
export function fgsm(x: ArrayLike<number>, grad: ArrayLike<number>, eps: number): Float64Array {
  return Float64Array.from({ length: x.length }, (_, i) => clip01(x[i] + eps * Math.sign(grad[i])));
}

/** Projection onto the L∞ ball of radius ε around `x`, then clipping to [0, 1]. */
export function projectLinf(xAdv: ArrayLike<number>, x: ArrayLike<number>, eps: number): Float64Array {
  return Float64Array.from({ length: x.length }, (_, i) => clip01(Math.min(x[i] + eps, Math.max(x[i] - eps, xAdv[i]))));
}

/** One random sign (−1 or +1) per pixel, from a seeded generator. */
export function randomSigns(seed: number, n = PIXELS): Float64Array {
  const rng = makeRng(seed);
  return Float64Array.from({ length: n }, () => (rng() < 0.5 ? -1 : 1));
}

/** Random-sign noise of size ε: x + ε s, clipped to [0, 1]. */
export function noisy(x: ArrayLike<number>, signs: ArrayLike<number>, eps: number): Float64Array {
  return Float64Array.from({ length: x.length }, (_, i) => clip01(x[i] + eps * signs[i]));
}

/** Seed of the random signs of a sample (fixed per sample, so that moving ε only rescales the same pattern). */
export const noiseSeed = (sampleIndex: number): number => 1000 + sampleIndex;

export interface Norms {
  /** max |δ_i| */
  linf: number;
  /** sqrt(Σ δ_i²) */
  l2: number;
}

/** L∞ and L2 norms of δ = a − b. */
export function norms(a: ArrayLike<number>, b: ArrayLike<number>): Norms {
  let linf = 0;
  let sq = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    linf = Math.max(linf, Math.abs(d));
    sq += d * d;
  }
  return { linf, l2: Math.sqrt(sq) };
}

/** The perturbation x_adv − x (after clipping), 784 numbers. */
export const difference = (xAdv: ArrayLike<number>, x: ArrayLike<number>): Float64Array =>
  Float64Array.from({ length: x.length }, (_, i) => xAdv[i] - x[i]);

// ---- PGD ----------------------------------------------------------------------------------------------

export interface PgdParams {
  eps: number;
  /** Step size α. */
  alpha: number;
  /** Number of steps K. */
  steps: number;
  /** Targeted attack: descend ℒ(x, target) instead of ascending ℒ(x, label). */
  targeted: boolean;
  target: number;
}

export interface AttackStep extends Evaluation {
  /** The image after t steps (t = 0 is the clean image). */
  x: Float64Array;
  linf: number;
  l2: number;
}

/**
 * Projected gradient descent (Madry et al. 2018) from the clean image (no random start, so that the run is
 * deterministic): x_{t+1} = clip[0,1]( Π_{B∞(x, ε)}( x_t ± α sign(∇ₓℒ(x_t)) ) ), with + and the true label for the
 * untargeted attack, − and the target class for the targeted one. `steps[t]` describes the image after t steps; its
 * `loss` is the loss the attack works on (against the label, or against the target). With K = 1 and α = ε it is FGSM.
 */
export function pgd(network: Network, x: ArrayLike<number>, label: number, params: PgdParams): AttackStep[] {
  const goal = params.targeted ? params.target : label;
  const direction = params.targeted ? -1 : 1;
  const clean = Float64Array.from(x);
  let current: Float64Array = clean;
  const result: AttackStep[] = [];
  for (let t = 0; t <= params.steps; t++) {
    let evaluation: Evaluation;
    let grad: Float64Array | null = null;
    if (t < params.steps) {
      const out = lossGradient(network, current, goal);
      evaluation = out.evaluation;
      grad = out.grad;
    } else {
      evaluation = evaluate(network, current, goal);
    }
    result.push({ ...evaluation, x: current, ...norms(current, clean) });
    if (grad) {
      const moved = Float64Array.from(current, (v, i) => v + direction * params.alpha * Math.sign(grad[i]));
      current = projectLinf(moved, clean, params.eps);
    }
  }
  return result;
}

/** True when the attack has reached its goal: a wrong class (untargeted) or the target class (targeted). */
export function succeeded(step: Pick<Evaluation, 'prediction'>, label: number, params: Pick<PgdParams, 'targeted' | 'target'>): boolean {
  return params.targeted ? step.prediction === params.target : step.prediction !== label;
}

// ---- Accuracy versus ε --------------------------------------------------------------------------------

export type AttackKind = 'random' | 'fgsm' | 'pgd';
export const ATTACKS: readonly AttackKind[] = ['random', 'fgsm', 'pgd'];

/** ε values of the robustness curve. */
export const CURVE_EPS: readonly number[] = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3];
/** PGD of the curve: K steps of size α = ε / 4 (so it can travel 2.5 ε before the projection). */
export const CURVE_STEPS = 10;
export const CURVE_ALPHA_FACTOR = 0.25;

/** The image that `kind` produces from sample number `index` at size ε. */
export function attackImage(network: Network, sample: Sample, index: number, kind: AttackKind, eps: number): Float64Array {
  const x = sampleImage(sample);
  if (eps === 0) return x;
  if (kind === 'random') return noisy(x, randomSigns(noiseSeed(index)), eps);
  if (kind === 'fgsm') return fgsm(x, lossGradient(network, x, sample.label).grad, eps);
  const steps = pgd(network, x, sample.label, { eps, alpha: eps * CURVE_ALPHA_FACTOR, steps: CURVE_STEPS, targeted: false, target: 0 });
  return steps[steps.length - 1].x;
}

/** True when the network still classifies sample number `index` correctly after the attack of size ε. */
export function survives(network: Network, sample: Sample, index: number, kind: AttackKind, eps: number): boolean {
  const image = attackImage(network, sample, index, kind, eps);
  return ranking(forward(network, image).probabilities)[0] === sample.label;
}

/** Number of samples the network still classifies correctly after the attack. */
export function correctCount(network: Network, samples: readonly Sample[], kind: AttackKind, eps: number): number {
  return samples.reduce((count, sample, index) => count + (survives(network, sample, index, kind, eps) ? 1 : 0), 0);
}

/** One point of the robustness curve: accuracy (0..1) of `kind` at ε on all the samples. */
export function accuracyAt(network: Network, samples: readonly Sample[], kind: AttackKind, eps: number): number {
  return samples.length === 0 ? 0 : correctCount(network, samples, kind, eps) / samples.length;
}
