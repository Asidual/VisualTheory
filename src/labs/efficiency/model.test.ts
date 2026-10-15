import { describe, expect, it } from 'vitest';
import { frobenius, matmul, subtract, svd, symmetricEigen, transpose, truncatedApprox, zeros, type Matrix } from './linalg';
import {
  GIB,
  KV_PRESETS,
  cellState,
  cumulativeRows,
  dHeadOf,
  kvCacheBytes,
  kvHeadsOf,
  memoryOf,
  memoryRegime,
  nativeAttention,
  rowsAtStep,
} from './kv';
import { MAX_RANK, errorFromSigma, loraAt, loraParams, loraProblem, makeTarget } from './lora';
import { ALPHA, EXPERTS, MIXTRAL, TOKEN_LIST, balanceStats, balancedBias, capacityOf, dispatch, makeTokens, mixtralParams, route, simulate, softmax } from './moe';
import { OUTLIERS, WEIGHT_COUNT, absmaxQuantize, dequantize, makeWeights, qmaxOf, quantize, quantStats } from './quant';
import { gaussian, mulberry32 } from './rng';

describe('seeded randomness', () => {
  it('repeats the same numbers for the same seed', () => {
    const a = mulberry32(3);
    const b = mulberry32(3);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(gaussian(mulberry32(1))).toBe(gaussian(mulberry32(1)));
  });
  it('builds the same data every time', () => {
    expect(makeTarget()).toEqual(makeTarget());
    expect(makeWeights(true)).toEqual(makeWeights(true));
    expect(makeTokens()).toEqual(makeTokens());
  });
});

describe('linear algebra', () => {
  const m: Matrix = [
    [3, 1, 0],
    [1, 2, 1],
    [0, 1, 4],
    [2, 0, 1],
  ];
  it('diagonalizes a symmetric matrix: A v = λ v with unit eigenvectors, values in decreasing order', () => {
    const a = matmul(transpose(m), m);
    const { values, vectors } = symmetricEigen(a);
    expect([...values].sort((x, y) => y - x)).toEqual(values);
    vectors.forEach((v, k) => {
      expect(Math.hypot(...v)).toBeCloseTo(1, 10);
      const av = a.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
      av.forEach((x, i) => expect(x).toBeCloseTo(values[k] * v[i], 8));
    });
  });
  it('the sum of the squared singular values is the squared Frobenius norm', () => {
    const { sigma } = svd(m);
    expect(sigma.reduce((s, x) => s + x * x, 0)).toBeCloseTo(frobenius(m) ** 2, 8);
  });
  it('the full-rank truncation gives the matrix back', () => {
    const d = svd(m);
    const back = truncatedApprox(m, d, 3);
    expect(frobenius(subtract(m, back))).toBeLessThan(1e-9);
  });
  it('rank 0 gives the zero matrix', () => {
    expect(truncatedApprox(m, svd(m), 0)).toEqual(zeros(4, 3));
  });
});

describe('LoRA', () => {
  const problem = loraProblem();
  it('has four large singular values and a small noise floor', () => {
    const s = problem.decomposition.sigma;
    expect(s[0]).toBeGreaterThan(9.9);
    expect(s[3]).toBeGreaterThan(2);
    expect(s[4]).toBeLessThan(0.35);
  });
  it('Eckart-Young: the error of the rank-r truncation equals sqrt(sum of the discarded sigma²) / ||ΔW||', () => {
    for (const r of [0, 1, 2, 4, 8, 16]) {
      expect(loraAt(r).relativeError).toBeCloseTo(errorFromSigma(problem.decomposition.sigma, r), 8);
    }
  });
  it('and it beats a random rank-r matrix built from the same target', () => {
    // Any other rank-4 candidate (here: the truncation of a perturbed matrix) does at least as badly.
    const best = loraAt(4).relativeError;
    const perturbed = problem.target.map((row, i) => row.map((v, j) => v + 0.5 * Math.sin(3 * i + 5 * j)));
    const other = truncatedApprox(perturbed, svd(perturbed), 4);
    expect(frobenius(subtract(problem.target, other)) / problem.norm).toBeGreaterThan(best);
  });
  it('the error never increases with the rank', () => {
    let previous = Infinity;
    for (let r = 0; r <= MAX_RANK; r++) {
      const e = loraAt(r).relativeError;
      expect(e).toBeLessThanOrEqual(previous + 1e-12);
      previous = e;
    }
  });
  it('counts the parameters: d·k for the full update, r(d + k) for B and A', () => {
    expect(loraParams(4096, 4096, 8)).toEqual({ full: 16777216, lora: 65536, fraction: 65536 / 16777216 });
    expect(loraParams(64, 64, 4).fraction).toBe(0.125);
  });
});

