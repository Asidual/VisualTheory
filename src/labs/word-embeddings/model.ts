/**
 * Pure math of the word-embeddings lab: cosine similarity, analogy arithmetic, nearest neighbours and the
 * orthographic projection used to draw the 3D toy space on a 2D chart. No React, no DOM.
 */

export type Vec3 = readonly [number, number, number];
export type Vec2 = readonly [number, number];

/** Anything with an identifier and a vector: the lab's words, or a test fixture. */
export interface Vocabulary {
  id: string;
  vec: Vec3;
}

export function dot(u: Vec3, v: Vec3): number {
  return u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
}

export function norm(v: Vec3): number {
  return Math.sqrt(dot(v, v));
}

export function add(u: Vec3, v: Vec3): Vec3 {
  return [u[0] + v[0], u[1] + v[1], u[2] + v[2]];
}

export function sub(u: Vec3, v: Vec3): Vec3 {
  return [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
}

export function scale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/**
 * cos(theta) = u.v / (|u||v|). It is 0 when either vector is the zero vector (the angle is undefined),
 * and it is clamped to [-1, 1] so rounding can never push acos out of its domain.
 */
export function cosine(u: Vec3, v: Vec3): number {
  const denominator = norm(u) * norm(v);
  if (denominator === 0) return 0;
  return Math.max(-1, Math.min(1, dot(u, v) / denominator));
}

/** Angle between two vectors, in degrees, from their cosine similarity. */
export function angleDegrees(cos: number): number {
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/**
 * The analogy query a - lambda*b + lambda*c: start from `a`, remove the `b` part, add the `c` part.
 * Missing words (`null`) are left out, so with both missing the query is just `a` (a plain neighbour search).
 * Equivalently q = a + lambda (c - b): the offset b -> c, scaled by lambda, applied to a.
 */
export function queryVector(a: Vec3, b: Vec3 | null, c: Vec3 | null, lambda: number): Vec3 {
  let q = a;
  if (b) q = sub(q, scale(b, lambda));
  if (c) q = add(q, scale(c, lambda));
  return q;
}

export interface Neighbor {
  id: string;
  /** Cosine similarity with the query, in [-1, 1]. */
  similarity: number;
  /** Angle with the query, in degrees, in [0, 180]. */
  angle: number;
}

/** Every word of `vocabulary` (minus `exclude`) sorted by decreasing cosine similarity with `query`; ties by id. */
export function rankAll(query: Vec3, vocabulary: readonly Vocabulary[], exclude: readonly string[] = []): Neighbor[] {
  const skip = new Set(exclude);
  return vocabulary
    .filter((word) => !skip.has(word.id))
    .map((word) => {
      const similarity = cosine(query, word.vec);
      return { id: word.id, similarity, angle: angleDegrees(similarity) };
    })
    .sort((x, y) => y.similarity - x.similarity || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}

/** The `k` words most similar to `query`. */
export function nearest(query: Vec3, vocabulary: readonly Vocabulary[], k: number, exclude: readonly string[] = []): Neighbor[] {
  return rankAll(query, vocabulary, exclude).slice(0, Math.max(0, Math.floor(k)));
}

/** 1-based position of `id` in the ranking (`null` if it is excluded or unknown). */
export function rankOf(query: Vec3, vocabulary: readonly Vocabulary[], id: string, exclude: readonly string[] = []): number | null {
  const index = rankAll(query, vocabulary, exclude).findIndex((n) => n.id === id);
  return index === -1 ? null : index + 1;
}

/** What the learner has chosen in the lab. */
export interface Query {
  a: string;
  b: string | null;
  c: string | null;
  lambda: number;
  k: number;
  /** Leave the input words (a, b, c) out of the candidates. */
  excludeInputs: boolean;
}

export interface Analysis {
  /** The query vector. */
  q: Vec3;
  /** The input words that were actually used, in the order a, b, c. */
  inputs: string[];
  neighbors: Neighbor[];
  /** `true` when b or c is set, i.e. the query is an analogy and not a plain neighbour search. */
  isAnalogy: boolean;
}

export function analyze(query: Query, vocabulary: readonly Vocabulary[]): Analysis {
  const byId = new Map(vocabulary.map((w) => [w.id, w.vec] as const));
  const get = (id: string): Vec3 => {
    const vec = byId.get(id);
    if (!vec) throw new Error(`Unknown word: ${id}`);
    return vec;
  };
  const inputs = [query.a, query.b, query.c].filter((id): id is string => id !== null);
  const q = queryVector(get(query.a), query.b === null ? null : get(query.b), query.c === null ? null : get(query.c), query.lambda);
  // A plain neighbour search never returns the word itself (its similarity with itself is 1 by construction).
  const exclude = query.excludeInputs || (query.b === null && query.c === null) ? inputs : [];
  return {
    q,
    inputs,
    neighbors: nearest(q, vocabulary, query.k, exclude),
    isAnalogy: query.b !== null || query.c !== null,
  };
}

/** Pitch (degrees) of the view: how much the third axis is tilted towards the viewer. */
export const PITCH = 35;

/**
 * Orthographic projection of a 3D point on the screen after a rotation by `yaw` around the third axis and a fixed
 * tilt by `pitch`. It is a LINEAR map R^3 -> R^2, so sums and differences of vectors survive the projection:
 * the parallelogram of an analogy is still a parallelogram on the chart. Distances and angles do not.
 * Returns [x, y] with y pointing up.
 */
export function project(v: Vec3, yawDeg: number, pitchDeg: number = PITCH): Vec2 {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const x1 = v[0] * Math.cos(yaw) - v[1] * Math.sin(yaw);
  const y1 = v[0] * Math.sin(yaw) + v[1] * Math.cos(yaw);
  return [x1, v[2] * Math.cos(pitch) + y1 * Math.sin(pitch)];
}

/** One-hot vector of length `size` with a 1 at `index`. */
export function oneHot(index: number, size: number): number[] {
  return Array.from({ length: size }, (_, i) => (i === index ? 1 : 0));
}
