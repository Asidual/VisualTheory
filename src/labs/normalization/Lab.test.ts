import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { cellBackground, cellText } from './Matrix';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan section 3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="normalization"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, four sliders, segmented controls, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      // BatchNorm: batch size, gamma, beta and alpha.
      expect((markup.match(/type="range"/g) ?? []).length).toBe(4);
      // Three norms and two modes as segmented buttons.
      expect((markup.match(/class="lk-btn lk-btn-small"/g) ?? []).length).toBe(5);
      // Two matrices, a dot plot and two running-statistic charts.
      expect((markup.match(/<table/g) ?? []).length).toBe(2);
      expect((markup.match(/<svg/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('shows rounding noise as a clean 0 in the readout (BatchNorm output mean)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toMatch(/data-testid="readout-mean-out">0</);
    expect(markup).toMatch(/data-testid="readout-std-out">1</);
  });

  it('the first range input of the full lab is the batch size', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-batch"/);
  });

  it('honours initialScenario: medium highlights a row, hard starts with B = 2', () => {
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
    expect(medium).toContain('data-status="perExample"');
    // LayerNorm: three sliders (no alpha) and no running-statistic charts.
    expect((medium.match(/type="range"/g) ?? []).length).toBe(3);
    expect((medium.match(/<svg/g) ?? []).length).toBe(1);
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(hard).toContain('data-status="pair"');
  });

  it('the stream line gives the unit in the right number and describes training batches only in training', () => {
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toMatch(/data-testid="lab-stream-info"[^>]*>Mini-batch number \d+ · 2 rows ·/);
    expect(hard).not.toMatch(/ 1 rows/);
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'medium' }));
    expect(medium).toMatch(/data-testid="lab-stream-info"[^>]*>Mini-batch numero 0 · \d+ righe</);
  });

  it('every scenario renders without invalid numbers', () => {
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      for (const lang of langs) {
        expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }))).not.toMatch(/NaN|Infinity/);
      }
    }
  });

  it('shows the interface in the right language', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }))).toContain('Righe del mini-batch');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('Mini-batch rows');
  });

  it('the matrix headers are buttons with a name that contains the visible number', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('aria-label="Highlight feature 3"');
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toContain('aria-label="Highlight example 2"');
  });
});

describe('Matrix helpers', () => {
  it('formats cells with at most five characters and a true minus sign', () => {
    expect(cellText(-1.3416)).toBe('−1.34');
    expect(cellText(12.34)).toBe('12.3');
    expect(cellText(-123.4)).toBe('−123');
    expect(cellText(0.001)).toBe('0.00');
    expect(cellText(-0.001)).toBe('0.00');
    expect(cellText(Number.NaN)).toBe('–');
    for (const v of [-9.994, 9.994, -99.94, 99.94, 5, -0.5]) expect(cellText(v).length).toBeLessThanOrEqual(5);
  });

  it('shades with tokens only, and never with an invalid number', () => {
    expect(cellBackground(1, 2)).toContain('var(--start)');
    expect(cellBackground(-1, 2)).toContain('var(--path)');
    expect(cellBackground(5, 2)).toContain('45.0%');
    expect(cellBackground(Number.NaN, 2)).toBe('transparent');
    expect(cellBackground(1, 0)).toBe('transparent');
  });
});
