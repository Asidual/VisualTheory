import { describe, expect, it } from 'vitest';
import {
  CHANGE_SAMPLES,
  CHANGE_SEED,
  defaultMap,
  densityAt,
  densityCurve,
  forwardMap,
  inverseMap,
  normalCdf,
  normalPdf,
  pushForward,
  sampleZ,
  slopeAt,
  type MapParams,
} from './change';

const maps: Record<string, MapParams> = {
  affine: { ...defaultMap, map: 'affine', a: 2, b: -1 },
  sshape: { ...defaultMap, map: 'sshape', bend: 2 },
  sshapeFlat: { ...defaultMap, map: 'sshape', bend: -0.7 },
  spline: { ...defaultMap, map: 'spline', slopes: [1, 2, 0.4, 1.5] },
};

describe('change of variables in 1D', () => {
  it('normal CDF and density have the textbook values', () => {
    expect(normalPdf(0)).toBeCloseTo(0.3989423, 6);
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1)).toBeCloseTo(0.1586553, 5);
  });

  for (const [name, p] of Object.entries(maps)) {
    describe(name, () => {
      it('is increasing and f^-1(f(z)) = z', () => {
        let previous = -Infinity;
        for (let z = -5; z <= 5; z += 0.25) {
          const x = forwardMap(p, z);
          expect(x).toBeGreaterThan(previous);
          previous = x;
          expect(inverseMap(p, x)).toBeCloseTo(z, 7);
          expect(slopeAt(p, z)).toBeGreaterThan(0);
        }
      });

      it('the slope is the derivative of the map (finite differences, away from the knots)', () => {
        for (const z of [-2.3, -0.7, 0.6, 2.1]) {
          const h = 1e-5;
          const numeric = (forwardMap(p, z + h) - forwardMap(p, z - h)) / (2 * h);
          expect(slopeAt(p, z)).toBeCloseTo(numeric, 5);
        }
      });

      it('the density from the formula integrates to 1', () => {
        let total = 0;
        const h = 0.002;
        for (let x = -12; x <= 12; x += h) total += densityAt(p, x).px * h;
        expect(total).toBeGreaterThan(0.995);
        expect(total).toBeLessThan(1.005);
      });

      it('the histogram of the pushed samples matches the formula: bin probabilities within 4 standard errors', () => {
        const xs = pushForward(p, sampleZ(CHANGE_SAMPLES, CHANGE_SEED));
        // exact bin probability from the CDF of z: P(a < x < b) = Phi(f^-1(b)) - Phi(f^-1(a))
        const edges = Array.from({ length: 13 }, (_, k) => -6 + k);
        for (let k = 0; k + 1 < edges.length; k++) {
          const prob = normalCdf(inverseMap(p, edges[k + 1])) - normalCdf(inverseMap(p, edges[k]));
          const count = xs.filter((x) => x >= edges[k] && x < edges[k + 1]).length;
          const se = Math.sqrt((prob * (1 - prob)) / xs.length);
          expect(Math.abs(count / xs.length - prob)).toBeLessThan(4 * se + 1e-9);
        }
      });

      it('the two terms add up: ln p(x) = ln p(z) - ln f\'(z)', () => {
        for (const x of [-3, -0.5, 0.3, 1.7]) {
          const d = densityAt(p, x);
          expect(d.logPx).toBeCloseTo(d.logPz + d.logJac, 12);
          expect(d.logJac).toBeCloseTo(-Math.log(slopeAt(p, d.z)), 12);
          expect(d.px).toBeCloseTo(normalPdf(d.z) / slopeAt(p, d.z), 12);
        }
      });
    });
  }

  it('the density of x = a z + b is N(b, a^2)', () => {
    const p = maps.affine; // a = 2, b = -1
    for (const x of [-4, -1, 0, 2.5]) {
      const gaussian = Math.exp(-((x + 1) ** 2) / (2 * 4)) / (2 * Math.sqrt(2 * Math.PI));
      expect(densityAt(p, x).px).toBeCloseTo(gaussian, 12);
    }
  });

  it('densityCurve lists values on a grid of tenths, so the lab can put a cursor on a grid point exactly', () => {
    const curve = densityCurve(maps.sshape, -6, 6);
    expect(curve.length).toBe(121);
    expect(curve[0][0]).toBe(-6);
    expect(curve[60][0]).toBe(0);
    expect(curve[63][0]).toBe(0.3);
    expect(sampleZ(5, CHANGE_SEED)).toEqual(sampleZ(5, CHANGE_SEED));
  });
});
