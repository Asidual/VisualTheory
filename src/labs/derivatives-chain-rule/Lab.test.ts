import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import Lab from './Lab';
import { scenarios } from './scenarios';

describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="derivatives-chain-rule"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const id of scenarioIds) {
      it(`full (${lang}, ${id}): scenarios, sliders, readout, status, prompts, legend and both diagrams`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: id }));
        const scenario = scenarios.find((s) => s.id === id)!;
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect(markup).toContain('data-testid="lab-chart"');
        expect(markup).toContain('data-testid="lab-gears"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect((markup.match(/type="range"/g) ?? []).length).toBe(2 + scenario.controls.length);
        expect((markup.match(/role="img"/g) ?? []).length).toBe(2);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('the first range input of the full lab is the point (x or w)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-t"/);
  });

  it('honours initialScenario and names the weight w in the hard one', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toContain('Weight w');
    expect(markup).toContain('dw = ');
    expect(markup).toContain('Nudges: dw, du, dy');
  });

  it('the Italian lab never uses the untranslated word "nudge"', () => {
    for (const id of scenarioIds) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: id }));
      expect(markup.toLowerCase()).not.toContain('nudge');
    }
    for (const p of scenarios.flatMap((s) => s.prompts)) {
      expect(`${p.text.it} ${p.explanation.it}`.toLowerCase()).not.toContain('nudge');
    }
  });
});
