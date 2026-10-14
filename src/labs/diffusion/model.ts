/**
 * Pure math of the diffusion lab: a 2D data distribution that is a mixture of isotropic Gaussians, so that the noised
 * marginal q(x_t) is again a Gaussian mixture. Its score and the optimal denoiser E[x_0 | x_t] have closed forms:
 * the lab runs DDPM and DDIM with this IDEAL denoiser (a real model is a network trained to approximate it).
 * No React, no DOM, every random number comes from a seeded generator.
 *
 * Notation (same as the lesson): beta_t variance of the noise added at step t, alpha_t = 1 - beta_t,
 * abar_t = prod_{s<=t} alpha_s (`ab[t]`), x_t = sqrt(abar_t) x_0 + sqrt(1 - abar_t) eps.
 */

export type Vec2 = readonly [number, number];

// ---- Constants --------------------------------------------------------------------------------------------------

/** Number of diffusion timesteps of the base schedule (Ho et al. 2020). */
export const T = 1000;
/** Number of sample points in every cloud. */
export const POINTS = 300;
/** Number of highlighted points whose paths are drawn. */
export const HIGHLIGHTS = 4;
export const SEED = 7;
/** The quality readout counts a sample as good when it lies within this many component std. dev. of a mode. */
export const GOOD_RADIUS = 3;
/** Allowed numbers of sampling steps (every one divides T, so the timesteps are evenly spaced). */
export const STEP_CHOICES = [5, 10, 20, 50, 100, 200, 500, 1000] as const;

export type ScheduleKind = 'linear' | 'cosine';
export type Sampler = 'ddpm' | 'ddim';
export type PresetId = 'two' | 'ring' | 'smiley';

// ---- Data distributions -----------------------------------------------------------------------------------------

export interface Preset {
  id: PresetId;
  /** Means of the components (equal weights). */
  centers: readonly Vec2[];
  /** Std. dev. of each (isotropic) component. */
  sigma: number;
}

const ringCenters = (n: number, radius: number): Vec2[] =>
  Array.from({ length: n }, (_, i) => [radius * Math.cos((2 * Math.PI * i) / n), radius * Math.sin((2 * Math.PI * i) / n)] as const);

const smileyCenters = (): Vec2[] => {
  const outline = ringCenters(12, 1.05);
  const eyes: Vec2[] = [
    [-0.38, 0.32],
    [0.38, 0.32],
  ];
  const mouth = Array.from({ length: 7 }, (_, i) => {
    const angle = ((200 + (140 * i) / 6) * Math.PI) / 180;
    return [0.58 * Math.cos(angle), 0.58 * Math.sin(angle) + 0.05] as const;
  });
  return [...outline, ...eyes, ...mouth];
};

export const presets: Record<PresetId, Preset> = {
  two: { id: 'two', centers: [[-0.7, 0], [0.7, 0]], sigma: 0.15 },
  ring: { id: 'ring', centers: ringCenters(8, 1), sigma: 0.08 },
  smiley: { id: 'smiley', centers: smileyCenters(), sigma: 0.05 },
};
export const presetIds: readonly PresetId[] = ['two', 'ring', 'smiley'];

// ---- Noise schedules --------------------------------------------------------------------------------------------

export interface Schedule {
  /** beta[t] for t = 1..T (beta[0] = 0). */
  beta: number[];
  /** ab[t] = abar_t = prod_{s<=t}(1 - beta_s) for t = 0..T (ab[0] = 1). */
  ab: number[];
}

/** Cumulative product abar_t from a list beta[1..T] (index 0 unused). */
export function alphaBar(beta: readonly number[]): number[] {
  const ab = [1];
  for (let t = 1; t < beta.length; t++) ab.push(ab[t - 1] * (1 - beta[t]));
  return ab;
}

/** Linear schedule of Ho et al.: beta from 1e-4 to 0.02. */
export function linearBetas(steps = T, first = 1e-4, last = 0.02): number[] {
  return [0, ...Array.from({ length: steps }, (_, i) => (steps === 1 ? first : first + ((last - first) * i) / (steps - 1)))];
}

