import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { langs } from '../../i18n';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
const read = (name: string): unknown => JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));

// The hook is replaced by a fixed state: the real files for "ready", nothing for "error".
const mode = vi.hoisted(() => ({ value: 'ready' as 'ready' | 'error' }));
vi.mock('./data', async (importOriginal) => {
  const original = await importOriginal<typeof import('./data')>();
  const data = original.parseData({ weights: read('weights'), samples: read('samples'), accuracy: read('accuracy'), curve: read('curve') });
  return {
    ...original,
    useMnistData: () => ({ state: mode.value === 'ready' ? { status: 'ready', data } : { status: 'error' }, retry: () => {} }),
  };
});

const { default: Lab } = await import('./Lab');
const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));

describe('Lab (server render, weights loaded)', () => {
  for (const lang of langs) {
    it(`full (${lang}): the clean 3 gets a confident answer, with every layer drawn and finite numbers`, () => {
      const markup = render({ mode: 'full', lang });
      expect(markup).toContain('data-prediction="3"');
      expect(markup).toContain('data-verdict="confident"');
      expect(markup).toMatch(/data-testid="lab-status" role="status" class="lk-badge lk-badge-converged"/);
      expect(markup).toMatch(/data-testid="readout-digit">3</);
      expect(markup).toMatch(/data-testid="readout-prob">100\.0%</);
      // pad + network input + 8 + 8 + 16 + 16 maps
      expect((markup.match(/<canvas/g) ?? []).length).toBe(2 + 8 + 8 + 16 + 16);
      expect((markup.match(/data-map="/g) ?? []).length).toBe(8);
      expect((markup.match(/<li class="mn-bar/g) ?? []).length).toBe(10);
      expect((markup.match(/data-sample="/g) ?? []).length).toBe(16);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      expect(markup).not.toContain('class="mn-state');
    });

    it(`full (${lang}): the kernel of the selected map is a 5 x 5 table`, () => {
      const markup = render({ mode: 'full', lang });
      const kernel = markup.match(/<table class="mn-kernel"[\s\S]*?<\/table>/)?.[0] ?? '';
      expect((kernel.match(/<td/g) ?? []).length).toBe(25);
      expect(markup).toContain('data-testid="lab-kernel-info"');
    });

    it(`full (${lang}): the training panel reports the real test accuracy`, () => {
      const markup = render({ mode: 'full', lang });
      expect(markup).toMatch(/data-testid="readout-acc">98\.77%</);
      expect(markup).toContain('data-testid="lab-curve"');
      expect(markup).toContain('98.77%');
      expect(markup).toContain('123');
    });

    it(`preview (${lang}): shows the answer of the network under the drawing`, () => {
      const markup = render({ mode: 'preview', lang });
      expect(markup).toMatch(/data-testid="lab-caption"[^>]*>[^<]*3[^<]*100\.0%/);
      expect(markup).toContain('data-testid="lab-bars"');
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('medium: two bars compete and the status says so', () => {
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'medium' });
    expect(markup).toContain('data-verdict="competing"');
    expect(markup).toMatch(/data-testid="lab-status" role="status" class="lk-badge lk-badge-oscillating"/);
    expect(markup).toMatch(/data-testid="readout-prob">48\.3%</);
    expect(markup).toMatch(/data-testid="readout-margin">0\.0069</);
  });

  it('hard: confidently wrong, and the lab warns that the digit is off-centre', () => {
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'hard' });
    expect(markup).toContain('data-prediction="5"');
    expect(markup).toContain('data-verdict="outside"');
    expect(markup).toMatch(/data-testid="lab-status" role="status" class="lk-badge lk-badge-slow"/);
    expect(markup).toMatch(/data-testid="readout-prob">92\.3%</);
    expect(markup).toContain('class="mn-note"');
    expect(markup).toContain('far from 14');
  });
});

describe('Lab (server render, loading failed)', () => {
  it('shows an error with a retry button, in both modes, and no NaN', () => {
    mode.value = 'error';
    try {
      for (const lang of langs) {
        for (const m of ['preview', 'full'] as const) {
          const markup = render({ mode: m, lang });
          expect(markup).toContain('role="alert"');
          expect(markup).toMatch(/<button[^>]*>(Riprova|Try again)</);
          expect(markup).not.toMatch(/NaN|Infinity|undefined/);
        }
      }
    } finally {
      mode.value = 'ready';
    }
  });
});
