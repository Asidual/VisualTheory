import type { Domain } from '../../components/lab-kit/grid';

export type Vec2 = readonly [number, number];
export type ObjectiveId = 'bowl' | 'valley' | 'twoWells';
export type Outcome = 'converged' | 'slow' | 'oscillating' | 'diverged';

export interface Landmark {
  at: Vec2;
  kind: 'min' | 'saddle';
}

export interface Objective {
  id: ObjectiveId;
  f(p: Vec2): number;
  grad(p: Vec2): Vec2;
  domain: Domain;
  /** TeX of f(x, y), shown next to the chart. */
  tex: string;
  landmarks: Landmark[];
}

export const objectives: Record<ObjectiveId, Objective> = {
  bowl: {
    id: 'bowl',
    f: ([x, y]) => x * x + y * y,
    grad: ([x, y]) => [2 * x, 2 * y],
    domain: { x: [-2, 2], y: [-2, 2] },
    tex: 'x^2 + y^2',
    landmarks: [{ at: [0, 0], kind: 'min' }],
  },
  valley: {
    id: 'valley',
    f: ([x, y]) => x * x + 10 * y * y,
    grad: ([x, y]) => [2 * x, 20 * y],
    domain: { x: [-2, 2], y: [-2, 2] },
    tex: 'x^2 + 10\\,y^2',
    landmarks: [{ at: [0, 0], kind: 'min' }],
  },
  twoWells: {
    id: 'twoWells',
    f: ([x, y]) => (x * x - 1) ** 2 + y * y,
    grad: ([x, y]) => [4 * x * (x * x - 1), 2 * y],
    domain: { x: [-2, 2], y: [-2, 2] },
    tex: '(x^2 - 1)^2 + y^2',
    landmarks: [
      { at: [-1, 0], kind: 'min' },
      { at: [1, 0], kind: 'min' },
      { at: [0, 0], kind: 'saddle' },
    ],
  },
};

export interface RunOptions {
  maxSteps: number;
  tolerance: number;
  divergenceLimit: number;
}

export const DEFAULT_RUN: Readonly<RunOptions> = { maxSteps: 500, tolerance: 1e-6, divergenceLimit: 1e6 };

export interface Run {
  points: Vec2[];
  losses: number[];
  gradients: Vec2[];
  outcome: Outcome;
}

/** One gradient-descent update: p − η∇f(p). */
export function step(obj: Objective, p: Vec2, lr: number): Vec2 {
  const [gx, gy] = obj.grad(p);
  return [p[0] - lr * gx, p[1] - lr * gy];
}

export function norm(v: Vec2): number {
  return Math.hypot(v[0], v[1]);
}

/**
 * Oscillation = the path keeps reversing direction. Looks at the last `window` displacements
 * and counts consecutive pairs with a negative dot product (a U-turn).
 */
export function isOscillating(points: readonly Vec2[], window = 10, minFlips = 8): boolean {
  if (points.length < window + 1) return false;
  const tail = points.slice(-(window + 1));
  const moves = tail.slice(1).map((p, i): Vec2 => [p[0] - tail[i][0], p[1] - tail[i][1]]);
  let flips = 0;
  for (let i = 1; i < moves.length; i++) {
    if (moves[i][0] * moves[i - 1][0] + moves[i][1] * moves[i - 1][1] < 0) flips++;
  }
  return flips >= minFlips;
}

/** True when the loss never rises over the last `window` steps: the run is still descending. */
export function isDescending(losses: readonly number[], window = 10): boolean {
  const tail = losses.slice(-(window + 1));
  return tail.every((loss, i) => i === 0 || loss <= tail[i - 1]);
}

/**
 * Runs gradient descent from `start`. Stops as soon as the gradient is below the tolerance (converged)
 * or the loss is non-finite / above the divergence limit (diverged). Otherwise it runs for `maxSteps`
 * and classifies the path: slow while the loss is still falling, oscillating otherwise (a path that is
 * bounded but keeps bouncing or jumping is not "slow": a larger η would not help).
 */
export function run(obj: Objective, start: Vec2, lr: number, options: Partial<RunOptions> = {}): Run {
  const { maxSteps, tolerance, divergenceLimit } = { ...DEFAULT_RUN, ...options };
  let p = start;
  const points: Vec2[] = [p];
  const losses: number[] = [obj.f(p)];
  const gradients: Vec2[] = [obj.grad(p)];

  for (let k = 0; k < maxSteps; k++) {
    if (norm(gradients[k]) < tolerance) return { points, losses, gradients, outcome: 'converged' };
    p = step(obj, p, lr);
    const loss = obj.f(p);
    points.push(p);
    losses.push(loss);
    gradients.push(obj.grad(p));
    if (!Number.isFinite(loss) || loss > divergenceLimit) return { points, losses, gradients, outcome: 'diverged' };
  }

  const last = gradients[gradients.length - 1];
  const outcome: Outcome =
    norm(last) < tolerance ? 'converged' : isOscillating(points) || !isDescending(losses) ? 'oscillating' : 'slow';
  return { points, losses, gradients, outcome };
}

/** Largest stable learning rate for a quadratic direction with the given curvature: 2/λ. */
export function stabilityLimit(curvature: number): number {
  return 2 / curvature;
}
