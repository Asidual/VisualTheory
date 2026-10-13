import { describe, expect, it } from 'vitest';
import { contourThresholds, evenThresholds, sampleGrid, type Domain } from '../../../src/components/lab-kit/grid';

describe('sampleGrid', () => {
  const domain: Domain = { x: [0, 4], y: [0, 2] };

  it('samples cell centers in row-major order with y increasing', () => {
    const g = sampleGrid((x, y) => x * 10 + y, domain, 4, 2);
    expect(g.nx).toBe(4);
    expect(g.ny).toBe(2);
    expect(g.values).toHaveLength(8);
    // centers: x = 0.5, 1.5, 2.5, 3.5 ; y = 0.5, 1.5
    expect(g.values[0]).toBeCloseTo(5.5);
    expect(g.values[1]).toBeCloseTo(15.5);
    expect(g.values[3]).toBeCloseTo(35.5);
    expect(g.values[4]).toBeCloseTo(6.5); // j = 1 -> y = 1.5
  });

  it('uses nx for ny when ny is omitted', () => {
    const g = sampleGrid(() => 1, { x: [-1, 1], y: [-1, 1] }, 5);
    expect(g.ny).toBe(5);
    expect(g.values).toHaveLength(25);
  });

  it('keeps non-finite values (the caller filters them)', () => {
    const g = sampleGrid((x) => (x > 0 ? Infinity : 0), { x: [-1, 1], y: [0, 1] }, 2, 1);
    expect(g.values).toEqual([0, Infinity]);
  });
});

describe('contourThresholds', () => {
  it('returns strictly increasing quantiles inside the data range', () => {
    const values = Array.from({ length: 101 }, (_, i) => i);
    const t = contourThresholds(values, 4);
    expect(t).toHaveLength(4);
    for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
    expect(t[0]).toBeGreaterThan(0);
    expect(t[t.length - 1]).toBeLessThan(100);
    expect(t[1]).toBeCloseTo(40, 0);
  });

  it('ignores non-finite values', () => {
    const t = contourThresholds([0, 1, 2, 3, NaN, Infinity, -Infinity], 3);
    expect(t.every(Number.isFinite)).toBe(true);
    expect(t.every((v) => v >= 0 && v <= 3)).toBe(true);
  });

  it('drops duplicates so the result stays strictly increasing', () => {
    const t = contourThresholds([1, 1, 1, 1, 1, 1, 1, 2], 5);
    for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
  });

  it('returns an empty list when there is nothing to contour', () => {
    expect(contourThresholds([], 5)).toEqual([]);
    expect(contourThresholds([NaN, Infinity], 5)).toEqual([]);
    expect(contourThresholds([3, 3, 3], 5)).toEqual([]);
    expect(contourThresholds([1, 2, 3], 0)).toEqual([]);
  });
});

describe('evenThresholds', () => {
  it('spaces levels evenly inside the finite data range', () => {
    expect(evenThresholds([0, 10, NaN, Infinity], 4)).toEqual([2, 4, 6, 8]);
  });
  it('puts closer lines where a function is steeper (x^2 + 10y^2 along y)', () => {
    const grid = sampleGrid((x, y) => x * x + 10 * y * y, { x: [-2, 2], y: [-2, 2] }, 80);
    const levels = evenThresholds(grid.values, 14);
    // Distance from the origin along y at which each level is crossed: y = sqrt(level / 10).
    const ys = levels.map((l) => Math.sqrt(l / 10));
    const gaps = ys.slice(1).map((y, i) => y - ys[i]);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1]);
  });
  it('returns an empty list when there is nothing to contour', () => {
    expect(evenThresholds([], 5)).toEqual([]);
    expect(evenThresholds([3, 3], 5)).toEqual([]);
    expect(evenThresholds([1, 2], 0)).toEqual([]);
  });
});
