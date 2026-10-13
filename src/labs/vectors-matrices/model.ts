/** Pure maths of the vectors-and-matrices lab: 2x2 matrices acting on the plane. */

export type Vec2 = readonly [number, number];

/** The matrix [[a, b], [c, d]]: row 1 is (a, b), row 2 is (c, d). Its columns (a, c) and (b, d) are the images of the basis vectors. */
export interface Mat2 {
  a: number;
  b: number;
  c: number;
  d: number;
}

export const IDENTITY: Mat2 = { a: 1, b: 0, c: 0, d: 1 };

/** The test point of the lab: the same (1, 2) used in the lesson and in the exercises. */
export const TEST_POINT: Vec2 = [1, 2];

/** Fixed first matrix of the composition: counter-clockwise rotation by 90 degrees. */
export const ROTATION_90: Mat2 = { a: 0, b: -1, c: 1, d: 0 };

/** Tolerance below which a determinant counts as zero (or as exactly 1). */
export const EPS = 1e-9;

/** M v. */
export function apply(m: Mat2, v: Vec2): [number, number] {
  return [m.a * v[0] + m.b * v[1], m.c * v[0] + m.d * v[1]];
}

/** The product A B: first B, then A (the matrix on the right acts first). */
export function multiply(A: Mat2, B: Mat2): Mat2 {
  return {
    a: A.a * B.a + A.b * B.c,
    b: A.a * B.b + A.b * B.d,
    c: A.c * B.a + A.d * B.c,
    d: A.c * B.b + A.d * B.d,
  };
}

/** Signed area of the image of the unit square. */
export function det(m: Mat2): number {
  return m.a * m.d - m.b * m.c;
}

/** Image of the first basis vector (first column). */
export const imageOfI = (m: Mat2): [number, number] => [m.a, m.c];
/** Image of the second basis vector (second column). */
export const imageOfJ = (m: Mat2): [number, number] => [m.b, m.d];

export type Regime = 'collapsed' | 'flipped' | 'preserved' | 'stretched' | 'shrunk';

/** How the matrix treats areas, from the determinant. */
export function classify(m: Mat2): Regime {
  const D = det(m);
  if (Math.abs(D) < EPS) return 'collapsed';
  if (D < 0) return 'flipped';
  if (Math.abs(D - 1) < EPS) return 'preserved';
  return D > 1 ? 'stretched' : 'shrunk';
}

/** Which order the fixed rotation F and the learner's matrix M are composed in. */
export type Order = 'afterF' | 'beforeF';

/** The matrix that is actually drawn: M alone, M after F (M F) or M before F (F M). */
export function totalMatrix(m: Mat2, compose: boolean, order: Order): Mat2 {
  if (!compose) return m;
  return order === 'afterF' ? multiply(m, ROTATION_90) : multiply(ROTATION_90, m);
}

export interface Segment {
  from: [number, number];
  to: [number, number];
  /** Grid coordinate of the original line (x = k or y = k). */
  k: number;
  /** 'x' for the lines x = k (vertical before the map), 'y' for y = k. */
  family: 'x' | 'y';
}

/** The images of the lines x = k and y = k for integer k in [-n, n], each drawn for the parameter in [-n, n]. */
export function gridSegments(m: Mat2, n: number): Segment[] {
  const out: Segment[] = [];
  for (let k = -n; k <= n; k += 1) {
    out.push({ family: 'x', k, from: apply(m, [k, -n]), to: apply(m, [k, n]) });
    out.push({ family: 'y', k, from: apply(m, [-n, k]), to: apply(m, [n, k]) });
  }
  return out;
}

/** The four corners of the image of the unit square, in order: 0, M i, M (i + j), M j. */
export function squareCorners(m: Mat2): [number, number][] {
  return [apply(m, [0, 0]), apply(m, [1, 0]), apply(m, [1, 1]), apply(m, [0, 1])];
}

/** True when the images of the two basis vectors are parallel (or one is zero): the plane collapses onto a line or a point. */
export function isSingular(m: Mat2): boolean {
  return Math.abs(det(m)) < EPS;
}
