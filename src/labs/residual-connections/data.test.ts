import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PrecomputedFile } from '../../components/lab-kit/precomputed';
import { scenarioIds } from '../types';
import { landscapeFileSchema, type LandscapeFile } from './data.schema';
import { CHANCE_LOSS, GOOD_LOSS, LEVELS, bandOf, median, nearestResidual, parseDataset, sliceStats } from './landscape';

const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'residual-connections');
const path = (id: string) => join(dataDir, `${id}.json`);
const read = (id: string) => JSON.parse(readFileSync(path(id), 'utf8')) as unknown;
const load = (id: string): LandscapeFile => landscapeFileSchema.parse(read(id));

describe.each(scenarioIds)('public/data/residual-connections/%s.json', (id) => {
  it('is within the 500 KB budget', () => {
    expect(statSync(path(id)).size).toBeLessThanOrEqual(500 * 1024);
  });

  it('matches the Zod schema', () => {
    const result = landscapeFileSchema.safeParse(read(id));
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues.slice(0, 3), null, 2)).toBe(true);
    if (result.success) {
      expect(result.data.lab).toBe('residual-connections');
      expect(result.data.scenario).toBe(id);
    }
  });

  it('is accepted by the lab loader', () => {
    const dataset = parseDataset(read(id) as PrecomputedFile<unknown>);
    expect(dataset).not.toBeNull();
    expect(dataset?.frames.length).toBe(load(id).frames.length);
  });

  it('stores the loss at the middle of each slice as the training loss at the end', () => {
    const { meta, frames } = load(id);
    const mid = meta.gridSize >> 1;
    const last = frames[frames.length - 1];
    const surfaces = [meta.surfaces.plain, ...meta.surfaces.residual];
    surfaces.forEach((surface, k) => {
      expect(surface.loss[mid * meta.gridSize + mid], `${surface.kind} ${surface.beta}`).toBeCloseTo(surface.center, 4);
      expect(surface.center).toBeCloseTo(surface.finalLoss, 4);
      const lastLoss = k === 0 ? last.trainLoss : last.residual[k - 1];
      expect(lastLoss).toBeCloseTo(surface.finalLoss, 5);
      expect(surface.median).toBeCloseTo(median(surface.loss), 4);
    });
  });

  it('starts every network from a loss near ln 2 (random weights) and records the steps in order', () => {
    const { frames, meta } = load(id);
    expect(frames[0].epoch).toBe(0);
    expect(frames[frames.length - 1].epoch).toBe(meta.steps);
    for (const loss of [frames[0].trainLoss, ...frames[0].residual]) {
      expect(loss).toBeGreaterThan(0.4);
      expect(loss).toBeLessThan(1.3);
    }
  });
});

