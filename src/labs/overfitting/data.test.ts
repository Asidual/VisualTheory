import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { overfittingFileSchema, type OverfittingFile } from './data.schema';
import {
  biasVariance,
  bestDegree,
  evalPoly,
  lossOf,
  parseDataset,
  polyfit,
  target,
  type Payload,
} from './model';
import type { PrecomputedFile } from '../../components/lab-kit/precomputed';
import { scenarioIds } from '../types';

const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'overfitting');
const path = (id: string) => join(dataDir, `${id}.json`);
const load = (id: string): OverfittingFile => overfittingFileSchema.parse(JSON.parse(readFileSync(path(id), 'utf8')));

describe.each(scenarioIds)('public/data/overfitting/%s.json', (id) => {
  it('is within the 500 KB budget', () => {
    expect(statSync(path(id)).size).toBeLessThanOrEqual(500 * 1024);
  });

  it('matches the Zod schema', () => {
    const result = overfittingFileSchema.safeParse(JSON.parse(readFileSync(path(id), 'utf8')));
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues, null, 2)).toBe(true);
    if (result.success) {
      expect(result.data.lab).toBe('overfitting');
      expect(result.data.scenario).toBe(id);
    }
  });

  it('is accepted by the lab loader', () => {
    const dataset = parseDataset(load(id) as unknown as PrecomputedFile<Payload>);
    expect(dataset).not.toBeNull();
    expect(dataset?.frames).toHaveLength(15);
  });

  it('uses the same target function as the Python script', () => {
    const { targetProbe } = load(id).meta;
    targetProbe.x.forEach((x, i) => expect(target(x)).toBeCloseTo(targetProbe.y[i], 9));
  });

  it('has noise consistent with sigma', () => {
    const { meta } = load(id);
    const residuals = [...meta.train.x.map((x, i) => meta.train.y[i] - target(x)), ...meta.val.x.map((x, i) => meta.val.y[i] - target(x))];
    const rms = Math.sqrt(residuals.reduce((s, r) => s + r * r, 0) / residuals.length);
    expect(rms).toBeGreaterThan(0.7 * meta.sigma);
    expect(rms).toBeLessThan(1.3 * meta.sigma);
  });

  it('stores the correct best degree', () => {
    const file = load(id);
    expect(bestDegree(file.frames)).toBe(file.meta.bestDegree);
  });

  it('stores losses that a TypeScript refit reproduces (Python and TS agree)', () => {
    const { meta, frames } = load(id);
    const train = meta.train.x.map((x, i) => [x, meta.train.y[i]] as const);
    const val = meta.val.x.map((x, i) => [x, meta.val.y[i]] as const);
    for (const frame of frames.filter((f) => [1, 3, 5, 8, 12, 15].includes(f.epoch))) {
      const coeffs = polyfit(meta.train.x, meta.train.y, frame.epoch);
      // The coefficients of the monomial basis are ill-conditioned at high degree, the predictions are not.
      expect(lossOf(coeffs, train)).toBeCloseTo(frame.trainLoss, 5);
      expect(lossOf(frame.coeffs, train)).toBeCloseTo(frame.trainLoss, 6);
      expect(lossOf(frame.coeffs, val)).toBeCloseTo(frame.valLoss, Math.max(2, 6 - Math.ceil(Math.log10(1 + frame.valLoss))));
      // The two fits give the same curve.
      for (const x of [-0.9, -0.3, 0.2, 0.8]) {
        const a = evalPoly(coeffs, x);
        const b = evalPoly(frame.coeffs, x);
        expect(Math.abs(a - b)).toBeLessThan(1e-4 * (1 + Math.abs(b)));
      }
    }
  });

  it('stores bias and variance that a TypeScript computation reproduces', () => {
    const { meta, frames } = load(id);
    for (const frame of frames.filter((f) => [1, 3, 7, 11].includes(f.epoch))) {
      const { bias2, variance } = biasVariance(meta.train.x, meta.sigma, frame.epoch);
      expect(bias2).toBeCloseTo(frame.bias2, 6);
      expect(Math.abs(variance - frame.variance)).toBeLessThan(1e-6 * (1 + frame.variance));
    }
  });

  it('shows the classical picture: bias falls and variance rises with the degree', () => {
    const { frames, meta } = load(id);
    expect(frames[0].bias2).toBeGreaterThan(50 * frames[14].bias2 + 0.1);
    expect(frames[14].variance).toBeGreaterThan(3 * frames[0].variance);
    for (let i = 1; i < frames.length; i++) {
      expect(frames[i].variance).toBeGreaterThanOrEqual(frames[i - 1].variance - 1e-12);
    }
    // The training error never increases when the model gets richer (nested models), up to rounding.
    for (let i = 1; i < frames.length; i++) {
      expect(frames[i].trainLoss).toBeLessThanOrEqual(frames[i - 1].trainLoss + 1e-9);
    }
    // The best degree is neither the simplest nor the most complex one.
    expect(meta.bestDegree).toBeGreaterThan(1);
    expect(meta.bestDegree).toBeLessThan(15);
  });
});

describe('the three datasets get harder', () => {
  const files = scenarioIds.map(load);
  it('have more noise and fewer points', () => {
    expect(files.map((f) => f.meta.sigma)).toEqual([...files.map((f) => f.meta.sigma)].sort((a, b) => a - b));
    expect(files.map((f) => f.meta.nTrain)).toEqual([...files.map((f) => f.meta.nTrain)].sort((a, b) => b - a));
  });

  it('overfit more and more at degree 15 (validation over best validation)', () => {
    const ratios = files.map((f) => f.frames[14].valLoss / f.frames[f.meta.bestDegree - 1].valLoss);
    expect(ratios[0]).toBeLessThan(ratios[1]);
    expect(ratios[1]).toBeLessThan(ratios[2]);
  });

  it('prefer a simpler model as the data get worse', () => {
    const best = files.map((f) => f.meta.bestDegree);
    expect(best[0]).toBeGreaterThan(best[1]);
    expect(best[1]).toBeGreaterThan(best[2]);
  });
});
