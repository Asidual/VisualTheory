import { describe, expect, it } from 'vitest';
import { apertureRadius, exponentText, linePath, logDomain, logY, pipeWidth, scaleX, tickExponents, timeTicks } from './chart';

describe('log domain', () => {
  it('spans whole decades and at least three of them', () => {
    const small = logDomain([1, 0.5]);
    expect(small.hi - small.lo).toBeGreaterThanOrEqual(3);
    const d = logDomain([1e-12, 0.9]);
    expect(d.hi - d.lo).toBeGreaterThanOrEqual(12);
    expect(logDomain([])).toEqual({ lo: -1, hi: 2 });
  });

  it('maps values to finite y coordinates, even for 0 or NaN', () => {
    const d = logDomain([1e-6, 1]);
    for (const v of [0, -1, NaN, Infinity, 1e-300, 1, 1e9]) {
      const y = logY(v, d, 10, 100);
      expect(Number.isFinite(y)).toBe(true);
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(110);
    }
    expect(logY(1, { lo: -4, hi: 0 }, 0, 100)).toBe(0);
  });

  it('limits the number of ticks', () => {
    expect(tickExponents({ lo: -24, hi: 1 }).length).toBeLessThanOrEqual(9);
    expect(tickExponents({ lo: -3, hi: 0 })).toEqual([-3, -2, -1, 0]);
  });

  it('writes exponents with digits and a true minus sign, never superscript characters', () => {
    expect(exponentText(-12)).toBe('−12');
    expect(exponentText(0)).toBe('0');
    expect(exponentText(3)).toBe('3');
  });
});

describe('helpers', () => {
  it('scaleX is finite on degenerate input', () => {
    expect(scaleX(1, 1, 1, 0, 100)).toBe(50);
    expect(scaleX(NaN, 1, 5, 0, 100)).toBe(50);
    expect(scaleX(3, 1, 5, 0, 100)).toBe(50);
  });

  it('labels the first and the last step', () => {
    for (const T of [5, 8, 12, 20, 30]) {
      const ticks = timeTicks(T);
      expect(ticks[0]).toBe(1);
      expect(ticks[ticks.length - 1]).toBe(T);
    }
    expect(timeTicks(30)).toEqual([1, 5, 10, 15, 20, 25, 30]);
    expect(timeTicks(8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('skips non-finite points in a path', () => {
    expect(linePath([[0, 0], [NaN, 1], [2, 2]])).toBe('M0 0L2 2');
  });

  it('keeps valve radii and pipe widths inside their ranges', () => {
    expect(apertureRadius(0, 11)).toBe(0);
    expect(apertureRadius(1, 11)).toBe(11);
    expect(apertureRadius(NaN, 11)).toBe(0);
    expect(apertureRadius(4, 11)).toBe(11);
    expect(apertureRadius(0.25, 10)).toBe(5);
    expect(pipeWidth(0)).toBe(2);
    expect(pipeWidth(-3)).toBe(8);
    expect(pipeWidth(NaN)).toBe(2);
  });
});
