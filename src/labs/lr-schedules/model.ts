/**
 * Pure math of the lr-schedules lab. No React, no DOM.
 *
 * - `learningRate` / `schedule`: the learning-rate schedule eta_t (linear warmup, then constant, step decay,
 *   exponential decay or cosine annealing).
 * - `simulate`: SGD on a small noisy problem with D = 10 parameters. Each parameter has the loss
 *   l(theta) = a/2 theta^2 + b/4 theta^4 and the total loss is the mean of the D terms. The gradient estimate of
 *   parameter i is g_{t,i} = l'(theta_{t,i}) + sigma * xi_{t,i}, with xi_{t,i} ~ N(0, 1) from a seeded generator.
 *   The noise depends only on the seed, so two schedules run on the SAME noise (a fair comparison).
 *   Using D = 10 copies averages the loss and makes the curves less jagged than a single parameter would.
 */

export type ScheduleKind = 'constant' | 'step' | 'exponential' | 'cosine';
export const scheduleKinds: readonly ScheduleKind[] = ['constant', 'step', 'exponential', 'cosine'];

/** Number of parameters of the toy problem. */
export const DIM = 10;
/** Number of SGD steps of every run. */
export const TOTAL_STEPS = 200;
/** The final loss is the mean of the loss over the last FINAL_WINDOW steps (a single step is too noisy). */
export const FINAL_WINDOW = 20;
/** A run is declared diverged as soon as its loss exceeds this value (or stops being finite). */
export const DIVERGED_LOSS = 1e6;

export interface ScheduleParams {
  kind: ScheduleKind;
  /** Peak learning rate eta_max (also the constant value). */
  etaMax: number;
  /** Number of linear warmup steps W (0 = no warmup). */
  warmup: number;
  /** Decay factor gamma in (0, 1) of the step and exponential schedules. */
  gamma: number;
  /** Interval S (in steps) after which the step schedule multiplies by gamma; the exponential one multiplies by gamma every S steps, smoothly. */
  interval: number;
  /** Floor of the cosine schedule. */
  etaMin: number;
}

/**
 * Learning rate used for the update of step t (t = 0, 1, ..., total - 1).
 *
 * Warmup (t < W):  eta_t = eta_max (t + 1) / W.
 * After warmup, with s = t - W and T' = total - W:
 *   constant:     eta_max
 *   step:         eta_max * gamma^floor(s / S)
 *   exponential:  eta_max * gamma^(s / S)
 *   cosine:       eta_min + (eta_max - eta_min) (1 + cos(pi s / T')) / 2
 */
export function learningRate(t: number, p: ScheduleParams, total: number = TOTAL_STEPS): number {
  const warmup = Math.max(0, Math.min(Math.round(p.warmup), total - 1));
  if (t < warmup) return (p.etaMax * (t + 1)) / warmup;
  const s = t - warmup;
  switch (p.kind) {
    case 'constant':
      return p.etaMax;
    case 'step':
      return p.etaMax * Math.pow(p.gamma, Math.floor(s / p.interval));
    case 'exponential':
      return p.etaMax * Math.pow(p.gamma, s / p.interval);
    case 'cosine': {
      const horizon = total - warmup;
      return p.etaMin + ((p.etaMax - p.etaMin) * (1 + Math.cos((Math.PI * s) / horizon))) / 2;
    }
  }
}

/** eta_0, ..., eta_{total-1}. */
export function schedule(p: ScheduleParams, total: number = TOTAL_STEPS): number[] {
  return Array.from({ length: total }, (_, t) => learningRate(t, p, total));
}

// ---- Seeded noise ------------------------------------------------------------------------------------------------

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

/** `count` standard normal numbers (Box-Muller) from the seeded stream. */
export function gaussians(seed: number, count: number): number[] {
  const rng = mulberry32(seed);
  const out: number[] = [];
  while (out.length < count) {
    const u1 = 1 - rng(); // in (0, 1]
    const u2 = rng();
    const r = Math.sqrt(-2 * Math.log(u1));
    out.push(r * Math.cos(2 * Math.PI * u2));
    if (out.length < count) out.push(r * Math.sin(2 * Math.PI * u2));
  }
  return out;
}

// ---- The noisy problem -------------------------------------------------------------------------------------------

