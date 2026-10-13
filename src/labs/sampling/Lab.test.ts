import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="sampling"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, three sliders, readout, status, prompts, legend, table and sampling buttons`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="sm-table"');
      expect(markup).toContain('data-testid="sm-sample"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('the first range input of the full lab is the temperature', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-temperature"/);
  });

  it('shows the context and the tokens in the right language', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('The capital of France is');
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(it).toContain('La capitale della Francia è');
    expect(it).toContain('Parigi');
  });

  it('honours initialScenario and reports the regime (hard starts risky)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toContain('data-regime="risky"');
    expect(markup).toContain('The best way to learn a language is');
  });

  it('easy starts balanced; every context renders without invalid numbers', () => {
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
      expect(markup).not.toMatch(/NaN|Infinity/);
    }
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('data-regime="balanced"');
  });
});
