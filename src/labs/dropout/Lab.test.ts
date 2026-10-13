import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';
import { strings } from './strings';

// Server rendering shows the first frame of each mode, before any training has run in the browser:
// enough to pin the DOM contract of plan §3.8 and to check that the loading state is safe.
describe('Lab (server render, training not run yet)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): the network, one slider, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="dropout"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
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
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('lists the p = 0 baseline in the legend only when the baseline is drawn, and keeps readout labels short', () => {
    for (const lang of langs) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).not.toContain('dr-sw-base');
      expect(markup).not.toContain('dr-sw-baseloss');
    }
    for (const key of Object.keys(strings.readoutLabels) as (keyof typeof strings.readoutLabels)[]) {
      for (const lang of langs) {
        for (const [text] of strings.readoutLabels[key][lang].matchAll(/\\text\{[^}]*\}/g)) expect(text.length).toBeLessThanOrEqual(14);
      }
    }
    expect(strings.scaleOffValue.it.length).toBeLessThanOrEqual(3);
  });

  it('the "good" verdict does not claim a small gap', () => {
    for (const lang of langs) expect(strings.verdict.good.hint[lang]).not.toMatch(/gap/i);
  });

  it('the first range input of the full lab is the dropout probability', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-p"/);
  });

  it('draws the network with 8 units per hidden layer and a cross on every dropped one', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    const hidden = markup.match(/data-dropped="(true|false)"/g) ?? [];
    expect(hidden).toHaveLength(16);
    const dropped = (markup.match(/data-dropped="true"/g) ?? []).length;
    expect((markup.match(/class="dr-cross"/g) ?? []).length).toBe(dropped);
    // p = 0.8: most of the 16 drawn units are off at step 0 of the hard scenario.
    expect(dropped).toBeGreaterThan(8);
  });

  it('honours initialScenario and starts the medium scenario with the scaling applied', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
    expect(markup).toContain('Forgetting the scaling');
    expect(markup).toMatch(/aria-pressed="true"[^>]*>Applied</);
  });

  it('keeps the subtitles free of Greek letters (they are uppercased by the page)', () => {
    for (const lang of langs) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      for (const [, text] of markup.matchAll(/<h4 class="lab-subtitle">([^<]*)<\/h4>/g)) expect(text).not.toMatch(/[Ͱ-Ͽ]/);
    }
  });
});
