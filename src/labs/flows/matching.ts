/**
 * Flow matching with the linear (rectified-flow) path, on a 2D Gaussian-mixture target (hard scenario).
 *
 * Path: x_t = (1 - t) x0 + t x1, with x0 ~ N(0, I) (noise, t = 0) and x1 from the mixture (data, t = 1). Note that this is the
 * opposite time direction of the diffusion lesson (there t = 0 is data). The conditional velocity of the path is x1 - x0. The
 * marginal velocity v(x, t) = E[x1 - x0 | x_t = x] has a closed form when the target is a mixture of isotropic Gaussians
 * N(m_k, s^2 I) with equal weights: given component k, (x0, x1, x_t) are jointly Gaussian, so with v_t = (1 - t)^2 + t^2 s^2
 *   x_t | k ~ N(t m_k, v_t I),   E[x1 - x0 | x_t = x, k] = m_k + (t s^2 - (1 - t)) / v_t * (x - t m_k)
 * and v(x, t) = sum_k r_k(x, t) E[x1 - x0 | x_t = x, k], with r_k proportional to exp(-|x - t m_k|^2 / (2 v_t)).
 * Pure math: no React, no DOM, every random number comes from a seeded generator.
 */
import { mulberry32, normalStream, type Preset, type Vec2 } from '../diffusion/model';

export const SEED = 11;
export const POINTS = 300;
export const HIGHLIGHTS = 4;
/** Allowed numbers of Euler steps. */
export const EULER_CHOICES = [1, 2, 4, 8, 32, 100] as const;

/** v_t = (1 - t)^2 + t^2 s^2: variance (per coordinate) of x_t given one component of the target. */
export const pathVariance = (t: number, sigma: number): number => (1 - t) * (1 - t) + t * t * sigma * sigma;

/** Posterior probabilities r_k(x, t) of the components of the mixture, given x_t = x (stable softmax). */
export function responsibilities(x: Vec2, t: number, preset: Preset): number[] {
  const v = pathVariance(t, preset.sigma);
  const logits = preset.centers.map((m) => {
    const dx = x[0] - t * m[0];
    const dy = x[1] - t * m[1];
    return -(dx * dx + dy * dy) / (2 * v);
  });
  const best = Math.max(...logits);
  const weights = logits.map((l) => Math.exp(l - best));
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / total);
}

/** The marginal velocity field v(x, t) = E[x1 - x0 | x_t = x] of the mixture target. */
export function velocity(x: Vec2, t: number, preset: Preset): [number, number] {
  const s2 = preset.sigma * preset.sigma;
  const v = pathVariance(t, preset.sigma);
  const gain = (t * s2 - (1 - t)) / v;
  const r = responsibilities(x, t, preset);
  let vx = 0;
  let vy = 0;
  for (let k = 0; k < r.length; k++) {
    const m = preset.centers[k];
    vx += r[k] * (m[0] + gain * (x[0] - t * m[0]));
    vy += r[k] * (m[1] + gain * (x[1] - t * m[1]));
  }
  return [vx, vy];
}

/** Density of x_t at x: the mixture of N(t m_k, v_t I) (it moves from N(0, I) at t = 0 to the target at t = 1). */
export function marginalDensity(x: Vec2, t: number, preset: Preset): number {
  const v = pathVariance(t, preset.sigma);
  let total = 0;
  for (const m of preset.centers) {
    const dx = x[0] - t * m[0];
    const dy = x[1] - t * m[1];
    total += Math.exp(-(dx * dx + dy * dy) / (2 * v)) / (2 * Math.PI * v);
  }
  return total / preset.centers.length;
}

// ---- Samples ----------------------------------------------------------------------------------------------------

/** Standard normal samples x0 (flat [x, y, ...]) from the lab's seed. */
export function noiseSamples(count = POINTS, seed = SEED): Float64Array {
  const normal = normalStream(seed);
  const out = new Float64Array(2 * count);
  for (let i = 0; i < out.length; i++) out[i] = normal();
  return out;
}

/** Samples from the target mixture (flat [x, y, ...]). */
export function targetSamples(preset: Preset, count = POINTS, seed = SEED + 1): Float64Array {
  const uniform = mulberry32(seed);
  const normal = normalStream(seed + 100);
  const k = preset.centers.length;
  const out = new Float64Array(2 * count);
  for (let i = 0; i < count; i++) {
    const c = Math.min(k - 1, Math.floor(uniform() * k));
    out[2 * i] = preset.centers[c][0] + preset.sigma * normal();
    out[2 * i + 1] = preset.centers[c][1] + preset.sigma * normal();
  }
  return out;
}

