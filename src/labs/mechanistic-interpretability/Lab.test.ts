import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no legend, prompts or buttons`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="mechanistic-interpretability"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    for (const scenario of scenarios) {
      it(`full (${lang}), ${scenario.id}: scenarios, sliders, readout, prompts and legend`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: scenario.id }));
        expect(markup).toContain('data-mode="full"');
        expect(markup).toContain(`data-scenario="${scenario.id}"`);
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity/);
        expect(markup).toMatch(new RegExp(`id="scenario-tab-${scenario.id}"[^>]*aria-selected="true"`));
        expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(2);
      });
    }
  }

  it('the live scenarios show a dash, not a zero, before the first step', () => {
    for (const initialScenario of ['medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
      expect(markup).toContain('data-testid="readout-updates">—<');
      expect(markup).toContain('Step 0 of');
    }
  });

  it('the first range input is the first slider of each scenario', () => {
    const first = (initialScenario: 'easy' | 'medium' | 'hard') =>
      renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario })).match(/<input[^>]*type="range"[^>]*>/)?.[0] ?? '';
    expect(first('easy')).toMatch(/id="[^"]+-strength"/);
    expect(first('medium')).toMatch(/id="[^"]+-sparsity"/);
    expect(first('hard')).toMatch(/id="[^"]+-k"/);
  });

  it('the Easy scenario describes its arrangement, active features and bias without symbols that break', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(markup).toContain('Pentagono');
    expect(markup).toContain('aria-label="Feature 1"');
  });
});
