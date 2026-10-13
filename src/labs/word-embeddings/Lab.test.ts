import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan section 3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no other control, no legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="word-embeddings"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect(markup).toContain('role="img"');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toMatch(/<(button|select|textarea)\b/);
      expect(markup).not.toContain('type="checkbox"');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, sliders, selects, readout, status, ranking, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-neighbors"');
      expect((markup.match(/<select\b/g) ?? []).length).toBe(3);
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('the first range input of the full lab is k, the number of neighbours; the lambda slider only exists for analogies', () => {
    const easy = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(easy.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-k"/);
    expect(easy).not.toContain('-lambda"');
    const medium = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(medium).toContain('-lambda"');
    expect(medium.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-k"/);
  });

  it('honours initialScenario and starts medium on the famous analogy', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
    expect(markup).toContain('king − man + woman ≈ queen');
    expect(markup).toContain('data-analogy="true"');
  });

  it('shows the answer in the language of the page', () => {
    const it = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it', initialScenario: 'medium' }));
    expect(it).toContain('re − uomo + donna ≈ regina');
  });

  it('the easy scenario is a plain neighbour search: no relation arrows, a ranked list of 5 words', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('data-analogy="false"');
    expect(markup).not.toContain('we-map-relation');
    expect((markup.match(/<li><span class="we-rank-n">/g) ?? []).length).toBe(5);
  });

  it('the analogy view draws the relation arrow and its copy', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toContain('we-map-relation');
    expect(markup).toContain('we-map-applied');
  });

  it('explains the toy nature of the space in both modes and languages', () => {
    for (const lang of langs) {
      const full = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(full).toMatch(lang === 'it' ? /giocattolo/ : /[Tt]oy space/);
      const preview = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(preview).toMatch(lang === 'it' ? /giocattolo/ : /[Tt]oy space/);
    }
  });

  it('every SVG attribute is a finite number', () => {
    for (const mode of ['preview', 'full'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode, lang: 'en', initialScenario: 'hard' }));
      for (const [, value] of markup.matchAll(/\b(?:cx|cy|x1|x2|y1|y2|x|y|r)="([^"]*)"/g)) {
        expect(Number.isFinite(Number(value)), value).toBe(true);
      }
    }
  });
});
