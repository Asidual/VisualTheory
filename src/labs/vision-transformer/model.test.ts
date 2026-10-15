import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GRID,
  N_PATCH,
  N_TOKENS,
  TINY_SHAPE,
  argmax,
  attentionEntries,
  clsAttention,
  cnnParameters,
  countParameters,
  entropyBits,
  forward,
  formatInt,
  gridDistance,
  meanSimilarity,
  parseModel,
  patchCount,
  patchify,
  positionSimilarity,
  shuffleImage,
  softmax,
  tokenCount,
} from './model';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data');
const read = (lab: string, name: string): unknown => JSON.parse(readFileSync(join(dir, lab, `${name}.json`), 'utf8'));
const model = parseModel(read('vision-transformer', 'weights'))!;
const samples = (read('vision-transformer', 'samples') as { samples: { id: string; pixels: number[] }[] }).samples;
const image = (id: string): number[] => samples.find((s) => s.id === id)!.pixels.map((v) => v / 255);

describe('formatInt', () => {
  it('groups thousands with a comma in English and a non-breaking space in Italian, as the theory does', () => {
    expect(formatInt(2500, 'en')).toBe('2,500');
    expect(formatInt(19658, 'en')).toBe('19,658');
    expect(formatInt(2500, 'it')).toBe('2\u00a0500');
    expect(formatInt(19658, 'it')).toBe('19\u00a0658');
    expect(formatInt(289, 'it')).toBe('289');
    expect(formatInt(25, 'en')).toBe('25');
  });
});

describe('patches and token counts', () => {
  it('counts 196 patches and 197 tokens for a 224 x 224 image with 16 x 16 patches (ViT-B/16)', () => {
    expect(patchCount(224, 16)).toBe(196);
    expect(tokenCount(224, 16)).toBe(197);
    expect(tokenCount(224, 16, false)).toBe(196);
    expect(attentionEntries(197)).toBe(38809);
  });

  it('halving the patch side multiplies the attention entries by about 16 and the tokens by about 4', () => {
    expect(tokenCount(224, 8)).toBe(785);
    expect(attentionEntries(785)).toBe(616225);
    expect(attentionEntries(785) / attentionEntries(197)).toBeCloseTo(15.88, 2);
    expect(785 / 197).toBeCloseTo(3.98, 2);
  });

  it('the lab sizes: P = 4, 7, 14 give 50, 17 and 5 tokens and 2500, 289 and 25 attention entries', () => {
    expect([4, 7, 14].map((p) => tokenCount(28, p))).toEqual([50, 17, 5]);
    expect([50, 17, 5].map(attentionEntries)).toEqual([2500, 289, 25]);
  });

  it('rejects a patch side that does not divide the image', () => {
    expect(() => patchCount(28, 8)).toThrow(RangeError);
    expect(() => tokenCount(28, 0)).toThrow(RangeError);
    expect(() => patchify(new Array(784).fill(0), 5)).toThrow(RangeError);
  });

  it('cuts patches in row-major order, pixels of each patch in row-major order', () => {
    const grid = Array.from({ length: 16 }, (_, i) => i); // 4 x 4 image 0..15
    const patches = patchify(grid, 2, 4).map((p) => Array.from(p));
    expect(patches).toEqual([
      [0, 1, 4, 5],
      [2, 3, 6, 7],
      [8, 9, 12, 13],
      [10, 11, 14, 15],
    ]);
  });

  it('patchify then shuffleImage with the identity gives back the image; with a permutation it moves whole patches', () => {
    const img = Array.from({ length: 784 }, (_, i) => (i % 17) / 17);
    const identity = Array.from({ length: N_PATCH }, (_, i) => i);
    expect(Array.from(shuffleImage(img, identity))).toEqual(img);
    const perm = Array.from({ length: N_PATCH }, (_, i) => (i + 1) % N_PATCH);
    const moved = patchify(shuffleImage(img, perm), 7);
    const original = patchify(img, 7);
    moved.forEach((patch, k) => expect(Array.from(patch)).toEqual(Array.from(original[perm[k]])));
  });
});

