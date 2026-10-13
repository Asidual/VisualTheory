import { describe, expect, it } from 'vitest';
import {
  FLAT_SLOPE,
  derivative,
  gears,
  inner,
  isFlat,
  outers,
  sampleCurve,
  secantSlope,
  sigmoid,
  value,
  yDomainOf,
  type ChainParams,
} from './model';

const square: ChainParams = { fn: 'square', t: 1, h: 1, a: 1, b: 0 };
const sig: ChainParams = { fn: 'sigmoid', t: 0, h: 1, a: 1, b: 0 };

/** Central difference, accurate to about h² for smooth functions. */
const numeric = (p: ChainParams, t: number) => (value(p, t + 1e-5) - value(p, t - 1e-5)) / 2e-5;

describe('sigmoid', () => {
  it('has the known values', () => {
    expect(sigmoid(0)).toBe(0.5);
    expect(sigmoid(1)).toBeCloseTo(0.7310585786, 9);
    expect(sigmoid(-1)).toBeCloseTo(1 - 0.7310585786, 9);
  });

  it('never overflows or returns NaN for huge arguments', () => {
    expect(sigmoid(1e6)).toBe(1);
    expect(sigmoid(-1e6)).toBe(0);
    expect(Number.isNaN(sigmoid(-1e6))).toBe(false);
  });

  it('has derivative σ(1 − σ), at most 1/4, reached at 0', () => {
    expect(outers.sigmoid.df(0)).toBe(0.25);
    for (const u of [-8, -3, -1, 0.5, 2, 7]) expect(outers.sigmoid.df(u)).toBeLessThanOrEqual(0.25);
  });
});

describe('derivative (chain rule) agrees with finite differences', () => {
  const cases: [string, ChainParams][] = [
    ['x²', square],
    ['(3x)² at x = 1', { ...square, a: 3 }],
    ['σ(x) at 2', { ...sig, t: 2 }],
    ['σ(w·x + b), x = 2, b = −1, w = 1', { fn: 'sigmoid', t: 1, h: 0.5, a: 2, b: -1 }],
    ['σ(w·x + b), negative input', { fn: 'sigmoid', t: -0.7, h: 0.5, a: -2.5, b: 1.5 }],
    ['(a·x + b)²', { fn: 'square', t: 0.4, h: 0.5, a: -1.5, b: 2 }],
  ];
  for (const [name, p] of cases) {
    it(name, () => {
      expect(derivative(p)).toBeCloseTo(numeric(p, p.t), 6);
    });
  }

  it('is the product of the two local derivatives', () => {
    const p: ChainParams = { fn: 'sigmoid', t: 1, h: 0.5, a: 2, b: -1 };
    const g = gears(p);
    expect(g.product).toBeCloseTo(derivative(p), 12);
    expect(g.product).toBeCloseTo(g.fPrime * g.gPrime, 12);
  });
});

describe('secant', () => {
  it('on x² exceeds the derivative by exactly a²·h', () => {
    for (const h of [1, 0.5, 0.1, 0.01]) {
      expect(secantSlope(square, 1, h)).toBeCloseTo(2 + h, 9);
    }
    expect(secantSlope({ ...square, a: 3 }, 1, 0.1)).toBeCloseTo(18 + 9 * 0.1, 9);
  });

  it('tends to the derivative when h shrinks', () => {
    const p: ChainParams = { fn: 'sigmoid', t: 1, h: 1, a: 2, b: -1 };
    const errors = [1, 0.1, 0.01, 0.001].map((h) => Math.abs(secantSlope(p, p.t, h) - derivative(p)));
    for (let i = 1; i < errors.length; i++) expect(errors[i]).toBeLessThan(errors[i - 1]);
    expect(errors[3]).toBeLessThan(1e-3);
  });

  it('falls back on the derivative for h = 0 instead of dividing by zero', () => {
    expect(secantSlope(square, 1, 0)).toBe(2);
  });
});

describe('gears', () => {
  it('propagates a nudge: du = g′·dt, dy = f′(u)·du', () => {
    const g = gears({ fn: 'square', t: 1, h: 0.01, a: 3, b: 0 });
    expect(g.u).toBe(3);
    expect(g.gPrime).toBe(3);
    expect(g.fPrime).toBe(6);
    expect(g.du).toBeCloseTo(0.03, 12);
    expect(g.dy).toBeCloseTo(0.18, 12);
    expect(g.dyActual).toBeCloseTo((3 * 1.01) ** 2 - 9, 12);
  });

  it('predicts the real change better and better as h shrinks', () => {
    const base: ChainParams = { fn: 'sigmoid', t: 1, h: 1, a: 2, b: -1 };
    const gaps = [1, 0.1, 0.01].map((h) => {
      const g = gears({ ...base, h });
      return Math.abs(g.dyActual - g.dy) / h;
    });
    expect(gaps[1]).toBeLessThan(gaps[0]);
    expect(gaps[2]).toBeLessThan(gaps[1]);
  });

  it('stays finite at the extremes of the sliders', () => {
    for (const fn of ['square', 'sigmoid'] as const) {
      for (const a of [-3, 0, 3]) {
        const g = gears({ fn, t: 8, h: 4, a, b: 3 });
        for (const x of Object.values(g)) expect(Number.isFinite(x)).toBe(true);
      }
    }
  });
});

describe('helpers', () => {
  it('inner gear is a·t + b', () => {
    expect(inner({ ...sig, a: 2, b: -1 }, 1)).toBe(1);
  });

  it('isFlat uses the threshold on the absolute slope', () => {
    expect(isFlat(FLAT_SLOPE / 2)).toBe(true);
    expect(isFlat(-FLAT_SLOPE / 2)).toBe(true);
    expect(isFlat(FLAT_SLOPE * 2)).toBe(false);
  });

  it('sampleCurve covers the whole domain with finite points', () => {
    const points = sampleCurve(sig, [-6, 6], 13);
    expect(points).toHaveLength(13);
    expect(points[0][0]).toBe(-6);
    expect(points[12][0]).toBe(6);
    expect(points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
  });

  it('yDomainOf never returns a degenerate or non-finite range', () => {
    const [lo, hi] = yDomainOf(sampleCurve({ ...square, a: 0 }, [-2, 2]));
    expect(hi).toBeGreaterThan(lo);
    expect(yDomainOf([])).toEqual([0, 1]);
    expect(yDomainOf([[0, NaN]])).toEqual([0, 1]);
  });
});
