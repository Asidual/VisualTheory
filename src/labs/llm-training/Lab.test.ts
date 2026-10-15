import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { formatNumber } from '../../components/lab-kit/format';
import { nextSliderValue } from '../../components/lab-kit/scale';
import { BETA_RANGE } from './model';
import PipelinePanel from './PipelinePanel';
import { scenarios } from './scenarios';
import { strings } from './strings';

function collect(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collect(v, out);
  return out;
}

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, nothing else to click`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="llm-training"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    for (const id of ['easy', 'medium', 'hard'] as const) {
      it(`full (${lang}, ${id}): scenarios, sliders, readout, status, prompts, legend and the pipeline`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: id }));
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect((markup.match(/data-testid="lab-readout"/g) ?? []).length).toBe(1);
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect(markup).toContain('data-testid="lt-pipeline"');
        const prompts = scenarios.find((s) => s.id === id)!.prompts.length;
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(prompts);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
        expect(markup).not.toContain('katex-error');
      });
    }
  }

  it('has plain-text strings without underscores or carets (π_ref is rendered with a real subscript)', () => {
    for (const text of collect(strings)) expect(text.replace(/_ref/g, '')).not.toMatch(/[_^]/);
    for (const s of scenarios) {
      for (const text of collect(s.description)) expect(text.replace(/_ref/g, '')).not.toMatch(/[_^]/);
      for (const p of s.prompts) for (const text of collect([p.text, p.explanation])) expect(text).not.toMatch(/[_^]/);
    }
  });

  it('the first range input of the full lab is the budget (easy) or β (hard)', () => {
    const easy = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(easy.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-budget"/);
    const hard = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(hard.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-beta"/);
  });

  it('shows "—" for the run quantities before the first DPO step', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/data-testid="readout-dpo-loss">—</);
    expect(markup).toMatch(/data-testid="readout-kl">—</);
    expect(markup).toMatch(/data-testid="readout-tv">—</);
  });

  it('renders the formula of every pipeline stage without KaTeX errors', () => {
    for (const stage of [0, 1, 2]) {
      const markup = renderToStaticMarkup(h(PipelinePanel, { lang: 'en', stage, onStage: () => {} }));
      expect(markup).toContain('katex');
      expect(markup).not.toContain('katex-error');
      expect(markup).toContain('data-stage="' + (stage + 1) + '"');
    }
  });

  it('honours initialScenario', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'medium' }));
    expect(markup).toMatch(/id="scenario-tab-medium"[^>]*aria-selected="true"/);
  });

  it('shows a different beta readout after every arrow press on the log slider', () => {
    let value: number = BETA_RANGE.min;
    const seen = [formatNumber(value)];
    for (let i = 0; i < 40; i++) {
      value = nextSliderValue(value, 1, BETA_RANGE.min, BETA_RANGE.max, 'log');
      seen.push(formatNumber(value));
    }
    expect(new Set(seen).size).toBe(seen.length);
  });
});
