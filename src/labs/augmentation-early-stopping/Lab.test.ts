import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';
import { strings } from './strings';

// Server rendering shows the first state of each mode (the digits are not loaded yet): enough to pin the DOM contract of
// plan §3.8, to check the loading state and that nothing non-finite reaches an SVG attribute.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): the validation chart, one slider, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="augmentation-early-stopping"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts, legend, loading state of the digits`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).toContain(strings.loadingDigits[lang]);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const [index, id] of (['medium', 'hard'] as const).entries()) {
      it(`${id} (${lang}): the early-stopping view shows the finished run`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: id }));
        const scenario = scenarios[index + 1];
        expect(markup).toContain('data-view="early"');
        expect(markup).toContain('data-testid="lab-chart"');
        expect(markup).toContain('data-testid="lab-fit-chart"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('the first range input of the full lab is the rotation (easy) and the patience (medium, hard)', () => {
    const first = (id: 'easy' | 'medium' | 'hard') =>
      renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: id })).match(/<input[^>]*type="range"[^>]*>/)?.[0] ?? '';
    expect(first('easy')).toMatch(/id="[^"]+-rotation"/);
    expect(first('medium')).toMatch(/id="[^"]+-patience"/);
    expect(first('hard')).toMatch(/id="[^"]+-patience"/);
  });

  it('keeps the readout labels short', () => {
    for (const lang of langs) {
      for (const group of [strings.readoutLabels, strings.augReadoutLabels]) {
        for (const label of Object.values(group)) {
          for (const [text] of label[lang].matchAll(/\\text\{[^}]*\}/g)) expect(text.length, label[lang]).toBeLessThanOrEqual(22);
        }
      }
    }
  });

  it('writes no subscript with an underscore in the plain-text strings (min_delta is a code name)', () => {
    for (const lang of langs) {
      const plain = JSON.stringify([strings.patienceLabel, strings.sigmaLabel, strings.copiesLabel, strings.etaLabel, strings.epochSlider]);
      expect(plain).not.toMatch(/[a-zA-Z]_[a-zA-Z{]/);
      expect(lang).toBeTruthy();
    }
  });
});
