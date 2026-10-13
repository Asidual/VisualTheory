import { describe, expect, it } from 'vitest';
import { exponentText, labelledLayers, linePath, logDomain, logY, powerOfTen, scaleX, tickExponents } from './chart';

describe('log domain', () => {
  it('covers every positive value with whole decades', () => {
    const d = logDomain([9e-12, 6.4]);
    expect(10 ** d.lo).toBeLessThan(9e-12);
    expect(10 ** d.hi).toBeGreaterThanOrEqual(6.4);
    expect(Number.isInteger(d.lo) && Number.isInteger(d.hi)).toBe(true);
  });

  it('is at least 3 decades tall, also for values that are all alike or missing', () => {
    for (const values of [[4.2, 4.3], [], [0, NaN, Infinity, -1]]) {
      const d = logDomain(values);
      expect(d.hi - d.lo).toBeGreaterThanOrEqual(3);
    }
  });

  it('maps any value to a finite y inside the plot', () => {
    const d = logDomain([1e-12, 1e3]);
    for (const v of [0, -5, NaN, Infinity, 1e-300, 1e-12, 1, 1e3, 1e300]) {
      const y = logY(v, d, 10, 200);
      expect(Number.isFinite(y)).toBe(true);
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(210);
    }
    expect(logY(10 ** d.hi, d, 10, 200)).toBeCloseTo(10, 9);
    expect(logY(10 ** d.lo, d, 10, 200)).toBeCloseTo(210, 9);
  });
});

describe('x axis and ticks', () => {
  it('scales linearly and never returns a non-finite x', () => {
    expect(scaleX(1, 1, 20, 50, 450)).toBe(50);
    expect(scaleX(20, 1, 20, 50, 450)).toBe(450);
    expect(scaleX(10.5, 1, 20, 50, 450)).toBeCloseTo(250, 9);
    expect(scaleX(3, 3, 3, 50, 450)).toBe(250);
    expect(scaleX(NaN, 1, 20, 50, 450)).toBe(250);
  });

  it('puts a tick on every decade for small ranges and thins them out for large ones', () => {
    expect(tickExponents({ lo: -2, hi: 2 })).toEqual([-2, -1, 0, 1, 2]);
    const wide = tickExponents({ lo: -34, hi: 2 });
    expect(wide.length).toBeLessThanOrEqual(8);
    expect(wide[0]).toBe(-34);
  });

  it('writes powers of ten with superscripts', () => {
    expect(powerOfTen(-18)).toBe('10⁻¹⁸');
    expect(powerOfTen(0)).toBe('10⁰');
    expect(powerOfTen(3)).toBe('10³');
  });

  it('writes the exponent as plain digits, so every tick uses the same font', () => {
    expect(exponentText(-18)).toBe('−18');
    expect(exponentText(0)).toBe('0');
    expect(exponentText(3)).toBe('3');
  });

  it('labels every layer up to 10, then 1, the multiples of 5 or 10 and the last, never crowded', () => {
    expect(labelledLayers(3)).toEqual([1, 2, 3]);
    expect(labelledLayers(20)).toEqual([1, 5, 10, 15, 20]);
    expect(labelledLayers(50)).toEqual([1, 10, 20, 30, 40, 50]);
    for (const depth of [11, 14, 22, 31, 47]) {
      const layers = labelledLayers(depth);
      expect(layers[0]).toBe(1);
      expect(layers[layers.length - 1]).toBe(depth);
      for (let i = 1; i < layers.length; i++) expect(layers[i] - layers[i - 1]).toBeGreaterThanOrEqual(3);
    }
  });

  it('skips non-finite points in a path', () => {
    expect(linePath([[0, 0], [NaN, 1], [2, 3]])).toBe('M0 0L2 3');
    expect(linePath([])).toBe('');
  });
});
