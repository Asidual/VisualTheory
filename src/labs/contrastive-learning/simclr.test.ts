import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../augmentation-early-stopping/rng';
import { infoNceRow } from './math';
import { Mlp, SIMCLR, SimclrTrainer, alignmentOnly, augment, backprop, dataset, defaultSimclr, ntXent, type Pass } from './simclr';

type V = [number, number];
const unitAt = (deg: number): V => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];

describe('data set', () => {
  it('has 4 balanced classes of 40 points in 8 dimensions, always the same', () => {
    const d = dataset();
    expect(d.x).toHaveLength(SIMCLR.classes * SIMCLR.perClass);
    expect(d.x[0]).toHaveLength(SIMCLR.dim);
    for (let k = 0; k < SIMCLR.classes; k++) expect(d.labels.filter((l) => l === k)).toHaveLength(SIMCLR.perClass);
    expect(dataset().x[7][3]).toBe(d.x[7][3]);
  });
  it('augmentation is seeded and masks about a quarter of the coordinates', () => {
    const x = Float64Array.from({ length: 8 }, () => 1);
    expect(Array.from(augment(x, mulberry32(5)))).toEqual(Array.from(augment(x, mulberry32(5))));
    let zeros = 0;
    const random = mulberry32(11);
    for (let i = 0; i < 400; i++) zeros += Array.from(augment(x, random)).filter((v) => v === 0).length;
    expect(zeros / (400 * 8)).toBeGreaterThan(0.2);
    expect(zeros / (400 * 8)).toBeLessThan(0.3);
  });
});

describe('NT-Xent', () => {
  // N = 2 items, four views: positives are (0, 2) and (1, 3)
  const z: V[] = [unitAt(0), unitAt(90), unitAt(20), unitAt(100)];

  it('excludes the self-similarity from the denominator: 2(N − 1) negatives', () => {
    const tau = 0.5;
    const { loss } = ntXent(z, tau);
    const dotp = (a: V, b: V) => a[0] * b[0] + a[1] * b[1];
    let manual = 0;
    for (let i = 0; i < 4; i++) {
      const pos = (i + 2) % 4;
      const others = [0, 1, 2, 3].filter((k) => k !== i);
      const sims = others.map((k) => dotp(z[i], z[k]));
      manual += infoNceRow(sims, others.indexOf(pos), tau).loss;
    }
    expect(loss).toBeCloseTo(manual / 4, 12);
  });

  it('its gradient matches finite differences', () => {
    const tau = 0.4;
    const { dz } = ntXent(z, tau);
    z.forEach((_, i) => {
      for (const c of [0, 1] as const) {
        const h = 1e-6;
        const up = z.map((v) => [...v] as V);
        const down = z.map((v) => [...v] as V);
        up[i][c] += h;
        down[i][c] -= h;
        expect(dz[i][c]).toBeCloseTo((ntXent(up, tau).loss - ntXent(down, tau).loss) / (2 * h), 6);
      }
    });
  });

  it('alignment-only loss and gradient', () => {
    const { loss, dz } = alignmentOnly(z);
    expect(loss).toBeCloseTo((2 - 2 * Math.cos(Math.PI / 9) + (2 - 2 * Math.cos(Math.PI / 18))) / 2, 12);
    expect(dz[0][0] + dz[2][0]).toBeCloseTo(0, 12);
    const h = 1e-6;
    const up = z.map((v) => [...v] as V);
    const down = z.map((v) => [...v] as V);
    up[1][1] += h;
    down[1][1] -= h;
    expect(dz[1][1]).toBeCloseTo((alignmentOnly(up).loss - alignmentOnly(down).loss) / (2 * h), 6);
  });
});

describe('backpropagation', () => {
  it('matches finite differences on a few weights of the MLP', () => {
    const net = new Mlp(mulberry32(3));
    const inputs = Array.from({ length: 6 }, (_, i) => Float64Array.from({ length: SIMCLR.dim }, (_, c) => Math.sin(i * 1.3 + c)));
    const lossOf = () => ntXent(inputs.map((x) => net.forward(x).z), 0.5).loss;
    const passes: Pass[] = inputs.map((x) => ({ x, ...net.forward(x) }));
    const grads = backprop(net, passes, ntXent(passes.map((p) => p.z), 0.5).dz);
    const params = [net.w1, net.b1, net.w2, net.b2];
    params.forEach((p, k) => {
      for (const idx of [0, Math.floor(p.length / 2), p.length - 1]) {
        const h = 1e-6;
        const old = p[idx];
        p[idx] = old + h;
        const up = lossOf();
        p[idx] = old - h;
        const down = lossOf();
        p[idx] = old;
        expect(grads[k][idx]).toBeCloseTo((up - down) / (2 * h), 6);
      }
    });
  });
});

describe('trainer', () => {
  it('starts with a loss of NaN and the metrics of the untrained encoder', () => {
    const t = new SimclrTrainer();
    expect(t.steps).toBe(0);
    expect(t.history).toHaveLength(1);
    expect(Number.isNaN(t.last.loss)).toBe(true);
    expect(t.last.acc).toBeGreaterThan(0);
  });
  it('is deterministic and every embedding is a unit vector', () => {
    const a = new SimclrTrainer();
    const b = new SimclrTrainer();
    for (let i = 0; i < 5; i++) {
      a.step(defaultSimclr);
      b.step(defaultSimclr);
    }
    expect(a.last).toEqual(b.last);
    expect(a.history).toHaveLength(6);
    for (const [x, y] of a.embed()) expect(Math.hypot(x, y)).toBeCloseTo(1, 12);
  });
  it('accepts every batch size of the slider and never returns a non-finite number', () => {
    for (const batch of [4, 32, 64]) {
      const t = new SimclrTrainer();
      t.step({ ...defaultSimclr, batch });
      t.step({ ...defaultSimclr, batch, tau: 0.05 });
      expect(Object.values(t.last).every(Number.isFinite)).toBe(true);
    }
  });
});
