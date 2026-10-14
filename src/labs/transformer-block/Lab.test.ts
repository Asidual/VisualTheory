import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one diagram, one slider, no other control, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="transformer-block"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('role="button"');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const [index, scenario] of scenarios.entries()) {
      const id = scenario.id;
      it(`full (${lang}), ${id}: tabs, readout, status, prompts and legend; no NaN`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: id }));
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect((markup.match(/data-testid="lab-readout"/g) ?? []).length).toBe(1);
        expect((markup.match(/data-testid="lab-status"/g) ?? []).length).toBe(1);
        expect(markup).toContain('data-testid="lab-legend"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[index].prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('easy: the stage slider is the first range input, with the diagram, the bars and the attention matrix', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-stage"/);
    expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
    expect(markup).toContain('data-testid="lab-chart"');
    expect(markup).toContain('data-testid="lab-vector"');
    expect(markup).toContain('data-testid="lab-matrix"');
    expect((markup.match(/data-masked="true"/g) ?? []).length).toBe(10);
    // 15 stages in the diagram, one tab stop (roving tabindex)
    expect((markup.match(/data-stage="\d+"/g) ?? []).length).toBeGreaterThanOrEqual(15);
    expect((markup.match(/role="button"[^>]*tabindex="0"/g) ?? []).length).toBe(1);
    expect(markup).toContain('data-causal="original"');
  });

  it('medium: edit buttons for the 7 words, a mask toggle and one Δ under each token', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect((markup.match(/data-word="\d"/g) ?? []).length).toBe(7);
    expect(markup).toContain('data-testid="tb-mask-toggle"');
    expect((markup.match(/data-testid="tb-delta-\d"/g) ?? []).length).toBe(5);
    expect(markup).toContain('Replace');
  });

  it('hard: the counting panel with both presets and the two sliders', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toContain('data-testid="tb-params"');
    expect(markup).toContain('data-preset="toy"');
    expect(markup).toContain('data-preset="gpt2"');
    expect((markup.match(/type="range"/g) ?? []).length).toBe(2);
    expect(markup).toContain('data-testid="readout-block"');
    expect(markup).toContain('>872<');
    expect(markup).not.toContain('data-testid="lab-chart"');
  });

  it('writes numbers with the conventions of the language (Italian does not group four digits)', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }))).toContain('1,816');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'hard' }))).toContain('>1816<');
  });

  it('tells repeated words apart (the₁, the₂) and translates the sentence', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('the₂');
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(it).toContain('il₂');
    expect(it).toContain('gatto');
  });
});
