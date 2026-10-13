/**
 * Pure math of the dot-product lab: two arrows in the plane, given by angle (degrees) and length, and everything
 * the lab reads off them (dot product, norms, cosine similarity, angle, scalar and vector projection). No React, no DOM.
 */

export type Vec2 = readonly [number, number];

/** One arrow from the origin: counter-clockwise angle from the +x axis in degrees, and length. */
export interface Polar {
  angle: number;
  len: number;
}

export interface DotParams {
  aAngle: number;
  aLen: number;
  bAngle: number;
  bLen: number;
}

export const ANGLE_RANGE = { min: 0, max: 360 } as const;
export const LEN_RANGE = { min: 0.5, max: 4 } as const;

const EPS = 1e-9;

/** Values that are zero up to rounding (cos 90° = 6e-17) are shown as an exact 0. */
export function snap(v: number, eps = EPS): number {
  return Math.abs(v) < eps ? 0 : v;
}

export function fromPolar(angleDeg: number, len: number): Vec2 {
  const rad = (angleDeg * Math.PI) / 180;
  return [len * Math.cos(rad), len * Math.sin(rad)];
}

/** Cartesian point → polar, with the angle in [0, 360) and the length clamped to the lab's range. */
export function toPolar(x: number, y: number): Polar {
  let angle = (Math.atan2(y, x) * 180) / Math.PI;
  if (!Number.isFinite(angle)) angle = 0;
  if (angle < 0) angle += 360;
  const len = Math.min(LEN_RANGE.max, Math.max(LEN_RANGE.min, Math.hypot(x, y)));
  return { angle, len: Number.isFinite(len) ? len : LEN_RANGE.min };
}

export function dot(u: Vec2, v: Vec2): number {
  return u[0] * v[0] + u[1] * v[1];
}

export function norm(u: Vec2): number {
  return Math.sqrt(dot(u, u));
}

/**
 * cos(phi) = u.v / (|u||v|): the dot product of the two arrows once both have been scaled to length 1.
 * It is 0 when one arrow is the zero vector (no direction), and it is clamped to [-1, 1] against rounding.
 */
export function cosine(u: Vec2, v: Vec2): number {
  const denominator = norm(u) * norm(v);
  if (denominator === 0) return 0;
  return snap(Math.max(-1, Math.min(1, dot(u, v) / denominator)));
}

/** Angle between two arrows in degrees, in [0, 180]; 0 when one of them is the zero vector. */
export function angleBetween(u: Vec2, v: Vec2): number {
  if (norm(u) === 0 || norm(v) === 0) return 0;
  const raw = (Math.acos(cosine(u, v)) * 180) / Math.PI;
  return Math.round(raw * 1e4) / 1e4;
}

/** Signed length of the shadow of `b` on the line of `a`: (a.b) / |a|, equal to |b| cos(phi). */
export function scalarProjection(b: Vec2, a: Vec2): number {
  const n = norm(a);
  if (n === 0) return 0;
  return snap(dot(a, b) / n);
}

/** The shadow of `b` on the line of `a` as a vector: ((a.b) / |a|²) a. */
export function vectorProjection(b: Vec2, a: Vec2): Vec2 {
  const n2 = dot(a, a);
  if (n2 === 0) return [0, 0];
  const t = dot(a, b) / n2;
  return [snap(t * a[0]), snap(t * a[1])];
}

export type Relation = 'parallel' | 'acute' | 'orthogonal' | 'obtuse' | 'opposite';

export interface Measures {
  a: Vec2;
  b: Vec2;
  dot: number;
  normA: number;
  normB: number;
  cos: number;
  /** Angle between the arrows, degrees in [0, 180]. */
  angle: number;
  /** Scalar projection of b on a. */
  proj: number;
  /** Vector projection of b on a. */
  projPoint: Vec2;
  relation: Relation;
}

export function relationOf(cos: number): Relation {
  if (Math.abs(1 - cos) < EPS) return 'parallel';
  if (Math.abs(1 + cos) < EPS) return 'opposite';
  if (cos > 0) return 'acute';
  if (cos < 0) return 'obtuse';
  return 'orthogonal';
}

export function measure(p: DotParams): Measures {
  const a = fromPolar(p.aAngle, p.aLen);
  const b = fromPolar(p.bAngle, p.bLen);
  const cos = cosine(a, b);
  return {
    a,
    b,
    dot: snap(dot(a, b)),
    normA: norm(a),
    normB: norm(b),
    cos,
    angle: angleBetween(a, b),
    proj: scalarProjection(b, a),
    projPoint: vectorProjection(b, a),
    relation: relationOf(cos),
  };
}
