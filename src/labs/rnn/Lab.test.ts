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
      expect(markup).toContain('data-lab-id="rnn"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts, legend and both charts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(2);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-chart"');
      expect(markup).toContain('data-testid="lab-influence-chart"');
      expect(markup).toContain('data-testid="rnn-weights"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('the first range input of the full lab is the spectral scale ρ', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-rho"/);
  });

  it('shows the clipping threshold slider only when clipping is on (no scenario starts with it on)', () => {
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
      expect(markup).not.toMatch(/id="[^"]+-threshold"/);
    }
  });

  it('honours initialScenario and reports the regime of each scenario', () => {
    const regimes = { easy: 'stable', medium: 'vanishing', hard: 'exploding' } as const;
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
      expect(markup).toMatch(new RegExp(`id="scenario-tab-${initialScenario}"[^>]*aria-selected="true"`));
      expect(markup).toContain(`data-regime="${regimes[initialScenario]}"`);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it('first frame shows the whole sequence unrolled: step T of T', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toContain('24 / 24');
    expect(markup).toContain('data-testid="readout-step"');
  });

  it('writes the status in the right language', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }))).toContain('Fading memory');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'medium' }))).toContain('Memoria che svanisce');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }))).toContain('Exploding gradient');
  });

  it('draws one column per step plus the initial one: 3 rows of cells per step and the initial state', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }));
    // easy: T = 8 → 9 columns × 8 hidden cells = 72 coloured cells in the unrolled diagram (+ 64 + 8 + 8 in the weights panel).
    const diagram = markup.slice(markup.indexOf('data-testid="lab-chart"'), markup.indexOf('data-testid="rnn-weights"'));
    expect((diagram.match(/class="rnn-cell rnn-(pos|neg)"/g) ?? []).length).toBe(9 * 8 + 8); // hidden + the 8 outputs
    expect((diagram.match(/rnn-bit-(0|1)/g) ?? []).length).toBe(8); // one rect per input bit
  });
});
