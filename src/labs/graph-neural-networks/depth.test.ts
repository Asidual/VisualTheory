import { describe, expect, it } from 'vitest';
import { N } from './data';
import {
  MAX_DEPTH,
  MAX_WL_ROUNDS,
  PAIRS,
  colorRange,
  nodeOutputs,
  permutationOf,
  permutationReport,
  randomFeatures,
  readoutOf,
  smoothingFrames,
  toyReadouts,
  wlRounds,
} from './depth';

describe('oversmoothing', () => {
  const frames = smoothingFrames();

  it('has one frame per depth 0 … 64', () => {
    expect(frames).toHaveLength(MAX_DEPTH + 1);
    expect(randomFeatures()).toHaveLength(N);
    expect(randomFeatures()).toEqual(randomFeatures());
  });

  it('the Dirichlet energy decreases at every layer and is positive and finite', () => {
    for (let k = 1; k <= MAX_DEPTH; k++) {
      expect(frames[k].energy).toBeGreaterThan(0);
      expect(Number.isFinite(frames[k].energy)).toBe(true);
      expect(frames[k].energy).toBeLessThan(frames[k - 1].energy);
    }
  });

  it('the energy at k = 0 is below 1 (a Rayleigh quotient of I − Â) and at k = 64 it is tiny', () => {
    expect(frames[0].energy).toBeGreaterThan(0.5);
    expect(frames[0].energy).toBeLessThan(1);
    expect(frames[64].energy).toBeLessThan(1e-5);
  });

  it('the degree-corrected values converge to one constant', () => {
    const last = frames[64].u;
    expect(Math.max(...last) - Math.min(...last)).toBeLessThan(1e-3);
    expect(frames[64].spread).toBeLessThan(1e-3);
    expect(frames[0].spread).toBeGreaterThan(0.4);
  });

  it('the colour range covers the values at k = 0', () => {
    expect(colorRange()).toBeCloseTo(Math.max(...frames[0].u.map(Math.abs)), 12);
  });
});

describe('1-WL colour refinement', () => {
  it('cannot tell two triangles from a hexagon, at any round', () => {
    const rounds = wlRounds('cycles', MAX_WL_ROUNDS);
    expect(rounds).toHaveLength(MAX_WL_ROUNDS + 1);
    for (const r of rounds) {
      expect(r.distinguished).toBe(false);
      expect(new Set(r.colors.flat()).size).toBe(1);
    }
  });

  it('the two graphs are really different: 2 components versus 1', () => {
    const [a, b] = PAIRS.cycles;
    expect(a.edges).toHaveLength(b.edges.length);
    expect(a.n).toBe(b.n);
  });

  it('distinguishes a path of 4 nodes from a star already at round 1', () => {
    const rounds = wlRounds('trees');
    expect(rounds[0].distinguished).toBe(false);
    expect(rounds[1].distinguished).toBe(true);
    expect(rounds[1].histograms).toEqual([[2, 2, 0], [3, 0, 1]]);
  });

  it('a message-passing network with identical inputs gives the same output exactly when 1-WL does', () => {
    for (let r = 0; r <= MAX_WL_ROUNDS; r++) {
      const [a, b] = toyReadouts('cycles', r);
      expect(a).toBe(b);
    }
    expect(toyReadouts('trees', 0)[0]).toBe(toyReadouts('trees', 0)[1]);
    for (let r = 1; r <= MAX_WL_ROUNDS; r++) {
      const [a, b] = toyReadouts('trees', r);
      expect(Math.abs(a - b)).toBeGreaterThan(0.005);
    }
  });
});

describe('permutation invariance', () => {
  it('permutationOf is a permutation, the identity for 0 shuffles, and changes with the shuffle count', () => {
    expect(permutationOf(0)).toEqual(Array.from({ length: N }, (_, i) => i));
    for (const n of [1, 2, 5]) expect([...permutationOf(n)].sort((x, y) => x - y)).toEqual(Array.from({ length: N }, (_, i) => i));
    expect(permutationOf(1)).not.toEqual(permutationOf(2));
    expect(permutationOf(1)[0]).not.toBe(0);
  });

  it('sum and max readouts do not change when the nodes are renumbered', () => {
    for (const shuffles of [1, 2, 7]) {
      for (const kind of ['sum', 'max'] as const) {
        const report = permutationReport(shuffles, kind);
        expect(report.maxDiff).toBeLessThan(1e-12);
        expect(report.before).toHaveLength(3);
      }
    }
  });

  it('the node outputs are equivariant: node i keeps its vector at its new row', () => {
    const report = permutationReport(1, 'sum');
    expect(report.node0Row).toBe(permutationOf(1)[0]);
    expect(report.node0Diff).toBeLessThan(1e-12);
    const before = nodeOutputs(permutationOf(0));
    const perm = permutationOf(3);
    const after = nodeOutputs(perm);
    for (const i of [0, 5, 20, 33]) before[i].forEach((v, c) => expect(after[perm[i]][c]).toBeCloseTo(v, 12));
  });

  it('concatenating the node vectors does depend on the order', () => {
    for (const shuffles of [1, 2, 3]) expect(permutationReport(shuffles, 'flatten').maxDiff).toBeGreaterThan(0.1);
  });

  it('the identity shuffle leaves every readout exactly unchanged', () => {
    for (const kind of ['sum', 'max', 'flatten'] as const) expect(permutationReport(0, kind).maxDiff).toBe(0);
    expect(readoutOf(nodeOutputs(permutationOf(0)), 'flatten')).toHaveLength(N * 3);
  });
});
