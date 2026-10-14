import { describe, expect, it } from 'vitest';
import {
  GOOD_RADIUS,
  POINTS,
  STEP_CHOICES,
  T,
  alphaBar,
  cosineBetas,
  ddimStep,
  ddpmStep,
  denoise,
  forwardCloud,
  forwardNumbers,
  getSchedule,
  linearBetas,
  makeCloud,
  mulberry32,
  normalStream,
  presets,
  quality,
  qualityLevel,
  runSampler,
  scoreAt,
  timestepAt,
  type Vec2,
} from './model';

const ring = presets.ring;

describe('noise schedules', () => {
  it('abar is the running product of (1 - beta)', () => {
    const ab = alphaBar([0, 0.1, 0.2, 0.3]);
    expect(ab[0]).toBe(1);
    expect(ab[1]).toBeCloseTo(0.9, 12);
    expect(ab[2]).toBeCloseTo(0.72, 12);
    expect(ab[3]).toBeCloseTo(0.504, 12);
  });

  it('the linear schedule goes from 1e-4 to 0.02 and ends with almost no signal', () => {
    const beta = linearBetas();
    expect(beta).toHaveLength(T + 1);
    expect(beta[1]).toBeCloseTo(1e-4, 12);
    expect(beta[T]).toBeCloseTo(0.02, 12);
    const { ab } = getSchedule('linear');
    expect(ab[100]).toBeCloseTo(0.897, 3);
    expect(ab[500]).toBeCloseTo(0.0786, 4);
    expect(ab[T]).toBeLessThan(1e-4);
  });

  it('the cosine schedule keeps more signal in the middle (abar_500 is about 0.494) and clips beta at 0.999', () => {
    const beta = cosineBetas();
    expect(Math.max(...beta)).toBeLessThanOrEqual(0.999);
    const { ab } = getSchedule('cosine');
    expect(ab[500]).toBeCloseTo(0.4938, 3);
    expect(ab[100]).toBeCloseTo(0.9721, 3);
  });

  for (const kind of ['linear', 'cosine'] as const) {
    it(`${kind}: abar decreases from 1 to about 0, all values finite and in [0, 1]`, () => {
      const { ab } = getSchedule(kind);
      expect(ab[0]).toBe(1);
      for (let t = 1; t <= T; t++) {
        expect(Number.isFinite(ab[t])).toBe(true);
        expect(ab[t]).toBeGreaterThanOrEqual(0);
        expect(ab[t]).toBeLessThan(ab[t - 1]);
      }
      expect(ab[T]).toBeLessThan(1e-3);
    });
  }

  it('forwardNumbers gives the three readouts of the lab', () => {
    const n = forwardNumbers('linear', 500);
    expect(n.abar).toBeCloseTo(0.0786, 4);
    expect(n.signal).toBeCloseTo(0.2803, 3);
    expect(n.noise).toBeCloseTo(0.9599, 3);
    expect(n.signal ** 2 + n.noise ** 2).toBeCloseTo(1, 12);
    expect(forwardNumbers('linear', 0)).toEqual({ abar: 1, signal: 1, noise: 0 });
  });
});

describe('seeded random numbers', () => {
  it('are reproducible and different for different seeds', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(mulberry32(5)()).not.toBe(mulberry32(6)());
  });

  it('normalStream is approximately standard normal', () => {
    const next = normalStream(11);
    const xs = Array.from({ length: 20000 }, () => next());
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
    expect(Math.abs(mean)).toBeLessThan(0.03);
    expect(Math.abs(variance - 1)).toBeLessThan(0.05);
  });
});

describe('presets and the data cloud', () => {
  it('have the announced number of modes', () => {
    expect(presets.two.centers).toHaveLength(2);
    expect(presets.ring.centers).toHaveLength(8);
    expect(presets.smiley.centers).toHaveLength(21);
  });

  it('the data of every preset is almost always within 3 sigma of a mode', () => {
    for (const preset of Object.values(presets)) {
      const cloud = makeCloud(preset);
      expect(cloud.data).toHaveLength(2 * POINTS);
      expect(quality(cloud.data, preset).share).toBeGreaterThan(0.96);
    }
  });

  it('the cloud is reproducible', () => {
    expect(Array.from(makeCloud(ring).data)).toEqual(Array.from(makeCloud(ring).data));
    expect(Array.from(makeCloud(ring).eps)).toEqual(Array.from(makeCloud(ring).eps));
  });
});

