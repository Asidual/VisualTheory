import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no other control, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="tokenization-bpe"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toMatch(/<button|<textarea|<select/);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, slider, readout, status, prompts, legend and chart`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-chart"');
      expect(markup).toContain('data-testid="bpe-corpus"');
      expect(markup).toContain('data-testid="bpe-pairs"');
      expect(markup).toContain('data-testid="bpe-phrase-tokens"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('the first range input of the full lab is the number of merges', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-merges"/);
  });

  it('honours initialScenario and starts at the announced merge', () => {
    const starts = { easy: '0 / 15', medium: '20 / 20', hard: '30 / 77' } as const;
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
      expect(markup).toMatch(new RegExp(`id="scenario-tab-${initialScenario}"[^>]*aria-selected="true"`));
      expect(markup).toContain(starts[initialScenario]);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it('says the tie rule in the status line of the first merge, in the right language', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'easy' }))).toContain('first in order of appearance');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'easy' }))).toContain('prima per ordine di comparsa');
  });

  it('writes the cap of the corpus under the text area', () => {
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }))).toContain('limited to 1500 characters');
    expect(renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }))).toContain('limitato a 1500 caratteri');
  });

  it('shows the unseen word of the medium scenario as known pieces', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toContain('data-token="jump"');
    expect(markup).toContain('data-token="ed&lt;/w&gt;"');
  });
});
