import { describe, expect, it } from 'vitest';
import { PRESETS, blockParams, modelParams } from './count';
import {
  D_FF,
  D_MODEL,
  DEFAULT_TOKENS,
  N_BLOCKS,
  VOCAB_SIZE,
  analyzeEdit,
  countStoredParameters,
  differences,
  forward,
  gelu,
  ghostStage,
  layerNorm,
  makeWeights,
  mean,
  norm,
  positionEncoding,
  readoutAt,
  softmaxRow,
  stageCount,
  stagesFor,
  std,
  streamStage,
  weights,
} from './model';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('building blocks', () => {
  it('layerNorm gives mean 0 and std 1 (up to ε), whatever the scale and offset', () => {
    const x = [3, -1, 4, 1, -5, 9, 2, 6];
    for (const scale of [1, 10, 0.01]) {
      const y = layerNorm(
        x.map((v) => v * scale + 7),
        Array(8).fill(1),
        Array(8).fill(0),
      );
      expect(mean(y)).toBeCloseTo(0, 9);
      expect(std(y)).toBeCloseTo(1, 1);
      expect(norm(y)).toBeCloseTo(Math.sqrt(8), 1);
    }
    // with a normal scale ε is negligible
    const y = layerNorm(x, Array(8).fill(1), Array(8).fill(0));
    expect(std(y)).toBeCloseTo(1, 4);
  });

  it('layerNorm applies the learnable γ and β after normalizing', () => {
    const y = layerNorm([1, 2, 3, 4], [2, 2, 2, 2], [1, 1, 1, 1], 0);
    expect(mean(y)).toBeCloseTo(1, 12);
    expect(std(y)).toBeCloseTo(2, 12);
  });

  it('softmaxRow gives weight exactly 0 to −∞ and a distribution on the rest', () => {
    const p = softmaxRow([1, 0, 2, -Infinity, -Infinity]);
    expect(p[3]).toBe(0);
    expect(p[4]).toBe(0);
    expect(sum(p)).toBeCloseTo(1, 12);
    // e¹ : e⁰ : e² = 2.718 : 1 : 7.389, sum 11.107
    expect(p[0]).toBeCloseTo(0.2447, 4);
    expect(p[1]).toBeCloseTo(0.09, 4);
    expect(p[2]).toBeCloseTo(0.6652, 4);
  });

  it('GELU is 0 at 0, close to x for large x and close to 0 for very negative x', () => {
    expect(gelu(0)).toBe(0);
    expect(gelu(5)).toBeCloseTo(5, 3);
    expect(Math.abs(gelu(-5))).toBeLessThan(1e-3);
    expect(gelu(1)).toBeCloseTo(0.8412, 3);
  });

  it('the position code has sin on the even and cos on the odd components', () => {
    expect(positionEncoding(0)).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
    expect(positionEncoding(1)[0]).toBeCloseTo(Math.sin(1), 12);
    expect(positionEncoding(1)[1]).toBeCloseTo(Math.cos(1), 12);
  });
});

