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
      expect(markup).toContain('data-lab-id="lr-schedules"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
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
      expect((markup.match(/class="lk-plot lk-plot2d"/g) ?? []).length).toBe(2);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });
    it(`full (${lang}): the uppercased subtitles hold no Greek letters, and the formula is in ${lang}`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      const subtitles = [...markup.matchAll(/<h4 class="lab-subtitle">([^<]*)<\/h4>/g)].map((m) => m[1]);
      expect(subtitles.length).toBeGreaterThan(0);
      for (const title of subtitles) expect(title).not.toMatch(/[Ͱ-Ͽ_]/);
      expect(markup).toContain(lang === 'it' ? 'dopo il warmup' : 'after the warmup');
      expect(markup).not.toContain(lang === 'it' ? 'afterwards' : 'dopo il warmup');
    });
  }

  it('the first range input of the full lab is the peak learning rate', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-eta-max"/);
  });

  it('honours initialScenario and shows the divergence of the hard scenario without NaN', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toContain('data-outcome="diverged"');
    expect(markup).toContain('∞');
    expect(markup).not.toMatch(/NaN|Infinity/);
  });

  it('segmented controls use aria-pressed buttons', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect((markup.match(/data-kind="/g) ?? []).length).toBe(4);
    expect((markup.match(/data-compare="/g) ?? []).length).toBe(3);
    expect(markup).toMatch(/aria-pressed="true"[^>]*data-kind="step"/);
  });
});
