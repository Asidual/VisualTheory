import { describe, expect, it } from 'vitest';
import {
  alphaBar,
  ddimStep,
  denoise,
  forwardCloud,
  getSchedule,
  makeCloud,
  presets,
  quality,
  runSampler,
  type Vec2,
} from './model';

// Every number quoted in the theory and in the exercises of the lesson, recomputed.
const round = (v: number, digits: number) => Number(v.toFixed(digits));
const sharePct = (sampler: 'ddpm' | 'ddim', schedule: 'linear' | 'cosine', steps: number) => {
  const run = runSampler({ preset: presets.ring, schedule, steps, sampler });
  return round(quality(run.states[steps], presets.ring).share * 100, 1);
};

describe('numbers of the theory', () => {
  it('schedule values: linear 0.897 / 0.0786 / 0.00004, cosine 0.972 / 0.494', () => {
    const linear = getSchedule('linear').ab;
    const cosine = getSchedule('cosine').ab;
    expect(round(linear[100], 3)).toBe(0.897);
    expect(round(linear[500], 4)).toBe(0.0786);
    expect(round(linear[1000], 5)).toBe(0.00004);
    expect(round(cosine[100], 3)).toBe(0.972);
    expect(round(cosine[500], 3)).toBe(0.494);
    expect(linear[500]).toBeLessThan(0.08);
  });

  it('the worked example: point 1 at t = 500 goes from x0 = (0.8911, -0.1091) with eps = (1.0677, -1.4463) to (1.2747, -1.4189)', () => {
    const cloud = makeCloud(presets.ring);
    expect([round(cloud.data[0], 4), round(cloud.data[1], 4)]).toEqual([0.8911, -0.1091]);
    expect([round(cloud.eps[0], 4), round(cloud.eps[1], 4)]).toEqual([1.0677, -1.4463]);
    const ab = getSchedule('linear').ab[500];
    expect(round(Math.sqrt(ab), 4)).toBe(0.2803);
    expect(round(Math.sqrt(1 - ab), 4)).toBe(0.9599);
    const xt = forwardCloud(cloud, ab);
    expect([round(xt[0], 4), round(xt[1], 4)]).toEqual([1.2747, -1.4189]);
    expect([round(xt[0], 2), round(xt[1], 2)]).toEqual([1.27, -1.42]);
  });

  it('ring, linear schedule: shares of good samples quoted in "when things go wrong"', () => {
    expect([5, 10, 20, 50, 1000].map((n) => Math.round(sharePct('ddpm', 'linear', n)))).toEqual([10, 59, 89, 99, 100]);
    expect([5, 10, 20, 50].map((n) => Math.round(sharePct('ddim', 'linear', n)))).toEqual([17, 67, 92, 99]);
    expect(Math.round(sharePct('ddpm', 'cosine', 10))).toBe(88);
  });

  it('with 5 DDPM steps the mean radius of the ring samples is 0.61', () => {
    const run = runSampler({ preset: presets.ring, schedule: 'linear', steps: 5, sampler: 'ddpm' });
    let radius = 0;
    for (let i = 0; i < 300; i++) radius += Math.hypot(run.states[5][2 * i], run.states[5][2 * i + 1]);
    expect(round(radius / 300, 2)).toBe(0.61);
  });

  it('at t = 500 the ideal denoiser maps ring points close to the center (callout: "almost the center")', () => {
    const ab = getSchedule('linear').ab[500];
    for (const x of [[1.5, 0], [0.8, 0.8], [2, 1]] as Vec2[]) {
      const d = denoise(x, ab, presets.ring);
      expect(Math.hypot(d.x0[0], d.x0[1])).toBeLessThan(0.4);
    }
  });

  it('latent diffusion: 512x512x3 = 786432 numbers against 64x64x4 = 16384, 48 times fewer', () => {
    expect(512 * 512 * 3).toBe(786432);
    expect(64 * 64 * 4).toBe(16384);
    expect((512 * 512 * 3) / (64 * 64 * 4)).toBe(48);
  });
});

describe('numbers of the exercises (beta = 0.1, 0.2, 0.3)', () => {
  const betas = [0, 0.1, 0.2, 0.3];
  const ab = alphaBar(betas);

  it('alpha bar is 0.9, 0.72, 0.504 and the noise variances add up to 0.496', () => {
    expect(ab.slice(1).map((v) => round(v, 6))).toEqual([0.9, 0.72, 0.504]);
    expect(round(0.7 * 0.8 * 0.1 + 0.7 * 0.2 + 0.3, 6)).toBe(0.496);
    expect(round(Math.sqrt(1 - 0.7), 3)).toBe(0.548);
    expect(round(Math.sqrt(0.496), 3)).toBe(0.704);
  });

  it('x_3 = 0.7156 for x0 = 2 and eps = -1; x_1 = 1.5811 and x_2 = 1.1679', () => {
    const x = (t: number) => Math.sqrt(ab[t]) * 2 - Math.sqrt(1 - ab[t]);
    expect(round(x(1), 4)).toBe(1.5811);
    expect(round(x(2), 4)).toBe(1.1679);
    expect(round(x(3), 4)).toBe(0.7156);
  });

  it('one step back: x0_hat = 2, mu = 1.3644, sigma^2 = 0.1694, sigma = 0.4115, DDIM step = x_2, xi = -0.4775', () => {
    const x3 = Math.sqrt(ab[3]) * 2 - Math.sqrt(1 - ab[3]);
    const eps = -1;
    const x0hat = (x3 - Math.sqrt(1 - ab[3]) * eps) / Math.sqrt(ab[3]);
    expect(round(x0hat, 6)).toBe(2);
    const mu = (x3 - (0.3 / Math.sqrt(1 - ab[3])) * eps) / Math.sqrt(0.7);
    expect(round(mu, 4)).toBe(1.3644);
    expect(round(0.3 / Math.sqrt(1 - ab[3]), 4)).toBe(0.426);
    const variance = (0.3 * (1 - ab[2])) / (1 - ab[3]);
    expect(round(variance, 4)).toBe(0.1694);
    expect(round(Math.sqrt(variance), 4)).toBe(0.4115);
    const ddim = ddimStep([x0hat, 0], [eps, 0], ab[3], ab[2])[0];
    expect(round(ddim, 4)).toBe(1.1679);
    expect(round((ddim - mu) / Math.sqrt(variance), 4)).toBe(-0.4775);
  });

  it('Tweedie in one dimension: v = 0.625, score = -1.6, eps* = 1.1314, E[x0|xt] = 0.2828 both ways', () => {
    const abar = 0.5;
    const sigmaD = 0.5;
    const v = abar * sigmaD ** 2 + 1 - abar;
    expect(v).toBe(0.625);
    const score = -1 / v;
    expect(score).toBe(-1.6);
    expect(round(-Math.sqrt(1 - abar) * score, 4)).toBe(1.1314);
    const viaTweedie = (1 + (1 - abar) * score) / Math.sqrt(abar);
    const viaCovariance = (Math.sqrt(abar) * sigmaD ** 2) / v;
    expect(round(viaTweedie, 4)).toBe(0.2828);
    expect(round(viaCovariance, 4)).toBe(0.2828);
    expect(round(Math.sqrt(abar) * sigmaD ** 2, 4)).toBe(0.1768);
  });
});
