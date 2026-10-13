import { describe, expect, it } from 'vitest';
import { makeDataset, runFor, train, type Frame } from './model';

// Every lab number quoted in the theory, the exercises and the guided prompts of lesson 3.3, recomputed from the model.
const last = (p: number, scaled = true): Frame => runFor(p, scaled).frames.at(-1)!;
const r = (v: number, digits: number) => Number(v.toFixed(digits));

describe('numbers quoted in the lesson (fixed sample, 800 steps)', () => {
  it('noise floor: sigma = 0.3, sigma^2 = 0.09', () => {
    expect(makeDataset(15).noiseFloor).toBeCloseTo(0.09, 12);
  });

  it('p = 0: train 0.004, validation 0.46 (more than 5 sigma^2), gap about 0.46', () => {
    const f = last(0);
    expect(r(f.trainLoss, 3)).toBe(0.004);
    expect(r(f.valLoss, 2)).toBe(0.46);
    expect(f.valLoss).toBeGreaterThan(5 * 0.09);
    expect(r(f.valLoss - f.trainLoss, 2)).toBe(0.46);
  });

  it('p = 0.5: train 0.07, validation 0.12, gap 0.05, loss with dropout on 0.14 (more than twice the one with it off)', () => {
    const f = last(0.5);
    expect(r(f.trainLoss, 2)).toBe(0.07);
    expect(r(f.valLoss, 2)).toBe(0.12);
    expect(r(f.valLoss - f.trainLoss, 2)).toBe(0.05);
    expect(r(f.trainModeLoss, 2)).toBe(0.14);
    expect(f.trainModeLoss).toBeGreaterThan(2 * f.trainLoss);
  });

  it('p = 0.8: train 0.35, validation 0.39, gap about 0.03', () => {
    const f = last(0.8);
    expect(r(f.trainLoss, 2)).toBe(0.35);
    expect(r(f.valLoss, 2)).toBe(0.39);
    expect(r(f.valLoss - f.trainLoss, 2)).toBe(0.03);
  });

  it('p = 0.1 and p = 0.65: validation 0.18, train 0.16', () => {
    expect(r(last(0.1).valLoss, 2)).toBe(0.18);
    expect(r(last(0.65).trainLoss, 2)).toBe(0.16);
  });

  it('p = 0.5 without scaling: train 0.84, validation 1.27, loss with dropout on 0.11', () => {
    const f = last(0.5, false);
    expect(r(f.trainLoss, 2)).toBe(0.84);
    expect(r(f.valLoss, 2)).toBe(1.27);
    expect(r(f.trainModeLoss, 2)).toBe(0.11);
  });

  it('p = 0.2: validation 0.20 without scaling, 0.13 with it', () => {
    expect(r(last(0.2, false).valLoss, 2)).toBe(0.2);
    expect(r(last(0.2).valLoss, 2)).toBe(0.13);
  });

  it('p = 0.8 without scaling: validation loss above 50', () => {
    expect(last(0.8, false).valLoss).toBeGreaterThan(50);
  });

  it('counting: 2^64 sub-networks, 800 * 12 = 9600 masks drawn, a fraction of about 5e-16; expected active units', () => {
    expect(2 ** 64).toBeCloseTo(1.8447e19, -15);
    expect(800 * 12).toBe(9600);
    expect(9600 / 2 ** 64).toBeGreaterThan(5e-16);
    expect(9600 / 2 ** 64).toBeLessThan(5.5e-16);
    expect((1 - 0.8) * 32).toBeCloseTo(6.4, 12);
    expect(0.8 / (1 - 0.8)).toBeCloseTo(4, 12);
  });

  it('40 samples (seeds 1..40): the statistics quoted in the derivation', { timeout: 180_000 }, () => {
    const rows = Array.from({ length: 40 }, (_, i) => {
      const ds = makeDataset(i + 1);
      const end = (p: number, scaled: boolean) => train(ds, { p, scaled, seed: 5 }).frames.at(-1)!;
      return { off: end(0, true), on: end(0.5, true), unscaled: end(0.5, false) };
    });
    const count = (pred: (x: (typeof rows)[number]) => boolean) => rows.filter(pred).length;
    expect(count((x) => x.on.trainLoss > x.off.trainLoss)).toBe(40);
    expect(count((x) => x.on.valLoss - x.on.trainLoss < x.off.valLoss - x.off.trainLoss)).toBe(35);
    expect(count((x) => x.on.valLoss < x.off.valLoss)).toBe(26);
    expect(count((x) => x.unscaled.valLoss > 2 * x.on.valLoss)).toBe(36);
    const median = (v: number[]) => {
      const s = [...v].sort((a, b) => a - b);
      return (s[19] + s[20]) / 2;
    };
    expect(r(median(rows.map((x) => x.off.valLoss)), 2)).toBe(0.21);
    expect(r(median(rows.map((x) => x.on.valLoss)), 2)).toBe(0.18);
    expect(r(Math.max(...rows.map((x) => x.off.valLoss)), 1)).toBe(3.2);
    expect(r(Math.max(...rows.map((x) => x.on.valLoss)), 2)).toBe(0.5);
  });

  it('hand examples: the 16-mask average is 0.35, the Jensen example gives 1.5 vs 1, the linear model gives 2.25 and 6', () => {
    const a = [1, 2, 0.5, 3];
    const w = [0.5, -1, 2, 0.25];
    let sum = 0;
    for (let bits = 0; bits < 16; bits++) {
      sum += w.reduce((s, wj, j) => s + wj * (bits & (1 << j) ? 2 * a[j] : 0), 0.1);
    }
    expect(sum / 16).toBeCloseTo(0.35, 12);
    expect(w.reduce((s, wj, j) => s + wj * a[j], 0.1)).toBeCloseTo(0.35, 12);
    expect(0.5 * 0 + 0.5 * 3).toBe(1.5);
    expect(Math.max(0, 0.5 * -1 + 0.5 * 3)).toBe(1);
    const loss = (x: number[], wt: number[], y: number, p: number) => {
      let total = 0;
      for (let bits = 0; bits < 4; bits++) {
        const yhat = wt.reduce((s, wj, j) => s + (bits & (1 << j) ? (wj * x[j]) / (1 - p) : 0), 0);
        total += (y - yhat) ** 2;
      }
      return total / 4;
    };
    expect(loss([1, 2], [1, 0.5], 2.5, 0.5)).toBeCloseTo(2.25, 12);
    expect(loss([2, 1], [1, 1], 2, 0.5)).toBeCloseTo(6, 12);
  });
});
