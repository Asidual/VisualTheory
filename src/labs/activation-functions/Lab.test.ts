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
      expect(markup).toContain('data-lab-id="activation-functions"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const id of scenarioIds) {
      it(`full (${lang}, ${id}): scenarios, sliders, readout, status, prompts and legend`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: id }));
        const scenario = scenarios.find((s) => s.id === id)!;
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
        // Two function charts per scenario, plus the softmax bars in the hard one.
        expect((markup.match(/role="img"/g) ?? []).length).toBe(id === 'hard' ? 3 : 2);
      });
    }
  }

  it('the first range input of the full lab is the cursor x', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-x"/);
  });

  it('shows the logit and temperature sliders only in the hard scenario', () => {
    const easy = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }));
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(easy).not.toContain('-z1');
    expect(easy).toContain('-depth');
    expect(hard).toContain('-z1');
    expect(hard).toContain('-temperature');
    expect(hard).not.toContain('-depth');
  });

  it('lists the readout values of every drawn function', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    for (const id of ['sigmoid', 'tanh', 'relu']) {
      expect(markup).toContain(`readout-f-${id}`);
      expect(markup).toContain(`readout-df-${id}`);
    }
  });
});