describe('forward process', () => {
  it('x_t = sqrt(abar) x_0 + sqrt(1 - abar) eps, with the limits abar = 1 (data) and abar = 0 (noise)', () => {
    const cloud = makeCloud(ring);
    expect(Array.from(forwardCloud(cloud, 1))).toEqual(Array.from(cloud.data));
    expect(Array.from(forwardCloud(cloud, 0))).toEqual(Array.from(cloud.eps));
    const mid = forwardCloud(cloud, 0.36);
    expect(mid[0]).toBeCloseTo(0.6 * cloud.data[0] + 0.8 * cloud.eps[0], 12);
    expect(mid[1]).toBeCloseTo(0.6 * cloud.data[1] + 0.8 * cloud.eps[1], 12);
  });

  it('the variance per coordinate is abar Var(x_0) + (1 - abar) (data and noise are independent)', () => {
    const cloud = makeCloud(ring, 30000, 3);
    const abar = 0.4;
    const variance = (xs: ArrayLike<number>) => {
      let mean = 0;
      for (let i = 0; i < xs.length; i++) mean += xs[i];
      mean /= xs.length;
      let v = 0;
      for (let i = 0; i < xs.length; i++) v += (xs[i] - mean) ** 2;
      return v / xs.length;
    };
    const expected = abar * variance(cloud.data) + (1 - abar);
    expect(variance(forwardCloud(cloud, abar))).toBeCloseTo(expected, 1);
  });
});

describe('the ideal denoiser', () => {
  const points: Vec2[] = [
    [0.4, -0.9],
    [1.1, 0.2],
    [-1.8, 1.3],
    [0.01, 0.02],
  ];

  /** log q_t(x) of the noised mixture, written independently of `denoise`. */
  function logDensity(x: Vec2, abar: number): number {
    const v = abar * ring.sigma ** 2 + 1 - abar;
    let sum = 0;
    for (const c of ring.centers) {
      const d2 = (x[0] - Math.sqrt(abar) * c[0]) ** 2 + (x[1] - Math.sqrt(abar) * c[1]) ** 2;
      sum += Math.exp(-d2 / (2 * v)) / (2 * Math.PI * v) / ring.centers.length;
    }
    return Math.log(sum);
  }

  it('its score is the gradient of log q_t (finite differences)', () => {
    for (const t of [10, 100, 300, 700]) {
      const abar = getSchedule('linear').ab[t];
      for (const x of points) {
        const h = 1e-5;
        const fdx = (logDensity([x[0] + h, x[1]], abar) - logDensity([x[0] - h, x[1]], abar)) / (2 * h);
        const fdy = (logDensity([x[0], x[1] + h], abar) - logDensity([x[0], x[1] - h], abar)) / (2 * h);
        const { score } = denoise(x, abar, ring);
        expect(score[0]).toBeCloseTo(fdx, 4);
        expect(score[1]).toBeCloseTo(fdy, 4);
      }
    }
  });

  it("Tweedie's formula: eps_hat = -sqrt(1 - abar) score and x0_hat = (x + (1 - abar) score) / sqrt(abar)", () => {
    for (const t of [50, 250, 600]) {
      const abar = getSchedule('cosine').ab[t];
      for (const x of points) {
        const d = denoise(x, abar, ring);
        for (const i of [0, 1]) {
          expect(d.eps[i]).toBeCloseTo(-Math.sqrt(1 - abar) * d.score[i], 9);
          expect(d.x0[i]).toBeCloseTo((x[i] + (1 - abar) * d.score[i]) / Math.sqrt(abar), 8);
        }
      }
    }
  });

  it('at abar = 1 (no noise) the denoiser returns its input', () => {
    const d = denoise([0.37, -0.81], 1, ring);
    expect(d.x0[0]).toBeCloseTo(0.37, 10);
    expect(d.x0[1]).toBeCloseTo(-0.81, 10);
  });

  it('at pure noise the posterior mean is the average of the modes (the origin for the ring)', () => {
    const d = denoise([0.5, 0.2], getSchedule('linear').ab[T], ring);
    expect(Math.hypot(d.x0[0], d.x0[1])).toBeLessThan(0.02);
  });

  it('a score near a single mode points back to it', () => {
    const mode = ring.centers[0];
    const s = scoreAt([mode[0] + 0.05, mode[1] + 0.03], 5, getSchedule('linear'), ring);
    expect(s[0]).toBeLessThan(0);
    expect(s[1]).toBeLessThan(0);
  });
});