/** Cosine schedule of Nichol and Dhariwal: abar_t = f(t)/f(0) with f(t) = cos^2(((t/T + s)/(1 + s)) pi/2), beta clipped at 0.999. */
export function cosineBetas(steps = T, offset = 0.008): number[] {
  const f = (t: number) => Math.cos((((t / steps + offset) / (1 + offset)) * Math.PI) / 2) ** 2;
  return [0, ...Array.from({ length: steps }, (_, i) => Math.min(0.999, 1 - f(i + 1) / f(i)))];
}

const scheduleCache = new Map<ScheduleKind, Schedule>();
export function getSchedule(kind: ScheduleKind): Schedule {
  let schedule = scheduleCache.get(kind);
  if (!schedule) {
    const beta = kind === 'linear' ? linearBetas() : cosineBetas();
    schedule = { beta, ab: alphaBar(beta) };
    scheduleCache.set(kind, schedule);
  }
  return schedule;
}

const clampT = (t: number) => Math.min(T, Math.max(0, Math.round(t)));

// ---- Seeded random numbers --------------------------------------------------------------------------------------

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

/** Standard normal numbers (Box-Muller) from a seed. */
export function normalStream(seed: number): () => number {
  const uniform = mulberry32(seed);
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    const u = Math.max(uniform(), 1e-12);
    const v = uniform();
    const radius = Math.sqrt(-2 * Math.log(u));
    spare = radius * Math.sin(2 * Math.PI * v);
    return radius * Math.cos(2 * Math.PI * v);
  };
}

export interface Cloud {
  /** Flat [x, y, x, y, ...]. */
  data: Float64Array;
  /** Index of the mixture component each data point came from. */
  component: Int32Array;
  /** Flat standard normal noise, one pair per point (for the forward process). */
  eps: Float64Array;
}

/** Samples `count` points from the mixture and one noise vector for each, all from `seed`. */
export function makeCloud(preset: Preset, count = POINTS, seed = SEED): Cloud {
  const uniform = mulberry32(seed);
  const normal = normalStream(seed + 1);
  const noise = normalStream(seed + 2);
  const data = new Float64Array(2 * count);
  const component = new Int32Array(count);
  const eps = new Float64Array(2 * count);
  const k = preset.centers.length;
  for (let i = 0; i < count; i++) {
    const c = Math.min(k - 1, Math.floor(uniform() * k));
    component[i] = c;
    data[2 * i] = preset.centers[c][0] + preset.sigma * normal();
    data[2 * i + 1] = preset.centers[c][1] + preset.sigma * normal();
    eps[2 * i] = noise();
    eps[2 * i + 1] = noise();
  }
  return { data, component, eps };
}

// ---- Forward process --------------------------------------------------------------------------------------------

/** x_t = sqrt(abar_t) x_0 + sqrt(1 - abar_t) eps for every point of the cloud. */
export function forwardCloud(cloud: Cloud, abar: number): Float64Array {
  const a = Math.sqrt(abar);
  const b = Math.sqrt(Math.max(0, 1 - abar));
  const out = new Float64Array(cloud.data.length);
  for (let i = 0; i < out.length; i++) out[i] = a * cloud.data[i] + b * cloud.eps[i];
  return out;
}

// ---- The ideal denoiser (closed form) ---------------------------------------------------------------------------

export interface Denoised {
  /** E[x_0 | x_t = x]. */
  x0: [number, number];
  /** Score grad log q(x_t) at x. */
  score: [number, number];
  /** Noise prediction eps = (x - sqrt(abar) x0) / sqrt(1 - abar), equal to -sqrt(1 - abar) * score. */
  eps: [number, number];
}

/**
 * Closed-form posterior mean and score of the noised mixture. With v = abar sigma^2 + 1 - abar, the noised component k
 * is N(sqrt(abar) m_k, v I); r_k are the posterior component probabilities at x. Then
 * E[x_0 | x] = sum_k r_k (m_k + sqrt(abar) sigma^2 / v (x - sqrt(abar) m_k)) and score = sum_k r_k (sqrt(abar) m_k - x) / v.
 */