/**
 * The four numbered points: for each anchor (radius 0.8, halfway between two modes of the ring) the noise sample that starts
 * closest to it, so that the four paths start in different quadrants, inside the ring, where the field has to choose a mode.
 */
export function highlightIndices(noise: Float64Array): number[] {
  const out: number[] = [];
  for (let j = 0; j < HIGHLIGHTS; j++) {
    const angle = ((22.5 + 90 * j) * Math.PI) / 180;
    const ax = 0.8 * Math.cos(angle);
    const ay = 0.8 * Math.sin(angle);
    let best = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < noise.length / 2; i++) {
      const d = Math.hypot(noise[2 * i] - ax, noise[2 * i + 1] - ay);
      if (d < bestDistance) {
        bestDistance = d;
        best = i;
      }
    }
    out.push(best);
  }
  return out;
}

// ---- Euler integration ------------------------------------------------------------------------------------------

export interface EulerRun {
  steps: number;
  count: number;
  /** states[k] = flat positions of all points at time k / steps. */
  states: Float64Array[];
}

/** Integrates dx/dt = v(x, t) from t = 0 to 1 with `steps` Euler steps, starting from the seeded Gaussian noise. */
export function eulerRun(preset: Preset, steps: number, count = POINTS, seed = SEED): EulerRun {
  let current = noiseSamples(count, seed);
  const states = [current];
  const h = 1 / steps;
  for (let k = 0; k < steps; k++) {
    const t = k * h;
    const next = new Float64Array(2 * count);
    for (let i = 0; i < count; i++) {
      const [vx, vy] = velocity([current[2 * i], current[2 * i + 1]], t, preset);
      next[2 * i] = current[2 * i] + h * vx;
      next[2 * i + 1] = current[2 * i + 1] + h * vy;
    }
    states.push(next);
    current = next;
  }
  return { steps, count, states };
}

/** Positions at time t in [0, 1]: linear interpolation along the Euler polyline (exact at the step times). */
export function positionsAt(run: EulerRun, t: number): Float64Array {
  const u = Math.min(1, Math.max(0, t)) * run.steps;
  const k = Math.min(run.steps - 1, Math.floor(u));
  const f = u - k;
  const a = run.states[k];
  const b = run.states[k + 1];
  const out = new Float64Array(a.length);
  for (let i = 0; i < out.length; i++) out[i] = a[i] + f * (b[i] - a[i]);
  return out;
}

/** The path of point `i` as a flat polyline from t = 0 up to time t (the last vertex is the interpolated position). */
export function trailUpTo(run: EulerRun, i: number, t: number): number[] {
  const u = Math.min(1, Math.max(0, t)) * run.steps;
  const k = Math.min(run.steps - 1, Math.floor(u));
  const out: number[] = [];
  for (let j = 0; j <= k; j++) out.push(run.states[j][2 * i], run.states[j][2 * i + 1]);
  const here = positionsAt(run, t);
  out.push(here[2 * i], here[2 * i + 1]);
  return out;
}

/** Straight conditional path x_t = (1 - t) x0 + t x1 of a pair, sampled at t = 0 and t. */
export function conditionalPoint(x0: Vec2, x1: Vec2, t: number): [number, number] {
  return [(1 - t) * x0[0] + t * x1[0], (1 - t) * x0[1] + t * x1[1]];
}

/** Total length of the Euler polyline of point `i`. */
export function pathLength(run: EulerRun, i: number): number {
  let total = 0;
  for (let k = 0; k < run.steps; k++) {
    total += Math.hypot(run.states[k + 1][2 * i] - run.states[k][2 * i], run.states[k + 1][2 * i + 1] - run.states[k][2 * i + 1]);
  }
  return total;
}

/** Straightness of point `i`: length of the polyline divided by the distance between its two ends (1 = a straight line). */
export function straightness(run: EulerRun, i: number): number {
  const d = Math.hypot(run.states[run.steps][2 * i] - run.states[0][2 * i], run.states[run.steps][2 * i + 1] - run.states[0][2 * i + 1]);
  return d > 0 ? pathLength(run, i) / d : 1;
}
