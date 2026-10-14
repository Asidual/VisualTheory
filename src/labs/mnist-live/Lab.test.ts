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
    it(`preview (${lang}): a drawing surface, one button, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="mnist-live"');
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
      expect((markup.match(/type="range"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="checkbox"/g) ?? []).length).toBe(1);
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): shows a loading state while the weights are on their way`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toMatch(/class="mn-state" role="status"/);
      expect(markup).not.toContain('role="alert"');
    });
  }

  it('the first range input is the horizontal shift and the readout shows it before any data arrive', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-shift-x"/);
    expect(markup).toMatch(/data-testid="readout-shift">\(0, 0\)</);
  });

  it('honours initialScenario: the hard scenario starts moved by (+5, +3) with preprocessing off', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toMatch(/data-testid="readout-shift">\(\+5, \+3\)</);
    expect(markup).not.toMatch(/type="checkbox"[^>]*checked/);
  });

  it('keeps plain-text labels free of underscore subscripts and Greek letters in the uppercase headings', () => {
    for (const lang of langs) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      for (const heading of markup.match(/<h4 class="lab-subtitle">[^<]*<\/h4>/g) ?? []) {
        expect(heading).not.toMatch(/[α-ωΑ-Ω]/);
      }
      expect(markup.replace(/<annotation[\s\S]*?<\/annotation>/g, '')).not.toMatch(/>[^<]*\w_\w[^<]*</);
    }
  });
});