export function denoise(x: Vec2, abar: number, preset: Preset): Denoised {
  const s2 = preset.sigma * preset.sigma;
  const root = Math.sqrt(abar);
  const v = abar * s2 + (1 - abar);
  const gain = (root * s2) / v;
  const k = preset.centers.length;
  // Posterior component probabilities r_k (softmax of -|x - sqrt(abar) m_k|^2 / 2v, stable).
  const logits = new Array<number>(k);
  let best = -Infinity;
  for (let c = 0; c < k; c++) {
    const dx = x[0] - root * preset.centers[c][0];
    const dy = x[1] - root * preset.centers[c][1];
    logits[c] = -(dx * dx + dy * dy) / (2 * v);
    if (logits[c] > best) best = logits[c];
  }
  let total = 0;
  for (let c = 0; c < k; c++) {
    logits[c] = Math.exp(logits[c] - best);
    total += logits[c];
  }
  let mx = 0;
  let my = 0;
  let cx = 0;
  let cy = 0;
  for (let c = 0; c < k; c++) {
    const r = logits[c] / total;
    mx += r * preset.centers[c][0];
    my += r * preset.centers[c][1];
    cx += r * root * preset.centers[c][0];
    cy += r * root * preset.centers[c][1];
  }
  // sum_k r_k (x - sqrt(abar) m_k) = x - (cx, cy)
  const x0: [number, number] = [mx + gain * (x[0] - cx), my + gain * (x[1] - cy)];
  const score: [number, number] = [(cx - x[0]) / v, (cy - x[1]) / v];
  const noise = Math.sqrt(Math.max(0, 1 - abar));
  const eps: [number, number] = noise > 0 ? [(x[0] - root * x0[0]) / noise, (x[1] - root * x0[1]) / noise] : [0, 0];
  return { x0, score, eps };
}

/** Score of the noised mixture at timestep t (t >= 1; t = 0 is clamped to 1 because the score of the data is huge). */
export function scoreAt(x: Vec2, t: number, schedule: Schedule, preset: Preset): [number, number] {
  return denoise(x, schedule.ab[Math.max(1, clampT(t))], preset).score;
}

// ---- One reverse step -------------------------------------------------------------------------------------------

/**
 * DDPM (ancestral) step from abar_t to abar_prev (prev may be several timesteps earlier):
 * x_prev = (x - beta/sqrt(1 - abar_t) eps_hat) / sqrt(alpha) + sigma z, with alpha = abar_t / abar_prev, beta = 1 - alpha and
 * sigma^2 = (1 - abar_prev) / (1 - abar_t) beta. `z` is a pair of standard normal numbers.
 */
export function ddpmStep(x: Vec2, epsHat: Vec2, abarT: number, abarPrev: number, z: Vec2): [number, number] {
  const alpha = abarT / abarPrev;
  const beta = 1 - alpha;
  const sigma = Math.sqrt(Math.max(0, ((1 - abarPrev) / (1 - abarT)) * beta));
  const c = beta / Math.sqrt(1 - abarT);
  const s = Math.sqrt(alpha);
  return [(x[0] - c * epsHat[0]) / s + sigma * z[0], (x[1] - c * epsHat[1]) / s + sigma * z[1]];
}

/**
 * Generalized DDIM step with noise level eta (eta = 0 is DDIM, eta = 1 has the same law as `ddpmStep`):
 * x_prev = sqrt(abar_prev) x0_hat + sqrt(1 - abar_prev - sigma^2) eps_hat + sigma z,
 * with sigma = eta sqrt((1 - abar_prev)/(1 - abar_t)) sqrt(1 - abar_t/abar_prev).
 */
export function ddimStep(x0Hat: Vec2, epsHat: Vec2, abarT: number, abarPrev: number, eta = 0, z: Vec2 = [0, 0]): [number, number] {
  const sigma = eta * Math.sqrt(Math.max(0, ((1 - abarPrev) / (1 - abarT)) * (1 - abarT / abarPrev)));
  const a = Math.sqrt(abarPrev);
  const b = Math.sqrt(Math.max(0, 1 - abarPrev - sigma * sigma));
  return [a * x0Hat[0] + b * epsHat[0] + sigma * z[0], a * x0Hat[1] + b * epsHat[1] + sigma * z[1]];
}