export interface Problem {
  /** Quadratic coefficient: the curvature at the minimum is a. */
  a: number;
  /** Quartic coefficient: b > 0 makes the loss sharper far from the minimum. */
  b: number;
  /** Starting value of every parameter, theta_{0,i}. */
  theta0: number;
  /** Standard deviation of the gradient noise. */
  sigma: number;
}

export const lossAt = (pr: Problem, theta: number): number => (pr.a / 2) * theta * theta + (pr.b / 4) * theta ** 4;
export const gradAt = (pr: Problem, theta: number): number => pr.a * theta + pr.b * theta ** 3;
/** Curvature L''(theta). */
export const curvatureAt = (pr: Problem, theta: number): number => pr.a + 3 * pr.b * theta * theta;

export interface Run {
  /** Learning rate of every step actually performed. */
  eta: number[];
  /** Root-mean-square of the parameters after 0, 1, ..., n steps (n = number of steps performed). */
  rms: number[];
  /** L(theta_0), ..., L(theta_n): the true (noise-free) loss, averaged over the D parameters. */
  loss: number[];
  diverged: boolean;
  /** Step at which the loss crossed DIVERGED_LOSS, if diverged. */
  divergedAt?: number;
  /** Mean loss over the last FINAL_WINDOW steps (Infinity if diverged). */
  finalLoss: number;
  /** Largest loss reached (capped at the divergence threshold's neighbourhood). */
  peakLoss: number;
}

/**
 * SGD theta_{t+1} = theta_t - eta_t g_t, parameter by parameter, with g_t = l'(theta_t) + sigma xi_t.
 * Stops early (and flags `diverged`) when the loss exceeds DIVERGED_LOSS or is not finite.
 */
export function simulate(pr: Problem, p: ScheduleParams, seed: number, total: number = TOTAL_STEPS): Run {
  const xi = gaussians(seed, total * DIM);
  const etas = schedule(p, total);
  let theta = Array.from({ length: DIM }, () => pr.theta0);
  const meanLoss = (th: number[]) => th.reduce((s, v) => s + lossAt(pr, v), 0) / DIM;
  const rmsOf = (th: number[]) => Math.sqrt(th.reduce((s, v) => s + v * v, 0) / DIM);
  const rms = [rmsOf(theta)];
  const loss = [meanLoss(theta)];
  const eta: number[] = [];
  let diverged = false;
  let divergedAt: number | undefined;
  for (let t = 0; t < total; t++) {
    theta = theta.map((v, i) => v - etas[t] * (gradAt(pr, v) + pr.sigma * xi[t * DIM + i]));
    eta.push(etas[t]);
    const l = meanLoss(theta);
    rms.push(rmsOf(theta));
    loss.push(l);
    if (!Number.isFinite(l) || l > DIVERGED_LOSS) {
      diverged = true;
      divergedAt = t + 1;
      break;
    }
  }
  const tail = loss.slice(-FINAL_WINDOW);
  const finalLoss = diverged ? Infinity : tail.reduce((s, v) => s + v, 0) / tail.length;
  const finite = loss.filter((v) => Number.isFinite(v));
  return { eta, rms, loss, diverged, divergedAt, finalLoss, peakLoss: finite.length ? Math.max(...finite) : Infinity };
}

/** Expected stationary loss of constant-eta SGD on the quadratic (b = 0): eta sigma^2 / (2 (2 - eta a)), valid for eta a < 2. */
export function noiseFloor(a: number, sigma: number, eta: number): number {
  return (eta * sigma * sigma) / (2 * (2 - eta * a));
}

export type Outcome = 'converged' | 'noisy' | 'diverged';

/** A finished run whose final loss is below this counts as converged. */
export const CONVERGED_BELOW = 0.015;

export function classify(run: Run): Outcome {
  if (run.diverged) return 'diverged';
  return run.finalLoss < CONVERGED_BELOW ? 'converged' : 'noisy';
}

// ---- Comparison run ----------------------------------------------------------------------------------------------

/** What the dashed curves show next to the chosen schedule. */
export type CompareMode = 'none' | 'constant' | 'noWarmup';
export const compareModes: readonly CompareMode[] = ['none', 'constant', 'noWarmup'];

/** Schedule of the comparison run: constant at eta_max (no warmup), the same schedule without warmup, or none. */
export function comparisonSchedule(p: ScheduleParams, mode: CompareMode): ScheduleParams | null {
  if (mode === 'constant') return { ...p, kind: 'constant', warmup: 0 };
  if (mode === 'noWarmup') return { ...p, warmup: 0 };
  return null;
}
