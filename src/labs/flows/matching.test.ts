import { describe, expect, it } from 'vitest';
import { presets, quality, type Vec2 } from '../diffusion/model';
import {
  EULER_CHOICES,
  HIGHLIGHTS,
  conditionalPoint,
  eulerRun,
  highlightIndices,
  marginalDensity,
  noiseSamples,
  pathVariance,
  positionsAt,
  responsibilities,
  targetSamples,
  trailUpTo,
  velocity,
} from './matching';

describe('flow matching, closed-form marginal velocity', () => {
  it('matches a Monte Carlo estimate of E[x1 - x0 | x_t = x] (importance sampling over x1)', () => {
    // Given x1, x_t = (1 - t) x0 + t x1 is N(t x1, (1 - t)^2 I) and x0 = (x - t x1) / (1 - t). Weighting x1 ~ target by the
    // density of x_t at x gives the conditional expectation without any approximation of the field.
    const cases: [Vec2, number, keyof typeof presets][] = [
      [[0.6, 0.3], 0.5, 'ring'],
      [[0.2, -0.8], 0.3, 'ring'],
      [[0.9, 0.5], 0.8, 'ring'],
      [[0.1, 0.2], 0.4, 'two'],
    ];
    for (const [x, t, id] of cases) {
      const preset = presets[id];
      const count = 150000;
      const x1 = targetSamples(preset, count, 99);
      let weights = 0;
      let ax = 0;
      let ay = 0;
      for (let i = 0; i < count; i++) {
        const dx = x[0] - t * x1[2 * i];
        const dy = x[1] - t * x1[2 * i + 1];
        const w = Math.exp(-(dx * dx + dy * dy) / (2 * (1 - t) ** 2));
        const x0x = dx / (1 - t);
        const x0y = dy / (1 - t);
        weights += w;
        ax += w * (x1[2 * i] - x0x);
        ay += w * (x1[2 * i + 1] - x0y);
      }
      const v = velocity(x, t, preset);
      expect(Math.abs(ax / weights - v[0])).toBeLessThan(0.02);
      expect(Math.abs(ay / weights - v[1])).toBeLessThan(0.02);
    }
  });

  it('satisfies the continuity equation d p_t / d t = - div(p_t v) at several points (finite differences)', () => {
    const preset = presets.ring;
    const h = 1e-4;
    const flux = (x: Vec2, t: number): [number, number] => {
      const v = velocity(x, t, preset);
      const p = marginalDensity(x, t, preset);
      return [p * v[0], p * v[1]];
    };
    for (const [x, t] of [[[0.6, 0.3], 0.5], [[0.2, -0.8], 0.3], [[0.9, 0.5], 0.8], [[-1.1, 0.4], 0.95]] as [Vec2, number][]) {
      const dpdt = (marginalDensity(x, t + h, preset) - marginalDensity(x, t - h, preset)) / (2 * h);
      const div =
        (flux([x[0] + h, x[1]], t)[0] - flux([x[0] - h, x[1]], t)[0]) / (2 * h) +
        (flux([x[0], x[1] + h], t)[1] - flux([x[0], x[1] - h], t)[1]) / (2 * h);
      expect(dpdt).toBeCloseTo(-div, 4);
    }
  });

  it('at t = 0 the field is (mean of the data) - x: for a data set centered on the origin, -x', () => {
    for (const id of ['ring', 'two', 'smiley'] as const) {
      const preset = presets[id];
      const mean = preset.centers.reduce((a, c) => [a[0] + c[0] / preset.centers.length, a[1] + c[1] / preset.centers.length], [0, 0]);
      for (const x of [[0.3, -1.1], [1.9, 0.4], [-0.5, 0.2]] as Vec2[]) {
        const v = velocity(x, 0, preset);
        expect(v[0]).toBeCloseTo(mean[0] - x[0], 10);
        expect(v[1]).toBeCloseTo(mean[1] - x[1], 10);
      }
    }
    const v = velocity([0.7, -0.2], 0, presets.ring);
    expect(v[0]).toBeCloseTo(-0.7, 10);
    expect(v[1]).toBeCloseTo(0.2, 10);
  });

  it('at t = 1 the field is v(x, 1) = x for every x', () => {
    for (const id of ['ring', 'two', 'smiley'] as const) {
      for (const x of [[0.3, -1.1], [1.9, 0.4], [-0.5, 0.2], [0, 0]] as Vec2[]) {
        const v = velocity(x, 1, presets[id]);
        expect(v[0]).toBeCloseTo(x[0], 10);
        expect(v[1]).toBeCloseTo(x[1], 10);
      }
    }
  });

  it('the posterior probabilities sum to 1 and the path variance goes from 1 to the data variance', () => {
    const r = responsibilities([0.4, 0.9], 0.6, presets.ring);
    expect(r.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(pathVariance(0, 0.08)).toBe(1);
    expect(pathVariance(1, 0.08)).toBeCloseTo(0.0064, 12);
  });
});

describe('Euler integration of the flow', () => {
  it('is deterministic (seeded)', () => {
    const a = eulerRun(presets.ring, 4);
    const b = eulerRun(presets.ring, 4);
    expect(Array.from(a.states[4])).toEqual(Array.from(b.states[4]));
    expect(Array.from(noiseSamples())).toEqual(Array.from(noiseSamples()));
  });

  it('one Euler step sends every point to the mean of the data (the origin for the ring)', () => {
    const run = eulerRun(presets.ring, 1);
    for (const v of run.states[1]) expect(Math.abs(v)).toBeLessThan(1e-9);
  });

  it('more steps, better samples: share within 3 sigma of a mode on the ring', () => {
    const share = (n: number) => quality(eulerRun(presets.ring, n).states[n], presets.ring).share;
    expect(share(1)).toBe(0);
    expect(share(2)).toBeLessThan(0.1);
    expect(share(4)).toBeGreaterThan(0.55);
    expect(share(4)).toBeLessThan(0.75);
    expect(share(8)).toBeGreaterThan(0.85);
    expect(share(32)).toBeGreaterThan(0.97);
    expect(share(100)).toBeGreaterThan(0.97);
  });

  it('positionsAt is exact at the step times and interpolates in between', () => {
    const run = eulerRun(presets.two, 4);
    expect(Array.from(positionsAt(run, 0))).toEqual(Array.from(run.states[0]));
    expect(Array.from(positionsAt(run, 1))).toEqual(Array.from(run.states[4]));
    expect(Array.from(positionsAt(run, 0.5))).toEqual(Array.from(run.states[2]));
    const mid = positionsAt(run, 0.125);
    expect(mid[0]).toBeCloseTo((run.states[0][0] + run.states[1][0]) / 2, 12);
  });

  it('the trail of a point has one vertex per step reached plus the interpolated one', () => {
    const run = eulerRun(presets.ring, 8);
    expect(trailUpTo(run, 3, 0).length).toBe(4);
    expect(trailUpTo(run, 3, 0.5).length).toBe(2 * (4 + 1 + 1));
    expect(trailUpTo(run, 3, 1).length).toBe(2 * (7 + 1 + 1));
  });

  it('the conditional path is the straight line (1 - t) x0 + t x1', () => {
    expect(conditionalPoint([-1, 2], [3, 0], 0)).toEqual([-1, 2]);
    expect(conditionalPoint([-1, 2], [3, 0], 1)).toEqual([3, 0]);
    expect(conditionalPoint([-1, 2], [3, 0], 0.25)).toEqual([0, 1.5]);
  });

  it('the four numbered points start inside the ring in different quadrants', () => {
    const ids = highlightIndices(noiseSamples());
    expect(ids.length).toBe(HIGHLIGHTS);
    expect(new Set(ids).size).toBe(HIGHLIGHTS);
    const noise = noiseSamples();
    const quadrants = new Set(ids.map((i) => `${Math.sign(noise[2 * i])}${Math.sign(noise[2 * i + 1])}`));
    expect(quadrants.size).toBe(4);
    for (const i of ids) expect(Math.hypot(noise[2 * i], noise[2 * i + 1])).toBeLessThan(1.2);
  });

  it('the allowed numbers of steps are 1, 2, 4, 8, 32, 100', () => {
    expect([...EULER_CHOICES]).toEqual([1, 2, 4, 8, 32, 100]);
  });
});