describe('parameter counts', () => {
  it('the lab model has 19,658 parameters, matching the numbers stored in the weights file', () => {
    const counts = countParameters(TINY_SHAPE);
    expect(counts.total).toBe(19658);
    expect(counts).toMatchObject({ patchEmbedding: 1600, cls: 32, positions: 544, attentionPerBlock: 4224, mlpPerBlock: 4192, layerNormPerBlock: 128, blockTotal: 8544, blocks: 17088, finalLayerNorm: 64, head: 330 });
    // Count the numbers actually stored in the file.
    const w = read('vision-transformer', 'weights') as Record<string, unknown>;
    const count = (v: unknown): number => (Array.isArray(v) ? v.reduce((s: number, x: unknown) => s + count(x), 0) : typeof v === 'number' ? 1 : v && typeof v === 'object' ? Object.values(v).reduce((s: number, x: unknown) => s + count(x), 0) : 0);
    const stored = count({ embed: w.embed, cls: w.cls, pos: w.pos, layers: w.layers, lnf: w.lnf, head: w.head });
    expect(stored).toBe(19658);
  });

  it('with an MLP of width 4d the block has 12 d² + 13 d parameters (lesson 7.4)', () => {
    const d = 768;
    const shape = { ...TINY_SHAPE, dModel: d, heads: 12, mlpHidden: 4 * d };
    expect(countParameters(shape).blockTotal).toBe(12 * d * d + 13 * d);
    expect(12 * d * d + 13 * d).toBe(7087872);
  });

  it('the patch embedding of ViT-B/16 (d = 768, C = 3) has 590,592 parameters, and 148,224 with 8 x 8 patches', () => {
    const b16 = { dModel: 768, heads: 12, layers: 12, mlpHidden: 3072, patch: 16, image: 224, channels: 3, classes: 1000 };
    expect(countParameters(b16).patchEmbedding).toBe(16 * 16 * 3 * 768 + 768);
    expect(countParameters(b16).patchEmbedding).toBe(590592);
    expect(countParameters({ ...b16, patch: 8 }).patchEmbedding).toBe(148224);
    // 12 blocks + embeddings, positions and head with 1000 classes: about 86.6 million (the paper's Table 1 says 86M)
    expect(countParameters(b16).total).toBe(86567656);
  });

  it('the CNN of lesson 4.4 has 5,994 parameters, as many as in its weights file', () => {
    expect(cnnParameters()).toBe(5994);
    const w = read('mnist-live', 'weights') as { conv1: { w: number[][]; b: number[] }; conv2: { w: number[][]; b: number[] }; dense: { w: number[][]; b: number[] } };
    const n = [w.conv1, w.conv2, w.dense].reduce((s, l) => s + l.w.flat().length + l.b.length, 0);
    expect(n).toBe(5994);
  });
});

