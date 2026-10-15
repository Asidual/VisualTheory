import { describe, expect, it } from 'vitest';
import {
  GAUSS_1D,
  GanTrainer,
  MODE_RADIUS,
  Mlp,
  RING,
  SNAPSHOT_EVERY,
  classifyRegime,
  gaussPdf,
  gaussianSource,
  histogram1d,
  jsDivergence1d,
  kde1d,
  modeCounts,
  modesCovered,
  mulberry32,
  optimalDiscriminator,
  reversals,
  ringCenters,
  sigmoid,
  softplus,
  datasets,
  type GanSettings,
  type Metrics,
} from './model';

const base: GanSettings = { dataset: 'gauss1d', lrG: 0.05, lrD: 0.05, kD: 2, seed: 3, headStart: 0, gLoss: 'nonsaturating' };

describe('random numbers', () => {
  it('mulberry32 is reproducible and uniform in [0, 1)', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    const xs = Array.from({ length: 2000 }, () => a());
    expect(xs).toEqual(Array.from({ length: 2000 }, () => b()));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(xs.reduce((s, v) => s + v, 0) / xs.length).toBeCloseTo(0.5, 1);
  });

  it('gaussianSource has mean 0 and variance 1', () => {
    const normal = gaussianSource(mulberry32(9));
    const xs = Array.from({ length: 20000 }, () => normal());
    const mean = xs.reduce((s, v) => s + v, 0) / xs.length;
    const variance = xs.reduce((s, v) => s + (v - mean) ** 2, 0) / xs.length;
    expect(mean).toBeCloseTo(0, 1);
    expect(variance).toBeCloseTo(1, 1);
  });
});

describe('numerics', () => {
  it('sigmoid and softplus are stable for huge arguments', () => {
    expect(sigmoid(1000)).toBe(1);
    expect(sigmoid(-1000)).toBe(0);
    expect(softplus(1000)).toBe(1000);
    expect(softplus(-1000)).toBe(0);
    expect(softplus(0)).toBeCloseTo(Math.LN2, 12);
    expect(sigmoid(0)).toBe(0.5);
  });

  it('softplus(−s) is −log σ(s)', () => {
    for (const s of [-3, -0.5, 0, 1, 4]) expect(softplus(-s)).toBeCloseTo(-Math.log(sigmoid(s)), 10);
  });
});

describe('Mlp backpropagation', () => {
  it('matches finite differences for the parameters and for the input', () => {
    const net = new Mlp([2, 5, 4, 1], mulberry32(11));
    const n = 3;
    const x = Float64Array.from([0.3, -0.7, 1.1, 0.2, -0.4, 0.9]);
    const weightsOut = Float64Array.from([0.5, -1.2, 0.8]);
    const loss = () => {
      const out = net.forward(x, n);
      let s = 0;
      for (let i = 0; i < n; i++) s += weightsOut[i] * out[i] * out[i];
      return s;
    };
    const out = net.forward(x, n);
    const dOut = Float64Array.from({ length: n }, (_, i) => 2 * weightsOut[i] * out[i]);
    net.zeroGrad();
    const dInput = Float64Array.from(net.backward(dOut, n));
    const h = 1e-6;
    for (let layer = 0; layer < net.weights.length; layer++) {
      for (const idx of [0, net.weights[layer].length - 1]) {
        const w = net.weights[layer];
        const keep = w[idx];
        w[idx] = keep + h;
        const up = loss();
        w[idx] = keep - h;
        const down = loss();
        w[idx] = keep;
        expect(net.gradW[layer][idx]).toBeCloseTo((up - down) / (2 * h), 5);
      }
      const b = net.biases[layer];
      const keep = b[0];
      b[0] = keep + h;
      const up = loss();
      b[0] = keep - h;
      const down = loss();
      b[0] = keep;
      expect(net.gradB[layer][0]).toBeCloseTo((up - down) / (2 * h), 5);
    }
    for (const idx of [0, 3, 5]) {
      const keep = x[idx];
      x[idx] = keep + h;
      const up = loss();
      x[idx] = keep - h;
      const down = loss();
      x[idx] = keep;
      expect(dInput[idx]).toBeCloseTo((up - down) / (2 * h), 5);
    }
  });

  it('does not touch the parameter gradients when accumulate is false', () => {
    const net = new Mlp([1, 3, 1], mulberry32(2));
    net.forward(Float64Array.from([0.4]), 1);
    net.zeroGrad();
    net.backward(Float64Array.from([1]), 1, false);
    expect(net.gradNorm()).toBe(0);
  });
});

