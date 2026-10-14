import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { langs } from '../../i18n';

// The hooks are replaced by fixed states: the real files for "ready", nothing for "error".
// (testing.ts imports ./data, so the files are read here directly: importing it inside the mock factory would deadlock.)
const mode = vi.hoisted(() => ({ value: 'ready' as 'ready' | 'error' }));
vi.mock('./data', async (importOriginal) => {
  const original = await importOriginal<typeof import('./data')>();
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const read = (file: string): unknown => JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'vae', `${file}.json`), 'utf8'));
  const digits = original.parseDigits(read('digits'));
  const models = Object.fromEntries(original.MODEL_NAMES.map((name) => [name, original.parseModel(read(`model-${name}`))]));
  return {
    ...original,
    prefetchModels: () => {},
    useDigits: () => ({ state: mode.value === 'ready' ? { status: 'ready', data: digits } : { status: 'error' }, retry: () => {} }),
    useModel: (name: string) => ({ state: mode.value === 'ready' ? { status: 'ready', data: models[name] } : { status: 'error' }, retry: () => {} }),
  };
});

const { default: Lab } = await import('./Lab');
const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));

describe('Lab (server render, models loaded)', () => {
  for (const lang of langs) {
    it(`full easy (${lang}): 600 dots, the cursor, finite numbers and a status on the data`, () => {
      const markup = render({ mode: 'full', lang });
      expect(markup).toContain('data-ready="true"');
      expect((markup.match(/class="vae-dot vae-c\d"/g) ?? []).length).toBe(600);
      expect(markup).toContain('data-testid="lab-chart-cursor"');
      expect(markup).toMatch(/data-testid="readout-neighbours">\d \(\d\/5\)</);
      expect(markup).toMatch(/data-testid="lab-status" role="status" class="lk-badge[^"]*"/);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      expect(markup).not.toContain('class="vae-state');
    });

    it(`full easy (${lang}): the 7s center is on the data and shows nearby 7/9 neighbours`, () => {
      const markup = render({ mode: 'full', lang });
      expect(markup).toMatch(/data-testid="readout-distance">0\.\d\d</);
      expect(markup).toContain('data-model="standard"');
    });

    it(`full medium (${lang}): two strips of nine images, a segment between A and B, and the counts of bright pixels`, () => {
      const markup = render({ mode: 'full', lang, initialScenario: 'medium' });
      expect(markup).toContain('data-testid="strip-latent"');
      expect((markup.match(/class="vae-mark"/g) ?? []).length).toBe(2);
      expect(markup).toContain('class="vae-seg"');
      expect(markup).toMatch(/data-testid="readout-lat">54</);
      expect(markup).toMatch(/data-testid="readout-px">20</);
      expect(markup).toMatch(/data-testid="readout-t">0\.5</);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full hard (${lang}): the low-beta model, its measurements, 16 prior rings, the curves and the three model buttons`, () => {
      const markup = render({ mode: 'full', lang, initialScenario: 'hard' });
      expect(markup).toContain('data-model="low"');
      expect(markup).toMatch(/data-testid="readout-beta">0\.005</);
      expect(markup).toMatch(/data-testid="readout-kl">27\.00</);
      expect(markup).toMatch(/data-testid="readout-inside">29%</);
      expect((markup.match(/class="vae-ring"/g) ?? []).length).toBe(16);
      expect(markup).toContain('data-testid="vae-curves"');
      expect((markup.match(/<button[^>]*data-model="/g) ?? []).length).toBe(3);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`the reparameterization panel (${lang}) shows mu, sigma, eps, z and both terms of the loss for the first 7`, () => {
      const markup = render({ mode: 'full', lang });
      expect(markup).toMatch(/data-testid="panel-mu">\(−0\.357, −2\.196\)</);
      expect(markup).toMatch(/data-testid="panel-sigma">\(0\.057, 0\.156\)</);
      expect(markup).toMatch(/data-testid="panel-eps">\(1\.73, 1\.45\)</);
      expect(markup).toMatch(/data-testid="panel-z">\(−0\.258, −1\.970\)</);
      expect(markup).toMatch(/data-testid="panel-recon">111\.2</);
      expect(markup).toMatch(/data-testid="panel-kl">6\.21</);
      expect(markup).toMatch(/data-testid="panel-elbo">117\.5</);
    });

    it(`preview (${lang}): 600 dots under the cursor and a caption`, () => {
      const markup = render({ mode: 'preview', lang });
      expect((markup.match(/class="vae-dot vae-c\d"/g) ?? []).length).toBe(600);
      expect(markup).toContain('data-testid="lab-caption"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }
});

describe('Lab (server render, the data failed to load)', () => {
  it('shows an alert with a retry button and no dots, in both languages', () => {
    mode.value = 'error';
    try {
      for (const lang of langs) {
        const markup = render({ mode: 'full', lang });
        expect(markup).toContain('role="alert"');
        expect(markup).toMatch(/<button[^>]*>(Riprova|Try again)</);
        expect(markup).toContain('data-ready="false"');
        expect(markup).not.toMatch(/class="vae-dot vae-c/);
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
        const preview = render({ mode: 'preview', lang });
        expect(preview).toContain('role="alert"');
      }
    } finally {
      mode.value = 'ready';
    }
  });
});