describe('the model', () => {
  it('parses and rejects broken weights', () => {
    expect(model.dModel).toBe(32);
    expect(model.heads).toBe(2);
    expect(model.blocks).toHaveLength(2);
    expect(parseModel(null)).toBeNull();
    expect(parseModel({ architecture: {} })).toBeNull();
    const broken = JSON.parse(JSON.stringify(read('vision-transformer', 'weights')));
    broken.layers[0].wq.pop();
    expect(parseModel(broken)).toBeNull();
  });

  it('attention rows are probability distributions (also for [CLS])', () => {
    const result = forward(model, image('d3'));
    for (const layer of result.attention) {
      for (const a of layer) {
        for (let i = 0; i < N_TOKENS; i++) {
          let sum = 0;
          for (let j = 0; j < N_TOKENS; j++) {
            expect(a[i * N_TOKENS + j]).toBeGreaterThanOrEqual(0);
            sum += a[i * N_TOKENS + j];
          }
          expect(sum).toBeCloseTo(1, 12);
        }
      }
    }
    expect(Array.from(result.probabilities).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
  });

  it('moving the whole token (patch AND its position) leaves the answer unchanged: the encoder has no notion of order', () => {
    const perm = [13, 8, 1, 11, 7, 15, 3, 9, 6, 12, 2, 5, 0, 4, 10, 14];
    for (const id of ['d3', 'd7', 'a1']) {
      const plain = forward(model, image(id));
      const moved = forward(model, image(id), { perm, positionsFollow: true });
      plain.logits.forEach((z, k) => expect(moved.logits[k]).toBeCloseTo(z, 9));
    }
  });

  it('shuffling the patches while the positions stay in place changes the logits', () => {
    const perm = [13, 8, 1, 11, 7, 15, 3, 9, 6, 12, 2, 5, 0, 4, 10, 14];
    const plain = forward(model, image('d7'));
    const shuffled = forward(model, image('d7'), { perm });
    expect(Math.max(...plain.logits.map((z, k) => Math.abs(z - shuffled.logits[k])))).toBeGreaterThan(1);
  });

  it('the forward pass on a shuffled image equals the forward pass with the permutation applied to the tokens', () => {
    const perm = [13, 8, 1, 11, 7, 15, 3, 9, 6, 12, 2, 5, 0, 4, 10, 14];
    const direct = forward(model, shuffleImage(image('d4'), perm));
    const viaPerm = forward(model, image('d4'), { perm });
    direct.logits.forEach((z, k) => expect(viaPerm.logits[k]).toBeCloseTo(z, 9));
  });

  it('is deterministic: the same image gives the same numbers', () => {
    const a = forward(model, image('d5'));
    const b = forward(model, image('d5'));
    expect(Array.from(a.logits)).toEqual(Array.from(b.logits));
  });
});

describe('position similarity', () => {
  const sim = positionSimilarity(model);

  it('is a symmetric 16 x 16 matrix of cosines with ones on the diagonal', () => {
    expect(sim).toHaveLength(N_PATCH);
    for (let i = 0; i < N_PATCH; i++) {
      expect(sim[i][i]).toBeCloseTo(1, 12);
      for (let j = 0; j < N_PATCH; j++) {
        expect(sim[i][j]).toBeCloseTo(sim[j][i], 12);
        expect(Math.abs(sim[i][j])).toBeLessThanOrEqual(1 + 1e-12);
      }
    }
  });

  it('grid distance is the Manhattan distance on the 4 x 4 grid', () => {
    expect(gridDistance(0, 1)).toBe(1);
    expect(gridDistance(0, 4)).toBe(1);
    expect(gridDistance(0, 15)).toBe(2 * (GRID - 1));
    expect(gridDistance(5, 10)).toBe(2);
  });

  it('neighboring patches resemble each other more than far ones (the exported statistics)', () => {
    const near = meanSimilarity(sim, (d) => d === 1);
    const far = meanSimilarity(sim, (d) => d >= 4);
    expect(near).toBeGreaterThan(0.1);
    expect(far).toBeLessThan(0);
    expect(near - far).toBeGreaterThan(0.15);
  });
});

describe('small helpers', () => {
  it('softmax sums to 1 and is stable for large inputs', () => {
    const p = softmax([1000, 1001, 999]);
    expect(Array.from(p).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    expect(argmax(p)).toBe(1);
  });
  it('entropy of a one-hot vector is 0 and of a uniform vector over 16 patches is 4 bits', () => {
    expect(entropyBits([0, 1, 0])).toBe(0);
    expect(entropyBits(new Array(16).fill(1 / 16))).toBeCloseTo(4, 12);
  });
  it('clsAttention returns the 16 patch weights of the [CLS] row', () => {
    const result = forward(model, image('d9'));
    const row = clsAttention(result, 1, 0);
    expect(row).toHaveLength(16);
    expect(row[0]).toBe(result.attention[1][0][1]);
  });
});
