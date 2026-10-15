import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode, before the weights have been fetched:
// enough to pin the DOM contract of plan section 3.8 and to check that the loading state is safe.
describe('Lab (server render, weights not loaded yet)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): a canvas, a single slider, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="vision-transformer"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<canvas');
      expect(markup).toContain('data-testid="lab-chart"');
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(2);
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): shows a loading state while the weights are on their way`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toMatch(/class="vt-state" role="status"/);
      expect(markup).not.toContain('role="alert"');
    });
  }

  it('the first range input is the patch side and the readout shows the tokens before any data arrive', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-patch"/);
    expect(markup).toMatch(/data-testid="readout-tokens">17</);
    expect(markup).toMatch(/data-testid="readout-entries">289</);
  });

  it('honours initialScenario', () => {
    for (const id of ['medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: id }));
      expect(markup).toMatch(new RegExp(`id="scenario-tab-${id}"[^>]*aria-selected="true"`));
    }
  });

  it('keeps plain-text labels free of underscore subscripts and Greek letters in the uppercase headings', () => {
    for (const lang of langs) {
      for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }));
        for (const heading of markup.match(/<h4 class="lab-subtitle">[^<]*<\/h4>/g) ?? []) {
          expect(heading).not.toMatch(/[α-ωΑ-Ω]/);
        }
        expect(markup.replace(/<annotation[\s\S]*?<\/annotation>/g, '')).not.toMatch(/>[^<]*\w_\w[^<]*</);
      }
    }
  });
});
