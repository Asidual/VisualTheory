import { describe, expect, it } from 'vitest';
import { BASES, D_CHOICES, PRESETS, blockParams, matchingPreset, modelParams, share } from './count';

describe('parameters of one block (feed-forward width 4d)', () => {
  it('attention 4d² + 4d, MLP 8d² + 5d, two LayerNorms 4d', () => {
    const d = 16;
    const b = blockParams(d, true);
    expect(b.attention).toBe(4 * d * d + 4 * d);
    expect(b.mlp).toBe(8 * d * d + 5 * d);
    expect(b.layerNorm).toBe(4 * d);
    expect(b.total).toBe(12 * d * d + 13 * d);
  });

  it('d = 16 with and without biases: 3280 and 3104 (worked in the exercises)', () => {
    expect(blockParams(16, true).total).toBe(3280);
    expect(blockParams(16, false).total).toBe(3104);
    expect(blockParams(16, false).total).toBe(12 * 256 + 2 * 16);
  });

  it('GPT-2 small, d = 768: 7,087,872 with biases and LayerNorm, 7,079,424 without', () => {
    const b = blockParams(768, true);
    expect(b).toEqual({ attention: 2362368, mlp: 4722432, layerNorm: 3072, total: 7087872 });
    expect(blockParams(768, false).total).toBe(7079424);
  });

  it('the MLP holds about two thirds, the attention a third', () => {
    const b = blockParams(768, true);
    expect(share(b.mlp, b.total)).toBeCloseTo(0.666, 3);
    expect(share(b.attention, b.total)).toBeCloseTo(0.333, 3);
    expect(share(b.layerNorm, b.total)).toBeLessThan(0.001);
  });

  it('doubling d multiplies the block by almost 4', () => {
    expect(blockParams(1536, true).total / blockParams(768, true).total).toBeCloseTo(3.997, 3);
  });
});

describe('whole models', () => {
  it('GPT-2 small has 124,439,808 parameters (tied embeddings, learned positions)', () => {
    const m = modelParams(PRESETS.gpt2);
    expect(m.embedding).toBe(38597376);
    expect(m.positions).toBe(786432);
    expect(m.blocks).toBe(85054464);
    expect(m.finalNorm).toBe(1536);
    expect(m.total).toBe(124439808);
    expect(share(m.embedding + m.positions, m.total)).toBeCloseTo(0.3165, 4);
  });

  it('the toy model: 7 words, d = 8, 2 blocks give 1816 parameters', () => {
    const m = modelParams(PRESETS.toy);
    expect(m.blocks).toBe(1744);
    expect(m.embedding).toBe(56);
    expect(m.total).toBe(1816);
    expect(share(m.embedding, m.total)).toBeCloseTo(0.0308, 4);
  });

  it('the presets are on the d slider and have different vocabularies', () => {
    expect(D_CHOICES).toContain(PRESETS.toy.d);
    expect(D_CHOICES).toContain(PRESETS.gpt2.d);
    expect(BASES.toy.vocab).toBe(7);
    expect(BASES.gpt2.vocab).toBe(50257);
  });

  it('matchingPreset recognizes the presets and says null for custom values', () => {
    expect(matchingPreset(PRESETS.toy)).toBe('toy');
    expect(matchingPreset({ ...PRESETS.gpt2, bias: false })).toBe('gpt2');
    expect(matchingPreset({ ...PRESETS.gpt2, d: 1024 })).toBeNull();
  });

  it('never returns NaN or an unsafe integer, for every slider value', () => {
    for (const d of D_CHOICES) {
      for (const blocks of [1, 12, 96]) {
        for (const base of ['toy', 'gpt2'] as const) {
          const m = modelParams({ base, d, blocks, bias: true });
          expect(Number.isFinite(m.total)).toBe(true);
          expect(Number.isSafeInteger(m.total)).toBe(true);
        }
      }
    }
    expect(share(0, 0)).toBe(0);
  });
});
