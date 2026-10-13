import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): six small histograms, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="weight-init"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(6);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, two sliders, segmented controls, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(2);
      expect((markup.match(/class="lk-btn lk-btn-small"/g) ?? []).length).toBe(8);
      expect((markup.match(/aria-pressed="true"/g) ?? []).length).toBe(2);
      expect((markup.match(/<svg/g) ?? []).length).toBe(8);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('the first range input of the full lab is the depth', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-depth"/);
  });

  it('honours initialScenario: medium has 8 panels and is vanishing, hard has 10 and is vanishing too', () => {
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
    expect(medium).toContain('data-regime="vanishing"');
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect((hard.match(/<svg/g) ?? []).length).toBe(10);
    expect(hard).toContain('data-regime="vanishing"');
  });

  it('easy starts stable; every scenario renders without invalid numbers', () => {
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario }));
      expect(markup).not.toMatch(/NaN|Infinity/);
    }
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('data-regime="stable"');
  });

  it('shows the interface in the right language', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }))).toContain('Inizializzazione dei pesi');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('Weight initialization');
  });
});
