import { describe, expect, it } from 'vitest';
import { FACTION } from './data';
import {
  A_HAT,
  CLASSES,
  EPOCHS,
  HIDDEN,
  IDENTITY,
  LABELLED,
  UNLABELLED,
  forward,
  initialWeights,
  lossAndGradients,
  lossOf,
  normalizedAdjacency,
  regimeOf,
  train,
} from './gcn';

describe('normalizedAdjacency', () => {
  it('matches the hand computation for a path of 3 nodes', () => {
    const a = normalizedAdjacency(3, [[0, 1], [1, 2]]);
    const s = 1 / Math.sqrt(6);
    const expected = [
      [1 / 2, s, 0],
      [s, 1 / 3, s],
      [0, s, 1 / 2],
    ];
    expected.forEach((row, i) => row.forEach((v, j) => expect(a[i][j]).toBeCloseTo(v, 12)));
  });

  it('is symmetric, has a positive diagonal, and its largest eigenvalue direction is sqrt(degree + 1)', () => {
    for (let i = 0; i < 34; i++) {
      expect(A_HAT[i][i]).toBeGreaterThan(0);
      for (let j = 0; j < 34; j++) expect(A_HAT[i][j]).toBeCloseTo(A_HAT[j][i], 12);
    }
    // Â · √d̃ = √d̃ (eigenvalue 1)
    const sqrtD = A_HAT.map((row) => Math.sqrt(row.filter((a) => a > 0).length)); // d̃ = degree + 1
    const product = A_HAT.map((row) => row.reduce((s, a, j) => s + a * sqrtD[j], 0));
    product.forEach((v, i) => expect(v).toBeCloseTo(sqrtD[i], 10));
  });
});

describe('forward and gradients', () => {
  it('returns probabilities that sum to 1', () => {
    const f = forward(initialWeights(), A_HAT);
    f.probs.forEach((row) => expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12));
  });

  it('the analytic gradients agree with finite differences', () => {
    for (const s of [A_HAT, IDENTITY]) {
      const w = initialWeights();
      const { g1, g2 } = lossAndGradients(w, s);
      const eps = 1e-6;
      const check = (matrix: number[][], i: number, j: number, analytic: number) => {
        const old = matrix[i][j];
        matrix[i][j] = old + eps;
        const up = lossOf(forward(w, s).probs);
        matrix[i][j] = old - eps;
        const down = lossOf(forward(w, s).probs);
        matrix[i][j] = old;
        expect(analytic).toBeCloseTo((up - down) / (2 * eps), 6);
      };
      for (const node of [0, 1, 8, 33]) for (let j = 0; j < HIDDEN; j++) check(w.w1, node, j, g1[node][j]);
      for (let i = 0; i < HIDDEN; i++) for (let j = 0; j < CLASSES; j++) check(w.w2, i, j, g2[i][j]);
    }
  });

  it('with X = I and no edges the weight rows of unlabelled nodes receive no gradient', () => {
    const { g1 } = lossAndGradients(initialWeights(), IDENTITY);
    for (const node of UNLABELLED) expect(g1[node]).toEqual([0, 0]);
    for (const node of LABELLED) expect(Math.abs(g1[node][0]) + Math.abs(g1[node][1])).toBeGreaterThan(0);
  });
});

describe('training', () => {
  const gcn = train({ model: 'gcn', lr: 0.5 });
  const mlp = train({ model: 'mlp', lr: 0.5 });

  it('is deterministic and has EPOCHS + 1 frames', () => {
    expect(gcn).toHaveLength(EPOCHS + 1);
    expect(train({ model: 'gcn', lr: 0.5 })[EPOCHS].loss).toBe(gcn[EPOCHS].loss);
  });

  it('starts near ln 2 and keeps the embedding inside the tanh range', () => {
    expect(gcn[0].loss).toBeGreaterThan(0.6);
    expect(gcn[0].loss).toBeLessThan(0.8);
    for (const f of gcn) for (const row of f.hidden) for (const v of row) expect(Math.abs(v)).toBeLessThanOrEqual(1);
  });

  it('the GCN generalises from two labels: at least 30 of 32 unlabelled nodes, only node 8 wrong', () => {
    const last = gcn[EPOCHS];
    expect(last.loss).toBeLessThan(0.01);
    expect(last.trainAccuracy).toBe(1);
    expect(last.accuracy).toBeGreaterThanOrEqual(30 / 32);
    const wrong = last.predicted.map((p, i) => (p !== FACTION[i] ? i : -1)).filter((i) => i >= 0);
    expect(wrong).toEqual([8]);
  });

  it('the MLP without edges fits the two labels but guesses on the rest', () => {
    const last = mlp[EPOCHS];
    expect(last.loss).toBeLessThan(0.01);
    expect(last.trainAccuracy).toBe(1);
    expect(last.accuracy).toBeGreaterThan(0.4);
    expect(last.accuracy).toBeLessThan(0.6);
  });

  it('a small learning rate leaves the loss high while the accuracy is already above 90%', () => {
    const slow = train({ model: 'gcn', lr: 0.02 })[EPOCHS];
    expect(slow.loss).toBeGreaterThan(0.5);
    expect(slow.loss).toBeLessThan(0.69);
    expect(slow.accuracy).toBeGreaterThan(0.9);
  });

  it('the loss goes down overall for every learning rate of the slider range', () => {
    for (const lr of [0.02, 0.1, 0.5, 2]) {
      const frames = train({ model: 'gcn', lr });
      expect(frames[EPOCHS].loss).toBeLessThan(frames[1].loss);
      expect(frames.every((f) => Number.isFinite(f.loss))).toBe(true);
    }
  });

  it('classifies the regime of a run', () => {
    expect(regimeOf(gcn[0], 0)).toBe('untrained');
    expect(regimeOf(gcn[EPOCHS], EPOCHS)).toBe('generalizes');
    expect(regimeOf(mlp[EPOCHS], EPOCHS)).toBe('memorizes');
    expect(regimeOf(gcn[1], 1)).toBe('learning');
  });
});
