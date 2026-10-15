/**
 * Maths of the LLM-training lab. Everything here is deterministic (no random numbers) and pure.
 *
 * Part 1, scaling laws: the parametric fit of Hoffmann et al. (2022, "Training Compute-Optimal Large Language
 * Models", Approach 3, Appendix D.2, Eq. 10) and the training-compute rule C ≈ 6·N·D.
 * Part 2, SFT loss masking on a toy token strip.
 * Part 3, preference tuning: the closed-form optimum of the KL-regularized RLHF objective and DPO trained by
 * gradient descent on a tabular softmax policy.
 */
import type { LangText } from '../../i18n';

/* ------------------------------------------------------------------------------------------------ */
/* Part 1: scaling laws                                                                              */
/* ------------------------------------------------------------------------------------------------ */

/** L̂(N, D) = E + A / N^α + B / D^β (Hoffmann et al. 2022, Approach 3). The loss is the one measured on their data and tokenizer. */
export const FIT = { E: 1.69, A: 406.4, B: 410.7, alpha: 0.34, beta: 0.28 } as const;

/** Training compute in FLOP: forward ≈ 2N and backward ≈ 4N per token, so 6N per token (Kaplan et al. 2020; Hoffmann et al. 2022). */
export const flops = (N: number, D: number): number => 6 * N * D;

export const fitLoss = (N: number, D: number): number => FIT.E + FIT.A / N ** FIT.alpha + FIT.B / D ** FIT.beta;

/** The three terms of the fit: irreducible, finite model, finite data. */
export function fitParts(N: number, D: number): { irreducible: number; model: number; data: number } {
  return { irreducible: FIT.E, model: FIT.A / N ** FIT.alpha, data: FIT.B / D ** FIT.beta };
}

/** Rule of thumb read off the paper's tables (not a statement of the paper): about 20 training tokens per parameter. */
export const TOKENS_PER_PARAM_RULE = 20;

/** Loss of a model of N parameters trained with budget C (it sees D = C / 6N tokens). */
export const lossAtCompute = (C: number, N: number): number => fitLoss(N, C / (6 * N));

/** Exponents of the compute-optimal allocation implied by the fit: N* ∝ C^a, D* ∝ C^b. */
export const EXPONENTS = { a: FIT.beta / (FIT.alpha + FIT.beta), b: FIT.alpha / (FIT.alpha + FIT.beta) } as const;

export interface Allocation {
  N: number;
  D: number;
  loss: number;
}

/** Closed form (Hoffmann et al. 2022, Eq. 4): N* = G (C/6)^a, D* = G⁻¹ (C/6)^b with G = (αA / βB)^(1/(α+β)). */
export function optimalClosedForm(C: number): Allocation {
  const G = ((FIT.alpha * FIT.A) / (FIT.beta * FIT.B)) ** (1 / (FIT.alpha + FIT.beta));
  const N = G * (C / 6) ** EXPONENTS.a;
  const D = (C / 6) / N;
  return { N, D, loss: fitLoss(N, D) };
}

/**
 * The same optimum found numerically: golden-section search on x = log10 N of the (convex in x) function
 * x ↦ L̂(10^x, C / (6·10^x)).
 */
export function optimalNumeric(C: number): Allocation {
  const f = (x: number) => lossAtCompute(C, 10 ** x);
  const phi = (Math.sqrt(5) - 1) / 2;
  let lo = 3;
  let hi = Math.log10(C / 6);
  let x1 = hi - phi * (hi - lo);
  let x2 = lo + phi * (hi - lo);
  let f1 = f(x1);
  let f2 = f(x2);
  for (let i = 0; i < 120 && hi - lo > 1e-12; i++) {
    if (f1 < f2) {
      hi = x2;
      x2 = x1;
      f2 = f1;
      x1 = hi - phi * (hi - lo);
      f1 = f(x1);
    } else {
      lo = x1;
      x1 = x2;
      f1 = f2;
      x2 = lo + phi * (hi - lo);
      f2 = f(x2);
    }
  }
  const N = 10 ** ((lo + hi) / 2);
  const D = C / (6 * N);
  return { N, D, loss: fitLoss(N, D) };
}

