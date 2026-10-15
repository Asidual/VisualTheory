import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { langs } from '../../i18n';

// The server render shows the first frame of each mode. Two flavours: before the network arrives (the real hook, no
// fetch on the server) and with the network available (the data hook is replaced by the files of public/data).
const ready = { value: false, failed: false };

vi.mock('../mnist-live/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../mnist-live/data')>();
  const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
  const files = Object.fromEntries(actual.FILES.map((name) => [name, JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'))])) as Parameters<typeof actual.parseData>[0];
  const data = actual.parseData(files)!;
  return {
    ...actual,
    useMnistData: () => (ready.failed ? { state: { status: 'error' as const }, retry() {} } : ready.value ? { state: { status: 'ready' as const, data }, retry() {} } : actual.useMnistData()),
  };
});

const { default: Lab } = await import('./Lab');
const { default: TrainView } = await import('./TrainView');
const { default: LinearView } = await import('./LinearView');
const { scenarios } = await import('./scenarios');
const { makeParams } = await import('./params');

const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));
const readoutOf = (markup: string, id: string) => markup.match(new RegExp(`data-testid="${id}">([^<]*)<`))?.[1];
const clean = (markup: string) => expect(markup).not.toMatch(/NaN|Infinity|undefined/);

describe('Lab (server render, network not loaded yet)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): three images, one slider, nothing else to press, no legend or prompts`, () => {
      ready.value = false;
      const markup = render({ mode: 'preview', lang });
      expect(markup).toContain('data-lab-id="adversarial-examples"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<canvas/g) ?? []).length).toBe(3);
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).toMatch(/<input[^>]*type="range"/);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      clean(markup);
    });

    it(`full (${lang}): scenarios, readout with dashes, status, prompts, legend; the first slider is ε`, () => {
      ready.value = false;
      const markup = render({ mode: 'full', lang });
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-eps"/);
      expect(readoutOf(markup, 'readout-linf')).toBe('—');
      expect(readoutOf(markup, 'readout-pred')).toBe('—');
      expect(markup).not.toContain('guided-explanation');
      clean(markup);
    });
  }
});

describe('Lab (server render, loading failed)', () => {
  it('preview and full: both offer «Try again» and the status badge says the data is missing, not that it is coming', () => {
    ready.value = false;
    ready.failed = true;
    try {
      const preview = render({ mode: 'preview', lang: 'en' });
      expect(preview).toContain('role="alert"');
      expect(preview).toMatch(/<button[^>]*>Try again<\/button>/);
      const full = render({ mode: 'full', lang: 'en', initialScenario: 'easy' });
      expect(full).toMatch(/<button[^>]*>Try again<\/button>/);
      expect(full).toContain('Data not loaded');
      expect(full).not.toContain('Waiting for the data');
      expect(full).toMatch(/lk-badge lk-badge-diverged/);
      clean(full);
    } finally {
      ready.failed = false;
    }
  });
});

describe('Lab (server render, network loaded)', () => {
  it('preview: the 9 at ε = 0.05 is still a 9 and the caption says so', () => {
    ready.value = true;
    const markup = render({ mode: 'preview', lang: 'en' });
    expect(markup).toContain('data-prediction="9"');
    expect(markup).toContain('ε = 0.05');
    clean(markup);
  });

  it('easy: ε = 0.10 gives L∞ 0.1 and a 99% → 92% story in the readout', () => {
    ready.value = true;
    const markup = render({ mode: 'full', lang: 'it', initialScenario: 'easy' });
    expect(readoutOf(markup, 'readout-linf')).toBe('0.1');
    expect(readoutOf(markup, 'readout-pred')).toBe('8');
    expect(readoutOf(markup, 'readout-conf')).toMatch(/^9\d\.\d%$/);
    expect(markup).toContain('lk-badge-diverged');
    expect((markup.match(/data-sample="/g) ?? []).length).toBe(16);
    clean(markup);
  });

  it('medium: opens on the last PGD image: step 10 / 10, L∞ 0.15, a 5', () => {
    ready.value = true;
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'medium' });
    // the stepper starts at the last image of the run
    expect(readoutOf(markup, 'readout-step')).toBe('10 / 10');
    expect(readoutOf(markup, 'readout-linf')).toBe('0.15');
    expect(readoutOf(markup, 'readout-pred')).toBe('5');
    expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[1].prompts.length);
    expect(markup).toContain('data-testid="lab-loss-chart"');
    expect(markup).toContain('data-testid="lab-curve"');
    clean(markup);
  });

  for (const lang of langs) {
    it(`hard (${lang}): the linear toy flips at n = 784 and ε = 0.02`, () => {
      ready.value = true;
      const markup = render({ mode: 'full', lang, initialScenario: 'hard' });
      expect(markup).toContain('data-toy="linear"');
      expect(readoutOf(markup, 'readout-dim')).toBe('784');
      expect(readoutOf(markup, 'readout-score-sign')).toBe('-0.561');
      expect(markup).toContain('lk-badge-diverged');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[2].prompts.length);
      clean(markup);
    });
  }
});

describe('plain-text strings', () => {
  it('the linear-toy reading guide writes the subscript as a character, not with an underscore', async () => {
    const { strings } = await import('./strings');
    for (const lang of langs) expect(strings.howToReadLinear[lang]).not.toContain('w_i');
  });
});

describe('the two toys of the hard scenario (server render)', () => {
  const props = { lang: 'en' as const, edit() {}, prompts: null, runKey: 0, autoStart: false };

  it('linear toy at the smallest dimension: no flip, no NaN', () => {
    const markup = renderToStaticMarkup(h(LinearView, { ...props, params: makeParams({ toy: 'linear', dim: 2, epsLinear: 0 }) }));
    expect(readoutOf(markup, 'readout-dim')).toBe('2');
    expect(markup).toContain('lk-badge-converged');
    clean(markup);
  });

  it('training toy before the first step: dashes in the accuracies, two decision plots, 60 points each', () => {
    const markup = renderToStaticMarkup(h(TrainView, { ...props, params: makeParams({ toy: 'train', epsTrain: 0.3 }) }));
    expect(readoutOf(markup, 'readout-step')).toBe('0 / 400');
    for (const id of ['readout-acc-std', 'readout-rob-std', 'readout-acc-adv', 'readout-rob-adv']) expect(readoutOf(markup, id), id).toBe('—');
    expect((markup.match(/class="adv-pt0"/g) ?? []).length + (markup.match(/class="adv-pt1"/g) ?? []).length).toBe(120);
    expect(markup).toContain('data-testid="lab-chart-adversarial"');
    clean(markup);
  });

  it('training toy with ε = 0: no squares are drawn', () => {
    const markup = renderToStaticMarkup(h(TrainView, { ...props, params: makeParams({ toy: 'train', epsTrain: 0 }) }));
    expect(markup).not.toContain('adv-sq');
    clean(markup);
  });
});
