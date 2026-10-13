import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart with the gradient arrow, one slider, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="gradient"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect(markup).toContain('lab-gradient-grad');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, three sliders, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('lab-gradient-overlay');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('the first range input of the full lab is the x coordinate of the point', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-point-x"/);
  });

  it('shows the readout of the easy scenario: f = 3, gradient (3, 3), norm 4.24, D_u f = −3 (u starts at 180°)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toMatch(/data-testid="readout-f">3</);
    expect(markup).toMatch(/data-testid="readout-fx">3</);
    expect(markup).toMatch(/data-testid="readout-fy">3</);
    expect(markup).toMatch(/data-testid="readout-norm">4\.24</);
    expect(markup).toMatch(/data-testid="readout-directional">-3</);
    expect(markup).toMatch(/data-testid="readout-angle">27°</);
  });

  it('honours initialScenario and has no NaN in any scenario', () => {
    for (const id of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: id }));
      expect(markup).toMatch(new RegExp(`id="scenario-tab-${id}"[^>]*aria-selected="true"`));
      expect(markup).not.toMatch(/NaN|Infinity/);
    }
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toContain('(1 − x)');
    const saddle = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(saddle).toMatch(/data-testid="readout-angle">—</);
  });
});