describe('reverse steps', () => {
  const cases: [number, number][] = [
    [1000, 800],
    [500, 400],
    [200, 100],
    [100, 0],
    [50, 49],
  ];

  for (const kind of ['linear', 'cosine'] as const) {
    it(`${kind}: the DDPM step has the same mean and noise as the generalized DDIM step with eta = 1`, () => {
      const { ab } = getSchedule(kind);
      const x: Vec2 = [0.7, -0.4];
      const z: Vec2 = [0.3, -1.1];
      for (const [t, prev] of cases) {
        const model = denoise(x, ab[t], ring);
        const a = ddpmStep(x, model.eps, ab[t], ab[prev], z);
        const b = ddimStep(model.x0, model.eps, ab[t], ab[prev], 1, z);
        expect(a[0]).toBeCloseTo(b[0], 6);
        expect(a[1]).toBeCloseTo(b[1], 6);
      }
    });
  }

  it('the last DDPM step adds no noise (abar_prev = 1 gives sigma = 0)', () => {
    const { ab } = getSchedule('linear');
    const x: Vec2 = [0.2, 0.1];
    const model = denoise(x, ab[100], ring);
    const noisy = ddpmStep(x, model.eps, ab[100], 1, [5, -5]);
    const clean = ddpmStep(x, model.eps, ab[100], 1, [0, 0]);
    expect(noisy).toEqual(clean);
  });

  it('DDIM maps x_t = sqrt(abar) x_0 + sqrt(1 - abar) eps to sqrt(abar_prev) x_0 + sqrt(1 - abar_prev) eps when the prediction is exact', () => {
    const { ab } = getSchedule('linear');
    const x0: Vec2 = [0.8, -0.3];
    const eps: Vec2 = [-0.5, 1.2];
    const out = ddimStep(x0, eps, ab[600], ab[300]);
    expect(out[0]).toBeCloseTo(Math.sqrt(ab[300]) * x0[0] + Math.sqrt(1 - ab[300]) * eps[0], 12);
    expect(out[1]).toBeCloseTo(Math.sqrt(ab[300]) * x0[1] + Math.sqrt(1 - ab[300]) * eps[1], 12);
  });

  it('timestepAt goes from T (noise) to 0 (data) in even steps', () => {
    for (const n of STEP_CHOICES) {
      expect(timestepAt(0, n)).toBe(T);
      expect(timestepAt(n, n)).toBe(0);
      expect(timestepAt(1, n) - timestepAt(2, n)).toBe(T / n);
    }
  });
});

describe('a full reverse run', () => {
  it('is deterministic and has N + 1 finite states', () => {
    const options = { preset: ring, schedule: 'linear', steps: 20, sampler: 'ddpm' } as const;
    const a = runSampler(options);
    const b = runSampler(options);
    expect(a.states).toHaveLength(21);
    expect(a.calls).toBe(20);
    expect(Array.from(a.states[20])).toEqual(Array.from(b.states[20]));
    for (const state of a.states) for (const v of state) expect(Number.isFinite(v)).toBe(true);
  });

  it('DDPM and DDIM start from the same noise', () => {
    const a = runSampler({ preset: ring, schedule: 'linear', steps: 10, sampler: 'ddpm' });
    const b = runSampler({ preset: ring, schedule: 'linear', steps: 10, sampler: 'ddim' });
    expect(Array.from(a.states[0])).toEqual(Array.from(b.states[0]));
    expect(Array.from(a.states[10])).not.toEqual(Array.from(b.states[10]));
  });

  it('cosine and linear schedules never produce NaN, also with 1 000 steps', () => {
    for (const schedule of ['linear', 'cosine'] as const) {
      for (const sampler of ['ddpm', 'ddim'] as const) {
        const run = runSampler({ preset: presets.smiley, schedule, steps: 1000, sampler });
        for (const v of run.states[1000]) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });

  it('DDIM is a smooth deterministic map: 200 and 1000 steps send the same noise to nearby samples', () => {
    const few = runSampler({ preset: ring, schedule: 'linear', steps: 200, sampler: 'ddim' }).states[200];
    const many = runSampler({ preset: ring, schedule: 'linear', steps: 1000, sampler: 'ddim' }).states[1000];
    let total = 0;
    for (let i = 0; i < POINTS; i++) total += Math.hypot(few[2 * i] - many[2 * i], few[2 * i + 1] - many[2 * i + 1]);
    expect(total / POINTS).toBeLessThan(0.1);
  });

  it('many steps recover the data; very few steps land between the modes', () => {
    const many = runSampler({ preset: ring, schedule: 'linear', steps: 100, sampler: 'ddpm' }).states[100];
    const few = runSampler({ preset: ring, schedule: 'linear', steps: 5, sampler: 'ddpm' }).states[5];
    expect(quality(many, ring).share).toBeGreaterThan(0.95);
    expect(quality(few, ring).share).toBeLessThan(0.25);
    expect(quality(few, ring).meanDistance).toBeGreaterThan(3 * quality(many, ring).meanDistance);
  });

  it('every preset is recovered with 200 DDIM steps', () => {
    for (const preset of Object.values(presets)) {
      const run = runSampler({ preset, schedule: 'linear', steps: 200, sampler: 'ddim' });
      expect(quality(run.states[200], preset).share).toBeGreaterThan(0.95);
    }
  });
});

describe('quality', () => {
  it('counts the share of points within 3 sigma of a mode and the mean distance', () => {
    const m = ring.centers[0];
    const inside = GOOD_RADIUS * ring.sigma * 0.9;
    const points = new Float64Array([m[0] + inside, m[1], 0, 0]);
    const q = quality(points, ring);
    expect(q.share).toBe(0.5); // the origin is 1 away from every mode
    expect(q.meanDistance).toBeCloseTo((inside + 1) / 2, 12);
    expect(quality(new Float64Array(0), ring)).toEqual({ share: 0, meanDistance: 0 });
  });

  it('the verdict thresholds are 0.85 and 0.4', () => {
    expect(qualityLevel(0.99)).toBe('good');
    expect(qualityLevel(0.85)).toBe('good');
    expect(qualityLevel(0.84)).toBe('blurry');
    expect(qualityLevel(0.4)).toBe('blurry');
    expect(qualityLevel(0.39)).toBe('poor');
  });
});
