import type { Domain } from '../../components/lab-kit/grid';

export type Vec2 = readonly [number, number];
export type ObjectiveId = 'ellipse' | 'saddle' | 'valley';

export interface Landmark {
  at: Vec2;
  kind: 'min' | 'saddle';
}

export interface Objective {
  id: ObjectiveId;
  f(p: Vec2): number;
  /** Analytic gradient (∂f/∂x, ∂f/∂y); checked against finite differences in model.test.ts. */
  grad(p: Vec2): Vec2;
  domain: Domain;
  /** TeX of f(x, y), shown next to the chart. */
  tex: string;
  /** The (single) minimum, when there is one: used for the angle between −∇f and the direction to it. */
  minimum: Vec2 | null;
  landmarks: Landmark[];
  /**
   * Typical gradient length. Arrows are drawn with a length that grows with ‖∇f‖ but saturates
   * (see `arrowLength`), so an enormous gradient on a steep wall does not leave the chart.
   */
  gradientScale: number;
  /** Contours of the chart are the level curves of this monotone transform of f (identity unless the range is huge). */
  display(value: number): number;
}

export const objectives: Record<ObjectiveId, Objective> = {
  ellipse: {
    id: 'ellipse',
    f: ([x, y]) => x * x + 3 * y * y,
    grad: ([x, y]) => [2 * x, 6 * y],
    domain: { x: [-2, 2], y: [-2, 2] },
    tex: 'x^2 + 3\\,y^2',
    minimum: [0, 0],
    landmarks: [{ at: [0, 0], kind: 'min' }],
    gradientScale: 4,
    display: (v) => v,
  },
  saddle: {
    id: 'saddle',
    f: ([x, y]) => x * x - y * y,
    grad: ([x, y]) => [2 * x, -2 * y],
    domain: { x: [-2, 2], y: [-2, 2] },
    tex: 'x^2 - y^2',
    minimum: null,
    landmarks: [{ at: [0, 0], kind: 'saddle' }],
    gradientScale: 3,
    display: (v) => v,
  },
  // Rosenbrock-like: a narrow parabolic valley y = x² whose floor slopes gently toward the minimum (1, 1).
  valley: {
    id: 'valley',
    f: ([x, y]) => (1 - x) ** 2 + 10 * (y - x * x) ** 2,
    grad: ([x, y]) => [-2 * (1 - x) - 40 * x * (y - x * x), 20 * (y - x * x)],
    // Same side length on both axes: angles (and the right angle between ∇f and the level curve) are not distorted.
    domain: { x: [-2, 2], y: [-1, 3] },
    tex: '(1 - x)^2 + 10\\,(y - x^2)^2',
    minimum: [1, 1],
    landmarks: [{ at: [1, 1], kind: 'min' }],
    gradientScale: 15,
    // The values span 0…250: contours of √f keep the narrow valley visible. They are still level curves of f.
    display: (v) => Math.sqrt(Math.max(0, v)),
  },
};

export const norm = (v: Vec2): number => Math.hypot(v[0], v[1]);

/** Unit vector at `degrees` counter-clockwise from the x axis. */
export function unitVector(degrees: number): Vec2 {
  const r = (degrees * Math.PI) / 180;
  return [Math.cos(r), Math.sin(r)];
}

/** Directional derivative D_u f = ∇f · u. `u` must be a unit vector. */
export function directionalDerivative(obj: Objective, p: Vec2, degrees: number): number {
  const g = obj.grad(p);
  const u = unitVector(degrees);
  const d = g[0] * u[0] + g[1] * u[1];
  // cos/sin of multiples of 45° are not exact: drop the rounding noise (e.g. 4.4e-16 at u ⊥ ∇f).
  return Math.abs(d) < 1e-12 * Math.max(1, norm(g)) ? 0 : d;
}

/** Direction of ∇f in degrees, in [0, 360). Undefined (null) where the gradient vanishes. */
export function gradientAngle(g: Vec2, tolerance = 1e-9): number | null {
  if (norm(g) < tolerance) return null;
  const deg = (Math.atan2(g[1], g[0]) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/**
 * Angle in degrees, in [0, 180], between the descent direction −∇f and the direction from `p` to the minimum.
 * Null when the function has no minimum, the gradient vanishes, or p is the minimum.
 */
export function angleToMinimum(obj: Objective, p: Vec2): number | null {
  if (!obj.minimum) return null;
  const g = obj.grad(p);
  const toMin: Vec2 = [obj.minimum[0] - p[0], obj.minimum[1] - p[1]];
  const a = norm(g);
  const b = norm(toMin);
  if (a < 1e-9 || b < 1e-9) return null;
  const cos = (-g[0] * toMin[0] - g[1] * toMin[1]) / (a * b);
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
}

/** Smallest difference between two directions, in degrees, in [0, 180]. */
export function angleDifference(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export type Relation = 'flat' | 'ascent' | 'descent' | 'level' | 'up' | 'down';

/**
 * How the chosen direction relates to the gradient, for the status badge.
 * 'flat': ∇f = 0 (critical point). 'ascent' / 'descent': the direction is the gradient / its opposite
 * (within `aligned` degrees). 'level': D_u f is almost zero (tangent to the level curve). Otherwise 'up' or 'down'.
 */
export function relation(obj: Objective, p: Vec2, degrees: number, aligned = 2, levelDegrees = 2): Relation {
  const g = obj.grad(p);
  const angle = gradientAngle(g, 1e-6);
  if (angle === null) return 'flat';
  const diff = angleDifference(degrees, angle);
  if (diff <= aligned) return 'ascent';
  if (diff >= 180 - aligned) return 'descent';
  if (Math.abs(diff - 90) <= levelDegrees) return 'level';
  return diff < 90 ? 'up' : 'down';
}

/**
 * Level of f drawn in the preview: the ellipse x² + 3y² = 1.5. Small enough that the gradient arrow
 * (head included) stays inside the chart for every slider position (checked by geometry.test.ts).
 */
export const PREVIEW_LEVEL = 1.5;

/** Moves the point along the level curve x² + 3y² = c at parameter `degrees` (preview). */
export function pointOnEllipse(c: number, degrees: number): Vec2 {
  const r = (degrees * Math.PI) / 180;
  return [Math.sqrt(c) * Math.cos(r), Math.sqrt(c / 3) * Math.sin(r)];
}

/** Clamps a point to the domain of the objective (picking on the chart can reach the border). */
export function clampToDomain(obj: Objective, p: Vec2): Vec2 {
  const clamp = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, v));
  return [clamp(p[0], obj.domain.x), clamp(p[1], obj.domain.y)];
}