describe('the seeded toy model', () => {
  it('is deterministic: same seed, same weights', () => {
    expect(makeWeights(1).E).toEqual(makeWeights(1).E);
    expect(makeWeights(1).E).not.toEqual(makeWeights(2).E);
    expect(weights.E).toEqual(makeWeights().E);
  });

  it('has the stages of the diagram: embed, six per block, final norm, output', () => {
    expect(stageCount(N_BLOCKS)).toBe(15);
    const kinds = stagesFor(2).map((s) => s.kind);
    expect(kinds).toEqual([
      'embed', 'ln1', 'attn', 'res1', 'ln2', 'mlp', 'res2', 'ln1', 'attn', 'res1', 'ln2', 'mlp', 'res2', 'lnf', 'out',
    ]);
    expect(stagesFor(1)).toHaveLength(9);
  });

  const trace = forward(DEFAULT_TOKENS);

  it('has no non-finite number anywhere', () => {
    for (const stage of trace.vectors) for (const v of stage) for (const x of v) expect(Number.isFinite(x)).toBe(true);
  });

  it('every LayerNorm output has mean 0, std 1 and norm √8', () => {
    trace.stages.forEach((s, i) => {
      if (s.kind !== 'ln1' && s.kind !== 'ln2' && s.kind !== 'lnf') return;
      for (const v of trace.vectors[i]) {
        expect(mean(v)).toBeCloseTo(0, 9);
        expect(std(v)).toBeCloseTo(1, 2);
        expect(norm(v)).toBeCloseTo(Math.sqrt(D_MODEL), 1);
      }
    });
  });

  it('the residual stream is a running sum: res1 = x + attn and res2 = res1 + mlp, for every token', () => {
    trace.stages.forEach((s, i) => {
      if (s.kind !== 'res1' && s.kind !== 'res2') return;
      const before = trace.vectors[streamStage(trace.stages, i - 1)];
      const added = trace.vectors[i - 1];
      expect(trace.stages[i - 1].kind).toBe(s.kind === 'res1' ? 'attn' : 'mlp');
      trace.vectors[i].forEach((v, t) => v.forEach((x, k) => expect(x).toBeCloseTo(before[t][k] + added[t][k], 12)));
    });
  });

  it('the LayerNorm reads a copy: the stream after the sum does not contain it', () => {
    // res1 − attn must be the embedding, not the normalized copy
    const embed = trace.vectors[0][1];
    const lnCopy = trace.vectors[1][1];
    const rebuilt = trace.vectors[3][1].map((x, k) => x - trace.vectors[2][1][k]);
    rebuilt.forEach((x, k) => expect(x).toBeCloseTo(embed[k], 12));
    expect(norm(embed)).not.toBeCloseTo(norm(lnCopy), 1);
  });

  it('the output is a probability distribution over the 7 words', () => {
    for (const p of trace.vectors[trace.stages.length - 1]) {
      expect(p).toHaveLength(VOCAB_SIZE);
      expect(sum(p)).toBeCloseTo(1, 12);
      expect(Math.min(...p)).toBeGreaterThan(0);
    }
  });
});

