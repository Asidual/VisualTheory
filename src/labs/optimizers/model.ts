import type { Domain } from '../../components/lab-kit/grid';

export type Vec2 = readonly [number, number];

/** The five racers, in the order used everywhere (legend, readout, toggles). */
export const optimizerIds = ['sgd', 'momentum', 'nesterov', 'rmsprop', 'adam'] as const;
export type OptimizerId = (typeof optimizerIds)[number];

export type SurfaceId = 'valley' | 'banana' | 'saddle';

export interface Surface {
  id: SurfaceId;
  f(p: Vec2): number;
  grad(p: Vec2): Vec2;
  domain: Domain;
  /** TeX of f(x, y), shown next to the chart. */
  tex: string;
  /** The same formula in plain text, for aria-labels. */
  plain: string;
  /** Global minima: the finish line of the race. */
  minima: Vec2[];
  saddle?: Vec2;
  /** Value of f at the minima (all minima of a surface share it). */
  fMin: number;
  /** Monotone transform used only to space the contour lines (log for the banana, whose values span 4 decades). */
  shade(v: number): number;
}

const identity = (v: number) => v;

export const surfaces: Record<SurfaceId, Surface> = {
  // Quadratic valley with curvatures 1 and 25 (condition number 25).
  valley: {
    id: 'valley',
    f: ([x, y]) => 0.5 * (x * x + 25 * y * y),
    grad: ([x, y]) => [x, 25 * y],
    domain: { x: [-2.4, 2.4], y: [-1.2, 1.2] },
    tex: String.raw`\tfrac12\,(x^2 + 25\,y^2)`,
    plain: '½(x² + 25y²)',
    minima: [[0, 0]],
    fMin: 0,
    shade: identity,
  },
  // Rosenbrock function with b = 10 (the classic one has b = 100, too stiff for five racers on one page):
  // a curved, narrow valley whose floor is the parabola y = x^2.
  banana: {
    id: 'banana',
    f: ([x, y]) => (1 - x) ** 2 + 10 * (y - x * x) ** 2,
    grad: ([x, y]) => [-2 * (1 - x) - 40 * x * (y - x * x), 20 * (y - x * x)],
    domain: { x: [-1.8, 1.8], y: [-0.6, 2.6] },
    tex: String.raw`(1-x)^2 + 10\,(y-x^2)^2`,
    plain: '(1−x)² + 10(y−x²)²',
    minima: [[1, 1]],
    fMin: 0,
    shade: (v) => Math.log1p(Math.max(0, v)),
  },
  // Saddle at the origin (curvature +1 along x, -1 along y) between two minima at (0, ±1).
  saddle: {
    id: 'saddle',
    f: ([x, y]) => 0.5 * x * x + 0.25 * y ** 4 - 0.5 * y * y,
    grad: ([x, y]) => [x, y ** 3 - y],
    domain: { x: [-2, 2], y: [-1.6, 1.6] },
    tex: String.raw`\tfrac12 x^2 + \tfrac14 y^4 - \tfrac12 y^2`,
    plain: '½x² + ¼y⁴ − ½y²',
    minima: [
      [0, -1],
      [0, 1],
    ],
    saddle: [0, 0],
    fMin: -0.25,
    shade: identity,
  },
};

export interface Hyper {
  /** η of SGD, Momentum and Nesterov. */
  lr: number;
  /** η of RMSProp and Adam: their step is ~η in parameter units, so it lives on another scale. */
  lrAdaptive: number;
  /** β of Momentum and Nesterov. */
  beta: number;
  beta1: number;
  beta2: number;
}

/** Decay of the running mean of squared gradients in RMSProp (the classic value; not a slider). */
export const RMSPROP_DECAY = 0.9;
/** Added to the denominator of RMSProp and Adam to avoid dividing by zero. */
export const EPSILON = 1e-8;
/**
 * A racer has "reached the minimum" at the first step from which the loss gap ℒ(θ) − ℒ* stays at or below this
 * value until the end of the race (arriving and then flying off again, as an unstable run does, does not count).
 */
export const TOLERANCE = 1e-3;
/** A racer whose loss gap exceeds this value (or is not finite) has diverged and is stopped. */
export const DIVERGENCE_LIMIT = 1e6;

export interface Trajectory {
  id: OptimizerId;
  /** θ_0 … θ_n (n ≤ the horizon: shorter when the racer diverged). */
  points: Vec2[];
  /** ℒ(θ_k) − ℒ*, same length as `points`. */
  gaps: number[];
  /** First k from which the gap stays ≤ TOLERANCE until the end of the run, or null (see TOLERANCE). */
  reachedAt: number | null;
  /** Step at which the racer was stopped for divergence, or null. */
  divergedAt: number | null;
}

type Pair = [number, number];

/**
 * One racer: returns a function that, given the current point, gives the next one. Every optimizer keeps
 * its own state (velocity, running averages) in the closure. Step numbers k start at 1 (θ_k is computed from θ_{k−1}).
 */