describe('KV cache', () => {
  const llama7 = KV_PRESETS['llama2-7b'];
  const llama70 = KV_PRESETS['llama2-70b'];
  const shape = (p: typeof llama7, tokens: number, batch = 1, bytes = 2) => ({
    layers: p.layers,
    kvHeads: p.kvHeads,
    dHead: dHeadOf(p),
    tokens,
    batch,
    bytesPerValue: bytes,
  });
  it('Llama 2 configs: d_head is 128 for both', () => {
    expect(dHeadOf(llama7)).toBe(128);
    expect(dHeadOf(llama70)).toBe(128);
    expect(nativeAttention(llama7)).toBe('mha');
    expect(nativeAttention(llama70)).toBe('gqa');
  });
  it('7B at 4096 tokens in 16 bits is 2 GiB; 70B with GQA is 1.25 GiB', () => {
    expect(kvCacheBytes(shape(llama7, 4096))).toBe(2 * GIB);
    expect(kvCacheBytes(shape(llama70, 4096))).toBe(1.25 * GIB);
  });
  it('is linear in tokens, batch and bytes per value, and counts K and V (factor 2)', () => {
    const base = kvCacheBytes(shape(llama7, 1000));
    expect(kvCacheBytes(shape(llama7, 2000))).toBe(2 * base);
    expect(kvCacheBytes(shape(llama7, 1000, 4))).toBe(4 * base);
    expect(kvCacheBytes(shape(llama7, 1000, 1, 1))).toBe(base / 2);
    expect(base).toBe(32 * 32 * 128 * 1000 * 2 * 2);
  });
  it('GQA divides the cache by the number of query heads per group', () => {
    const mha = memoryOf({ preset: 'llama2-70b', attention: 'mha', contextExp: 12, batchExp: 0, bits: 16 });
    const gqa = memoryOf({ preset: 'llama2-70b', attention: 'gqa', contextExp: 12, batchExp: 0, bits: 16 });
    const mqa = memoryOf({ preset: 'llama2-70b', attention: 'mqa', contextExp: 12, batchExp: 0, bits: 16 });
    expect(mha.cacheGiB / gqa.cacheGiB).toBe(8);
    expect(mha.cacheGiB / mqa.cacheGiB).toBe(64);
    expect(kvHeadsOf(llama70, 'gqa')).toBe(8);
  });
  it('classifies the cache against the nominal weights', () => {
    expect(memoryRegime(0.1)).toBe('small');
    expect(memoryRegime(0.25)).toBe('large');
    expect(memoryRegime(1)).toBe('dominant');
  });
  it('rows computed: t(t + 1)/2 without a cache, t with it', () => {
    expect(cumulativeRows(8, false)).toBe(36);
    expect(cumulativeRows(8, true)).toBe(8);
    expect(cumulativeRows(0, false)).toBe(0);
    let total = 0;
    for (let t = 1; t <= 8; t++) total += rowsAtStep(t, false);
    expect(total).toBe(36);
  });
  it('grid cells: all rows up to t are computed without cache; only the newest one with it', () => {
    expect(cellState(2, 4, false)).toBe('computed');
    expect(cellState(2, 4, true)).toBe('cached');
    expect(cellState(4, 4, true)).toBe('computed');
    expect(cellState(5, 4, true)).toBe('future');
  });
});

