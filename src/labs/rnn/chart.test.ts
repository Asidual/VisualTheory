import { describe, expect, it } from 'vitest';
import { cellColour, exponentText, labelStride, labelledSteps, logDomain, logY, tickExponents } from './chart';

describe('logDomain', () => {
  it('covers every positive value with whole decades, at least minDecades tall', () => {
    expect(logDomain([3e-5, 0.5])).toEqual({ lo: -5, hi: 0 });
    const flat = logDomain([1, 1]);
    expect(flat.hi - flat.lo).toBeGreaterThanOrEqual(3);
    expect(flat.lo).toBeLessThanOrEqual(0);
    expect(flat.hi).toBeGreaterThanOrEqual(0);
  });

  it('ignores zero, negative and non-finite values and survives an empty list', () => {
    expect(logDomain([0, -1, Number.NaN, Infinity, 10])).toEqual(logDomain([10]));
    expect(logDomain([])).toEqual({ lo: -1, hi: 2 });
  });
});

describe('logY', () => {
  const domain = { lo: -2, hi: 2 };
  it('maps the ends of the domain to the ends of the plot', () => {
    expect(logY(100, domain, 10, 100)).toBeCloseTo(10, 12);
    expect(logY(0.01, domain, 10, 100)).toBeCloseTo(110, 12);
    expect(logY(1, domain, 10, 100)).toBeCloseTo(60, 12);
  });

  it('is always finite: zero, negative, NaN and Infinity land on the floor or the ceiling', () => {
    for (const v of [0, -5, Number.NaN, 1e-300, 1e300]) expect(Number.isFinite(logY(v, domain, 10, 100))).toBe(true);
    expect(logY(Infinity, domain, 10, 100)).toBe(110);
    expect(logY(1e300, domain, 10, 100)).toBe(10);
  });
});

describe('tickExponents', () => {
  it('uses every decade when they are few and thins them out when they are many', () => {
    expect(tickExponents({ lo: 0, hi: 4 })).toEqual([0, 1, 2, 3, 4]);
    const many = tickExponents({ lo: -24, hi: 2 });
    expect(many.length).toBeLessThanOrEqual(8);
    expect(many[0]).toBe(-24);
  });
});

describe('exponentText', () => {
  it('uses the real minus sign and plain digits (the mono font has no superscripts)', () => {
    expect(exponentText(-21)).toBe('−21');
    expect(exponentText(0)).toBe('0');
    expect(exponentText(4)).toBe('4');
    expect(exponentText(-0.0000001)).toBe('0');
  });
});

describe('time labels', () => {
  it('labelledSteps starts at 0 and steps by the stride', () => {
    expect(labelledSteps(4, 1)).toEqual([0, 1, 2, 3, 4]);
    expect(labelledSteps(30, 5)).toEqual([0, 5, 10, 15, 20, 25, 30]);
    expect(labelledSteps(7, 0)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('labelStride grows as the columns get narrower, in steps 1, 2, 5, 10, 20', () => {
    expect(labelStride(60)).toBe(1);
    expect(labelStride(12)).toBe(2);
    expect(labelStride(8)).toBe(5);
    expect(labelStride(3)).toBe(10);
    expect(labelStride(0.5)).toBe(20);
    expect(labelStride(0)).toBe(5);
  });
});

describe('cellColour', () => {
  it('picks orange for positive and blue for negative values, with a strength in [0, 1]', () => {
    expect(cellColour(0.5)).toEqual({ sign: 'pos', amount: 0.5 });
    expect(cellColour(-0.25)).toEqual({ sign: 'neg', amount: 0.25 });
    expect(cellColour(3).amount).toBe(1);
    expect(cellColour(-3, 2).amount).toBe(1);
    expect(cellColour(1, 2).amount).toBe(0.5);
  });

  it('treats non-finite values as 0', () => {
    expect(cellColour(Number.NaN).amount).toBe(0);
    expect(cellColour(Infinity).amount).toBe(0);
  });
});
