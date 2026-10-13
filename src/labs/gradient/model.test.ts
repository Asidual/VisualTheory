import { describe, expect, it } from 'vitest';
import {
  angleDifference,
  angleToMinimum,
  clampToDomain,
  directionalDerivative,
  gradientAngle,
  norm,
  objectives,
  pointOnEllipse,
  relation,
  unitVector,
  type ObjectiveId,
  type Vec2,
} from './model';

const ids = Object.keys(objectives) as ObjectiveId[];
const samples: Vec2[] = [
  [0, 0],
  [1.5, 0.5],
  [-1.2, 0.7],
  [0.3, -0.9],
  [1.9, 2.4],
  [-1.5, 2.5],
];

/** Central finite difference of f along the axis `axis` (0 = x, 1 = y). */
function partial(id: ObjectiveId, p: Vec2, axis: 0 | 1, h = 1e-5): number {
  const f = objectives[id].f;
  const hi: Vec2 = axis === 0 ? [p[0] + h, p[1]] : [p[0], p[1] + h];
  const lo: Vec2 = axis === 0 ? [p[0] - h, p[1]] : [p[0], p[1] - h];
  return (f(hi) - f(lo)) / (2 * h);
}

describe('objectives', () => {
  for (const id of ids) {
    it(`${id}: the analytic gradient matches finite differences`, () => {
      for (const p of samples) {
        const g = objectives[id].grad(p);
        expect(g[0]).toBeCloseTo(partial(id, p, 0), 4);
        expect(g[1]).toBeCloseTo(partial(id, p, 1), 4);
      }
    });

    it(`${id}: the gradient is perpendicular to the level curve`, () => {
      // Moving a tiny step along the tangent (the gradient rotated by 90°) changes f only to second order.
      for (const p of samples) {
        const g = objectives[id].grad(p);
        const n = norm(g);
        if (n < 1e-6) continue;
        const h = 1e-4;
        const q: Vec2 = [p[0] - (g[1] / n) * h, p[1] + (g[0] / n) * h];
        expect(Math.abs(objectives[id].f(q) - objectives[id].f(p))).toBeLessThan(1e-6 * (1 + n * n));
      }
    });

    it(`${id}: the display transform keeps the order of the values`, () => {
      const obj = objectives[id];
      const values = [0, 0.5, 1, 4, 30, 200];
      const shown = values.map(obj.display);
      shown.forEach((v, i) => {
        expect(Number.isFinite(v)).toBe(true);
        if (i > 0) expect(v).toBeGreaterThan(shown[i - 1]);
      });
    });
  }

  it('the minima are critical points where f is smaller than nearby', () => {
    for (const id of ids) {
      const obj = objectives[id];
      if (!obj.minimum) continue;
      expect(norm(obj.grad(obj.minimum))).toBeCloseTo(0, 12);
      for (const d of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]] as Vec2[]) {
        expect(obj.f([obj.minimum[0] + d[0], obj.minimum[1] + d[1]])).toBeGreaterThan(obj.f(obj.minimum));
      }
    }
  });

  it('the saddle has zero gradient at the origin but is not a minimum', () => {
    const obj = objectives.saddle;
    expect(norm(obj.grad([0, 0]))).toBe(0);
    expect(obj.f([0.5, 0])).toBeGreaterThan(obj.f([0, 0]));
    expect(obj.f([0, 0.5])).toBeLessThan(obj.f([0, 0]));
    expect(obj.minimum).toBeNull();
  });

  it('the landmarks lie inside their domain', () => {
    for (const id of ids) {
      const obj = objectives[id];
      for (const l of obj.landmarks) {
        expect(l.at[0]).toBeGreaterThanOrEqual(obj.domain.x[0]);
        expect(l.at[0]).toBeLessThanOrEqual(obj.domain.x[1]);
        expect(l.at[1]).toBeGreaterThanOrEqual(obj.domain.y[0]);
        expect(l.at[1]).toBeLessThanOrEqual(obj.domain.y[1]);
      }
    }
  });

  it('the domains are square, so angles are not distorted on the chart', () => {
    for (const id of ids) {
      const { x, y } = objectives[id].domain;
      expect(x[1] - x[0]).toBe(y[1] - y[0]);
    }
  });
});