describe('quantization', () => {
  it('uses the symmetric integer range -(2^(b-1) - 1)…2^(b-1) - 1', () => {
    expect(qmaxOf(8)).toBe(127);
    expect(qmaxOf(4)).toBe(7);
    const q = absmaxQuantize([-3, 0.4, 3, 1], 4);
    expect(Math.min(...q.ints)).toBe(-7);
    expect(Math.max(...q.ints)).toBe(7);
  });
  it('takes the scale from the maximum absolute value, not from the mean', () => {
    expect(absmaxQuantize([0.31, -1.2, 0.07, 0.9], 8).scale).toBeCloseTo(1.2 / 127, 12);
  });
  it('quantizes the hand example: [0.31, -1.2, 0.07, 0.9] in int8', () => {
    const q = absmaxQuantize([0.31, -1.2, 0.07, 0.9], 8);
    expect(q.ints).toEqual([33, -127, 7, 95]);
    const back = dequantize(q.ints, q.scale);
    expect(back[0]).toBeCloseTo(0.3118, 3);
    expect(back[2]).toBeCloseTo(0.0661, 3);
  });
  it('the error of each weight is at most half a step', () => {
    const w = makeWeights(false);
    for (const g of [null, 8, 64]) {
      const r = quantize(w, 8, g);
      w.forEach((x, i) => expect(Math.abs(x - r.dequantized[i])).toBeLessThanOrEqual(r.scales[r.groupOf[i]] / 2 + 1e-12));
    }
  });
  it('handles an all-zero block without dividing by zero', () => {
    const q = absmaxQuantize([0, 0, 0], 8);
    expect(q.ints).toEqual([0, 0, 0]);
    expect(Number.isFinite(q.scale)).toBe(true);
  });
  it('one scale per group; the last group may be shorter', () => {
    expect(quantize(makeWeights(true), 8, 32).scales).toHaveLength(8);
    expect(quantize([1, 2, 3, 4, 5], 8, 2).scales).toHaveLength(3);
  });
  it('the outliers are 3 weights far beyond the others', () => {
    const w = makeWeights(true);
    expect(w).toHaveLength(WEIGHT_COUNT);
    for (const o of OUTLIERS) expect(w[o.index]).toBe(o.value);
    expect(makeWeights(false).filter((x) => Math.abs(x) > 0.1)).toHaveLength(0);
  });
  it('groups cut the error on the ordinary weights when there are outliers', () => {
    const w = makeWeights(true);
    for (const bits of [8, 4]) {
      const tensor = quantStats(w, quantize(w, bits, null));
      const group = quantStats(w, quantize(w, bits, 8));
      expect(group.bulkRelativeRmse).toBeLessThan(tensor.bulkRelativeRmse);
      expect(group.mse).toBeLessThan(tensor.mse);
    }
  });
});