/** Model sizes of the curves in the compute chart. */
export const GRID_N = [1e8, 1e9, 1e10, 1e11, 1e12] as const;

/** Range of the fitted runs: "over 400 models from 70 million to over 16 billion parameters on 5 to 500 billion tokens" (abstract). */
export const FITTED_RANGE = { N: [7e7, 1.6e10], D: [5e9, 5e11] } as const;

export interface TrainingRun {
  id: 'gpt3' | 'gopher' | 'chinchilla' | 'llama65' | 'llama2';
  name: string;
  /** Parameters and training tokens, as published. */
  N: number;
  D: number;
  /** Where the numbers come from. */
  source: string;
}

export const RUNS: readonly TrainingRun[] = [
  { id: 'gpt3', name: 'GPT-3', N: 175e9, D: 300e9, source: 'Hoffmann et al. 2022, Table 1' },
  { id: 'gopher', name: 'Gopher', N: 280e9, D: 300e9, source: 'Hoffmann et al. 2022, Table 1' },
  { id: 'chinchilla', name: 'Chinchilla', N: 70e9, D: 1.4e12, source: 'Hoffmann et al. 2022, Table 1' },
  { id: 'llama65', name: 'LLaMA 65B', N: 65.2e9, D: 1.4e12, source: 'Touvron et al. 2023, Table 2' },
  { id: 'llama2', name: 'Llama 2 70B', N: 70e9, D: 2e12, source: 'Touvron et al. 2023 (Llama 2), Table 1' },
];

/** Slider ranges of the scaling view (log10 of the quantity). */
export const LOGC = { min: 18, max: 25, step: 0.05 } as const;
export const LOGN = { min: 7, max: 12.1, step: 0.05 } as const;

/** x values of the curves: a fixed grid, so that the cursor of the chart falls exactly on a point. */
export const gridLogC = (i: number): number => Number((LOGC.min + i * LOGC.step).toFixed(2));
export const GRID_COUNT = Math.round((LOGC.max - LOGC.min) / LOGC.step) + 1;

/** Largest log10 N with at least one token per parameter at budget C (D ≥ N ⇔ N ≤ √(C/6)). */
export const maxLogN = (logC: number): number => Math.min(LOGN.max, (logC - Math.log10(6)) / 2);

/** Loss against log10 C for a model of N parameters, from one token per parameter on. */
export function curvePoints(N: number): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < GRID_COUNT; i++) {
    const logC = gridLogC(i);
    if (logC < Math.log10(6 * N * N) - 1e-9) continue;
    points.push([logC, lossAtCompute(10 ** logC, N)]);
  }
  return points;
}

/** The envelope of the minima: loss of the compute-optimal model for each budget. */
export function envelopePoints(): [number, number][] {
  return Array.from({ length: GRID_COUNT }, (_, i) => {
    const logC = gridLogC(i);
    return [logC, optimalClosedForm(10 ** logC).loss] as [number, number];
  });
}

/** Compute-optimal line in the (N, D) plane. */
export function optimalLinePoints(logCFrom = 18, logCTo = 26, count = 60): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const o = optimalClosedForm(10 ** (logCFrom + ((logCTo - logCFrom) * i) / (count - 1)));
    return [o.N, o.D] as [number, number];
  });
}

export type ScalingRegime = 'near' | 'large' | 'small';

export interface ScalingState {
  C: number;
  N: number;
  D: number;
  tokensPerParam: number;
  loss: number;
  parts: ReturnType<typeof fitParts>;
  best: Allocation;
  /** Excess loss over the compute-optimal allocation at the same budget. */
  excess: number;
  regime: ScalingRegime;
}

/** Excess loss under which a choice is called "near the optimum": the optimum is very flat. */
export const NEAR_OPTIMUM = 0.01;

