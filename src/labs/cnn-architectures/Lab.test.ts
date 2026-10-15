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
      expect(markup).toContain('data-lab-id="cnn-architectures"');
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
      it(`full (${lang}, ${initialScenario}): scenarios, slider, readout, status, prompts and legend`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }));
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toMatch(new RegExp(`id="scenario-tab-${initialScenario}"[^>]*aria-selected="true"`));
        expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(1);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        const scenario = scenarios.find((s) => s.id === initialScenario)!;
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('the first range input of each scenario is the one that changes the readout', () => {
    const first = (initialScenario: 'easy' | 'medium' | 'hard') =>
      renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario })).match(/<input[^>]*type="range"[^>]*>/)?.[0] ?? '';
    expect(first('easy')).toMatch(/id="[^"]+-model"/);
    expect(first('medium')).toMatch(/id="[^"]+-channels"/);
    expect(first('hard')).toMatch(/id="[^"]+-phi"/);
  });

  it('easy draws every model with an ImageNet number as a dot and LeNet-5 in the strip', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }));
    expect((markup.match(/data-testid="point-/g) ?? []).length).toBe(15);
    expect(markup).toContain('ca-dot-hollow');
    expect(markup).toContain('no ImageNet accuracy');
  });

  it('hard draws the frontier and drops LeNet-5 from the GFLOPs axis', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toContain('class="ca-frontier"');
    expect((markup.match(/data-testid="point-/g) ?? []).length).toBe(14);
    expect(markup).toContain('data-testid="lab-scaling-bars"');
  });

  it('medium shows the three bar charts and the exact counts for the default state', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    for (const id of ['lab-bars-a', 'lab-bars-b', 'lab-bars-c']) expect(markup).toContain(`data-testid="${id}"`);
    expect(markup).toContain('200 768');
    expect(markup).toContain('110 784');
  });

  it('writes the status in the right language', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }))).toContain('Same receptive field');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'medium' }))).toContain('Stesso campo recettivo');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }))).toContain('Beaten by another model');
  });
});
