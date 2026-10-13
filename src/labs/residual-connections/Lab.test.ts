import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';
import { strings } from './strings';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="residual-connections"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(2);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('role="img"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('the first range input of the full lab is the depth (it changes the readout)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-depth"/);
  });

  it('shows the readout of both networks and the segmented controls', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    for (const id of ['readout-ratio-plain', 'readout-ratio-residual', 'readout-total-plain', 'readout-total-residual']) {
      expect(markup).toContain(`data-testid="${id}"`);
    }
    expect(markup).toContain('data-value="landscape"');
    expect(markup).toContain('data-value="relu"');
    expect(markup).toContain('data-value="both"');
  });

  it('honours initialScenario and reports the regimes of each scenario', () => {
    const regimes = {
      easy: ['balanced', 'balanced'],
      medium: ['vanishing', 'balanced'],
      hard: ['balanced', 'balanced'],
    } as const;
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario }));
      expect(markup).toMatch(new RegExp(`id="scenario-tab-${initialScenario}"[^>]*aria-selected="true"`));
      expect(markup).toContain(`data-regime-plain="${regimes[initialScenario][0]}"`);
      expect(markup).toContain(`data-regime-residual="${regimes[initialScenario][1]}"`);
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it('explains L = 2 only when it applies and never draws NaN in the chart paths', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).not.toContain(strings.noBlocks.en);
    expect(markup).toMatch(/<path[^>]*class="rc-line"[^>]*d="M[\d. L-]+"/);
  });
});

describe('texts', () => {
  const headings = (markup: string) => [...markup.matchAll(/<h4 class="lab-subtitle">([^<]*)<\/h4>/g)].map((m) => m[1]);

  it('keeps Greek letters out of the uppercase .lab-subtitle headings', () => {
    for (const lang of langs) {
      const found = headings(renderToStaticMarkup(h(Lab, { mode: 'full', lang })));
      expect(found.length).toBeGreaterThanOrEqual(3);
      for (const text of found) expect(text, text).not.toMatch(/[Ͱ-Ͽ]/);
    }
    for (const key of ['controlsTitle', 'promptsTitle', 'gradientTitle', 'landscapeTitle', 'curvesTitle', 'readoutTitle'] as const) {
      for (const lang of langs) expect(strings[key][lang], key).not.toMatch(/[Ͱ-Ͽ]/);
    }
  });

  it('has no underscore subscripts in plain text (they belong to KaTeX)', () => {
    const texts = JSON.stringify(strings);
    expect(texts).not.toMatch(/[A-Za-zͰ-Ͽ]_[A-Za-z0-9{]/);
    for (const s of scenarios) {
      for (const lang of langs) {
        const all = [s.description[lang], ...s.prompts.flatMap((p) => [p.text[lang], p.explanation[lang]])].join(' ');
        expect(all).not.toMatch(/[A-Za-zͰ-Ͽ]_[A-Za-z0-9{]/);
      }
    }
  });

  it('keeps the same placeholders in both languages', () => {
    const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const walk = (node: unknown, path: string) => {
      if (typeof node !== 'object' || node === null) return;
      const record = node as Record<string, unknown>;
      if (typeof record.it === 'string' && typeof record.en === 'string') {
        expect(names(record.it), path).toEqual(names(record.en));
        return;
      }
      for (const [key, value] of Object.entries(record)) walk(value, `${path}.${key}`);
    };
    walk(strings, 'strings');
  });
});
