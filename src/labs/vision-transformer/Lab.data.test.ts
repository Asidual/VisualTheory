import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { langs } from '../../i18n';

const root = join(import.meta.dirname, '..', '..', '..', 'public', 'data');
const read = (lab: string, name: string): unknown => JSON.parse(readFileSync(join(root, lab, `${name}.json`), 'utf8'));

// The hook is replaced by a fixed state: the real files for "ready", nothing for "error".
const mode = vi.hoisted(() => ({ value: 'ready' as 'ready' | 'error' }));
vi.mock('./data', async (importOriginal) => {
  const original = await importOriginal<typeof import('./data')>();
  const data = original.parseData(
    { weights: read('vision-transformer', 'weights'), samples: read('vision-transformer', 'samples'), accuracy: read('vision-transformer', 'accuracy'), curve: read('vision-transformer', 'curve') },
    original.parseCnn(read('mnist-live', 'accuracy'), read('mnist-live', 'curve')),
  );
  return {
    ...original,
    useVitData: () => ({ state: mode.value === 'ready' ? { status: 'ready', data } : { status: 'error' }, retry: () => {} }),
  };
});

const { default: Lab } = await import('./Lab');
const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));

describe('Lab (server render, weights loaded)', () => {
  for (const lang of langs) {
    it(`easy (${lang}): 17 tokens, 289 entries, a token matrix and the cost of the three patch sizes`, () => {
      const markup = render({ mode: 'full', lang });
      expect(markup).toMatch(/data-testid="readout-tokens">17</);
      expect(markup).toMatch(/data-testid="readout-entries">289</);
      expect(markup).toMatch(/data-testid="readout-patchlen">49</);
      expect(markup).toContain('data-testid="vt-token-matrix"');
      expect((markup.match(/data-patch-size="/g) ?? []).length).toBe(3);
      expect(markup).toMatch(/lk-badge lk-badge-converged/);
      expect(markup).toContain('data-regime="model"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      expect(markup).not.toContain('class="vt-state');
    });

    it(`medium (${lang}): ten probability bars, four head maps and a 17 x 17 matrix`, () => {
      const markup = render({ mode: 'full', lang, initialScenario: 'medium' });
      expect(markup).toMatch(/data-testid="readout-pred">9 \(/);
      expect((markup.match(/data-layer="/g) ?? []).length).toBe(4);
      expect(markup).toContain('data-testid="vt-attention-matrix"');
      expect(markup).toContain('data-testid="vt-probs"');
      // layer 2 head 1 is selected on the clean 9: most of the weight on the centre
      expect(markup).toContain('data-regime="sharp"');
      expect(markup).toMatch(/data-testid="readout-centre">8\d\.\d%</);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`hard (${lang}): sixteen position maps, the comparison with the CNN and the curves`, () => {
      const markup = render({ mode: 'full', lang, initialScenario: 'hard' });
      expect((markup.match(/data-patch="/g) ?? []).length).toBe(16);
      expect(markup).toContain('data-testid="vt-compare"');
      expect(markup).toContain(lang === 'it' ? '19\u00a0658' : '19,658');
      expect(markup).toContain('97.7%');
      expect(markup).toContain(lang === 'it' ? '5\u00a0994' : '5,994');
      expect(markup).toContain('98.8%');
      expect(markup).toContain('data-testid="vt-curve"');
      expect(markup).toContain('data-regime="intact"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`preview (${lang}): the answer of the model and the favorite patch`, () => {
      const markup = render({ mode: 'preview', lang });
      expect(markup).toMatch(/data-testid="lab-caption"[^>]*>[^<]*3[^<]*9\d\.\d%/);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('uses the thousands separator and the words of the language (no comma or "entries" in Italian)', () => {
    const italian = render({ mode: 'full', lang: 'it' });
    expect(italian).toContain('n = 50 · n² = 2\u00a0500');
    expect(italian).toContain('1\u00a0600 parametri');
    expect(italian).not.toMatch(/\d,\d{3}/);
    expect(italian).not.toContain('text{entries}');
    expect(render({ mode: 'full', lang: 'en' })).toContain('n = 50 · n² = 2,500');
  });

  it('shows an error with a retry button when the data cannot be loaded', () => {
    mode.value = 'error';
    try {
      const markup = render({ mode: 'full', lang: 'en' });
      expect(markup).toMatch(/class="vt-state vt-state-error" role="alert"/);
      expect(markup).toContain('Try again');
      expect(markup).toContain('data-regime="error"');
      expect(markup).not.toContain('As in the model');
      expect(markup).not.toContain('Waiting for the model');
      for (const initialScenario of ['medium', 'hard'] as const) {
        expect(render({ mode: 'full', lang: 'en', initialScenario })).not.toContain('Waiting for the model');
      }
      expect(render({ mode: 'preview', lang: 'en' })).not.toContain('Waiting for the model');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    } finally {
      mode.value = 'ready';
    }
  });
});