describe('attention and the causal mask', () => {
  it('masked: every attention row sums to 1 and the weights above the diagonal are exactly 0', () => {
    const trace = forward(DEFAULT_TOKENS, { masked: true });
    for (const block of trace.attention) {
      for (const head of block) {
        head.forEach((row, i) => {
          expect(sum(row)).toBeCloseTo(1, 12);
          row.forEach((w, j) => {
            if (j > i) expect(w).toBe(0);
            else expect(w).toBeGreaterThan(0);
          });
        });
      }
    }
  });

  it('the first token attends only to itself (weight 1)', () => {
    const trace = forward(DEFAULT_TOKENS, { masked: true });
    for (const block of trace.attention) for (const head of block) expect(head[0][0]).toBe(1);
  });

  it('unmasked: every weight is positive', () => {
    const trace = forward(DEFAULT_TOKENS, { masked: false });
    for (const block of trace.attention) for (const head of block) for (const row of head) for (const w of row) expect(w).toBeGreaterThan(0);
  });

  it('with the mask, editing a later token leaves every earlier vector bit-identical at every stage', () => {
    const diffs = differences([0, 1, 3, 0, 6], true); // milk → water
    expect(diffs.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(diffs[4]).toBeGreaterThan(0.1);
  });

  it('with the mask, editing an earlier token changes it and every later one', () => {
    const diffs = differences([0, 2, 3, 0, 5], true); // cat → dog
    expect(diffs[0]).toBe(0);
    for (const d of diffs.slice(1)) expect(d).toBeGreaterThan(0.1);
  });

  it('without the mask the same edit changes every token', () => {
    const diffs = differences([0, 1, 3, 0, 6], false);
    for (const d of diffs) expect(d).toBeGreaterThan(0.1);
  });

  it('with the mask a prefix of the sentence gives the same vectors as the full sentence (the property behind parallel training)', () => {
    const full = forward(DEFAULT_TOKENS, { masked: true });
    const prefix = forward(DEFAULT_TOKENS.slice(0, 3), { masked: true });
    prefix.vectors.forEach((stage, s) => stage.forEach((v, t) => expect(v).toEqual(full.vectors[s][t])));
  });

  it('analyzeEdit names the three situations', () => {
    expect(analyzeEdit(DEFAULT_TOKENS, true).status).toBe('original');
    expect(analyzeEdit([0, 1, 3, 0, 6], true)).toMatchObject({ status: 'causal', firstEdit: 4, identical: 4, changed: 1 });
    expect(analyzeEdit([0, 2, 3, 0, 5], true)).toMatchObject({ status: 'causal', firstEdit: 1, identical: 1, changed: 4 });
    expect(analyzeEdit([0, 1, 3, 0, 6], false)).toMatchObject({ status: 'leak', identical: 0, changed: 5 });
    // editing the first token: nothing before it, everything after it changes
    expect(analyzeEdit([2, 1, 3, 0, 5], true)).toMatchObject({ status: 'causal', firstEdit: 0, identical: 0, changed: 5 });
  });

  it('two edits count from the first one', () => {
    expect(analyzeEdit([0, 1, 4, 0, 6], true)).toMatchObject({ status: 'causal', firstEdit: 2, identical: 2, changed: 3 });
  });
});

describe('measures', () => {
  const trace = forward(DEFAULT_TOKENS);

  it('the sublayer stages report how long their output is compared with the stream', () => {
    const attn = readoutAt(trace, 2, 1);
    expect(attn.added).toBeCloseTo(norm(trace.vectors[2][1]) / norm(trace.vectors[0][1]), 12);
    expect(readoutAt(trace, 1, 1).added).toBeNull();
    expect(readoutAt(trace, 14, 1).norm).toBeNull();
  });

  it('streamStage finds the last point where the full stream is available', () => {
    const { stages } = trace;
    expect(streamStage(stages, 0)).toBe(0);
    expect(streamStage(stages, 2)).toBe(0);
    expect(streamStage(stages, 3)).toBe(3);
    expect(streamStage(stages, 5)).toBe(3);
    expect(streamStage(stages, 8)).toBe(6);
    expect(streamStage(stages, 14)).toBe(12);
  });

  it('the outline behind the bars is the stream before the stage', () => {
    const { stages } = trace;
    expect(ghostStage(stages, 0)).toBeNull();
    expect(ghostStage(stages, 1)).toBe(0); // LayerNorm 1 reads x⁽⁰⁾
    expect(ghostStage(stages, 2)).toBeNull();
    expect(ghostStage(stages, 3)).toBe(0); // the sum after the attention started from x⁽⁰⁾
    expect(ghostStage(stages, 6)).toBe(3);
    expect(ghostStage(stages, 13)).toBe(12);
    expect(ghostStage(stages, 14)).toBeNull();
  });
});

describe('the parameter formulas match the weights that are really stored', () => {
  const stored = countStoredParameters(weights);

  it('one block: 12d² + 13d', () => {
    expect(stored.blocks / N_BLOCKS).toBe(blockParams(D_MODEL, true).total);
    expect(blockParams(D_MODEL, true).total).toBe(12 * D_MODEL ** 2 + 13 * D_MODEL);
  });

  it('the toy preset equals the stored numbers (embedding + blocks + final norm)', () => {
    const toy = modelParams(PRESETS.toy);
    expect(toy.embedding).toBe(stored.embedding);
    expect(toy.blocks).toBe(stored.blocks);
    expect(toy.finalNorm).toBe(stored.finalNorm);
    expect(toy.total).toBe(stored.embedding + stored.blocks + stored.finalNorm);
  });

  it('the feed-forward width is 4d', () => {
    expect(D_FF).toBe(4 * D_MODEL);
  });
});
