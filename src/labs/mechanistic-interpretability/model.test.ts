import { describe, expect, it } from 'vitest';
import {
  REPRESENTED_NORM,
  TOY_BLOCKS,
  columnNorm,
  easyRun,
  gram,
  importances,
  makeRng,
  neuronFeatureCount,
  newToy,
  presetW,
  representedCount,
  sampleFeatures,
  toyLoss,
  toyReconstruct,
  toyValLoss,
  trainToy,
  trainToyBlocks,
  type Matrix,
} from './model';

const COS72 = Math.cos((2 * Math.PI) / 5);
const COS144 = Math.cos((4 * Math.PI) / 5);

describe('random numbers', () => {
  it('are reproducible for a seed and different for another', () => {
    const a = makeRng(7);
    const b = makeRng(7);
    const c = makeRng(8);
    const xs = Array.from({ length: 5 }, () => a());
    expect(xs).toEqual(Array.from({ length: 5 }, () => b()));
    expect(xs).not.toEqual(Array.from({ length: 5 }, () => c()));
    for (const v of xs) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('sparse features are zero with probability S and uniform in [0, 1] otherwise', () => {
    const rng = makeRng(3);
    const n = 20000;
    let zeros = 0;
    let sum = 0;
    let nonzero = 0;
    for (let i = 0; i < n; i++) {
      for (const v of sampleFeatures(rng, 0.9)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        if (v === 0) zeros += 1;
        else {
          sum += v;
          nonzero += 1;
        }
      }
    }
    expect(zeros / (5 * n)).toBeCloseTo(0.9, 2);
    expect(sum / nonzero).toBeCloseTo(0.5, 1);
  });
});

describe('arrangements', () => {
  it('the pentagon has unit columns, 72° between neighbours and the interference of the lesson', () => {
    const W = presetW('pentagon');
    const G = gram(W);
    for (let i = 0; i < 5; i++) {
      expect(columnNorm(W, i)).toBeCloseTo(1, 5);
      expect(G[i][i]).toBeCloseTo(1, 5);
      expect(G[i][(i + 1) % 5]).toBeCloseTo(COS72, 5);
      expect(G[i][(i + 2) % 5]).toBeCloseTo(COS144, 5);
    }
    expect(COS72).toBeCloseTo(0.309017, 5);
    expect(COS144).toBeCloseTo(-0.809017, 5);
  });

  it('the orthogonal arrangement represents only two features, the antipodal one four', () => {
    expect(representedCount(presetW('orthogonal'))).toBe(2);
    expect(representedCount(presetW('antipodal'))).toBe(4);
    expect(representedCount(presetW('pentagon'))).toBe(5);
  });

  it('WᵀW of the hand example of the lesson (2×3)', () => {
    const W: Matrix = [
      [1, 0, 0.6],
      [0, 1, 0.8],
    ];
    const G = gram(W);
    expect(G.map((row) => row.map((v) => Math.round(v * 1e6) / 1e6))).toEqual([
      [1, 0, 0.6],
      [0, 1, 0.8],
      [0.6, 0.8, 1],
    ]);
  });
});

describe('reconstruction x′ = ReLU(WᵀWx + b)', () => {
  it('one-hot input on the pentagon with b = 0: ghosts at cos 72° on the neighbours, none elsewhere', () => {
    const r = easyRun('pentagon', [true, false, false, false, false], 1, 0);
    expect(r.out[0]).toBeCloseTo(1, 5);
    expect(r.out[1]).toBeCloseTo(COS72, 5);
    expect(r.out[4]).toBeCloseTo(COS72, 5);
    expect(r.out[2]).toBe(0);
    expect(r.out[3]).toBe(0);
    expect(r.ghost).toBeCloseTo(0.309017, 5);
  });

  it('a bias of −0.31 filters the ghosts and costs the signal 0.31', () => {
    const r = easyRun('pentagon', [true, false, false, false, false], 1, -0.31);
    expect(r.out[0]).toBeCloseTo(0.69, 5);
    expect(r.out.slice(1)).toEqual([0, 0, 0, 0]);
    expect(r.ghost).toBe(0);
  });

  it('removes the sign of the opposite feature in the antipodal arrangement', () => {
    const alone = easyRun('antipodal', [true, false, false, false, false], 1, 0);
    expect(alone.out).toEqual([1, 0, 0, 0, 0]);
    const both = easyRun('antipodal', [true, true, false, false, false], 1, 0);
    expect(both.out).toEqual([0, 0, 0, 0, 0]);
  });

  it('cannot represent a feature with a zero column', () => {
    expect(easyRun('orthogonal', [false, false, true, false, false], 1, 0).out).toEqual([0, 0, 0, 0, 0]);
  });

  it('matches a direct computation for a generic W and b', () => {
    const W: Matrix = [
      [0.5, -1, 0.2],
      [0.3, 0.4, -0.9],
    ];
    const b = [0.1, -0.2, 0];
    const x = [1, 0.5, 0.25];
    const h = [0.5 - 0.5 + 0.05, 0.3 + 0.2 - 0.225];
    const expected = [0, 1, 2].map((i) => Math.max(0, W[0][i] * h[0] + W[1][i] * h[1] + b[i]));
    const out = toyReconstruct(W, b, x);
    out.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 10));
  });
});

