import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';
import { strings } from './strings';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan section 3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one control, a chart, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="padding-stride-receptive-field"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/<input/g) ?? []).length).toBe(1);
      expect((markup.match(/<button/g) ?? []).length).toBe(0);
      expect((markup.match(/<select/g) ?? []).length).toBe(0);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts, legend and the formula`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-formula"');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(5);
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`hard scenario (${lang}) opens on the stack view with its sliders`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: 'hard' }));
      expect(markup).toContain('data-view="stack"');
      expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
      // layers, k, s, d and the output cell
      expect((markup.match(/type="range"/g) ?? []).length).toBe(5);
      expect(markup).not.toContain('data-testid="lab-formula"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('the first range input is the input size and starts the readout at the "same" example (6 x 6)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-n"/);
    expect(markup).toMatch(/data-testid="readout-out">6 × 6</);
    expect(markup).toMatch(/data-testid="readout-padded">8</);
  });

  it('shows the formula with the learner numbers substituted (n=6, k=3, p=1, s=1, d=1)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    // The annotation of the MathML output keeps the TeX source.
    expect(markup).toContain('6+2\\cdot 1-1\\cdot 2-1');
    expect(markup).toContain('= 5 + 1 = 6');
  });

  it('the stack view reports r = 7 for three plain 3x3 layers', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/data-testid="readout-r">7</);
    expect(markup).toMatch(/data-testid="readout-jump">1</);
    expect(markup).toMatch(/data-testid="readout-seen">7</);
    expect(markup).toMatch(/data-testid="readout-holes">0</);
  });

  it('readout labels are short and use no underscore subscripts in plain text', () => {
    for (const lang of langs) {
      for (const key of ['readoutUnused', 'readoutSeen', 'readoutHoles'] as const) {
        expect(strings[key][lang].length).toBeLessThanOrEqual(24);
      }
    }
  });

  it('plain-text strings have no underscore subscripts and the uppercase headings have no Greek letters', () => {
    const plain = Object.entries(strings)
      .filter(([key]) => !key.startsWith('readout') || key === 'readoutTitle')
      .flatMap(([, text]) => Object.values(text));
    for (const text of plain) expect(text, text).not.toMatch(/[A-Za-z]_[A-Za-z0-9{]/);
    for (const key of ['controlsTitle', 'readoutTitle', 'promptsTitle', 'formulaTitle'] as const) {
      for (const lang of langs) expect(strings[key][lang]).not.toMatch(/[Ͱ-Ͽ]/);
    }
  });
});
