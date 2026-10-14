import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';
import { formatInt } from './strings';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan section 3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one control, a chart, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="pooling-cnn"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/<select/g) ?? []).length).toBe(1);
      expect((markup.match(/<input/g) ?? []).length).toBe(0);
      expect((markup.match(/<button/g) ?? []).length).toBe(0);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-window"');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(6);
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('the first range input is the pipeline stage and the readout shows the shape at the last stage (the 3 class scores)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-stage"/);
    expect(markup).toMatch(/data-testid="readout-shape">3</);
    expect(markup).toMatch(/data-testid="readout-params">474</);
    expect(markup).toMatch(/data-testid="params-total">474</);
  });

  it('honours initialScenario and starts the hard scenario at the full pipeline', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'hard' }));
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toContain('data-testid="share-lenet">95.8%');
    expect(markup).toContain('data-testid="share-own">93.7%');
  });

  it('renders every readout label with KaTeX without errors, in both languages and scenarios', () => {
    for (const lang of langs) {
      for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }));
        expect(markup).not.toContain('katex-error');
        expect(markup).toContain('class="katex"');
      }
    }
  });

  it('draws the maps as cells: 16x16 input, 14x14 ReLU, 7x7 pooled', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    const svg = (id: string) => markup.match(new RegExp(`<svg[^>]*data-testid="${id}"[^>]*>[\\s\\S]*?</svg>`))?.[0] ?? '';
    expect((svg('lab-chart').match(/<rect/g) ?? []).length).toBe(256);
    expect((svg('lab-relu-map').match(/<rect/g) ?? []).length).toBe(196 + 1); // + the window outline
    expect((svg('lab-pooled-map').match(/<rect/g) ?? []).length).toBe(49 + 1);
    expect(svg('lab-pooled-map')).toContain('viewBox="0 0 7 7"');
  });

  it('the shift scenario shows the comparison counts and marks on the maps', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toMatch(/data-testid="compare-map">[^<]*23 of 103/);
    expect(markup).toMatch(/data-testid="compare-pool">[^<]*20 of 38/);
    expect(markup).toContain('lp-ring');
    expect(markup).toContain('lp-cross');
  });

  it('formats large integers per language', () => {
    expect(formatInt(61706, 'en')).toBe('61,706');
    expect(formatInt(61706, 'it')).toBe('61 706');
    expect(formatInt(1767, 'it')).toBe('1767');
  });

  it('ships its own styles (the shared lab.css has no image-grid classes)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(markup).toContain('.lab-pool .lp-strip');
    // shapes such as "3 × 7 × 7" must not break across lines; the full strip uses 2 columns so marks stay legible
    expect(markup).toMatch(/td\.lp-shape \{[^}]*white-space: nowrap/);
    expect(markup).toContain('lp-strip lp-strip-full');
  });
});
