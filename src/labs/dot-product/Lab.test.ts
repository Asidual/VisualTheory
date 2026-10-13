import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="dot-product"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(4);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
  }

  it('shows the dot product, the norms, the cosine and the projection of the first scenario', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    // a = 3 at 0°, b = 2 at 0°: parallel arrows.
    expect(markup).toMatch(/data-testid="readout-dot">6</);
    expect(markup).toMatch(/data-testid="readout-cos">1</);
    expect(markup).toMatch(/data-testid="readout-norm-a">3</);
    expect(markup).toMatch(/data-testid="readout-norm-b">2</);
    expect(markup).toMatch(/data-testid="readout-proj">2</);
    expect(markup).toContain('data-relation="parallel"');
  });

  it('the first range input of the full lab is the angle of a, with a visible label', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-angle-a"/);
    expect(markup).toContain('Angle of a');
  });

  it('every legend swatch is styled, with a distinct shape for a (ring), b (square) and the arc (curve)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    const css = readFileSync(new URL('./dot-product.css', import.meta.url), 'utf8');
    const used = [...markup.matchAll(/lk-swatch (lab-dot-product-sw-[\w-]+)/g)].map((match) => match[1]);
    const defined = new Set([...css.matchAll(/\.(lab-dot-product-sw-[\w-]+)/g)].map((match) => match[1]));
    expect(used).toHaveLength(5);
    expect([...defined].sort()).toEqual([...used].sort());
    expect(css).toMatch(/sw-a::after\s*\{[^}]*border-radius:\s*50%/);
    expect(css).toMatch(/sw-b::after\s*\{[^}]*border-radius:\s*2px/);
    expect(css).toMatch(/sw-arc\s*\{[^}]*border-block-start-color:\s*currentColor/);
  });

  it('honours initialScenario', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    // Hard scenario: a = 2 at 30°, b = 2 at 75°, so the cosine is 0.707.
    expect(markup).toMatch(/data-testid="readout-cos">0\.707</);
  });
});
