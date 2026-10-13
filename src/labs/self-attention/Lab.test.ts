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
      expect(markup).toContain('data-lab-id="self-attention"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts, legend and the score table`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="sa-score-table"');
      expect(markup).toContain('data-testid="sa-scaling-toggle"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('easy scenario: d = 2 shows the plane with Q/K arrows and no dimension slider', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('data-testid="lab-plane"');
    expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
  });

  it('hard scenario: dimension slider present, no plane, saturation-ready dataset', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).not.toContain('data-testid="lab-plane"');
    expect((markup.match(/type="range"/g) ?? []).length).toBe(2);
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
  });

  it('the first range input of the full lab is the query slider', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-query"/);
  });

  it('tells repeated words apart (the₁, the₂) and translates the sentence', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('the₂');
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(it).toContain('il₂');
    expect(it).toContain('gatto');
  });

  it('reports the regime on the root element', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }))).toContain('data-regime="selective"');
  });
});