describe('directional derivative', () => {
  it('equals the finite difference of f along u', () => {
    for (const id of ids) {
      for (const p of samples) {
        for (const phi of [0, 30, 90, 135, 250]) {
          const u = unitVector(phi);
          const h = 1e-5;
          const fd =
            (objectives[id].f([p[0] + h * u[0], p[1] + h * u[1]]) - objectives[id].f([p[0] - h * u[0], p[1] - h * u[1]])) / (2 * h);
          expect(directionalDerivative(objectives[id], p, phi)).toBeCloseTo(fd, 4);
        }
      }
    }
  });

  it('is largest along the gradient, equal to its norm, and opposite along −∇f', () => {
    const obj = objectives.ellipse;
    const p: Vec2 = [1.5, 0.5];
    const phi = gradientAngle(obj.grad(p)) as number;
    expect(phi).toBeCloseTo(45, 10);
    expect(directionalDerivative(obj, p, phi)).toBeCloseTo(norm(obj.grad(p)), 10);
    expect(directionalDerivative(obj, p, phi + 180)).toBeCloseTo(-norm(obj.grad(p)), 10);
    for (let d = 0; d < 360; d += 5) {
      expect(directionalDerivative(obj, p, d)).toBeLessThanOrEqual(norm(obj.grad(p)) + 1e-12);
    }
  });

  it('is zero along the tangent to the level curve', () => {
    const obj = objectives.ellipse;
    expect(directionalDerivative(obj, [1.5, 0.5], 135)).toBeCloseTo(0, 12);
  });
});

describe('gradientAngle and angleDifference', () => {
  it('returns the direction in [0, 360) and null for a zero gradient', () => {
    expect(gradientAngle([1, 0])).toBeCloseTo(0, 10);
    expect(gradientAngle([0, 2])).toBeCloseTo(90, 10);
    expect(gradientAngle([-1, 0])).toBeCloseTo(180, 10);
    expect(gradientAngle([0, -2])).toBeCloseTo(270, 10);
    expect(gradientAngle([0, 0])).toBeNull();
  });

  it('measures the smallest difference between two directions', () => {
    expect(angleDifference(10, 350)).toBe(20);
    expect(angleDifference(0, 180)).toBe(180);
    expect(angleDifference(45, 45)).toBe(0);
    expect(angleDifference(359, 1)).toBe(2);
  });
});

describe('angleToMinimum', () => {
  it('is null where there is no minimum or the gradient vanishes', () => {
    expect(angleToMinimum(objectives.saddle, [1, 1])).toBeNull();
    expect(angleToMinimum(objectives.ellipse, [0, 0])).toBeNull();
  });

  it('is 0 on the axes of the oval bowl (the gradient points at the center)', () => {
    expect(angleToMinimum(objectives.ellipse, [1.2, 0])).toBeCloseTo(0, 8);
    expect(angleToMinimum(objectives.ellipse, [0, -1.2])).toBeCloseTo(0, 8);
  });

  it('is atan(1/2) ≈ 26.57° at (1.5, 0.5) and at (1, 1)', () => {
    const expected = (Math.atan(0.5) * 180) / Math.PI;
    expect(angleToMinimum(objectives.ellipse, [1.5, 0.5])).toBeCloseTo(expected, 8);
    expect(angleToMinimum(objectives.ellipse, [1, 1])).toBeCloseTo(expected, 8);
  });

  it('exceeds 90° in the curved valley far from its floor', () => {
    expect(angleToMinimum(objectives.valley, [-1.5, 2.5]) as number).toBeGreaterThan(90);
    expect(angleToMinimum(objectives.valley, [0, 1]) as number).toBeGreaterThan(80);
    expect(angleToMinimum(objectives.valley, [0, 1]) as number).toBeLessThan(90);
  });
});

describe('relation', () => {
  const ellipse = objectives.ellipse;
  const p: Vec2 = [1.5, 0.5];

  it('classifies the direction against the gradient (45°)', () => {
    expect(relation(ellipse, p, 45)).toBe('ascent');
    expect(relation(ellipse, p, 46)).toBe('ascent');
    expect(relation(ellipse, p, 225)).toBe('descent');
    expect(relation(ellipse, p, 135)).toBe('level');
    expect(relation(ellipse, p, 315)).toBe('level');
    expect(relation(ellipse, p, 0)).toBe('up');
    expect(relation(ellipse, p, 180)).toBe('down');
  });

  it('is flat where the gradient vanishes', () => {
    expect(relation(objectives.saddle, [0, 0], 33)).toBe('flat');
  });

  it('wraps around 360°', () => {
    expect(relation(ellipse, p, 405)).toBe('ascent');
    expect(relation(objectives.saddle, [1, 1], 315)).toBe('ascent'); // ∇f = (2, −2) points at 315°
  });
});

describe('pointOnEllipse and clampToDomain', () => {
  it('stays on the level curve x² + 3y² = c', () => {
    for (let t = 0; t <= 360; t += 15) {
      const p = pointOnEllipse(3, t);
      expect(objectives.ellipse.f(p)).toBeCloseTo(3, 12);
      expect(p[0]).toBeGreaterThanOrEqual(-2);
      expect(p[0]).toBeLessThanOrEqual(2);
    }
  });

  it('clamps a point to the domain', () => {
    expect(clampToDomain(objectives.valley, [5, -3])).toEqual([2, -1]);
    expect(clampToDomain(objectives.ellipse, [0.5, 0.5])).toEqual([0.5, 0.5]);
  });
});