function makeStepper(id: OptimizerId, surface: Surface, h: Hyper): (theta: Vec2) => Vec2 {
  let k = 0;
  const v: Pair = [0, 0]; // velocity (Momentum, Nesterov)
  const m: Pair = [0, 0]; // first moment (Adam)
  const s: Pair = [0, 0]; // second moment (RMSProp, Adam)

  return (theta) => {
    k += 1;
    switch (id) {
      case 'sgd': {
        const g = surface.grad(theta);
        return [theta[0] - h.lr * g[0], theta[1] - h.lr * g[1]];
      }
      case 'momentum': {
        const g = surface.grad(theta);
        for (let i = 0; i < 2; i++) v[i] = h.beta * v[i] + g[i];
        return [theta[0] - h.lr * v[0], theta[1] - h.lr * v[1]];
      }
      case 'nesterov': {
        // The gradient is measured at the look-ahead point θ − ηβv, where the velocity alone would take us.
        const g = surface.grad([theta[0] - h.lr * h.beta * v[0], theta[1] - h.lr * h.beta * v[1]]);
        for (let i = 0; i < 2; i++) v[i] = h.beta * v[i] + g[i];
        return [theta[0] - h.lr * v[0], theta[1] - h.lr * v[1]];
      }
      case 'rmsprop': {
        const g = surface.grad(theta);
        const next: Pair = [0, 0];
        for (let i = 0; i < 2; i++) {
          s[i] = RMSPROP_DECAY * s[i] + (1 - RMSPROP_DECAY) * g[i] * g[i];
          next[i] = theta[i] - (h.lrAdaptive * g[i]) / (Math.sqrt(s[i]) + EPSILON);
        }
        return next;
      }
      case 'adam': {
        const g = surface.grad(theta);
        const next: Pair = [0, 0];
        const c1 = 1 - h.beta1 ** k;
        const c2 = 1 - h.beta2 ** k;
        for (let i = 0; i < 2; i++) {
          m[i] = h.beta1 * m[i] + (1 - h.beta1) * g[i];
          s[i] = h.beta2 * s[i] + (1 - h.beta2) * g[i] * g[i];
          next[i] = theta[i] - (h.lrAdaptive * (m[i] / c1)) / (Math.sqrt(s[i] / c2) + EPSILON);
        }
        return next;
      }
    }
  };
}

/** Runs one optimizer for at most `steps` steps from `start`. */
export function simulate(surface: Surface, id: OptimizerId, start: Vec2, hyper: Hyper, steps: number): Trajectory {
  const step = makeStepper(id, surface, hyper);
  const points: Vec2[] = [start];
  const gaps: number[] = [surface.f(start) - surface.fMin];
  let divergedAt: number | null = null;

  let theta = start;
  for (let k = 1; k <= steps; k++) {
    const next = step(theta);
    const gap = surface.f(next) - surface.fMin;
    if (!Number.isFinite(next[0]) || !Number.isFinite(next[1]) || !Number.isFinite(gap)) {
      divergedAt = k;
      break;
    }
    theta = next;
    points.push(next);
    gaps.push(gap);
    if (gap > DIVERGENCE_LIMIT) {
      divergedAt = k;
      break;
    }
  }

  // The last run of steps with gap ≤ TOLERANCE starts at the arrival step (none if the run ends above it).
  let first = gaps.length;
  while (first > 0 && gaps[first - 1] <= TOLERANCE) first--;
  const reachedAt = divergedAt === null && first < gaps.length ? first : null;
  return { id, points, gaps, reachedAt, divergedAt };
}

export type Race = Record<OptimizerId, Trajectory>;

/** All five racers from the same start with the same budget of steps. */
export function runRace(surface: Surface, start: Vec2, hyper: Hyper, steps: number): Race {
  const entries = optimizerIds.map((id) => [id, simulate(surface, id, start, hyper, steps)] as const);
  return Object.fromEntries(entries) as Race;
}

/** Point of a trajectory at step k; a stopped (diverged) racer stays where it was stopped. */
export function pointAt(t: Trajectory, k: number): Vec2 {
  return t.points[Math.min(Math.max(0, k), t.points.length - 1)];
}

/** Loss gap of a trajectory at step k (same clamping as `pointAt`). */
export function gapAt(t: Trajectory, k: number): number {
  return t.gaps[Math.min(Math.max(0, k), t.gaps.length - 1)];
}

export type Standing =
  | { kind: 'racing' }
  | { kind: 'winner'; ids: OptimizerId[]; step: number }
  | { kind: 'nobody' };

/**
 * Who is ahead at step k among the racers still in the race (`enabled`).
 * - winner: someone has reached the minimum; ties share the win.
 * - nobody: the race is over (budget used up, or every racer diverged) and nobody got there.
 * - racing: nobody there yet.
 */
export function standing(race: Race, enabled: readonly OptimizerId[], k: number, steps: number): Standing {
  const reached = enabled
    .map((id) => ({ id, at: race[id].reachedAt }))
    .filter((r): r is { id: OptimizerId; at: number } => r.at !== null && r.at <= k);
  if (reached.length > 0) {
    const best = Math.min(...reached.map((r) => r.at));
    return { kind: 'winner', ids: reached.filter((r) => r.at === best).map((r) => r.id), step: best };
  }
  const allStopped = enabled.every((id) => {
    const d = race[id].divergedAt;
    return d !== null && d <= k;
  });
  return k >= steps || allStopped ? { kind: 'nobody' } : { kind: 'racing' };
}

/** Largest step size for which Momentum converges on a parabola of curvature λ: 2(1 + β)/λ. */
export function momentumLimit(curvature: number, beta: number): number {
  return (2 * (1 + beta)) / curvature;
}

/** Same for Nesterov: 2(1 + β)/((1 + 2β)λ). */
export function nesterovLimit(curvature: number, beta: number): number {
  return (2 * (1 + beta)) / ((1 + 2 * beta) * curvature);
}
