import { describe, expect, it } from 'vitest';
import { editCounts, stageHint, stageLongName, stageSliderName } from './strings';
import type { StageKind } from './model';

const kinds: StageKind[] = ['embed', 'ln1', 'attn', 'res1', 'ln2', 'mlp', 'res2', 'lnf', 'out'];

describe('strings helpers', () => {
  it('uses the singular for exactly one changed token', () => {
    expect(editCounts('it', 4, 1)).toEqual({ identical: '4 token con vettori identici', changed: '1 diverso' });
    expect(editCounts('it', 1, 4).changed).toBe('4 diversi');
    expect(editCounts('en', 1, 4).identical).toBe('1 token with identical vectors');
    expect(editCounts('en', 4, 1).identical).toBe('4 tokens with identical vectors');
  });

  it('every stage has a distinct slider name, in both languages', () => {
    for (const lang of ['it', 'en'] as const) {
      const names = kinds.map((k) => stageSliderName(k, lang));
      expect(new Set(names).size).toBe(kinds.length);
    }
  });

  it('the attention is called masked only when the mask is on', () => {
    expect(stageLongName('attn', 'it', true)).toContain('mascherata');
    expect(stageLongName('attn', 'it', false)).not.toContain('mascherata');
    expect(stageLongName('attn', 'en', false)).not.toMatch(/masked/i);
    expect(stageHint('attn', false).en).not.toMatch(/causal mask/i);
    expect(stageHint('attn', true).en).toMatch(/causal mask/i);
    expect(stageLongName('mlp', 'en', false)).toBe(stageLongName('mlp', 'en', true));
  });
});
