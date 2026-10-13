import { describe, expect, it } from 'vitest';
import {
  angleBetween,
  cosine,
  dot,
  fromPolar,
  measure,
  norm,
  relationOf,
  scalarProjection,
  snap,
  toPolar,
  vectorProjection,
  type DotParams,
  type Vec2,
} from './model';

const base: DotParams = { aAngle: 0, aLen: 3, bAngle: 0, bLen: 2 };

describe('dot, norm, cosine', () => {
  it('computes the lesson example a = (2, 1), b = (1, 3)', () => {
    const a: Vec2 = [2, 1];
    const b: Vec2 = [1, 3];
    expect(dot(a, b)).toBe(5);
    expect(norm(a)).toBeCloseTo(Math.sqrt(5), 12);
    expect(norm(b)).toBeCloseTo(Math.sqrt(10), 12);
    expect(cosine(a, b)).toBeCloseTo(Math.SQRT1_2, 12);
    expect(angleBetween(a, b)).toBeCloseTo(45, 6);
  });

  it('is symmetric: a.b = b.a', () => {
    expect(dot([3, 4], [2, -1])).toBe(dot([2, -1], [3, 4]));
  });

  it('has norm of u equal to sqrt(u.u)', () => {
    expect(norm([3, 4])).toBe(5);
  });

  it('scaling one vector scales the dot product but leaves the cosine alone', () => {
    const a: Vec2 = [2, 1];
    const b: Vec2 = [1, 3];
    const b3: Vec2 = [3, 9];
    expect(dot(a, b3)).toBe(3 * dot(a, b));
    expect(cosine(a, b3)).toBeCloseTo(cosine(a, b), 12);
  });

  it('a negative factor flips the sign of the cosine', () => {
    expect(cosine([2, 1], [-1, -3])).toBeCloseTo(-Math.SQRT1_2, 12);
  });

  it('respects Cauchy-Schwarz: |a.b| <= |a||b|, cosine in [-1, 1]', () => {
    for (let angle = 0; angle <= 360; angle += 15) {
      const m = measure({ aAngle: 20, aLen: 2.5, bAngle: angle, bLen: 3.5 });
      expect(Math.abs(m.dot)).toBeLessThanOrEqual(m.normA * m.normB + 1e-12);
      expect(m.cos).toBeGreaterThanOrEqual(-1);
      expect(m.cos).toBeLessThanOrEqual(1);
    }
  });

  it('returns a cosine of 0 (never NaN) when a vector is zero', () => {
    expect(cosine([0, 0], [1, 2])).toBe(0);
    expect(angleBetween([0, 0], [1, 2])).toBe(0);
    expect(scalarProjection([1, 2], [0, 0])).toBe(0);
    expect(vectorProjection([1, 2], [0, 0])).toEqual([0, 0]);
  });
});

describe('projection', () => {
  it('projects b = (1, 3) on a = (2, 1) onto (2, 1) itself, with a perpendicular remainder', () => {
    const a: Vec2 = [2, 1];
    const b: Vec2 = [1, 3];
    expect(scalarProjection(b, a)).toBeCloseTo(Math.sqrt(5), 12);
    const p = vectorProjection(b, a);
    expect(p[0]).toBeCloseTo(2, 12);
    expect(p[1]).toBeCloseTo(1, 12);
    expect(dot(a, [b[0] - p[0], b[1] - p[1]])).toBeCloseTo(0, 12);
  });

  it('matches the exercise numbers: b = (2, -1) on a = (3, 4) gives 0.4 and (0.24, 0.32)', () => {
    expect(scalarProjection([2, -1], [3, 4])).toBeCloseTo(0.4, 12);
    const p = vectorProjection([2, -1], [3, 4]);
    expect(p[0]).toBeCloseTo(0.24, 12);
    expect(p[1]).toBeCloseTo(0.32, 12);
  });

  it('equals |b| cos(phi) and does not depend on the length of a', () => {
    const short = measure({ aAngle: 10, aLen: 1, bAngle: 50, bLen: 3 });
    const long = measure({ aAngle: 10, aLen: 4, bAngle: 50, bLen: 3 });
    expect(short.proj).toBeCloseTo(3 * Math.cos((40 * Math.PI) / 180), 12);
    expect(long.proj).toBeCloseTo(short.proj, 12);
    expect(long.dot).toBeCloseTo(4 * long.proj, 12);
  });
});

describe('polar coordinates', () => {
  it('round-trips angle and length', () => {
    const [x, y] = fromPolar(123, 2.5);
    const p = toPolar(x, y);
    expect(p.angle).toBeCloseTo(123, 9);
    expect(p.len).toBeCloseTo(2.5, 9);
  });

  it('keeps angles in [0, 360) and clamps the length to the lab range', () => {
    expect(toPolar(1, -1).angle).toBeCloseTo(315, 9);
    expect(toPolar(100, 0).len).toBe(4);
    expect(toPolar(0, 0).len).toBe(0.5);
  });
});

describe('measure', () => {
  it('hides rounding noise: perpendicular arrows have an exact 0 dot product', () => {
    const m = measure({ ...base, bAngle: 90 });
    expect(m.dot).toBe(0);
    expect(m.cos).toBe(0);
    expect(m.angle).toBe(90);
    expect(m.relation).toBe('orthogonal');
  });

  it('classifies parallel, acute, obtuse and opposite arrows', () => {
    expect(measure(base).relation).toBe('parallel');
    expect(measure({ ...base, bAngle: 60 }).relation).toBe('acute');
    expect(measure({ ...base, bAngle: 120 }).relation).toBe('obtuse');
    expect(measure({ ...base, bAngle: 180 }).relation).toBe('opposite');
    expect(relationOf(0)).toBe('orthogonal');
  });

  it('snaps tiny values to 0 only', () => {
    expect(snap(1e-12)).toBe(0);
    expect(snap(0.5)).toBe(0.5);
  });

  it('never produces non-finite numbers over the whole parameter grid', () => {
    for (let aAngle = 0; aAngle <= 360; aAngle += 45) {
      for (let bAngle = 0; bAngle <= 360; bAngle += 45) {
        const m = measure({ aAngle, aLen: 0.5, bAngle, bLen: 4 });
        for (const v of [m.dot, m.normA, m.normB, m.cos, m.angle, m.proj, ...m.projPoint]) {
          expect(Number.isFinite(v)).toBe(true);
        }
      }
    }
  });
});
