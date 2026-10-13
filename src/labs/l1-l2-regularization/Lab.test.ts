import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="l1-l2-regularization"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect((markup.match(/<svg[^>]*role="img"/g) ?? []).length).toBeGreaterThanOrEqual(2);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    for (const scenario of scenarios) {
      it(`full (${lang}) renders the ${scenario.id} scenario without NaN`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: scenario.id }));
        expect(markup).toMatch(new RegExp(`id="scenario-tab-${scenario.id}"[^>]*aria-selected="true"`));
        expect(markup).not.toMatch(/NaN|Infinity/);
      });
    }
  }

  it('the first range input of the full lab is the penalty strength λ', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-lambda"/);
  });

  it('shows the penalty type as a segmented control of three small buttons', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect((markup.match(/lk-btn lk-btn-small/g) ?? []).length).toBe(3);
    expect(markup).toContain('aria-pressed="true"');
  });

  it('the mix slider only appears for the elastic net', () => {
    const l2 = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }));
    expect((l2.match(/type="range"/g) ?? []).length).toBe(1);
  });
});