describe('the three landscapes tell the story of the lesson', () => {
  const files = Object.fromEntries(scenarioIds.map((id) => [id, load(id)])) as Record<(typeof scenarioIds)[number], LandscapeFile>;
  const stats = (id: (typeof scenarioIds)[number], beta?: number) => {
    const { meta } = files[id];
    const surface = beta === undefined ? meta.surfaces.plain : nearestResidual(meta, beta);
    return { surface, ...sliceStats(surface.loss, meta.gridSize) };
  };

  it('uses the same two residual scales in every scenario', () => {
    for (const id of scenarioIds) expect(files[id].meta.betas).toEqual([0.3, 1]);
  });

  it('easy: shallow network, everything trains and the two slices are alike', () => {
    expect(files.easy.meta.depth).toBe(3);
    for (const beta of [undefined, 0.3, 1]) expect(stats('easy', beta).surface.finalLoss).toBeLessThan(0.01);
    const plain = stats('easy');
    const residual = stats('easy', 1);
    expect(Math.abs(plain.goodShare - residual.goodShare)).toBeLessThan(0.25);
    expect(plain.median).toBeLessThan(0.2);
    expect(residual.median).toBeLessThan(0.2);
  });

  it('medium: the plain 20-layer sigmoid network never leaves the plateau ln 2, the residual one trains', () => {
    expect(files.medium.meta.activation).toBe('sigmoid');
    expect(files.medium.meta.depth).toBe(20);
    const plain = stats('medium');
    expect(Math.abs(plain.surface.finalLoss - CHANCE_LOSS)).toBeLessThan(1e-3);
    expect(plain.surface.accuracy).toBeLessThan(0.7);
    expect(plain.goodShare).toBe(0);
    expect(plain.max - Math.min(...plain.surface.loss)).toBeLessThan(0.05); // a flat slice
    for (const beta of [0.3, 1]) {
      const residual = stats('medium', beta);
      expect(residual.surface.finalLoss).toBeLessThan(0.01);
      expect(residual.surface.accuracy).toBe(1);
      expect(residual.goodShare).toBeGreaterThan(0.6);
    }
  });

  it('hard: all networks train, but the plain one sits in a much narrower valley', () => {
    expect(files.hard.meta.activation).toBe('tanh');
    expect(files.hard.meta.depth).toBe(14);
    const plain = stats('hard');
    expect(plain.surface.finalLoss).toBeLessThan(0.01);
    expect(plain.goodShare).toBeLessThan(0.3);
    expect(plain.median).toBeGreaterThan(1.5);
    const small = stats('hard', 0.3);
    const strong = stats('hard', 1);
    expect(small.surface.finalLoss).toBeLessThan(0.01);
    expect(strong.surface.finalLoss).toBeLessThan(0.01);
    expect(small.goodShare).toBeGreaterThan(0.6);
    expect(small.median).toBeLessThan(plain.median / 5);
    // A stronger branch gives a narrower valley than a weak one, but still wider than the plain network's.
    expect(strong.goodShare).toBeLessThan(small.goodShare);
    expect(strong.goodShare).toBeGreaterThan(plain.goodShare + 0.25);
    expect(strong.median).toBeGreaterThan(small.median);
    expect(strong.median).toBeLessThan(plain.median / 3);
  });
});

describe('landscape helpers', () => {
  it('computes the median of odd and even lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(Number.isNaN(median([]))).toBe(true);
  });

  it('summarises a slice: center, median, good share and maximum', () => {
    const loss = [0.1, 0.5, 0.2, 0.9, 0.0, 0.31, 0.3, 4, 0.05];
    const s = sliceStats(loss, 3);
    expect(s.center).toBe(0);
    expect(s.median).toBe(0.3);
    expect(s.goodShare).toBeCloseTo(5 / 9, 12); // 0.1, 0.2, 0.0, 0.3, 0.05 are <= 0.3
    expect(s.max).toBe(4);
    expect(GOOD_LOSS).toBe(0.3);
  });

  it('picks the closest stored beta on a log scale', () => {
    const meta = load('hard').meta;
    expect(nearestResidual(meta, 0.05).beta).toBe(0.3);
    expect(nearestResidual(meta, 0.3).beta).toBe(0.3);
    expect(nearestResidual(meta, 0.5).beta).toBe(0.3); // log distance: 0.51 against 0.69
    expect(nearestResidual(meta, 0.6).beta).toBe(1);
    expect(nearestResidual(meta, 2).beta).toBe(1);
  });

  it('rejects broken files instead of crashing', () => {
    const good = read('easy') as PrecomputedFile<unknown>;
    expect(parseDataset(null)).toBeNull();
    expect(parseDataset({ ...good, frames: [] })).toBeNull();
    expect(parseDataset({ ...good, meta: {} })).toBeNull();
    const meta = good.meta as unknown as { surfaces: { plain: { loss: number[] } } };
    const shortened = { ...good, meta: { ...good.meta, surfaces: { ...meta.surfaces, plain: { ...meta.surfaces.plain, loss: [1, 2, 3] } } } };
    expect(parseDataset(shortened as PrecomputedFile<unknown>)).toBeNull();
  });

  it('assigns increasing band numbers to the loss levels', () => {
    expect(bandOf(0)).toBe(0);
    expect(bandOf(0.01)).toBe(1);
    expect(bandOf(0.69)).toBe(LEVELS.indexOf(0.7));
    expect(bandOf(100)).toBe(LEVELS.length);
    expect([...LEVELS].sort((a, b) => a - b)).toEqual([...LEVELS]);
  });
});
