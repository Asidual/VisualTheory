import { describe, expect, it } from 'vitest';
import { labelledLayers, logDomain, logY, tickExponents, exponentText } from './chart';

describe('log domain', () => {
  it('covers every positive value with whole decades and keeps a visible bar for the smallest one', () => {
    const d = logDomain([9e-12, 6.4]);
    expect(10 ** d.lo).toBeLessThan(9e-12);
    expect(10 ** d.hi).toBeGreaterThanOrEqual(6.4);
    expect(Number.isInteger(d.lo) && Number.isInteger(d.hi)).toBe(true);
  });

  it('is at least 3 decades tall, also for values that are all alike or missing', () => {
    expect(logDomain([4.2, 4.3])).toSatisfy((d: { lo: number; hi: number }) => d.hi - d.lo >= 3);
    expect(logDomain([])).toSatisfy((d: { lo: number; hi: number }) => d.hi - d.lo >= 3);
    expect(logDomain([0, NaN, Infinity, -1])).toSatisfy((d: { lo: number; hi: number }) => d.hi - d.lo >= 3);
  });

  it('maps values to finite y coordinates inside the plot, whatever the value', () => {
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

describe('ticks and labels', () => {
  it('puts a tick on every decade for small ranges and thins them out for large ones', () => {
    expect(tickExponents({ lo: -2, hi: 2 })).toEqual([-2, -1, 0, 1, 2]);
    const wide = tickExponents({ lo: -20, hi: 5 });
    expect(wide.length).toBeLessThanOrEqual(9);
    expect(wide[0]).toBe(-20);
  });

  it('writes tick exponents with a real minus sign', () => {
    expect(exponentText(-18)).toBe('−18');
    expect(exponentText(0)).toBe('0');
    expect(exponentText(25)).toBe('25');
  });

  it('labels every layer of a shallow network and a readable subset of a deep one', () => {
    expect(labelledLayers(4)).toEqual([1, 2, 3, 4]);
    const deep = labelledLayers(30);
    expect(deep[0]).toBe(1);
    expect(deep[deep.length - 1]).toBe(30);
    expect(deep.length).toBeLessThan(12);
    for (let i = 1; i < deep.length; i++) expect(deep[i] - deep[i - 1]).toBeGreaterThanOrEqual(3);
  });
});