// ---- A whole reverse run ----------------------------------------------------------------------------------------

/** Timestep of the state after k of n reverse steps: T for k = 0 (pure noise) down to 0 for k = n (data). */
export function timestepAt(k: number, n: number): number {
  return Math.round((T * (n - k)) / n);
}

export interface RunOptions {
  preset: Preset;
  schedule: ScheduleKind;
  /** Number of sampling steps (denoiser calls). */
  steps: number;
  sampler: Sampler;
  seed?: number;
  count?: number;
}

export interface RunResult {
  steps: number;
  count: number;
  /** states[k] = flat positions of all points after k steps (k = 0 is the initial noise, k = steps the samples). */
  states: Float64Array[];
  /** Number of denoiser calls made to reach state k (= k). */
  calls: number;
}

/** Runs the sampler from seeded noise to samples with the ideal denoiser. Everything is deterministic given the options. */
export function runSampler({ preset, schedule, steps, sampler, seed = SEED, count = POINTS }: RunOptions): RunResult {
  const { ab } = getSchedule(schedule);
  const init = normalStream(seed + 3);
  const noise = normalStream(seed + 4);
  let current = new Float64Array(2 * count);
  for (let i = 0; i < current.length; i++) current[i] = init();
  const states = [current];
  for (let k = 0; k < steps; k++) {
    const abarT = ab[timestepAt(k, steps)];
    const abarPrev = ab[timestepAt(k + 1, steps)];
    const next = new Float64Array(2 * count);
    for (let i = 0; i < count; i++) {
      const x: Vec2 = [current[2 * i], current[2 * i + 1]];
      const model = denoise(x, abarT, preset);
      const z: Vec2 = sampler === 'ddpm' ? [noise(), noise()] : [0, 0];
      const out = sampler === 'ddpm' ? ddpmStep(x, model.eps, abarT, abarPrev, z) : ddimStep(model.x0, model.eps, abarT, abarPrev);
      next[2 * i] = out[0];
      next[2 * i + 1] = out[1];
    }
    states.push(next);
    current = next;
  }
  return { steps, count, states, calls: steps };
}

// ---- Sample quality ---------------------------------------------------------------------------------------------

/** Distance from p to the nearest mode of the mixture. */
export function nearestModeDistance(p: Vec2, preset: Preset): number {
  let best = Infinity;
  for (const c of preset.centers) best = Math.min(best, Math.hypot(p[0] - c[0], p[1] - c[1]));
  return best;
}

export interface Quality {
  /** Share of the points within GOOD_RADIUS sigma of a mode (a perfect sampler scores about 0.989). */
  share: number;
  /** Average distance to the nearest mode. */
  meanDistance: number;
}

export function quality(points: Float64Array, preset: Preset): Quality {
  const n = points.length / 2;
  let good = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const d = nearestModeDistance([points[2 * i], points[2 * i + 1]], preset);
    if (d <= GOOD_RADIUS * preset.sigma) good += 1;
    sum += d;
  }
  return { share: n > 0 ? good / n : 0, meanDistance: n > 0 ? sum / n : 0 };
}

export type QualityLevel = 'good' | 'blurry' | 'poor';

/** Verdict on the share of good samples: at least 85% is good, at least 40% blurry, below that poor. */
export function qualityLevel(share: number): QualityLevel {
  return share >= 0.85 ? 'good' : share >= 0.4 ? 'blurry' : 'poor';
}

// ---- Convenience for the forward readouts -----------------------------------------------------------------------

export interface ForwardNumbers {
  abar: number;
  signal: number;
  noise: number;
}

export function forwardNumbers(schedule: ScheduleKind, t: number): ForwardNumbers {
  const abar = getSchedule(schedule).ab[clampT(t)];
  return { abar, signal: Math.sqrt(abar), noise: Math.sqrt(Math.max(0, 1 - abar)) };
}