describe('mixture of experts', () => {
  const sums = (xs: number[][]) => xs.map((x) => x.reduce((a, b) => a + b, 0));
  it('the router probabilities sum to 1 and the chosen experts are the most probable ones', () => {
    const r = route(TOKEN_LIST, new Array<number>(EXPERTS).fill(0), 2);
    sums(r.probs).forEach((s) => expect(s).toBeCloseTo(1, 12));
    r.chosen.forEach((c, t) => {
      expect(new Set(c).size).toBe(2);
      expect(r.probs[t][c[0]]).toBeGreaterThanOrEqual(r.probs[t][c[1]]);
      for (let e = 0; e < EXPERTS; e++) if (!c.includes(e)) expect(r.probs[t][e]).toBeLessThanOrEqual(r.probs[t][c[1]]);
    });
  });
  it('softmax is shift-invariant', () => {
    expect(softmax([1, 2, 3])[0]).toBeCloseTo(softmax([101, 102, 103])[0], 12);
  });
  it('48 tokens fall inside the drawn area', () => {
    expect(TOKEN_LIST).toHaveLength(48);
    for (const [x, y] of TOKEN_LIST) {
      expect(Math.abs(x)).toBeLessThan(3);
      expect(Math.abs(y)).toBeLessThan(2.6);
    }
  });
  it('capacity = ceil(factor · k · tokens / experts)', () => {
    expect(capacityOf(1, 1, 48, 4)).toBe(12);
    expect(capacityOf(1.25, 1, 48, 4)).toBe(15);
    expect(capacityOf(1.5, 2, 48, 4)).toBe(36);
    expect(capacityOf(0.5, 2, 48, 4)).toBe(12);
  });
  it('dispatch: loads add up to tokens·k, nothing above capacity is processed, drops = load beyond capacity', () => {
    const r = route(TOKEN_LIST, new Array<number>(EXPERTS).fill(0), 2);
    const d = dispatch(r.chosen, EXPERTS, 24);
    expect(d.load.reduce((a, b) => a + b, 0)).toBe(96);
    d.processed.forEach((p, e) => expect(p).toBe(Math.min(24, d.load[e])));
    expect(d.dropped).toBe(d.load.reduce((s, l) => s + Math.max(0, l - 24), 0));
    expect(d.kept.flat().filter(Boolean)).toHaveLength(96 - d.dropped);
  });
  it('first choices are served before second choices', () => {
    // Two tokens, both choose expert 0 first and expert 1 second; the capacity is 1.
    const d = dispatch([[0, 1], [1, 0]], 2, 1);
    expect(d.kept).toEqual([[true, false], [true, false]]);
  });
  it('f and P are distributions; a uniform router gives E·Σ f·P = 1', () => {
    const r = route(TOKEN_LIST, new Array<number>(EXPERTS).fill(0), 2);
    const s = balanceStats(r, EXPERTS);
    expect(s.f.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(s.P.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(s.loss).toBeCloseTo(ALPHA * s.scaled, 14);
    const uniform = { probs: [[0.25, 0.25, 0.25, 0.25], [0.25, 0.25, 0.25, 0.25]], chosen: [[0], [1]] };
    // f = (1/2, 1/2, 0, 0) and P = (1/4, 1/4, 1/4, 1/4): E · Σ f_i P_i = 4 · (1/8 + 1/8) = 1.
    expect(balanceStats(uniform, 4).scaled).toBeCloseTo(1, 12);
    // A router that is sure about expert 0 for every token: f = P = (1, 0, 0, 0), E · Σ f_i P_i = E.
    const sure = { probs: [[1, 0, 0, 0], [1, 0, 0, 0]], chosen: [[0], [0]] };
    expect(balanceStats(sure, 4).scaled).toBeCloseTo(4, 12);
  });
  it('balancing the router bias lowers the Switch loss and evens out the load', () => {
    const before = simulate({ topK: 1, capacity: 1, balance: false });
    const after = simulate({ topK: 1, capacity: 1, balance: true });
    expect(after.stats.scaled).toBeLessThan(before.stats.scaled);
    expect(after.peakRatio).toBeLessThan(before.peakRatio);
    expect(after.dispatched.dropped).toBeLessThan(before.dispatched.dropped);
    expect(balancedBias(TOKEN_LIST, 1, 0)).toEqual([0, 0, 0, 0]);
  });
  it('the loss gradient points the right way: the biggest expert gets a negative bias', () => {
    const bias = balancedBias(TOKEN_LIST, 1);
    const load = simulate({ topK: 1, capacity: 1, balance: false }).dispatched.load;
    expect(bias[load.indexOf(Math.max(...load))]).toBeLessThan(0);
  });
  it('Mixtral 8x7B counted from its architecture table agrees with the paper: 47B total, 13B active', () => {
    const p = mixtralParams();
    expect(MIXTRAL.experts).toBe(8);
    expect(MIXTRAL.topK).toBe(2);
    expect(p.perExpertPerLayer).toBe(3 * 4096 * 14336);
    expect(p.total / 1e9).toBeCloseTo(46.7, 1);
    expect(p.active / 1e9).toBeCloseTo(12.9, 1);
    expect(Math.round(p.total / 1e9)).toBe(47);
    expect(Math.round(p.active / 1e9)).toBe(13);
  });
});
