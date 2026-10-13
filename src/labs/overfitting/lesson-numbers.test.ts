import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { overfittingFileSchema, type OverfittingFile } from './data.schema';
import { bestDegree, biasVariance, frameAt, optimism } from './model';

// The theory of the lesson quotes numbers read off the lab. This file pins them to the precomputed data,
// so that regenerating the data cannot silently make the text wrong.
const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'overfitting');
const load = (id: string): OverfittingFile => overfittingFileSchema.parse(JSON.parse(readFileSync(join(dataDir, `${id}.json`), 'utf8')));

const easy = load('easy');
const medium = load('medium');
const hard = load('hard');

describe('numbers quoted in the lesson theory', () => {
  it('the three scenarios have the sizes and noise levels of the Formalization section', () => {
    expect([easy, medium, hard].map((f) => f.meta.nTrain)).toEqual([60, 28, 18]);
    expect([easy, medium, hard].map((f) => f.meta.sigma)).toEqual([0.12, 0.25, 0.4]);
    expect([easy, medium, hard].map((f) => f.meta.nVal)).toEqual([50, 50, 50]);
    expect([easy, medium, hard].map((f) => f.meta.noiseFloor)).toEqual([0.0144, 0.0625, 0.16].map((v) => expect.closeTo(v, 12)));
  });

  it('the best degrees are 8, 5 and 3', () => {
    expect([easy, medium, hard].map((f) => bestDegree(f.frames))).toEqual([8, 5, 3]);
  });

  it('the Medium table (degrees 1, 3, 5, 10, 15)', () => {
    const rows: [number, number, number][] = [
      [1, 0.238, 0.269],
      [3, 0.094, 0.072],
      [5, 0.085, 0.0675],
      [10, 0.051, 0.11],
      [15, 0.027, 0.362],
    ];
    for (const [degree, train, val] of rows) {
      const frame = frameAt(medium.frames, degree);
      expect(frame.trainLoss).toBeCloseTo(train, 3);
      expect(frame.valLoss).toBeCloseTo(val, val < 0.1 && degree === 5 ? 4 : 3);
    }
  });

  it('bias² and variance in the Medium scenario (Step 5)', () => {
    expect(frameAt(medium.frames, 1).bias2).toBeCloseTo(0.185, 3);
    expect(frameAt(medium.frames, 5).bias2).toBeLessThan(1e-4);
    expect(frameAt(medium.frames, 1).variance).toBeCloseTo(0.004, 3);
    expect(frameAt(medium.frames, 5).variance).toBeCloseTo(0.012, 3);
    expect(frameAt(medium.frames, 10).variance).toBeCloseTo(0.025, 3);
    expect(frameAt(medium.frames, 15).variance).toBeCloseTo(0.139, 3);
  });

  it('the optimism at degree 15 for the three scenarios (Step 6)', () => {
    const values = [easy, medium, hard].map((f) => optimism(f.meta.noiseFloor, 16, f.meta.nTrain));
    expect(values[0]).toBeCloseTo(0.008, 3);
    expect(values[1]).toBeCloseTo(0.071, 3);
    expect(values[2]).toBeCloseTo(0.284, 3);
  });

  it('the Hard scenario at degree 15: variance on the training inputs vs on [-1, 1], and the extreme errors', () => {
    const onTrainInputs = biasVariance(hard.meta.train.x, hard.meta.sigma, 15, hard.meta.train.x).variance;
    expect(onTrainInputs).toBeCloseTo((0.16 * 16) / 18, 6);
    expect(onTrainInputs).toBeCloseTo(0.14, 2);
    expect(frameAt(hard.frames, 15).variance).toBeCloseTo(49.6, 1);
    expect(frameAt(hard.frames, 15).trainLoss).toBeCloseTo(0.004, 3);
    expect(frameAt(hard.frames, 15).valLoss).toBeGreaterThan(100);
  });

  it('the parameter norm in the Hard scenario (3 at degree 3, about 158 000 at degree 15)', () => {
    expect(frameAt(hard.frames, 3).weightNorm).toBeCloseTo(3, 0);
    expect(frameAt(hard.frames, 15).weightNorm).toBeGreaterThan(150_000);
    expect(frameAt(hard.frames, 15).weightNorm).toBeLessThan(165_000);
  });

  it('the easy scenario: training error 0.01847 → 0.01845 from degree 5 to 6 (quiz explanation)', () => {
    expect(frameAt(easy.frames, 5).trainLoss).toBeCloseTo(0.01847, 5);
    expect(frameAt(easy.frames, 6).trainLoss).toBeCloseTo(0.01845, 5);
    expect(frameAt(easy.frames, 6).trainLoss).toBeLessThanOrEqual(frameAt(easy.frames, 5).trainLoss);
  });

  it('three-point example of the lesson: the line 7/6 + x/2 and its error 1/18', async () => {
    const { polyfit, lossOf } = await import('./model');
    const xs = [0, 1, 2];
    const ys = [1, 2, 2];
    const [c0, c1] = polyfit(xs, ys, 1);
    expect(c0).toBeCloseTo(7 / 6, 12);
    expect(c1).toBeCloseTo(1 / 2, 12);
    expect(lossOf([c0, c1], xs.map((x, i) => [x, ys[i]] as const))).toBeCloseTo(1 / 18, 12);
    const parabola = polyfit(xs, ys, 2);
    expect(parabola[0]).toBeCloseTo(1, 10);
    expect(parabola[1]).toBeCloseTo(3 / 2, 10);
    expect(parabola[2]).toBeCloseTo(-1 / 2, 10);
    // Pen-and-paper exercise: validation point (3, 3).
    expect((3 - (c0 + 3 * c1)) ** 2).toBeCloseTo(1 / 9, 12);
    expect((3 - (parabola[0] + 3 * parabola[1] + 9 * parabola[2])) ** 2).toBeCloseTo(4, 9);
  });
});
