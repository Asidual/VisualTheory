import { describe, expect, it } from 'vitest';
import {
  PITCH,
  add,
  analyze,
  angleDegrees,
  cosine,
  dot,
  nearest,
  norm,
  oneHot,
  project,
  queryVector,
  rankAll,
  rankOf,
  scale,
  sub,
  type Vec3,
  type Vocabulary,
} from './model';

const tiny: Vocabulary[] = [
  { id: 'east', vec: [1, 0, 0] },
  { id: 'north', vec: [0, 1, 0] },
  { id: 'northeast', vec: [1, 1, 0] },
  { id: 'far-east', vec: [10, 0.5, 0] },
  { id: 'west', vec: [-1, 0, 0] },
];

describe('vector helpers', () => {
  it('dot, norm, add, sub, scale', () => {
    expect(dot([1, 2, 3], [4, -5, 6])).toBe(12);
    expect(norm([3, 4, 12])).toBe(13);
    expect(add([1, 2, 3], [1, 1, 1])).toEqual([2, 3, 4]);
    expect(sub([1, 2, 3], [1, 1, 1])).toEqual([0, 1, 2]);
    expect(scale([1, -2, 3], 2)).toEqual([2, -4, 6]);
  });
});

describe('cosine', () => {
  it('is 1 for parallel, 0 for orthogonal and -1 for opposite vectors', () => {
    expect(cosine([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12);
    expect(cosine([1, 0, 0], [0, 5, 0])).toBe(0);
    expect(cosine([1, 2, 3], [-1, -2, -3])).toBeCloseTo(-1, 12);
  });

  it('matches the worked example of the lesson: (3,4) and (4,3) give 24/25 = 0.96', () => {
    expect(cosine([3, 4, 0], [4, 3, 0])).toBeCloseTo(0.96, 12);
    expect(angleDegrees(0.96)).toBeCloseTo(16.26, 2);
  });

  it('ignores the length of the vectors', () => {
    const u: Vec3 = [1, -2, 0.5];
    const v: Vec3 = [0.3, 0.4, 2];
    expect(cosine(scale(u, 7), scale(v, 0.1))).toBeCloseTo(cosine(u, v), 12);
  });

  it('is symmetric', () => {
    expect(cosine([1, 2, 3], [-3, 0, 2])).toBeCloseTo(cosine([-3, 0, 2], [1, 2, 3]), 12);
  });

  it('is 0 (not NaN) when a vector is zero', () => {
    expect(cosine([0, 0, 0], [1, 2, 3])).toBe(0);
    expect(cosine([0, 0, 0], [0, 0, 0])).toBe(0);
  });

  it('never leaves [-1, 1] because of rounding', () => {
    const v: Vec3 = [0.1, 0.2, 0.3];
    expect(cosine(v, v)).toBeLessThanOrEqual(1);
    expect(Number.isNaN(angleDegrees(cosine(v, v)))).toBe(false);
  });

  it('for unit vectors the squared distance is 2 - 2 cos (cosine and Euclid rank alike)', () => {
    const u = scale([1, 2, 2], 1 / 3);
    const v = scale([2, 0, 1], 1 / Math.sqrt(5));
    const d = sub(u, v);
    expect(dot(d, d)).toBeCloseTo(2 - 2 * cosine(u, v), 12);
  });
});

describe('angleDegrees', () => {
  it('converts cosines to angles', () => {
    expect(angleDegrees(1)).toBe(0);
    expect(angleDegrees(0)).toBeCloseTo(90, 12);
    expect(angleDegrees(-1)).toBeCloseTo(180, 12);
    expect(angleDegrees(Math.SQRT1_2)).toBeCloseTo(45, 10);
  });
});

describe('queryVector', () => {
  it('computes a - b + c with lambda = 1', () => {
    expect(queryVector([5, 2, 0], [2, 1, 0], [2, 3, 0], 1)).toEqual([5, 4, 0]);
  });

  it('scales the relation with lambda: a + lambda (c - b)', () => {
    expect(queryVector([5, 2, 0], [2, 1, 0], [2, 3, 0], 0.5)).toEqual([5, 3, 0]);
    expect(queryVector([5, 2, 0], [2, 1, 0], [2, 3, 0], 0)).toEqual([5, 2, 0]);
  });

  it('leaves out the missing words', () => {
    expect(queryVector([5, 2, 1], null, null, 1)).toEqual([5, 2, 1]);
    expect(queryVector([5, 2, 1], [1, 1, 1], null, 1)).toEqual([4, 1, 0]);
  });
});

describe('rankAll / nearest / rankOf', () => {
  it('sorts by decreasing cosine; the direction counts, not the length', () => {
    const ranking = rankAll([1, 0.1, 0], tiny);
    expect(ranking.map((n) => n.id).slice(0, 2)).toEqual(['far-east', 'east']);
    expect(ranking[ranking.length - 1].id).toBe('west');
  });

  it('breaks ties by id so the order is deterministic', () => {
    const vocab: Vocabulary[] = [
      { id: 'b', vec: [1, 0, 0] },
      { id: 'a', vec: [2, 0, 0] },
    ];
    expect(rankAll([1, 0, 0], vocab).map((n) => n.id)).toEqual(['a', 'b']);
  });

  it('excludes words and respects k', () => {
    const top = nearest([1, 0, 0], tiny, 2, ['east']);
    expect(top).toHaveLength(2);
    expect(top.map((n) => n.id)).not.toContain('east');
    expect(nearest([1, 0, 0], tiny, 99)).toHaveLength(tiny.length);
    expect(nearest([1, 0, 0], tiny, 0)).toEqual([]);
  });

  it('reports the angle consistently with the similarity', () => {
    const [best] = nearest([1, 1, 0], tiny, 1);
    expect(best.id).toBe('northeast');
    expect(best.similarity).toBeCloseTo(1, 12);
    expect(best.angle).toBeCloseTo(0, 5);
  });

  it('gives the 1-based rank, or null if excluded or unknown', () => {
    expect(rankOf([1, 0, 0], tiny, 'east')).toBe(1);
    expect(rankOf([1, 0, 0], tiny, 'west')).toBe(tiny.length);
    expect(rankOf([1, 0, 0], tiny, 'east', ['east'])).toBeNull();
    expect(rankOf([1, 0, 0], tiny, 'nowhere')).toBeNull();
  });
});

describe('analyze', () => {
  const vocab: Vocabulary[] = [
    { id: 'man', vec: [2, 1, 0] },
    { id: 'woman', vec: [2, 3, 0] },
    { id: 'king', vec: [5, 2, 0] },
    { id: 'queen', vec: [5, 4, 0] },
    { id: 'apple', vec: [-3, 0, 4] },
  ];

  it('solves the parallelogram: king - man + woman -> queen when the inputs are excluded', () => {
    const result = analyze({ a: 'king', b: 'man', c: 'woman', lambda: 1, k: 2, excludeInputs: true }, vocab);
    expect(result.isAnalogy).toBe(true);
    expect(result.q).toEqual([5, 4, 0]);
    expect(result.inputs).toEqual(['king', 'man', 'woman']);
    expect(result.neighbors[0].id).toBe('queen');
    expect(result.neighbors.map((n) => n.id)).not.toContain('king');
  });

  it('with lambda = 0 and the inputs allowed, the best candidate is the first word itself', () => {
    const result = analyze({ a: 'king', b: 'man', c: 'woman', lambda: 0, k: 1, excludeInputs: false }, vocab);
    expect(result.neighbors[0]).toMatchObject({ id: 'king' });
    expect(result.neighbors[0].similarity).toBeCloseTo(1, 12);
  });

  it('a plain neighbour search never returns the word itself', () => {
    const result = analyze({ a: 'king', b: null, c: null, lambda: 1, k: 3, excludeInputs: false }, vocab);
    expect(result.isAnalogy).toBe(false);
    expect(result.neighbors.map((n) => n.id)).not.toContain('king');
    expect(result.neighbors[0].id).toBe('man');
  });

  it('throws on an unknown word', () => {
    expect(() => analyze({ a: 'nope', b: null, c: null, lambda: 1, k: 1, excludeInputs: true }, vocab)).toThrow(/Unknown word/);
  });
});

describe('project', () => {
  const u: Vec3 = [1.2, -0.7, 2.1];
  const v: Vec3 = [-0.4, 2.2, 0.3];

  it('is linear: the projection of a sum is the sum of the projections (parallelograms survive)', () => {
    for (const yaw of [0, 33, 90, 217]) {
      const pu = project(u, yaw);
      const pv = project(v, yaw);
      const pw = project(add(u, v), yaw);
      expect(pw[0]).toBeCloseTo(pu[0] + pv[0], 12);
      expect(pw[1]).toBeCloseTo(pu[1] + pv[1], 12);
      const ps = project(scale(u, -2.5), yaw);
      expect(ps[0]).toBeCloseTo(-2.5 * pu[0], 12);
      expect(ps[1]).toBeCloseTo(-2.5 * pu[1], 12);
    }
  });

  it('maps the origin to the origin and never lengthens a vector', () => {
    expect(project([0, 0, 0], 40)).toEqual([0, 0]);
    for (const yaw of [0, 55, 123, 300]) {
      const [x, y] = project(u, yaw);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(norm(u) + 1e-12);
    }
  });

  it('with pitch 0 shows the third axis as "up" and yaw 0 shows the first axis to the right', () => {
    expect(project([1, 0, 0], 0, 0)).toEqual([1, 0]);
    expect(project([0, 0, 1], 0, 0)).toEqual([0, 1]);
  });

  it('is periodic in yaw', () => {
    const a = project(u, 20);
    const b = project(u, 380);
    expect(b[0]).toBeCloseTo(a[0], 10);
    expect(b[1]).toBeCloseTo(a[1], 10);
  });

  it('uses a fixed default pitch', () => {
    expect(PITCH).toBeGreaterThan(0);
    expect(project(u, 10)).toEqual(project(u, 10, PITCH));
  });
});

describe('oneHot', () => {
  it('has a single 1, and distinct one-hot vectors have cosine 0 (no similarity information)', () => {
    expect(oneHot(2, 5)).toEqual([0, 0, 1, 0, 0]);
    const e0: Vec3 = [1, 0, 0];
    const e1: Vec3 = [0, 1, 0];
    expect(cosine(e0, e1)).toBe(0);
    expect(cosine(e0, e0)).toBeCloseTo(1, 12);
  });
});
