import { describe, expect, it } from 'vitest';
import { SLIDER_STEPS, fromPosition, nextSliderValue, roundSig, toPosition } from '../../../src/components/lab-kit/scale';

describe('roundSig', () => {
  it('rounds to 3 significant digits by default', () => {
    expect(roundSig(0.123456)).toBe(0.123);
    expect(roundSig(1234.5)).toBe(1230);
    expect(roundSig(0.0123456, 2)).toBe(0.012);
  });
  it('leaves 0 and non-finite values untouched', () => {
    expect(roundSig(0)).toBe(0);
    expect(roundSig(Infinity)).toBe(Infinity);
    expect(Number.isNaN(roundSig(NaN))).toBe(true);
  });
});

describe('toPosition', () => {
  it('returns 0 for NaN instead of propagating it to the range input', () => {
    expect(toPosition(Number.NaN, -2, 2, 'linear')).toBe(0);
    expect(toPosition(Number.NaN, 0.1, 2, 'log')).toBe(0);
  });

  it('maps the ends of a linear range to 0 and SLIDER_STEPS', () => {
    expect(toPosition(-2, -2, 2, 'linear')).toBe(0);
    expect(toPosition(2, -2, 2, 'linear')).toBe(SLIDER_STEPS);
    expect(toPosition(0, -2, 2, 'linear')).toBeCloseTo(SLIDER_STEPS / 2);
  });
  it('maps the ends of a log range to 0 and SLIDER_STEPS', () => {
    expect(toPosition(0.001, 0.001, 2, 'log')).toBeCloseTo(0);
    expect(toPosition(2, 0.001, 2, 'log')).toBeCloseTo(SLIDER_STEPS);
  });
  it('is geometric on a log scale', () => {
    expect(toPosition(1, 0.01, 100, 'log')).toBeCloseTo(SLIDER_STEPS / 2);
  });
  it('clamps values outside the range', () => {
    expect(toPosition(10, 0, 1, 'linear')).toBe(SLIDER_STEPS);
    expect(toPosition(-10, 0, 1, 'linear')).toBe(0);
    expect(toPosition(0, 0.01, 100, 'log')).toBe(0);
  });
  it('handles a degenerate range', () => {
    expect(toPosition(1, 1, 1, 'linear')).toBe(0);
  });
});

describe('fromPosition', () => {
  it('inverts toPosition on a linear scale', () => {
    expect(fromPosition(0, -2, 2, 'linear', 0.01)).toBe(-2);
    expect(fromPosition(SLIDER_STEPS, -2, 2, 'linear', 0.01)).toBe(2);
    expect(fromPosition(SLIDER_STEPS / 2, -2, 2, 'linear', 0.01)).toBe(0);
  });
  it('rounds to the step without floating-point noise', () => {
    expect(fromPosition(407, -2, 2, 'linear', 0.01)).toBe(-0.37);
    expect(fromPosition(333, 0, 1, 'linear', 0.1)).toBe(0.3);
  });
  it('rounds to 3 significant digits when there is no step', () => {
    expect(fromPosition(500, 0.01, 100, 'log')).toBe(1);
    const v = fromPosition(606, 0.001, 2, 'log');
    expect(v).toBeCloseTo(0.1, 2);
    expect(v).toBe(roundSig(v, 3));
  });
  it('round-trips log values within the resolution of the slider', () => {
    for (const v of [0.001, 0.01, 0.05, 0.1, 0.5, 1, 2]) {
      const back = fromPosition(Math.round(toPosition(v, 0.001, 2, 'log')), 0.001, 2, 'log');
      expect(Math.abs(back / v - 1)).toBeLessThan(0.01);
    }
  });
  it('never leaves the range', () => {
    expect(fromPosition(-50, 0.001, 2, 'log')).toBeGreaterThanOrEqual(0.001);
    expect(fromPosition(5000, 0.001, 2, 'log')).toBeLessThanOrEqual(2);
    expect(fromPosition(5000, 0, 1, 'linear', 0.3)).toBeLessThanOrEqual(1);
  });
});

describe('nextSliderValue', () => {
  it('moves a coarse linear slider by exactly one step', () => {
    expect(nextSliderValue(1.6, 1, -2, 2, 'linear', 0.01)).toBe(1.61);
    expect(nextSliderValue(1.6, -1, -2, 2, 'linear', 0.01)).toBe(1.59);
  });
  it('climbs the whole log range one distinct value at a time', () => {
    let v = 0.1;
    const seen = [v];
    for (let i = 0; i < 6; i++) {
      v = nextSliderValue(v, 1, 0.001, 2, 'log');
      seen.push(v);
    }
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(new Set(seen).size).toBe(seen.length);
  });
  it('makes every reachable value escapable in both directions', () => {
    for (const [min, max, scale, step] of [
      [0.001, 2, 'log', undefined],
      [-2, 2, 'linear', 0.01],
      [0, 1, 'linear', 0.1],
    ] as const) {
      for (let pos = 1; pos < SLIDER_STEPS; pos += 7) {
        const v = fromPosition(pos, min, max, scale, step);
        if (v === min || v === max) continue;
        expect(nextSliderValue(v, 1, min, max, scale, step)).toBeGreaterThan(v);
        expect(nextSliderValue(v, -1, min, max, scale, step)).toBeLessThan(v);
      }
    }
  });
  it('stays put at the ends of the range', () => {
    expect(nextSliderValue(2, 1, 0.001, 2, 'log')).toBe(2);
    expect(nextSliderValue(-2, -1, -2, 2, 'linear', 0.01)).toBe(-2);
  });
});
