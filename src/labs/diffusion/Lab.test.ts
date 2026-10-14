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
      expect(markup).toContain('data-lab-id="diffusion"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      it(`full (${lang}, ${initialScenario}): scenarios, sliders, readout, status, prompts, legend and charts`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }));
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(1);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect(markup).toContain('data-testid="lab-chart"');
        expect(markup).toContain('data-testid="lab-schedule-chart"');
        const scenario = scenarios.find((s) => s.id === initialScenario)!;
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('the first range input of the full lab is the timestep t in the easy scenario and the reverse step k otherwise', () => {
    const first = (initialScenario: 'easy' | 'medium' | 'hard') =>
      renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario })).match(/<input[^>]*type="range"[^>]*>/)?.[0];
    expect(first('easy')).toMatch(/id="[^"]+-t"/);
    expect(first('medium')).toMatch(/id="[^"]+-k"/);
    expect(first('hard')).toMatch(/id="[^"]+-k"/);
  });

  it('the reverse scenarios show the sampling steps slider and the sampler buttons; the easy one does not', () => {
    const easy = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }));
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(easy).not.toMatch(/id="[^"]+-steps"/);
    expect(easy).not.toContain('df-sampler-ddim');
    expect(medium).toMatch(/id="[^"]+-steps"/);
    expect(medium).toContain('df-sampler-ddim');
  });

  it('honours initialScenario and reports the regime (hard starts blurry, easy starts with the signal dominating)', () => {
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(hard).toContain('data-regime="blurry"');
    expect(hard).toContain('data-view="reverse"');
    const easy = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(easy).toContain('data-regime="signal"');
    expect(easy).toContain('data-view="forward"');
  });

  it('speaks the chosen language and keeps plain-text labels free of underscore subscripts', () => {
    const en = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(en).toContain('Timestep t');
    expect(it).toContain('Timestep t');
    expect(en).toContain('Forward');
    expect(it).toContain('In avanti');
    expect(en).toContain('Signal dominates');
    expect(it).toContain('Il segnale domina');
    // Italian words must not leak into the English page and vice versa.
    expect(en).not.toContain('Schedule del rumore');
    expect(it).toContain('Schedule del rumore');
  });

  it('the score arrows are off until the learner turns them on', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toContain('data-testid="df-score"');
    expect(markup).not.toContain('class="df-arrows"');
  });
});
