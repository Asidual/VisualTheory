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
      expect(markup).toContain('data-lab-id="gan"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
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
      expect(markup).toContain('data-testid="lab-chart"');
      expect(markup).toContain('data-testid="lab-loss-chart"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): no Greek letters in the uppercase headings, no underscore subscripts in plain text`, () => {
      for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }));
        const headings = markup.match(/<h4 class="lab-subtitle">[^<]*<\/h4>/g) ?? [];
        expect(headings.length).toBeGreaterThanOrEqual(4);
        for (const heading of headings) expect(heading).not.toMatch(/[α-ωΑ-Ω]/);
        // plain text = markup without styles, KaTeX, tags and attributes
        const text = markup
          .replace(/<style>[\s\S]*?<\/style>/g, '')
          .replace(/<dt>[\s\S]*?<\/dt>/g, '')
          .replace(/<[^>]+>/g, ' ');
        expect(text).not.toMatch(/\w_\w/);
      }
    });
  }

  it('the first range input of the full lab is the generator learning rate', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-lr-g"/);
  });

  it('honours initialScenario: the medium scenario draws a plane with a canvas, the hard one a density chart', () => {
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toContain('<canvas');
    expect(medium).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
    expect(medium).toContain('data-testid="readout-modes"');
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).not.toContain('<canvas');
    expect(hard).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(hard).toContain('data-regime="starting"');
    expect(hard).toContain('D is 1.00 on real data and 0.00 on generated points');
    expect(hard).not.toContain('-0.00');
  });
});
