import { describe, expect, it } from 'vitest';
import { formatNumber, formatVec } from '../../../src/components/lab-kit/format';

describe('formatNumber', () => {
  it('formats the special values', () => {
    expect(formatNumber(NaN)).toBe('NaN');
    expect(formatNumber(Infinity)).toBe('∞');
    expect(formatNumber(-Infinity)).toBe('−∞');
  });
  it('uses scientific notation for large and small magnitudes', () => {
    expect(formatNumber(12345)).toBe('1.23e4');
    expect(formatNumber(0.0001)).toBe('1.00e-4');
    expect(formatNumber(-12345)).toBe('-1.23e4');
    expect(formatNumber(2.5e8)).toBe('2.50e8');
    expect(formatNumber(1e6 + 1)).toBe('1.00e6');
  });
  it('uses plain notation otherwise, without trailing zeros', () => {
    expect(formatNumber(0.8)).toBe('0.8');
    expect(formatNumber(0.64)).toBe('0.64');
    expect(formatNumber(1)).toBe('1');
    expect(formatNumber(3.14159)).toBe('3.14');
    expect(formatNumber(-0.5)).toBe('-0.5');
    expect(formatNumber(1234)).toBe('1230');
    expect(formatNumber(0.001)).toBe('0.001');
  });
  it('prints zero (and negative zero) as 0', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(-0)).toBe('0');
  });
  it('switches to scientific notation after rounding, not before', () => {
    expect(formatNumber(9999.9)).toBe('1.00e4');
  });
  it('honours the digits argument', () => {
    expect(formatNumber(3.14159, 5)).toBe('3.1416');
    expect(formatNumber(12345, 2)).toBe('1.2e4');
  });
});

describe('formatVec', () => {
  it('joins the formatted components in parentheses', () => {
    expect(formatVec([0.8, 0])).toBe('(0.8, 0)');
    expect(formatVec([1, -2, 3.14159])).toBe('(1, -2, 3.14)');
  });
  it('propagates special values', () => {
    expect(formatVec([Infinity, NaN])).toBe('(∞, NaN)');
  });
});
