import { describe, expect, it } from 'vitest';
import { presets, quality, type Preset } from '../diffusion/model';
import { defaultMap, densityAt, normalPdf, type MapParams } from './change';
import { gaussianCloud, invertAll, transport } from './coupling';
import { eulerRun, responsibilities, velocity } from './matching';

// Every number quoted in the theory and in the exercises of the lesson, recomputed.
const round = (v: number, digits: number) => Number(v.toFixed(digits));

describe('numbers of the theory: change of variables', () => {
  it('x = 2z at x = 0: p = 0.1995, ln p = -0.919 - 0.693 = -1.612', () => {
    const d = densityAt({ ...defaultMap, map: 'affine', a: 2, b: 0 }, 0);
    expect([round(normalPdf(0), 4), round(d.px, 4)]).toEqual([0.3989, 0.1995]);
    expect([round(d.logPz, 3), round(d.logJac, 3), round(d.logPx, 3)]).toEqual([-0.919, -0.693, -1.612]);
  });

  it('x = 2z + 1 at x = 3: z = 1, p = 0.1210 = N(1, 4) at 3, ln p = -1.4189 - 0.6931 = -2.1121', () => {
    const d = densityAt({ ...defaultMap, map: 'affine', a: 2, b: 1 }, 3);
    expect(d.z).toBe(1);
    expect(round(normalPdf(1), 4)).toBe(0.242);
    expect(round(d.px, 4)).toBe(0.121);
    expect(round(Math.exp(-((3 - 1) ** 2) / 8) / (2 * Math.sqrt(2 * Math.PI)), 4)).toBe(0.121);
    expect([round(d.logPz, 4), round(d.logJac, 4), round(d.logPx, 4)]).toEqual([-1.4189, -0.6931, -2.1121]);
    expect(round(0.1995 * Math.exp(-0.5), 4)).toBe(0.121);
  });

  it('two layers (2, 1) then (0.5, -1) at x = 0: z = 0.5, log-determinants 0.6931 and -0.6931, ln p = -1.0439', () => {
    const x = 0;
    const x1 = (x + 1) / 0.5;
    const z = (x1 - 1) / 2;
    expect([x1, z]).toEqual([2, 0.5]);
    expect(round(Math.log(2), 4)).toBe(0.6931);
    expect(round(Math.log(0.5), 4)).toBe(-0.6931);
    const lnPz = -0.5 * z * z - 0.5 * Math.log(2 * Math.PI);
    expect(round(lnPz, 4)).toBe(-1.0439);
    expect(round(lnPz - (Math.log(2) + Math.log(0.5)), 4)).toBe(-1.0439);
  });

  it('the S-shaped map with c = 2 has f\'(0) = 3 and density 0.133 at 0; the spline example gives 0.880 and 0.2', () => {
    const s: MapParams = { ...defaultMap, map: 'sshape', bend: 2 };
    expect(round(densityAt(s, 0).px, 3)).toBe(0.133);
    const spline: MapParams = { ...defaultMap, map: 'spline', slopes: [1, 2, 0.4, 1] };
    expect(round(densityAt(spline, 0.2).px, 3)).toBe(0.88);
    expect(round(densityAt(spline, -0.2).px, 2)).toBe(0.2);
  });
});

describe('numbers of the theory: coupling layers', () => {
  it('worked example, point 1: z = (1.403, 0.722), ln|det J1| = 0.5 tanh(1.403) = 0.443, second coordinate 2.308, area factor 1.56', () => {
    const cloud = gaussianCloud();
    expect([round(cloud[0], 3), round(cloud[1], 3)]).toEqual([1.403, 0.722]);
    const p = { a1: 0.5, b1: 1.2, phi: 45, a3: 0.5, b3: -0.8 };
    const tr = transport(p, [cloud[0], cloud[1]]);
    expect(round(tr.logDets[0], 3)).toBe(0.443);
    expect(round(tr.positions[1][1], 3)).toBe(2.308);
    expect(round(Math.exp(0.443), 2)).toBe(1.56);
    expect(round(0.722 * Math.exp(0.443) + 1.2 * Math.sin(1.403), 3)).toBe(2.308);
    const back = invertAll(p, tr.positions[3]);
    expect(round(back.z[0], 6)).toBe(round(cloud[0], 6));
  });

  it('exercise numbers: s = (0.2, 1), log-det 1.2, y_b = (-1.3893, 9.1548), inverse log-det -1.2, ln p_y = -6.2, e^1.2 = 3.32', () => {
    const s = [0.2 * 1, -0.5 * -2];
    expect(s).toEqual([0.2, 1]);
    expect(round(s[0] + s[1], 6)).toBe(1.2);
    const yb = [0.5 * Math.exp(0.2) - 2, 3 * Math.exp(1) + 1];
    expect([round(yb[0], 4), round(yb[1], 4)]).toEqual([-1.3893, 9.1548]);
    expect([round(0.5 * Math.exp(0.2), 4), round(Math.exp(0.2), 4), round(Math.exp(-0.2), 4), round(Math.exp(-1), 4)]).toEqual([0.6107, 1.2214, 0.8187, 0.3679]);
    expect(round((yb[0] + 2) * Math.exp(-0.2), 6)).toBe(0.5);
    expect(round((yb[1] - 1) * Math.exp(-1), 6)).toBe(3);
    expect(round(Math.exp(1.2), 2)).toBe(3.32);
    expect(round(3 * Math.E + 4, 3)).toBe(12.155);
    expect(round((3 * Math.E + 4 - 4) * Math.exp(-1), 6)).toBe(3);
  });
});

