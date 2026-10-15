import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';
import { fill, stepUnit, strings } from './strings';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="flows"');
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
        const scenario = scenarios.find((s) => s.id === initialScenario)!;
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('the first range input of each scenario is the one that moves the readout: x* (easy), layers (medium), time (hard)', () => {
    const first = (initialScenario: 'easy' | 'medium' | 'hard') =>
      renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario })).match(/<input[^>]*type="range"[^>]*>/)?.[0];
    expect(first('easy')).toMatch(/id="[^"]+-point"/);
    expect(first('medium')).toMatch(/id="[^"]+-layer"/);
    expect(first('hard')).toMatch(/id="[^"]+-t"/);
  });

  it('each scenario shows its own controls', () => {
    const page = (initialScenario: 'easy' | 'medium' | 'hard') => renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
    const easy = page('easy');
    expect(easy).toContain('data-testid="fl-map-spline"');
    expect(easy).toMatch(/id="[^"]+-a"/);
    expect(easy).not.toMatch(/id="[^"]+-s1"/);
    expect(easy).toContain('data-testid="lab-stretch-chart"');
    const medium = page('medium');
    expect(medium).toMatch(/id="[^"]+-a1"/);
    expect(medium).toMatch(/id="[^"]+-phi"/);
    expect(medium).toContain('data-testid="fl-heat"');
    const hard = page('hard');
    expect(hard).toMatch(/id="[^"]+-steps"/);
    expect(hard).toContain('data-testid="fl-conditional"');
    expect(hard).toContain('data-testid="fl-preset-smiley"');
  });

  it('honours initialScenario and reports the regime', () => {
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(hard).toContain('data-view="matching"');
    expect(hard).toContain('data-regime="blurry"');
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toContain('data-view="coupling"');
    expect(medium).toContain('data-regime="expanding"');
    const easy = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(easy).toContain('data-view="change"');
    expect(easy).toContain('data-regime="squeeze"');
  });

  it('the medium readout shows numbers once the three layers are applied; the hard one starts at k = 2 of 4', () => {
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toMatch(/data-testid="readout-ld3"[^>]*>-?\d/);
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toMatch(/data-testid="readout-step"[^>]*>2 \/ 4</);
  });

  it('agrees "step" with N in the quality badge and the aria labels (1 step, 4 steps)', () => {
    expect(stepUnit(1, 'en')).toBe('step');
    expect(stepUnit(4, 'en')).toBe('steps');
    expect(stepUnit(1, 'it')).toBe('passo');
    expect(stepUnit(32, 'it')).toBe('passi');
    for (const lang of langs) {
      for (const level of ['good', 'blurry', 'poor'] as const) {
        expect(fill(strings.matchingStatus[level].hint, lang, { share: '0%', n: 1, unit: stepUnit(1, lang) })).toMatch(/\b1 (Euler )?(step|passo)\b(?!s)/);
        expect(fill(strings.matchingStatus[level].hint, lang, { share: '0%', n: 4, unit: stepUnit(4, lang) })).toMatch(/\b4 (Euler )?(steps|passi)\b/);
      }
    }
  });

  it('speaks the chosen language and keeps plain-text labels free of underscore subscripts', () => {
    const en = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'hard' }));
    expect(en).toContain('Euler steps N');
    expect(it).toContain('Passi di Eulero N');
    expect(en).toContain('Blurry samples');
    expect(it).toContain('Campioni sfocati');
    expect(en).not.toContain('Passi di Eulero');
    expect(it).not.toContain('Euler steps');
  });
});
