import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { gcnScenario, hardScenario, passScenario } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="graph-neural-networks"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const [initialScenario, prompts] of [
      ['easy', passScenario.prompts.length],
      ['medium', gcnScenario.prompts.length],
      ['hard', hardScenario.prompts.length],
    ] as const) {
      it(`full (${lang}, ${initialScenario}): scenarios, slider, readout, status, prompts and legend`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario }));
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toMatch(new RegExp(`id="scenario-tab-${initialScenario}"[^>]*aria-selected="true"`));
        expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(1);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect(markup).toContain('data-testid="lab-chart"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(prompts);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('the first range input of each scenario is the one the lesson names first', () => {
    const first = (initialScenario: 'easy' | 'medium' | 'hard') =>
      renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario })).match(/<input[^>]*type="range"[^>]*>/)?.[0] ?? '';
    expect(first('easy')).toMatch(/id="[^"]+-source"/);
    expect(first('medium')).toMatch(/id="[^"]+-lr"/);
    expect(first('hard')).toMatch(/id="[^"]+-depth"/);
  });

  it('draws all 34 nodes and 78 edges of the karate club in the easy scenario', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }));
    const chart = markup.slice(markup.indexOf('data-testid="lab-chart"'));
    expect((chart.match(/class="gnn-edge"/g) ?? []).length).toBe(78);
    expect((chart.match(/class="gnn-num /g) ?? []).length).toBeGreaterThanOrEqual(34);
  });

  it('starts the medium scenario on the finished run with the real numbers, and reports the regime', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toContain('200 / 200');
    expect(markup).toContain('data-regime="generalizes"');
    expect(markup).toContain('Generalizes thanks to the edges');
  });

  it('reports the right regime in the hard scenario and the 1-WL verdict for the starting pair', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toContain('data-wl="same"');
    expect(markup).toContain('data-perm="same"');
    expect(markup).toContain('data-regime="diverse"');
  });

  it('writes the status in the right language', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'medium' }))).toContain('Generalizza grazie agli archi');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }))).toContain('The observed node has heard the signal');
  });

  it('keeps every number written into an SVG attribute rounded', () => {
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
      const numbers = [...markup.matchAll(/\s(?:x|y|x1|x2|y1|y2|cx|cy|r|width|height)="(-?[\d.]+)"/g)].map((m) => m[1]);
      expect(numbers.length).toBeGreaterThan(100);
      for (const value of numbers) expect(value, value).toMatch(/^-?\d+(\.\d{1,2})?$/);
    }
  });
});
