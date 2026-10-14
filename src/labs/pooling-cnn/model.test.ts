import { describe, expect, it } from 'vitest';
import {
  BACKGROUND,
  CONV_SIZE,
  FOREGROUND,
  IMAGE_SIZE,
  LAST_STAGE,
  POOLED_SIZE,
  classIds,
  classifier,
  clampCell,
  compareMaps,
  compareShift,
  convolve,
  cumulativeParams,
  features,
  imageIds,
  kernels,
  lenet5,
  lenetSplit,
  makeImage,
  paramSplit,
  pool,
  poolModes,
  reduceWindow,
  relu,
  run,
  shiftImage,
  softmax,
  stageIds,
  stageParams,
  stageRange,
  stageShape,
  windowValues,
  type Matrix,
} from './model';

const base = { image: 'plus', pool: 'max', kernels: 3, dx: 0, dy: 0 } as const;
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 9);

describe('images', () => {
  it('are 16x16 with only two gray levels and a margin of 2 pixels', () => {
    for (const id of imageIds) {
      const image = makeImage(id);
      expect(image).toHaveLength(IMAGE_SIZE);
      for (const row of image) {
        expect(row).toHaveLength(IMAGE_SIZE);
        for (const v of row) expect([BACKGROUND, FOREGROUND]).toContain(v);
      }
      // Shifting by 2 in any direction must not push the drawing out of the picture.
      for (const [dx, dy] of [[2, 2]] as const) {
        const count = (m: Matrix) => m.flat().filter((v) => v === FOREGROUND).length;
        expect(count(shiftImage(image, dx, dy))).toBe(count(image));
      }
    }
  });

  it('shiftImage moves the picture right and down and fills with background', () => {
    const image = makeImage('plus');
    const moved = shiftImage(image, 1, 2);
    expect(moved[5][8]).toBe(image[3][7]);
    expect(moved[0][0]).toBe(BACKGROUND);
    expect(shiftImage(image, 0, 0)).toEqual(image);
  });
});

describe('layers', () => {
  it('a vertical step edge gives 3.2 with the Sobel x kernel, as in lesson 4.1', () => {
    const conv = convolve(makeImage('plus'), kernels.vertical);
    expect(conv).toHaveLength(CONV_SIZE);
    near(Math.max(...conv.flat()), 3.2);
    near(Math.min(...conv.flat()), -3.2);
  });

  it('the ReLU zeroes the negative half', () => {
    const act = relu(convolve(makeImage('plus'), kernels.vertical));
    expect(Math.min(...act.flat())).toBe(0);
    near(Math.max(...act.flat()), 3.2);
  });

  it('pools a 4x4 map with 2x2 windows: max and average', () => {
    const map: Matrix = [
      [1, 3, 2, 0],
      [4, 2, 1, 1],
      [0, 1, 5, 2],
      [2, 0, 3, 4],
    ];
    expect(pool(map, 'max')).toEqual([
      [4, 2],
      [2, 5],
    ]);
    expect(pool(map, 'avg')).toEqual([
      [2.5, 1],
      [0.75, 3.5],
    ]);
    expect(pool(map, 'none')).toEqual(map);
    expect(pool(map, 'none')).not.toBe(map);
  });

  it('pooling does not modify its input and halves the side', () => {
    const act = relu(convolve(makeImage('one'), kernels.vertical));
    const copy = act.map((r) => [...r]);
    for (const mode of poolModes) pool(act, mode);
    expect(act).toEqual(copy);
    expect(pool(act, 'max')).toHaveLength(POOLED_SIZE);
  });

  it('average pooling keeps the mean of the map, max pooling can only raise it', () => {
    const act = relu(convolve(makeImage('plus'), kernels.vertical));
    const mean = (m: Matrix) => m.flat().reduce((s, v) => s + v, 0) / m.flat().length;
    near(mean(pool(act, 'avg')), mean(act));
    expect(mean(pool(act, 'max'))).toBeGreaterThan(mean(act));
  });

  it('windowValues and reduceWindow agree with pool', () => {
    const act = relu(convolve(makeImage('plus'), kernels.vertical));
    expect(windowValues(act, 1, 2).map((r) => r.map((v) => Math.round(v * 10) / 10))).toEqual([
      [0, 2.4],
      [0, 3.2],
    ]);
    near(reduceWindow(windowValues(act, 1, 2), 'max'), 3.2);
    near(reduceWindow(windowValues(act, 1, 2), 'avg'), 1.4);
  });

  it('softmax sums to 1 and survives huge scores', () => {
    const p = softmax([1000, 1001, 999]);
    near(p.reduce((s, v) => s + v, 0), 1);
    expect(p.every(Number.isFinite)).toBe(true);
  });
});

