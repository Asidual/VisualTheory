import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode, before the models have been fetched:
// enough to pin the DOM contract of plan section 3.8 and to check that the loading state is safe.
describe('Lab (server render, data not loaded yet)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): a plane, exactly one control, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="vae"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect(markup).toContain('data-testid="lab-chart"');
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts, the panel and the legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/data-testid="lab-readout"/g) ?? []).length).toBe(1);
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="vae-panel"');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(2);
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): shows a loading state while the models are on their way`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toMatch(/class="vae-state" role="status"/);
      expect(markup).not.toContain('role="alert"');
      expect(markup).toContain('data-ready="false"');
    });

    it(`full (${lang}): medium and hard scenarios render their own controls`, () => {
      const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: 'medium' }));
      expect(medium).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
      expect((medium.match(/type="range"/g) ?? []).length).toBe(1);
      expect(medium).toContain('data-testid="strip-latent"');
      expect(medium).toContain('data-testid="strip-pixel"');
      expect(medium).not.toMatch(/NaN|Infinity|undefined/);
      const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: 'hard' }));
      expect(hard).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
      expect((hard.match(/data-model="/g) ?? []).length).toBeGreaterThanOrEqual(3);
      expect(hard).toContain('data-testid="prior-samples"');
      expect(hard).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('the first range input is the z₁ slider and the readout shows z before any data arrive', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-z1"/);
    expect(markup).toMatch(/data-testid="readout-z1">−0\.80</);
    expect(markup).toMatch(/data-testid="readout-z2">−1\.97</);
  });

  it('keeps the uppercase headings free of Greek letters and the plain text free of underscore subscripts', () => {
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