describe('neurons', () => {
  it('neuron 1 reads five features in the pentagon and one in the orthogonal arrangement', () => {
    expect(neuronFeatureCount(presetW('pentagon'), 0)).toBe(5);
    expect(neuronFeatureCount(presetW('orthogonal'), 0)).toBe(1);
    expect(neuronFeatureCount(presetW('antipodal'), 0)).toBe(2);
  });
});

describe('importances', () => {
  it('are α^(i−1)', () => {
    expect(importances(0.9).map((v) => Math.round(v * 1e4) / 1e4)).toEqual([1, 0.9, 0.81, 0.729, 0.6561]);
  });
});

/** Central finite-difference gradient norm of the validation loss with respect to W and b. */
function gradNorm(s: ReturnType<typeof newToy>): number {
  const eps = 1e-5;
  let total = 0;
  const f = () => toyLoss(s.W, s.b, s.imp, s.val);
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 5; i++) {
      const w = s.W[k][i];
      s.W[k][i] = w + eps;
      const up = f();
      s.W[k][i] = w - eps;
      const down = f();
      s.W[k][i] = w;
      total += ((up - down) / (2 * eps)) ** 2;
    }
  }
  for (let i = 0; i < 5; i++) {
    const v = s.b[i];
    s.b[i] = v + eps;
    const up = f();
    s.b[i] = v - eps;
    const down = f();
    s.b[i] = v;
    total += ((up - down) / (2 * eps)) ** 2;
  }
  return Math.sqrt(total);
}