describe('numbers of the theory: flow matching', () => {
  it('conditional path: x0 = (-1, 2), x1 = (3, 0): velocity (4, -2), at t = 0.25 the point (0, 1.5)', () => {
    const x0 = [-1, 2];
    const x1 = [3, 0];
    expect(x1.map((v, i) => v - x0[i])).toEqual([4, -2]);
    expect(x0.map((v, i) => 0.75 * v + 0.25 * x1[i])).toEqual([0, 1.5]);
  });

  it('mixture example: m = ±1, sigma_d = 0.1, t = 0.5, x = 0.3 gives v_t = 0.2525, r = (0.234, 0.766), contributions -2.568 and 1.392, v = 0.467', () => {
    const preset: Preset = { id: 'two', centers: [[-1, 0], [1, 0]], sigma: 0.1 };
    const t = 0.5;
    const vt = (1 - t) ** 2 + t * t * 0.01;
    expect(round(vt, 4)).toBe(0.2525);
    const coefficient = (t * 0.01 - (1 - t)) / vt;
    expect(round(coefficient, 3)).toBe(-1.96);
    const r = responsibilities([0.3, 0], t, preset);
    expect([round(r[0], 3), round(r[1], 3)]).toEqual([0.234, 0.766]);
    expect(round(1 + coefficient * (0.3 - 0.5), 3)).toBe(1.392);
    expect(round(-1 + coefficient * (0.3 + 0.5), 3)).toBe(-2.568);
    const v = velocity([0.3, 0], t, preset);
    expect(round(v[0], 3)).toBe(0.467);
    expect(v[1]).toBe(0);
    // end points of the closed form
    expect(round(velocity([0.3, 0], 0, preset)[0], 6)).toBe(-0.3);
    expect(round(velocity([0.3, 0], 1, preset)[0], 6)).toBe(0.3);
  });

  it('Euler on a single Gaussian target N(2, 0.5^2) from x0 = 0.5: N = 1, 2, 4 give 2, 2.1, 2.17; exact 2.25', () => {
    const field = (x: number, t: number) => 2 + ((0.25 * t - (1 - t)) / ((1 - t) ** 2 + 0.25 * t * t)) * (x - 2 * t);
    const euler = (n: number) => {
      let x = 0.5;
      for (let k = 0; k < n; k++) x += (1 / n) * field(x, k / n);
      return x;
    };
    expect(round(euler(1), 4)).toBe(2);
    expect(round(euler(2), 4)).toBe(2.1);
    expect(round(euler(4), 2)).toBe(2.17);
    expect(round(field(1.25, 0.5), 4)).toBe(1.7);
    expect(round(0.3125, 4)).toBe(round(0.25 + 0.25 * 0.25, 4));
    expect(round((0.125 - 0.5) / 0.3125, 4)).toBe(-1.2);
    const exact = 2 + Math.sqrt(0 + 0.25) * 0.5;
    expect(exact).toBe(2.25);
    expect([round(exact - euler(1), 2), round(exact - euler(2), 2), round(exact - euler(4), 2)]).toEqual([0.25, 0.15, 0.08]);
  });

  it('ring, Euler: shares within 3 sigma of a mode quoted in "when things go wrong": 0, 2, 65, 93, 99, 99 percent; N = 1 mean radius 0', () => {
    const ring = presets.ring;
    const share = (n: number) => Math.round(quality(eulerRun(ring, n).states[n], ring).share * 100);
    expect([1, 2, 4, 8, 32, 100].map(share)).toEqual([0, 2, 65, 93, 99, 99]);
    const end = eulerRun(ring, 1).states[1];
    for (const v of end) expect(Math.abs(v)).toBeLessThan(1e-9);
  });

  it('exact Gaussian flow x(t) = 2t + sqrt(v_t) x0 solves the ODE (finite differences)', () => {
    const field = (x: number, t: number) => 2 + ((0.25 * t - (1 - t)) / ((1 - t) ** 2 + 0.25 * t * t)) * (x - 2 * t);
    const flow = (t: number) => 2 * t + Math.sqrt((1 - t) ** 2 + 0.25 * t * t) * 0.5;
    for (const t of [0.1, 0.4, 0.7, 0.95]) {
      const h = 1e-6;
      expect((flow(t + h) - flow(t - h)) / (2 * h)).toBeCloseTo(field(flow(t), t), 6);
    }
  });
});
