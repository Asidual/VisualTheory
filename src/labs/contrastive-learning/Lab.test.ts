import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { CLASS_COLORS, CLASS_COLORS_DARK, CLASS_COLORS_LIGHT, SIMCLR_PICK } from './palette';
import { scenarios } from './scenarios';

const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));

describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = render({ mode: 'preview', lang });
      expect(markup).toContain('data-lab-id="contrastive-learning"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    scenarios.forEach((scenario) => {
      it(`full, ${scenario.id} (${lang}): tabs, sliders, readout, status, prompts, legend, no NaN`, () => {
        const markup = render({ mode: 'full', lang, initialScenario: scenario.id });
        expect(markup).toContain('data-mode="full"');
        expect(markup).toContain(`data-scenario="${scenario.id}"`);
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(2);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect(markup).toContain('data-testid="lab-chart"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      });
    });
  }

  it('the first range input is the temperature in every scenario', () => {
    for (const s of scenarios) {
      const markup = render({ mode: 'full', lang: 'en', initialScenario: s.id });
      expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-tau"/);
    }
  });

  it('the first scenario starts on item 1 with the numbers of the worked example', () => {
    const markup = render({ mode: 'full', lang: 'en' });
    expect(markup).toMatch(/data-testid="readout-hard">2</);
    expect(markup).toMatch(/data-testid="readout-ppos">0\.444</);
  });

  it('the untrained SimCLR and CLIP scenarios show a dash for the loss before the first step', () => {
    const medium = render({ mode: 'full', lang: 'en', initialScenario: 'medium' });
    expect(medium).toMatch(/data-testid="readout-loss">—</);
    expect(medium).toMatch(/data-testid="readout-step">0 \/ 300</);
    const hard = render({ mode: 'full', lang: 'en', initialScenario: 'hard' });
    expect(hard).toMatch(/data-testid="readout-loss">—</);
    expect(hard).toMatch(/data-testid="readout-rows">—</);
  });

  it('no subtitle contains a Greek letter (subtitles are rendered in capitals)', () => {
    for (const lang of langs) {
      for (const s of scenarios) {
        const markup = render({ mode: 'full', lang, initialScenario: s.id });
        for (const m of markup.matchAll(/<h4 class="lab-subtitle">([^<]*)<\/h4>/g)) {
          expect(m[1], m[1]).not.toMatch(/[Ͱ-Ͽ]/);
        }
      }
    }
  });

  it('no subtitle contains a one-letter symbol (rendered in capitals, "a" would read "À")', () => {
    for (const lang of langs) {
      for (const s of scenarios) {
        const markup = render({ mode: 'full', lang, initialScenario: s.id });
        for (const m of markup.matchAll(/<h4 class="lab-subtitle">([^<]*)<\/h4>/g)) {
          expect(m[1], m[1]).not.toMatch(/(^|[\s(,])[A-Za-z](?=[\s,):]|$)/);
        }
      }
    }
  });

  it('the SimCLR legend swatches match the markers (shapes) and the alignment line (dotted)', () => {
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'medium' });
    for (const shape of ['circle', 'square', 'triangle', 'diamond']) expect(markup).toContain(`cl-swatch-${shape}`);
    expect(markup).toMatch(/lk-swatch-dashed cl-swatch-dotted cl-series-align/);
  });

  it('the positive link is drawn after the markers, so that a short link stays visible', () => {
    for (const mode of ['preview', 'full'] as const) {
      const markup = render({ mode, lang: 'en' });
      const svg = markup.slice(markup.indexOf('<svg'), markup.indexOf('</svg>'));
      expect(svg.lastIndexOf('cl-link-pos'), mode).toBeGreaterThan(svg.lastIndexOf('<circle'));
    }
  });
});

describe('palette', () => {
  const css = readFileSync(resolve(import.meta.dirname, 'contrastive.css'), 'utf8').toLowerCase();
  const block = (selector: string): string => {
    const start = css.indexOf(`${selector} {`);
    expect(start, selector).toBeGreaterThanOrEqual(0);
    return css.slice(start, css.indexOf('}', start));
  };
  const hexes = (text: string): string[] => [...text.matchAll(/--cl-c\d: (#[0-9a-f]{6});/g)].map((m) => m[1]);
  it('contrastive.css defines the six class colors of each theme, as in palette.ts', () => {
    expect(hexes(block('.cl-lab'))).toEqual([...CLASS_COLORS_LIGHT]);
    expect(hexes(block(":root[data-theme='dark'] .cl-lab"))).toEqual([...CLASS_COLORS_DARK]);
    expect(SIMCLR_PICK.every((k) => k < CLASS_COLORS.length)).toBe(true);
  });
  it('the markers, bars and swatches read the custom properties', () => {
    CLASS_COLORS.forEach((ref, k) => {
      expect(ref).toBe(`var(--cl-c${k})`);
      expect(css, `swatch ${k}`).toMatch(new RegExp(`\\.cl-swatch-c${k},\\s*\\.cl-bar-c${k} \\{\\s*color: var\\(--cl-c${k}\\);`));
    });
  });
  it('every class color has a contrast of at least 3:1 against the backgrounds of its theme', () => {
    const lum = (hex: string): number => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string): number => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const themes = [
      { colors: CLASS_COLORS_LIGHT, backgrounds: ['#f4efe4', '#fbf8f1', '#ebe3d3'] },
      { colors: CLASS_COLORS_DARK, backgrounds: ['#14211d', '#1b2b26', '#233630'] },
    ];
    for (const { colors, backgrounds } of themes) {
      for (const color of colors) for (const bg of backgrounds) expect(contrast(color, bg), `${color} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('uses only tokens of global.css for the other colors', () => {
    const tokens = new Set(readFileSync(resolve(import.meta.dirname, '../../styles/global.css'), 'utf8').match(/--[a-z0-9-]+(?=:)/g));
    for (const m of css.matchAll(/var\((--[a-z0-9-]+)\)/g)) {
      if (/^--cl-c\d$/.test(m[1])) continue;
      expect(tokens.has(m[1]), m[1]).toBe(true);
    }
  });
});