describe('training', () => {
  it('is deterministic for a seed', () => {
    const a = newToy({ sparsity: 0.9, decay: 0.9, seed: 4 });
    const b = newToy({ sparsity: 0.9, decay: 0.9, seed: 4 });
    trainToyBlocks(a, 10);
    trainToyBlocks(b, 10);
    expect(a.W).toEqual(b.W);
    expect(a.b).toEqual(b.b);
    expect(a.history).toEqual(b.history);
  });

  it('is the same in one go or in blocks', () => {
    const a = newToy({ sparsity: 0.7, decay: 0.9, seed: 2 });
    const b = newToy({ sparsity: 0.7, decay: 0.9, seed: 2 });
    trainToy(a, 40);
    trainToyBlocks(b, 4);
    expect(a.W).toEqual(b.W);
  });

  it('descends the loss, and the gradient it follows is the true one (it ends where the finite-difference gradient is small)', () => {
    const s = newToy({ sparsity: 0.9, decay: 0.9, seed: 1 });
    const g0 = gradNorm(s);
    const l0 = toyValLoss(s);
    trainToyBlocks(s, TOY_BLOCKS);
    expect(toyValLoss(s)).toBeLessThan(l0 / 3);
    expect(gradNorm(s)).toBeLessThan(g0 / 10);
    expect(s.history.length).toBe(TOY_BLOCKS + 1);
    expect(s.history[TOY_BLOCKS]).toBeCloseTo(toyValLoss(s), 12);
  });

  // The outcomes stated in the lab and in the lesson, for several seeds (counts are robust, digits are not).
  const seeds = [1, 2, 3, 4, 5];
  const finish = (sparsity: number, decay: number, seed: number) => {
    const s = newToy({ sparsity, decay, seed });
    trainToyBlocks(s, TOY_BLOCKS);
    return s;
  };

  it('dense features: only the two most important ones, orthogonal, the rest replaced by their mean', () => {
    for (const seed of seeds) {
      const s = finish(0, 0.9, seed);
      const norms = [0, 1, 2, 3, 4].map((i) => columnNorm(s.W, i));
      expect(norms[0]).toBeGreaterThan(0.9);
      expect(norms[1]).toBeGreaterThan(0.9);
      for (const n of norms.slice(2)) expect(n).toBeLessThan(REPRESENTED_NORM / 2);
      const cos = (s.W[0][0] * s.W[0][1] + s.W[1][0] * s.W[1][1]) / (norms[0] * norms[1]);
      expect(Math.abs(cos)).toBeLessThan(0.1);
      for (const i of [2, 3, 4]) expect(s.b[i]).toBeGreaterThan(0.2);
      expect(toyValLoss(s)).toBeGreaterThan(0.1);
    }
  });

  it('very sparse features: all five fit, about 72° apart, with a much lower loss', () => {
    for (const seed of seeds) {
      const s = finish(0.99, 0.9, seed);
      expect(representedCount(s.W)).toBe(5);
      const angles = [0, 1, 2, 3, 4].map((i) => (Math.atan2(s.W[1][i], s.W[0][i]) * 180) / Math.PI).sort((a, b) => a - b);
      const gaps = angles.map((a, i) => (angles[(i + 1) % 5] - a + 360) % 360);
      for (const g of gaps) {
        expect(g).toBeGreaterThan(55);
        expect(g).toBeLessThan(90);
      }
      expect(toyValLoss(s)).toBeLessThan(0.01);
      for (const v of s.b) expect(v).toBeLessThan(-0.1);
    }
  });

  it('moderate sparsity: usually four features, as two antipodal pairs on orthogonal axes', () => {
    let fours = 0;
    for (const seed of seeds) {
      const s = finish(0.7, 0.9, seed);
      const rep = representedCount(s.W);
      expect(rep).toBeGreaterThanOrEqual(3);
      expect(rep).toBeLessThanOrEqual(4);
      if (rep === 4) {
        fours += 1;
        const dirs = [0, 1, 2, 3, 4].filter((i) => columnNorm(s.W, i) >= REPRESENTED_NORM);
        // every represented feature has an exact opposite or an orthogonal partner among the others
        for (const i of dirs) {
          const cosines = dirs
            .filter((j) => j !== i)
            .map((j) => (s.W[0][i] * s.W[0][j] + s.W[1][i] * s.W[1][j]) / (columnNorm(s.W, i) * columnNorm(s.W, j)));
          expect(Math.min(...cosines)).toBeLessThan(-0.9);
        }
      }
    }
    expect(fours).toBeGreaterThanOrEqual(4);
  });

  it('fast-falling importance (α = 0.5): the unimportant fifth feature stays out', () => {
    for (const seed of seeds) {
      const s = finish(0.9, 0.5, seed);
      expect(representedCount(s.W)).toBe(4);
      expect(columnNorm(s.W, 4)).toBeLessThan(REPRESENTED_NORM / 2);
    }
  });

  it('the state before the first step has no represented feature beyond a random start', () => {
    const s = newToy({ sparsity: 0.9, decay: 0.9, seed: 1 });
    expect(representedCount(s.W)).toBeLessThanOrEqual(1);
    expect(s.t).toBe(0);
  });
});
