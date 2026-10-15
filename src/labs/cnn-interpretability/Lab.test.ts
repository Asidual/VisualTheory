import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { langs } from '../../i18n';

// The server render shows the first frame of each mode. Two flavours: before the weights arrive (the real hook, no
// fetch on the server) and with the weights available (the data hook is replaced by the files of public/data).
const ready = { value: false };

vi.mock('../mnist-live/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../mnist-live/data')>();
  const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
  const files = Object.fromEntries(actual.FILES.map((name) => [name, JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'))])) as Parameters<typeof actual.parseData>[0];
  const data = actual.parseData(files)!;
  return {
    ...actual,
    useMnistData: () => (ready.value ? { state: { status: 'ready' as const, data }, retry() {} } : actual.useMnistData()),
  };
});

const { default: Lab } = await import('./Lab');
const { scenarios } = await import('./scenarios');

const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));
const readoutOf = (markup: string, id: string) => markup.match(new RegExp(`data-testid="${id}">([^<]*)<`))?.[1];

describe('Lab (server render, weights not loaded yet)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): two maps, one slider, nothing else to press, no legend or prompts`, () => {
      ready.value = false;
      const markup = render({ mode: 'preview', lang });
      expect(markup).toContain('data-lab-id="cnn-interpretability"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<canvas');
      expect(markup).toContain('data-testid="lab-chart"');
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).toMatch(/<input[^>]*type="range"/);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, method buttons, readout, status, prompts, legend; the first slider is the class`, () => {
      ready.value = false;
      const markup = render({ mode: 'full', lang });
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/data-method="/g) ?? []).length).toBe(6); // the root attribute and five buttons
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('role="status"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-class"/);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('shows a loading state and no error while the weights are on their way', () => {
    ready.value = false;
    const markup = render({ mode: 'full', lang: 'en' });
    expect(markup).toMatch(/class="ci-state" role="status"/);
    expect(markup).not.toContain('role="alert"');
  });

  it('honours initialScenario: the tab, the method and the controls of the hard scenario (gradient ascent)', () => {
    ready.value = false;
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'hard' });
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toMatch(/data-method="ascent"/);
    expect(markup).toMatch(/id="[^"]+-lambda"/);
    expect(markup).toMatch(/id="[^"]+-jitter"/);
    expect(markup).not.toMatch(/id="[^"]+-level"/);
  });

  it('keeps plain-text labels free of underscore subscripts and Greek letters in the uppercase headings', () => {
    ready.value = false;
    for (const lang of langs) {
      for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
        const markup = render({ mode: 'full', lang, initialScenario });
        for (const heading of markup.match(/<h4 class="lab-subtitle">[^<]*<\/h4>/g) ?? []) expect(heading).not.toMatch(/[α-ωΑ-Ω]/);
        expect(markup.replace(/<annotation[\s\S]*?<\/annotation>/g, '')).not.toMatch(/>[^<]*\w_\w[^<]*</);
      }
    }
  });
});

describe('Lab (server render, weights available)', () => {
  it('easy: the clean 3 is predicted with 100.0% and the readout is filled, with no NaN anywhere', () => {
    ready.value = true;
    const markup = render({ mode: 'full', lang: 'en' });
    expect(readoutOf(markup, 'readout-pred')).toBe('3');
    expect(readoutOf(markup, 'readout-prob')).toBe('100.0%');
    expect(readoutOf(markup, 'readout-class')).toBe('3');
    expect(readoutOf(markup, 'readout-score')).toBe('14');
    expect(markup).toContain('data-prediction="3"');
    expect(markup).toContain('data-status="neutral"');
    expect(markup).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('medium: Grad-CAM of the 2 that looks like a 7 shows 50 positive cells out of 64', () => {
    ready.value = true;
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'medium' });
    expect(markup).toContain('data-method="gradcam"');
    expect(readoutOf(markup, 'readout-metric')).toBe('50 / 64');
    expect(markup).toContain('data-testid="lab-alpha"');
    expect(markup).toContain('data-testid="lab-raw"');
    expect(markup).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('hard: before the first step of the ascent every readout except the step counter shows a dash', () => {
    ready.value = true;
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'hard' });
    expect(readoutOf(markup, 'readout-step')).toBe('0 / 60');
    for (const id of ['readout-score', 'readout-prob', 'readout-pred', 'readout-cos']) expect(readoutOf(markup, id), id).toBe('—');
    expect(markup).toContain('data-status="idle"');
    expect(markup).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('preview: Grad-CAM of the ambiguous 2/7 and a caption with the probability of the class', () => {
    ready.value = true;
    const markup = render({ mode: 'preview', lang: 'en' });
    expect(markup).toMatch(/Class 2: score z = 9\.09, probability 50\.8%\. Cells with evidence: 50 of 64\./);
    expect(markup).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('preview caption in Italian too', () => {
    ready.value = true;
    expect(render({ mode: 'preview', lang: 'it' })).toMatch(/Classe 2: punteggio z = 9\.09, probabilità 50\.8%\. Celle con evidenza: 50 su 64\./);
  });
});
