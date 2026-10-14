import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): four small maps, one slider, no legend, prompts or buttons`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="multi-head-attention"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(4);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, readout, status, prompts, legend, maps and the shapes panel`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="mha-shapes"');
      expect(markup).toContain('data-testid="lab-chart"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('easy scenario: one head, so one map with numbers and no head selector', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('data-regime="single"');
    expect((markup.match(/data-testid="mha-map-/g) ?? []).length).toBe(1);
    expect(markup).not.toContain('data-testid="mha-head-all"');
  });

  it('easy scenario: the split-bar caption is singular with one head, and the readout keeps two decimals', () => {
    const en = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(en).toContain('in a single block of 8');
    expect(en).not.toMatch(/into 1 blocks/);
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }))).toContain('in un solo blocco da 8');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }))).toMatch(/\d\.\d\d · \d\.\d\d · \d\.\d\d · \d\.\d\d/);
  });

  it('medium scenario: four heads side by side and a head selector', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toContain('data-regime="parallel"');
    expect((markup.match(/data-testid="mha-map-/g) ?? []).length).toBe(4);
    expect(markup).toContain('data-testid="mha-head-all"');
    expect(markup).toContain('data-testid="mha-head-3"');
  });

  it('hard scenario: no maps, the shapes panel and the counts', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toContain('data-regime="shapes"');
    expect(markup).toContain('data-testid="mha-maps-unavailable"');
    expect(markup).not.toContain('data-testid="mha-map-');
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toContain('1 050 624');
  });

  it('the first range input of the full lab is the word slider', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-query"/);
  });

  it('tells repeated words apart and translates the sentence', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('the₂');
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(it).toContain('il₂');
    expect(it).toContain('gatto');
  });
});
