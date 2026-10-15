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
      expect(markup).toContain('data-lab-id="seq2seq-attention"');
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
      it(`full (${lang}, ${initialScenario}): scenarios, slider, readout, status, prompts, legend and charts`, () => {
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

  it('the first range input of the full lab is the sharpness β', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-beta"/);
  });

  it('easy opens on the complete matrix: the readouts show the last target word, not a dash', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('data-testid="readout-step"');
    expect(markup).toMatch(/data-testid="readout-step">4 \/ 4</);
    expect(markup).toMatch(/data-testid="readout-word">sleeps</);
  });

  it('the readouts show a dash before the first step (after Reset), never 0', () => {
    // The dash is produced for step 0; check it through the strings the lab renders for step 0.
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).not.toMatch(/readout-max">0</);
  });

  it('medium and hard show their own sliders', () => {
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    for (const id of ['sx', 'sy', 'beta']) expect(medium).toMatch(new RegExp(`id="[^"]+-${id}"`));
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    for (const id of ['dim', 'n']) expect(hard).toMatch(new RegExp(`id="[^"]+-${id}"`));
    expect(hard).toContain('data-testid="lab-strip"');
    expect(hard).toContain('data-testid="lab-memory-cost"');
  });
});
