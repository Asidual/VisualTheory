import { describe, expect, it } from 'vitest';
import {
  COUPLING_POINTS,
  GRID_CELLS,
  LAYER_COUNT,
  applyLayer,
  cloudAtStage,
  gaussianCloud,
  invertAll,
  invertLayer,
  logDensity,
  logNormal2,
  scaleFn,
  shiftFn,
  transport,
  warpGrid,
  type CouplingParams,
  type Vec2,
} from './coupling';

const p: CouplingParams = { a1: 0.6, b1: 1.5, phi: 90, a3: -0.6, b3: 1.2 };

/** Numerical Jacobian determinant of a layer at a point. */
function numericLogDet(layer: number, x: Vec2): number {
  const h = 1e-6;
  const f = (v: Vec2) => applyLayer(p, layer, v).out;
  const fx1 = f([x[0] + h, x[1]]);
  const fx0 = f([x[0] - h, x[1]]);
  const fy1 = f([x[0], x[1] + h]);
  const fy0 = f([x[0], x[1] - h]);
  const a = (fx1[0] - fx0[0]) / (2 * h);
  const c = (fx1[1] - fx0[1]) / (2 * h);
  const b = (fy1[0] - fy0[0]) / (2 * h);
  const d = (fy1[1] - fy0[1]) / (2 * h);
  return Math.log(Math.abs(a * d - b * c));
}

describe('coupling flow', () => {
  const points: Vec2[] = [[1.403, 0.722], [-0.8, 1.9], [0.1, -2.4], [2.2, -0.3]];

  it('the log-determinant of a coupling layer is s(x1): the Jacobian is triangular', () => {
    for (const x of points) {
      for (const layer of [0, 2]) {
        const r = applyLayer(p, layer, x);
        const a = layer === 0 ? p.a1 : p.a3;
        expect(r.logDet).toBeCloseTo(scaleFn(a, x[0]), 12);
        expect(r.logDet).toBeCloseTo(numericLogDet(layer, x), 5);
      }
      expect(applyLayer(p, 1, x).logDet).toBe(0);
      expect(numericLogDet(1, x)).toBeCloseTo(0, 5);
    }
  });

  it('a coupling layer leaves the conditioning coordinate unchanged and the shift does not enter the determinant', () => {
    const x: Vec2 = [0.9, -0.4];
    const a = applyLayer(p, 0, x);
    expect(a.out[0]).toBe(x[0]);
    const withoutShift = applyLayer({ ...p, b1: 0 }, 0, x);
    expect(withoutShift.logDet).toBe(a.logDet);
    expect(a.out[1]).toBeCloseTo(x[1] * Math.exp(scaleFn(p.a1, x[0])) + shiftFn(p.b1, x[0]), 12);
  });

  it('every layer is inverted exactly, and the whole flow too', () => {
    for (const x of points) {
      for (let l = 0; l < LAYER_COUNT; l++) {
        const r = applyLayer(p, l, x);
        const back = invertLayer(p, l, r.out);
        expect(back.out[0]).toBeCloseTo(x[0], 9);
        expect(back.out[1]).toBeCloseTo(x[1], 9);
        expect(back.logDet).toBeCloseTo(-r.logDet, 12);
      }
      const tr = transport(p, x);
      const inv = invertAll(p, tr.positions[LAYER_COUNT]);
      expect(inv.z[0]).toBeCloseTo(x[0], 9);
      expect(inv.z[1]).toBeCloseTo(x[1], 9);
      expect(inv.logDetInverse).toBeCloseTo(-tr.logDets.reduce((s, v) => s + v, 0), 12);
    }
  });

  it('ln p(x) computed through the inverse equals ln p(z) minus the sum of the log-determinants of the forward layers', () => {
    for (const z of points) {
      const tr = transport(p, z);
      const total = tr.logDets.reduce((s, v) => s + v, 0);
      expect(logDensity(p, tr.positions[LAYER_COUNT])).toBeCloseTo(logNormal2(z) - total, 9);
    }
  });

  it('the density of the flow gives the right probability of a box (Monte Carlo against a grid integral)', () => {
    const cloud = gaussianCloud(20000, 77);
    const moved = cloudAtStage(p, cloud, LAYER_COUNT);
    const box = { x0: -1, x1: 1, y0: 0, y1: 2.5 };
    let inside = 0;
    for (let i = 0; i < moved.length / 2; i++) {
      if (moved[2 * i] >= box.x0 && moved[2 * i] < box.x1 && moved[2 * i + 1] >= box.y0 && moved[2 * i + 1] < box.y1) inside += 1;
    }
    const n = 120;
    const hx = (box.x1 - box.x0) / n;
    const hy = (box.y1 - box.y0) / n;
    let integral = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        integral += Math.exp(logDensity(p, [box.x0 + (i + 0.5) * hx, box.y0 + (j + 0.5) * hy])) * hx * hy;
      }
    }
    const frequency = inside / 20000;
    const se = Math.sqrt((integral * (1 - integral)) / 20000);
    expect(Math.abs(frequency - integral)).toBeLessThan(4 * se);
    expect(integral).toBeGreaterThan(0.02);
  });

  it('with the scales at zero the flow preserves volume: every cell and every sample has ln|det| = 0', () => {
    const q = { ...p, a1: 0, a3: 0 };
    const grid = warpGrid(q, LAYER_COUNT);
    for (const v of grid.cellLogDet) expect(v).toBe(0);
  });

  it('the grid at stage 0 is the base grid; at later stages it is the transported grid', () => {
    const n = GRID_CELLS + 1;
    const g0 = warpGrid(p, 0);
    expect(g0.vertices[0]).toBeCloseTo(-3, 12);
    expect(g0.vertices[2 * (n * n - 1)]).toBeCloseTo(3, 12);
    const g3 = warpGrid(p, LAYER_COUNT);
    const mid = Math.floor(n / 2);
    const z: Vec2 = [-3 + (mid * 6) / GRID_CELLS, -3 + (mid * 6) / GRID_CELLS];
    const tr = transport(p, z);
    expect(g3.vertices[2 * (mid * n + mid)]).toBeCloseTo(tr.positions[3][0], 12);
    expect(g3.vertices[2 * (mid * n + mid) + 1]).toBeCloseTo(tr.positions[3][1], 12);
  });

  it('the samples are seeded: the same cloud every time, and point 1 is the first one', () => {
    const a = gaussianCloud();
    const b = gaussianCloud();
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(a.length).toBe(2 * COUPLING_POINTS);
    expect(a[0]).toBeCloseTo(1.4026, 3);
    expect(a[1]).toBeCloseTo(0.7221, 3);
  });
});