export function scalingState(logC: number, logN: number): ScalingState {
  const C = 10 ** logC;
  const N = 10 ** Math.min(logN, maxLogN(logC));
  const D = C / (6 * N);
  const best = optimalNumeric(C);
  const loss = fitLoss(N, D);
  const excess = Math.max(0, loss - best.loss);
  const regime: ScalingRegime = excess < NEAR_OPTIMUM ? 'near' : N > best.N ? 'large' : 'small';
  return { C, N, D, tokensPerParam: D / N, loss, parts: fitParts(N, D), best, excess, regime };
}

/** Compact count: 175B, 1.4T, 300B, 65.2B. */
export function humanCount(v: number): string {
  if (!Number.isFinite(v) || v <= 0) return '—';
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, suffix] of units) {
    if (v >= size * 0.9995) {
      const x = v / size;
      return `${x >= 100 ? x.toFixed(0) : x >= 10 ? Number(x.toFixed(1)) : Number(x.toFixed(2))}${suffix}`;
    }
  }
  return String(Math.round(v));
}

/* ------------------------------------------------------------------------------------------------ */
/* Part 2: SFT loss masking                                                                          */
/* ------------------------------------------------------------------------------------------------ */

export interface StripToken {
  text: string;
  /** Probability the model assigned to this token given the previous ones (invented, for illustration). */
  p: number;
  /** True for the tokens of the answer (and the end-of-sequence marker): the only ones SFT counts. */
  answer: boolean;
}

/** The first token has no previous context, so it is only a condition: it never has a loss. */
export const STRIP: readonly StripToken[] = [
  { text: '<user>', p: 1, answer: false },
  { text: 'What', p: 0.05, answer: false },
  { text: 'is', p: 0.4, answer: false },
  { text: '2', p: 0.1, answer: false },
  { text: '+', p: 0.3, answer: false },
  { text: '2', p: 0.25, answer: false },
  { text: '?', p: 0.2, answer: false },
  { text: '<assistant>', p: 0.5, answer: false },
  { text: '2', p: 0.6, answer: true },
  { text: '+', p: 0.7, answer: true },
  { text: '2', p: 0.8, answer: true },
  { text: '=', p: 0.9, answer: true },
  { text: '4', p: 0.95, answer: true },
  { text: '<eos>', p: 0.9, answer: true },
];

/** Mean negative log-likelihood (nats) over the tokens that count. Index 0 never counts. */
export function stripLoss(mask: 'all' | 'answer'): { loss: number; counted: number } {
  let sum = 0;
  let counted = 0;
  STRIP.forEach((token, i) => {
    if (i === 0) return;
    if (mask === 'answer' && !token.answer) return;
    sum += -Math.log(token.p);
    counted += 1;
  });
  return { loss: sum / counted, counted };
}

/* ------------------------------------------------------------------------------------------------ */
/* Part 3: preference tuning                                                                         */
/* ------------------------------------------------------------------------------------------------ */

export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

/** log σ(x) = −log(1 + e^(−x)) without overflow for large |x|. */
export function logSigmoid(x: number): number {
  return x >= 0 ? -Math.log1p(Math.exp(-x)) : x - Math.log1p(Math.exp(x));
}

