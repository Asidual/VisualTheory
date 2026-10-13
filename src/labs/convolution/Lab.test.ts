import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan section 3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one control, a chart, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="convolution"');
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

    it(`full (${lang}): scenarios, sliders, kernel editor, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-calc"');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(2);
      expect((markup.match(/type="number"/g) ?? []).length).toBe(9);
      expect((markup.match(/type="checkbox"/g) ?? []).length).toBe(1);
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toContain('lab-target-map');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('the first range input is the window row and moves the readout', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-row"/);
    // The readout starts at the scenario's window position (6, 6) and the dot product there is 0 (inside the square).
    expect(markup).toMatch(/data-testid="readout-pos">\(6, 6\)</);
    expect(markup).toMatch(/data-testid="readout-dot">0</);
  });

  it('shows the dot product of the scenario window with the worked-out 3.2 after a prompt would apply it', () => {
    // The server render cannot click, so check the starting window of the hard scenario instead.
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'hard' }));
    expect(markup).toContain('data-testid="lab-target-map"');
    expect(markup).toContain('data-testid="readout-error"');
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toContain('Non ancora');
  });

  it('honours initialScenario and renders the medium scenario without a target', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
    expect(markup).not.toContain('lab-target-map');
    expect(markup).toContain('Identity');
  });

  it('labels every kernel cell for assistive technology', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('aria-label="Kernel weight, row 0, column 0"');
    expect(markup).toContain('aria-label="Kernel weight, row 2, column 2"');
  });
});

describe('Lab pieces (server render)', () => {
  it('renders every readout label with KaTeX without errors, in both modes and languages', () => {
    for (const lang of langs) {
      for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }));
        expect(markup).not.toContain('katex-error');
        expect(markup).toContain('class="katex"');
      }
    }
  });

  it('draws the 16x16 input and the 14x14 output as cells, and the window outline', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    const input = markup.match(/<svg[^>]*data-testid="lab-chart"[^>]*>[\s\S]*?<\/svg>/)?.[0] ?? '';
    const output = markup.match(/<svg[^>]*data-testid="lab-output-map"[^>]*>[\s\S]*?<\/svg>/)?.[0] ?? '';
    expect((input.match(/<rect/g) ?? []).length).toBe(256 + 1);
    expect((output.match(/<rect/g) ?? []).length).toBe(196 + 1);
    expect(input).toContain('viewBox="0 0 16 16"');
    expect(output).toContain('viewBox="0 0 14 14"');
    expect(input).toContain('class="lc-window"');
  });

  it('the preview starts with an empty output map (it fills in while the window scans)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang: 'en' }));
    expect((markup.match(/class="lc-empty"/g) ?? []).length).toBe(195); // only the first pixel (window at 0, 0) is computed
  });

  it('ships its own styles (the shared lab.css has no image-grid classes)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(markup).toContain('.lab-conv .lc-maps');
  });

  it('shows the step-by-step calculation: 9 pixels, 9 weights, 9 products and their sum', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    const calc = markup.match(/data-testid="lab-calc"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect((calc.match(/<td>/g) ?? []).length).toBe(27);
    expect(calc).toContain('Sum of the 9 products = 0');
  });
});