describe('datasets', () => {
  it('the ring has 8 centres at distance 2 and the mode radius separates them', () => {
    const centers = ringCenters();
    expect(centers).toHaveLength(8);
    for (const [x, y] of centers) expect(Math.hypot(x, y)).toBeCloseTo(RING.radius, 12);
    const gap = Math.hypot(centers[0][0] - centers[1][0], centers[0][1] - centers[1][1]);
    expect(gap).toBeCloseTo(4 * Math.sin(Math.PI / 8), 12);
    expect(gap).toBeGreaterThan(2 * MODE_RADIUS);
  });

  it('the fixed real points follow the data distribution', () => {
    const t = new GanTrainer({ ...base });
    const xs = Array.from(t.evalReal);
    const mean = xs.reduce((s, v) => s + v, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / xs.length);
    expect(mean).toBeCloseTo(GAUSS_1D.mean, 0);
    expect(sd).toBeGreaterThan(0.5);
    expect(sd).toBeLessThan(0.7);
    const ring = new GanTrainer({ ...base, dataset: 'ring8' });
    expect(modesCovered(ring.evalReal)).toBe(8);
    expect(modeCounts(ring.evalReal).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(390); // 98.9% of a 2D Gaussian lies within 3σ
  });

  it('gaussPdf integrates to 1', () => {
    let sum = 0;
    for (let x = -4; x <= 10; x += 0.01) sum += gaussPdf(x, GAUSS_1D.mean, GAUSS_1D.std) * 0.01;
    expect(sum).toBeCloseTo(1, 3);
  });
});

describe('measurements', () => {
  it('the optimal discriminator is p_data / (p_data + p_g)', () => {
    expect(optimalDiscriminator(0.3, 0.1)).toBeCloseTo(0.75, 12);
    expect(optimalDiscriminator(0.2, 0.2)).toBe(0.5);
    expect(optimalDiscriminator(0, 0)).toBe(0.5);
    expect(optimalDiscriminator(0.4, 0)).toBe(1);
  });

  it('the Jensen–Shannon divergence is 0 for the data and near ln 2 for a far-away spike', () => {
    const t = new GanTrainer({ ...base });
    expect(jsDivergence1d(t.evalReal)).toBeLessThan(0.05);
    const far = new Float64Array(400).fill(-2);
    expect(jsDivergence1d(far)).toBeCloseTo(Math.LN2, 6);
  });

  it('histogram1d sums to the share of points inside the range', () => {
    const h = histogram1d([-1, 0, 0.1, 100]);
    expect(h.reduce((a, b) => a + b, 0)).toBeCloseTo(0.75, 12);
  });

  it('kde1d integrates to 1', () => {
    const samples = Float64Array.from({ length: 200 }, (_, i) => 3 + 0.6 * Math.sin(i));
    const xs = Float64Array.from({ length: 1001 }, (_, i) => -3 + i * 0.01);
    const density = kde1d(samples, xs, 0.2);
    expect(density.reduce((a, b) => a + b, 0) * 0.01).toBeCloseTo(1, 2);
  });

  it('reversals counts direction changes above a threshold', () => {
    expect(reversals([0, 1, 0, 1, 0], 0.5)).toBe(3);
    expect(reversals([0, 1, 0.9, 1, 0.95], 0.5)).toBe(0);
    expect(reversals([0, 1, 2, 3], 0.1)).toBe(0);
  });
});

describe('training', () => {
  it('is deterministic: the same settings give exactly the same run, and the chunking does not matter', () => {
    const a = new GanTrainer({ ...base });
    a.run(120);
    const b = new GanTrainer({ ...base });
    for (let i = 0; i < 4; i++) b.run(30);
    expect(b.history).toEqual(a.history);
    expect(Array.from(b.generated())).toEqual(Array.from(a.generated()));
  });

  it('depends on the seed', () => {
    const a = new GanTrainer({ ...base, seed: 1 });
    const b = new GanTrainer({ ...base, seed: 2 });
    a.run(50);
    b.run(50);
    expect(a.history[49].lossD).not.toBe(b.history[49].lossD);
  });

  it('measuring does not change the training', () => {
    const a = new GanTrainer({ ...base });
    a.run(100);
    const b = new GanTrainer({ ...base });
    for (let i = 0; i < 100; i++) {
      b.train();
      b.metrics();
      b.push(b.generated().subarray(0, 4), 4);
    }
    expect(b.history).toEqual(a.history);
  });

  it('records one entry per step and a snapshot every SNAPSHOT_EVERY steps', () => {
    const t = new GanTrainer({ ...base });
    t.run(100);
    expect(t.history).toHaveLength(100);
    expect(t.history[99].step).toBe(100);
    expect(t.snapshots.map((s) => s.step)).toEqual(Array.from({ length: 100 / SNAPSHOT_EVERY + 1 }, (_, i) => i * SNAPSHOT_EVERY));
  });

  it('the 1D losses start near the values of an untrained pair and every number is finite', () => {
    const t = new GanTrainer({ ...base });
    t.run(300);
    for (const r of t.history) for (const v of [r.lossD, r.lossG, r.dReal, r.dFake, r.gradG]) expect(Number.isFinite(v)).toBe(true);
    expect(t.history[0].lossD).toBeGreaterThan(1);
    expect(t.history[0].lossD).toBeLessThan(1.8);
  });

  it('a head start trains only the discriminator: D is ahead and the generator has not moved', () => {
    const plain = new GanTrainer({ ...base, kD: 1 });
    const ahead = new GanTrainer({ ...base, kD: 1, headStart: 300, lrD: 0.5 });
    expect(Array.from(ahead.G.weights[0])).toEqual(Array.from(plain.G.weights[0]));
    expect(ahead.history).toHaveLength(0);
    const m = ahead.metrics();
    expect(m.dReal).toBeGreaterThan(0.9);
    expect(m.dFake).toBeLessThan(0.1);
  });

  it('the gradient of G for the saturating loss is D times the one for the non-saturating loss, per sample', () => {
    // same state, same noise: only the weight in front of ∇s changes (D versus 1 − D)
    const sat = new GanTrainer({ ...base, headStart: 300, lrD: 0.5, gLoss: 'saturating' });
    const non = new GanTrainer({ ...base, headStart: 300, lrD: 0.5, gLoss: 'nonsaturating' });
    const points = Float64Array.from([0, 0.5, 1, 2.9, 3.1]);
    const a = sat.push(points, 5);
    const b = non.push(points, 5);
    const d = sat.discriminate(points, 5);
    for (let i = 0; i < 5; i++) {
      expect(a[i] * (1 - d[i])).toBeCloseTo(b[i] * d[i], 10);
    }
  });

  it('a non-finite value stops the training and is reported', () => {
    const t = new GanTrainer({ ...base, lrG: Infinity, lrD: Infinity });
    t.run(200);
    expect(t.diverged).toBe(true);
    expect(classifyRegime(t)).toBe('diverged');
    const steps = t.step;
    t.run(10);
    expect(t.step).toBe(steps);
  });

  it('the discriminator and generator losses at an untrained start are about log 4 and log 2', () => {
    const t = new GanTrainer({ ...base });
    const first = t.train();
    expect(first.lossD).toBeGreaterThan(Math.log(4) - 0.5);
    expect(first.lossD).toBeLessThan(Math.log(4) + 0.5);
    expect(first.lossG).toBeGreaterThan(Math.LN2 - 0.4);
    expect(first.lossG).toBeLessThan(Math.LN2 + 0.4);
  });
});

describe('the 1D equilibrium', () => {
  it('after 1500 steps the generator matches N(3, 0.6²) and D is 1/2 on both kinds of points', () => {
    const t = new GanTrainer({ ...base });
    t.run(1500);
    const m = t.metrics();
    expect(Math.abs(m.genMean - GAUSS_1D.mean)).toBeLessThan(0.2);
    expect(Math.abs(m.genStd - GAUSS_1D.std)).toBeLessThan(0.2);
    expect(Math.abs(m.dReal - 0.5)).toBeLessThan(0.05);
    expect(Math.abs(m.dFake - 0.5)).toBeLessThan(0.05);
    expect(m.js).toBeLessThan(0.1);
    expect(classifyRegime(t)).toBe('matched');
    const tail = t.history.slice(-100);
    const lossD = tail.reduce((a, r) => a + r.lossD, 0) / tail.length;
    const lossG = tail.reduce((a, r) => a + r.lossG, 0) / tail.length;
    expect(lossD).toBeGreaterThan(Math.log(4) - 0.2);
    expect(lossD).toBeLessThan(Math.log(4) + 0.2);
    expect(lossG).toBeGreaterThan(Math.LN2 - 0.15);
    expect(lossG).toBeLessThan(Math.LN2 + 0.15);
  });

  it('D follows the optimal discriminator of the current generator once training has settled', () => {
    const t = new GanTrainer({ ...base });
    t.run(1500);
    const xs = Float64Array.from({ length: 21 }, (_, i) => 2 + i * 0.1);
    const d = t.discriminate(xs, 21);
    // between 2 and 4 the densities of data and generator overlap and D* is close to 1/2
    for (const v of d) expect(Math.abs(v - 0.5)).toBeLessThan(0.15);
  });
});

describe('regimes', () => {
  it('a new trainer is "starting"', () => {
    expect(classifyRegime(new GanTrainer({ ...base }))).toBe('starting');
  });

  it('mode collapse of the ring: the same data, a balanced pair covers 8 modes and a hasty generator 2', () => {
    const ring: GanSettings = { dataset: 'ring8', lrG: 0.2, lrD: 0.05, kD: 1, seed: 4, headStart: 0, gLoss: 'nonsaturating' };
    const hasty = new GanTrainer(ring);
    hasty.run(2000);
    expect(hasty.metrics().modes).toBe(2);
    expect(classifyRegime(hasty)).toBe('collapsed');
    const balanced = new GanTrainer({ ...ring, lrG: 0.05 });
    balanced.run(2000);
    expect(balanced.metrics().modes).toBe(8);
    expect(classifyRegime(balanced)).toBe('matched');
  }, 30_000);
});

describe('classifyRegime: generated points away from the data', () => {
  const snapshot = (over: Partial<Metrics>): Metrics => ({ step: 500, dReal: 0.6, dFake: 0.4, genMean: 3, genStd: 0.6, modes: 0, inModes: 0, js: 0, ...over });
  const fake = (dim: 1 | 2, m: Metrics) =>
    ({ diverged: false, step: m.step, snapshots: [m], history: [], dataset: datasets[dim === 1 ? 'gauss1d' : 'ring8'] }) as unknown as GanTrainer;

  it('2D: almost no point in the modes after step 300 is "away", not "learning"', () => {
    expect(classifyRegime(fake(2, snapshot({ modes: 0, inModes: 0.01 })))).toBe('away');
    expect(classifyRegime(fake(2, snapshot({ modes: 2, inModes: 0.2 })))).toBe('learning');
  });

  it('1D: a generated mean more than 4 from the data is "away"', () => {
    expect(classifyRegime(fake(1, snapshot({ genMean: -2, js: 0.9 })))).toBe('away');
    expect(classifyRegime(fake(1, snapshot({ genMean: 1, js: 0.6 })))).toBe('learning');
  });

  it('a discriminator that wins is still "vanishing", even far from the data', () => {
    expect(classifyRegime(fake(2, snapshot({ dReal: 0.99, dFake: 0.01, inModes: 0 })))).toBe('vanishing');
  });
});