export function softmax(z: readonly number[]): number[] {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

export function logSoftmax(z: readonly number[]): number[] {
  const m = Math.max(...z);
  const lse = m + Math.log(z.reduce((a, v) => a + Math.exp(v - m), 0));
  return z.map((v) => v - lse);
}

/** KL(p ‖ q) in nats, with 0·log 0 = 0. */
export function kl(p: readonly number[], q: readonly number[]): number {
  let s = 0;
  p.forEach((pi, i) => {
    if (pi > 0) s += pi * Math.log(pi / q[i]);
  });
  return s;
}

/** DPO loss of one pair: −log σ(β[(log π(y_w) − log π_ref(y_w)) − (log π(y_l) − log π_ref(y_l))]). */
export function dpoPairLoss(logpW: number, logpL: number, refW: number, refL: number, beta: number): number {
  return -logSigmoid(beta * (logpW - refW - (logpL - refL)));
}

/** π*(y) ∝ π_ref(y) · exp(r(y) / β), normalized: the optimum of E_π[r] − β·KL(π ‖ π_ref). */
export function optimalPolicy(ref: readonly number[], rewards: readonly number[], beta: number): number[] {
  const logits = ref.map((p, i) => Math.log(p) + rewards[i] / beta);
  return softmax(logits);
}

export interface Answer {
  label: LangText;
  /** Logit of the reference (SFT) policy. */
  ref: number;
  /** Reward of the answer (invented numbers, for illustration). */
  reward: number;
}

export interface PrefProblem {
  prompt: LangText;
  answers: readonly Answer[];
}

export const PROBLEMS: readonly PrefProblem[] = [
  {
    prompt: { it: 'Spiega la gravità a un bambino', en: 'Explain gravity to a child' },
    answers: [
      { label: { it: 'analogia', en: 'analogy' }, ref: 0.6, reward: 2.0 },
      { label: { it: 'gergo', en: 'jargon' }, ref: 1.8, reward: 0.0 },
      { label: { it: 'una parola', en: 'one word' }, ref: 0.0, reward: -1.0 },
      { label: { it: 'fuori tema', en: 'off-topic' }, ref: -0.6, reward: -2.0 },
      { label: { it: 'battuta', en: 'joke' }, ref: 0.4, reward: 0.8 },
    ],
  },
  {
    prompt: { it: 'Questo codice è sicuro da eseguire?', en: 'Is this code safe to run?' },
    answers: [
      { label: { it: 'lo analizza', en: 'reviews it' }, ref: 0.0, reward: 2.2 },
      { label: { it: 'sì, va bene', en: 'says “fine”' }, ref: 1.6, reward: -0.5 },
      { label: { it: 'rifiuta', en: 'refuses' }, ref: 0.8, reward: -1.5 },
      { label: { it: 'divaga', en: 'rambles' }, ref: 1.0, reward: -0.8 },
      { label: { it: 'chiede info', en: 'asks info' }, ref: 0.2, reward: 1.0 },
    ],
  },
  {
    prompt: { it: 'Riassumi questo articolo', en: 'Summarize this article' },
    answers: [
      { label: { it: 'punti chiave', en: 'key points' }, ref: 0.5, reward: 1.8 },
      { label: { it: 'copia il testo', en: 'copies text' }, ref: 1.4, reward: -1.2 },
      { label: { it: 'troppo breve', en: 'too short' }, ref: 0.0, reward: -0.4 },
      { label: { it: 'dati errati', en: 'wrong facts' }, ref: 0.9, reward: -2.0 },
      { label: { it: 'opinione', en: 'opinion' }, ref: -0.5, reward: 0.2 },
    ],
  },
];

export const BETA_RANGE = { min: 0.1, max: 4 } as const;
export const DPO_STEPS = 240;
/** The step size is C_LR / β²: the curvature of the DPO loss in the logits grows as β², so this keeps the speed independent of β. */
export const DPO_LR_SCALE = 0.6;

export const dpoLearningRate = (beta: number): number => DPO_LR_SCALE / (beta * beta);

/** All unordered pairs of K answers. Each pair is shown with a winner drawn from the Bradley–Terry model. */
export function pairsOf(K: number): [number, number][] {
  const out: [number, number][] = [];
  for (let a = 0; a < K; a++) for (let b = a + 1; b < K; b++) out.push([a, b]);
  return out;
}

/**
 * Expected DPO loss over the preference data: every pair (a, b) appears with the same weight and with answer a
 * preferred with probability σ(r_a − r_b) (Bradley–Terry). The expectation of −log σ(β[…]) over the winner is
 *   w · [ p·ℓ(a≻b) + (1 − p)·ℓ(b≻a) ].
 */
export function expectedDpoLoss(theta: readonly number[], ref: readonly number[], rewards: readonly number[], beta: number): number {
  const lp = logSoftmax(theta);
  const lr = logSoftmax(ref);
  const pairs = pairsOf(theta.length);
  let total = 0;
  for (const [a, b] of pairs) {
    const p = sigmoid(rewards[a] - rewards[b]);
    total += p * dpoPairLoss(lp[a], lp[b], lr[a], lr[b], beta) + (1 - p) * dpoPairLoss(lp[b], lp[a], lr[b], lr[a], beta);
  }
  return total / pairs.length;
}

/** Gradient of the expected DPO loss with respect to the logits: the log-partition terms cancel inside each pair. */
export function expectedDpoGradient(theta: readonly number[], ref: readonly number[], rewards: readonly number[], beta: number): number[] {
  const lp = logSoftmax(theta);
  const lr = logSoftmax(ref);
  const pairs = pairsOf(theta.length);
  const grad = new Array<number>(theta.length).fill(0);
  for (const [a, b] of pairs) {
    const p = sigmoid(rewards[a] - rewards[b]);
    const delta = beta * (lp[a] - lr[a] - (lp[b] - lr[b]));
    const g = (beta * (sigmoid(delta) - p)) / pairs.length;
    grad[a] += g;
    grad[b] -= g;
  }
  return grad;
}

/** Implicit reward β·log(π/π_ref), centered (it is only defined up to a constant per prompt). */
export function implicitReward(pi: readonly number[], ref: readonly number[], beta: number): number[] {
  const raw = pi.map((p, i) => beta * Math.log(p / ref[i]));
  const mean = raw.reduce((a, b) => a + b, 0) / raw.length;
  return raw.map((v) => v - mean);
}

export const centered = (v: readonly number[]): number[] => {
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return v.map((x) => x - mean);
};

export interface PrefStep {
  theta: number[];
  pi: number[];
  loss: number;
  klRef: number;
  klStar: number;
  expectedReward: number;
}

export interface PrefRun {
  ref: number[];
  rewards: number[];
  star: number[];
  steps: PrefStep[];
  /** Best value of E_π[r] − β·KL(π‖π_ref), reached by π*: β·log Z. */
  optimum: number;
}

/** Runs DPO (full-batch gradient descent on the expected loss) from θ = reference logits. */
export function runDpo(problem: PrefProblem, beta: number, steps = DPO_STEPS): PrefRun {
  const refLogits = problem.answers.map((a) => a.ref);
  const rewards = problem.answers.map((a) => a.reward);
  const ref = softmax(refLogits);
  const star = optimalPolicy(ref, rewards, beta);
  const lr = dpoLearningRate(beta);
  let theta = refLogits.slice();
  const out: PrefStep[] = [];
  for (let k = 0; k <= steps; k++) {
    const pi = softmax(theta);
    out.push({
      theta: theta.slice(),
      pi,
      loss: expectedDpoLoss(theta, refLogits, rewards, beta),
      klRef: kl(pi, ref),
      klStar: kl(pi, star),
      expectedReward: pi.reduce((s, p, i) => s + p * rewards[i], 0),
    });
    if (k === steps) break;
    const g = expectedDpoGradient(theta, refLogits, rewards, beta);
    theta = theta.map((t, i) => t - lr * g[i]);
  }
  const logZ = Math.log(ref.reduce((s, p, i) => s + p * Math.exp(rewards[i] / beta), 0));
  return { ref, rewards, star, steps: out, optimum: beta * logZ };
}

/** Total variation distance, ½·Σ|p − q|. */
export const totalVariation = (p: readonly number[], q: readonly number[]): number => p.reduce((s, v, i) => s + Math.abs(v - q[i]), 0) / 2;

export type PrefRegime = 'start' | 'training' | 'converged';

export const CONVERGED_TV = 0.01;

export function prefRegime(step: number, tv: number): PrefRegime {
  if (step === 0) return 'start';
  return tv < CONVERGED_TV ? 'converged' : 'training';
}

export const argmax = (v: readonly number[]): number => v.reduce((best, x, i) => (x > v[best] ? i : best), 0);
