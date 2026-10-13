import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scenarioIds } from '../types';
import { warpFileSchema, type WarpFile } from './data.schema';
import { accuracyOf, meanLoss } from './model';

const dataDir = resolve(import.meta.dirname, '../../../public/data/space-warping');
const load = (id: string): { file: WarpFile; bytes: number } => {
  const path = resolve(dataDir, `${id}.json`);
  return { file: warpFileSchema.parse(JSON.parse(readFileSync(path, 'utf-8'))), bytes: statSync(path).size };
};

describe.each(scenarioIds)('public/data/space-warping/%s.json', (id) => {
  const { file, bytes } = load(id);
  const train = file.meta.points.filter((p) => p.split === 'train');
  const val = file.meta.points.filter((p) => p.split === 'val');

  it('follows the PrecomputedFile format and the lab schema', () => {
    expect(file.lab).toBe('space-warping');
    expect(file.scenario).toBe(id);
    expect(file.version).toBeGreaterThanOrEqual(1);
  });

  it('is at most 500 KB', () => {
    expect(bytes).toBeLessThanOrEqual(500 * 1024);
  });

  it('starts at epoch 0, ends at the announced last epoch and has a handful of frames', () => {
    expect(file.frames[0].epoch).toBe(0);
    expect(file.frames[file.frames.length - 1].epoch).toBe(file.meta.epochs);
    expect(file.frames.length).toBeGreaterThanOrEqual(40);
  });

  it('has a train/validation split of 80/20 with both classes in each part', () => {
    expect(train.length + val.length).toBe(file.meta.points.length);
    expect(val.length).toBe(Math.floor(file.meta.points.length / 5));
    for (const part of [train, val]) expect(new Set(part.map((p) => p.label)).size).toBe(2);
  });

  it('keeps every point inside the drawn domain', () => {
    for (const p of file.meta.points) {
      expect(Math.abs(p.x)).toBeLessThan(file.meta.domain);
      expect(Math.abs(p.y)).toBeLessThan(file.meta.domain);
    }
  });

  it('the stored metrics equal what the TypeScript forward pass computes from the stored weights (numpy ↔ TS)', () => {
    for (const frame of file.frames) {
      // The file stores the metrics rounded to 6 decimals; the points are trained on exactly as stored.
      expect(Math.abs(accuracyOf(frame.layers, train) - frame.accuracy)).toBeLessThan(1e-5);
      expect(Math.abs(accuracyOf(frame.layers, val) - frame.valAccuracy)).toBeLessThan(1e-5);
      expect(Math.abs(meanLoss(frame.layers, train) - frame.trainLoss)).toBeLessThan(2e-6);
      expect(Math.abs(meanLoss(frame.layers, val) - frame.valLoss)).toBeLessThan(2e-6);
    }
  });

  it('learns: the loss falls by an order of magnitude and the accuracy ends above 97% on the training set', () => {
    const first = file.frames[0];
    const last = file.frames[file.frames.length - 1];
    expect(last.trainLoss).toBeLessThan(first.trainLoss / 10);
    expect(last.accuracy).toBeGreaterThanOrEqual(0.97);
    expect(last.valAccuracy).toBeGreaterThanOrEqual(0.9);
  });

  it('starts near chance level', () => {
    const first = file.frames[0];
    expect(first.accuracy).toBeGreaterThan(0.3);
    expect(first.accuracy).toBeLessThan(0.7);
  });

  it('has finite numbers everywhere', () => {
    expect(JSON.stringify(file)).not.toMatch(/NaN|Infinity/);
  });
});

describe('what each dataset is meant to show', () => {
  it('easy: a single line is enough', () => {
    expect(load('easy').file.meta.linearBaseline.accuracy).toBeGreaterThanOrEqual(0.99);
  });

  it('medium (XOR): no line goes much above 3/4, yet the network reaches almost 100%', () => {
    const { file } = load('medium');
    expect(file.meta.linearBaseline.accuracy).toBeLessThanOrEqual(0.8);
    expect(file.frames[file.frames.length - 1].accuracy).toBeGreaterThanOrEqual(0.99);
  });

  it('hard (two spirals): the best line stays below 85% and the network gets to 100% with 3 hidden layers of 2 units', () => {
    const { file } = load('hard');
    expect(file.meta.linearBaseline.accuracy).toBeLessThanOrEqual(0.85);
    expect(file.meta.sizes).toEqual([2, 2, 2, 2, 1]);
    expect(file.frames[file.frames.length - 1].accuracy).toBeGreaterThanOrEqual(0.99);
  });
});
