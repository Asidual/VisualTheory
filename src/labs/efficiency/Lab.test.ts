import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, nothing else`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="efficiency"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    for (const scenario of scenarios) {
      it(`full (${lang}, ${scenario.id}): scenarios, slider, readout, status, prompts and legend`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: scenario.id }));
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect((markup.match(/data-testid="lab-readout"/g) ?? []).length).toBe(1);
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect(markup).toContain('type="range"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBeGreaterThanOrEqual(1);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }

  it('the first range input of the full lab is the context length and the readout starts at "—" for the steps', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-context"/);
    expect(markup).toMatch(/data-testid="readout-rows-nocache"[^>]*>—</);
    expect(markup).toMatch(/data-testid="readout-rows-cache"[^>]*>—</);
    expect(markup).toMatch(/data-testid="readout-cache"[^>]*>2 GiB</);
  });

  it('honours initialScenario (the medium one starts with LoRA, the hard one with dropped tokens)', () => {
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
    expect(medium).toContain('data-testid="part-lora"');
    expect(medium).toContain('data-testid="readout-rank"');
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard).toMatch(/data-testid="readout-dropped"[^>]*>16 \/ 96/);
    expect(hard).toMatch(/data-testid="readout-total"[^>]*>46\.7 B</);
    expect(hard).toMatch(/data-testid="readout-active"[^>]*>12\.9 B</);
  });

  it('writes the Italian and English sentence of the demo', () => {
    // The grids label the rows with the words of the sentence in the page language.
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    const en = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(it).toContain('Senza cache');
    expect(en).toContain('Without cache');
  });
});
