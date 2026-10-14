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
      expect(markup).toContain('data-lab-id="positional-encoding"');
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
      it(`full (${lang}, ${scenario.id}): scenarios, readout, status, prompts, legend`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: scenario.id }));
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity/);
        expect(markup).toMatch(new RegExp(`id="scenario-tab-${scenario.id}"[^>]*aria-selected="true"`));
      });
    }
  }

  it('easy: the first range input is the position slider, there are four sliders and the heat map, clocks, wave and dot charts', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect((markup.match(/type="range"/g) ?? []).length).toBe(4);
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-pos"/);
    for (const id of ['lab-chart', 'pe-clocks', 'pe-wave', 'pe-dot-chart']) expect(markup).toContain(`data-testid="${id}"`);
    expect(markup).toContain('data-regime="fast"');
  });

  it('medium: five chips, the positions toggle, the matrix and the table; the two "the" are told apart', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect((markup.match(/class="pe-chip"/g) ?? []).length).toBe(5);
    expect(markup).toContain('data-testid="pe-positions-on"');
    expect(markup).toContain('data-testid="pe-output-table"');
    expect(markup).toContain('the₂');
    expect(markup).toContain('data-regime="blind"');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'medium' }))).toContain('il₂');
  });

  it('hard: two position sliders, two shift buttons, four planes and the score chart', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect((markup.match(/type="range"/g) ?? []).length).toBe(2);
    expect(markup).toContain('data-testid="pe-shift-up"');
    expect((markup.match(/class="pe-plane-wrap"/g) ?? []).length).toBe(4);
    expect(markup).toContain('data-testid="pe-score-chart"');
    expect(markup).toContain('data-regime="attract"');
  });
});