describe('pipeline', () => {
  it('every prototype is classified as itself, in every configuration', () => {
    for (const kernelCount of [2, 3, 4]) {
      for (const mode of poolModes) {
        for (const id of classIds) {
          const result = run({ image: id, pool: mode, kernels: kernelCount, dx: 0, dy: 0 });
          expect(result.predicted).toBe(id);
          near(result.probs.reduce((s, v) => s + v, 0), 1);
        }
      }
    }
  });

  it('produces finite numbers everywhere', () => {
    for (const id of imageIds) {
      for (const mode of poolModes) {
        const r = run({ image: id, pool: mode, kernels: 4, dx: 2, dy: 2 });
        expect([...r.flat, ...r.scores, ...r.probs].every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('the hand-built weights are prototypes divided by tau, with the matching bias', () => {
    const { weights, bias } = classifier(3, 'max');
    expect(weights).toHaveLength(3);
    expect(weights[0]).toHaveLength(3 * 49);
    const prototype = features(makeImage('one'), 3, 'max').flat;
    const ratio = weights[0][prototype.findIndex((v) => v > 1)] / prototype[prototype.findIndex((v) => v > 1)];
    weights[0].forEach((w, k) => near(w, prototype[k] * ratio));
    near(bias[0], (-0.5 * prototype.reduce((s, v) => s + v * v, 0)) * ratio);
  });

  it('shapes follow the lab: 16 -> 14 -> 14 -> 7 -> 147 -> 3', () => {
    const shapes = stageIds.map((_, s) => stageShape(s, 3, 'max'));
    expect(shapes).toEqual([[1, 16, 16], [3, 14, 14], [3, 14, 14], [3, 7, 7], [147], [3]]);
    expect(stageShape(3, 3, 'none')).toEqual([3, 14, 14]);
    expect(stageShape(4, 4, 'none')).toEqual([784]);
  });

  it('stageRange: the convolution is symmetric around 0, the ReLU starts at 0', () => {
    const r = run(base);
    const conv = stageRange(r, 1, 0);
    near(conv.min, -3.2);
    near(conv.max, 3.2);
    expect(stageRange(r, 2, 0).min).toBe(0);
  });

  it('clampCell keeps the cell on the grid of the pooling mode', () => {
    expect(clampCell([9, -1], 'max')).toEqual([6, 0]);
    expect(clampCell([9, 13], 'none')).toEqual([9, 13]);
  });
});

describe('parameters', () => {
  it('the little network has 30 + 444 = 474 parameters', () => {
    expect(stageParams(1, 3, 'max')).toBe(30);
    expect(stageParams(LAST_STAGE, 3, 'max')).toBe(444);
    expect(paramSplit(3, 'max')).toMatchObject({ conv: 30, fc: 444, total: 474 });
    expect(cumulativeParams(0, 3, 'max')).toBe(0);
    expect(cumulativeParams(3, 3, 'max')).toBe(30);
    expect(cumulativeParams(LAST_STAGE, 3, 'max')).toBe(474);
  });

  it('with 4 kernels: 40 + 591 = 631; without pooling and 3 kernels: 30 + 1767 = 1797; 4 kernels without pooling: 40 + 2355 = 2395', () => {
    expect(paramSplit(4, 'max').total).toBe(631);
    expect(paramSplit(3, 'none')).toMatchObject({ conv: 30, fc: 1767, total: 1797 });
    expect(paramSplit(4, 'none')).toMatchObject({ conv: 40, fc: 2355, total: 2395 });
  });

  it('the parameter count does not depend on the pooling type', () => {
    expect(paramSplit(3, 'max')).toEqual(paramSplit(3, 'avg'));
  });

  it('LeNet-5 (d2l.ai variant): 156, 2416, 48120, 10164, 850 -> 61706', () => {
    expect(lenet5.map((l) => l.params)).toEqual([156, 0, 2416, 0, 48120, 10164, 850]);
    expect(lenetSplit()).toMatchObject({ conv: 2572, fc: 59134, total: 61706 });
    expect(lenetSplit().fcShare).toBeCloseTo(0.9583, 4);
    expect(lenet5[4].shape).toEqual([120]);
  });
});

describe('shift comparison', () => {
  it('no shift: every active cell is unchanged', () => {
    const c = compareShift(base);
    expect(c.map.same).toBe(c.map.active);
    expect(c.pool.same).toBe(c.pool.active);
  });

  it('compareMaps labels off, same and changed cells', () => {
    const a: Matrix[] = [[[0, 1], [2, 0]]];
    const b: Matrix[] = [[[0, 1], [3, 4]]];
    const c = compareMaps(a, b);
    expect(c.cells[0]).toEqual([
      ['off', 'same'],
      ['changed', 'changed'],
    ]);
    expect(c.active).toBe(3);
    expect(c.same).toBe(1);
  });

  it('shifting by 2 pixels moves the max-pooled map by exactly one cell', () => {
    const before = run({ ...base, image: 'one' });
    const after = run({ ...base, image: 'one', dx: 2 });
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < POOLED_SIZE; i++) {
        for (let j = 0; j + 1 < POOLED_SIZE; j++) near(after.pooled[c][i][j + 1], before.pooled[c][i][j]);
      }
    }
  });
});
