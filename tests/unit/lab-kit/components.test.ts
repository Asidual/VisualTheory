import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ContourPlot from '../../../src/components/lab-kit/ContourPlot';
import EpochPlayer from '../../../src/components/lab-kit/EpochPlayer';
import GuidedPrompt from '../../../src/components/lab-kit/GuidedPrompt';
import Legend from '../../../src/components/lab-kit/Legend';
import Plot2D from '../../../src/components/lab-kit/Plot2D';
import Readout from '../../../src/components/lab-kit/Readout';
import ScenarioPicker from '../../../src/components/lab-kit/ScenarioPicker';
import Slider from '../../../src/components/lab-kit/Slider';
import StepControls from '../../../src/components/lab-kit/StepControls';
import { MAX_PX, clampPx, polylinePath } from '../../../src/components/lab-kit/svg-utils';

const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);
const domain = { x: [-2, 2], y: [-2, 2] } as { x: [number, number]; y: [number, number] };

describe('svg-utils', () => {
  it('clamps coordinates to ±MAX_PX', () => {
    expect(clampPx(1e12)).toBe(MAX_PX);
    expect(clampPx(-Infinity)).toBe(-MAX_PX);
    expect(clampPx(12.5)).toBe(12.5);
  });
  it('drops non-finite points from a polyline', () => {
    expect(polylinePath([[0, 0], [NaN, 3], [10, Infinity], [20, 5]])).toBe('M0 0L20 5');
    expect(polylinePath([])).toBe('');
  });
  it('clamps huge coordinates inside the path', () => {
    expect(polylinePath([[0, 0], [1e30, -1e30]])).toBe(`M0 0L${MAX_PX} -${MAX_PX}`);
  });
});

describe('Slider', () => {
  it('renders a range input on the 0..1000 scale with value text and an output', () => {
    const markup = html(
      h(Slider, { id: 'lr', label: 'Learning rate', value: 0.1, min: 0.001, max: 2, scale: 'log', onChange: () => {} }),
    );
    expect(markup).toContain('type="range"');
    expect(markup).toContain('max="1000"');
    expect(markup).toContain('aria-valuetext="0.1"');
    expect(markup).toContain('data-testid="lr-value"');
    const inputId = markup.match(/<input[^>]*id="([^"]+)"/)?.[1];
    expect(inputId).toMatch(/-lr$/);
    expect(markup).toContain(`for="${inputId}"`);
  });
  it('gives two sliders with the same id different DOM ids (preview + full lab on one page)', () => {
    const props = { id: 'lr', label: 'η', value: 0.1, min: 0.001, max: 2, onChange: () => {} };
    const markup = html(h('div', null, h(Slider, props), h(Slider, props)));
    const found = [...markup.matchAll(/<input[^>]*id="([^"]+)"/g)].map((m) => m[1]);
    expect(found).toHaveLength(2);
    expect(new Set(found).size).toBe(2);
  });
  it('uses the custom formatter', () => {
    const markup = html(h(Slider, { id: 'x', label: 'x', value: 1, min: 0, max: 2, format: (v) => `${v} units`, onChange: () => {} }));
    expect(markup).toContain('aria-valuetext="1 units"');
  });
});

describe('StepControls', () => {
  const props = { lang: 'it' as const, playing: false, atEnd: false, step: 3, total: 69, speed: 1 as const };
  it('shows the step counter and the labelled buttons', () => {
    const markup = html(h(StepControls, { ...props, onPlayPause() {}, onStep() {}, onReset() {}, onSpeed() {} }));
    expect(markup).toContain('Passo 3 di 69');
    expect(markup).toContain('Avvia');
    expect(markup).toContain('Un passo');
    expect(markup).toContain('Ricomincia');
  });
  it('switches the play label to pause and disables stepping at the end', () => {
    const markup = html(h(StepControls, { ...props, lang: 'en', playing: true, atEnd: true, onPlayPause() {}, onStep() {}, onReset() {}, onSpeed() {} }));
    expect(markup).toContain('Pause');
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>[^]*One step/);
  });
});

describe('ScenarioPicker', () => {
  it('renders three tabs labelled "<difficulty> · <title>" with the selected one marked', () => {
    const markup = html(
      h(ScenarioPicker, {
        lang: 'it',
        scenarios: [
          { id: 'easy', title: { it: 'La ciotola', en: 'The bowl' } },
          { id: 'medium', title: { it: 'La valle', en: 'The valley' } },
          { id: 'hard', title: { it: 'Due valli', en: 'Two valleys' } },
        ],
        value: 'medium',
        onChange: () => {},
      }),
    );
    expect(markup).toContain('role="tablist"');
    expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
    expect(markup).toContain('Facile · La ciotola');
    expect(markup).toContain('Medio · La valle');
    expect(markup).toContain('Difficile · Due valli');
    expect((markup.match(/aria-selected="true"/g) ?? []).length).toBe(1);
  });
});

describe('GuidedPrompt', () => {
  it('hides the explanation until the prompt is applied', () => {
    const base = { lang: 'en' as const, text: 'Try 1.05', explanation: 'It blows up', onApply() {} };
    const before = html(h(GuidedPrompt, { ...base, applied: false }));
    expect(before).toContain('data-testid="guided-prompt"');
    expect(before).toContain('Try it');
    expect(before).not.toContain('guided-explanation');
    const after = html(h(GuidedPrompt, { ...base, applied: true }));
    expect(after).toContain('data-testid="guided-explanation"');
    expect(after).toContain('What happened');
    expect(after).toContain('It blows up');
  });
});

describe('Readout', () => {
  it('renders KaTeX labels and values with test ids', () => {
    const markup = html(h(Readout, { items: [{ label: String.raw`\mathcal{L}`, value: '0.5', testId: 'r-loss' }] }));
    expect(markup).toContain('data-testid="lab-readout"');
    expect(markup).toContain('katex');
    expect(markup).toContain('data-testid="r-loss"');
    expect(markup).toContain('0.5');
  });
});

describe('Legend', () => {
  it('renders the swatches and the reading guide', () => {
    const markup = html(h(Legend, { lang: 'it', items: [{ swatchClass: 'lk-swatch-path', label: 'Percorso' }], howToRead: 'Leggi così' }));
    expect(markup).toContain('Legenda');
    expect(markup).toContain('Come leggere il grafico');
    expect(markup).toContain('lk-swatch-path');
    expect(markup).toContain('Leggi così');
  });
});

describe('EpochPlayer', () => {
  it('shows the epoch counter and a slider bounded by the number of frames', () => {
    const markup = html(h(EpochPlayer, { lang: 'en', frame: 4, total: 20, playing: false, onFrame() {}, onPlayPause() {} }));
    expect(markup).toContain('Epoch 5 of 20');
    expect(markup).toContain('max="19"');
  });
});

describe('ContourPlot', () => {
  const f = (x: number, y: number) => x * x + y * y;

  it('renders an accessible SVG with contour bands', () => {
    const markup = html(h(ContourPlot, { f, domain, ariaLabel: 'Bowl', testId: 'chart' }));
    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="Bowl"');
    expect(markup).toContain('viewBox="0 0 400 400"');
    expect(markup).toContain('data-testid="chart"');
    expect((markup.match(/class="lk-contour-line"/g) ?? []).length).toBeGreaterThan(5);
  });

  it('never emits NaN or Infinity, even for a path that diverged', () => {
    const markup = html(
      h(ContourPlot, {
        f,
        domain,
        ariaLabel: 'x',
        paths: [{ points: [[1, 1], [NaN, 2], [1e30, -1e30], [Infinity, 0], [3, 3]], className: 'lk-path', label: 'p' }],
        markers: [
          { at: [1e40, 1e40], kind: 'end', label: 'end' },
          { at: [NaN, 0], kind: 'start', label: 'broken' },
          { at: [0, 0], kind: 'min', label: 'min' },
        ],
      }),
    );
    expect(markup).not.toMatch(/NaN|Infinity/);
    expect(markup).not.toMatch(/\d{7,}/); // nothing beyond the 1e5 clamp
    expect(markup).toContain('lk-marker-min');
    expect(markup).not.toContain('broken');
  });

  it('survives a function that is non-finite on part of the domain', () => {
    const markup = html(h(ContourPlot, { f: (x, y) => (x > 0 ? NaN : x * x + y * y), domain, ariaLabel: 'x' }));
    expect(markup).not.toMatch(/NaN|Infinity/);
  });

  it('survives a constant function (no contours at all)', () => {
    expect(() => html(h(ContourPlot, { f: () => 1, domain, ariaLabel: 'x' }))).not.toThrow();
  });

  it('makes the chart pickable only when onPick is given', () => {
    expect(html(h(ContourPlot, { f, domain, ariaLabel: 'x' }))).not.toContain('lk-pickable');
    expect(html(h(ContourPlot, { f, domain, ariaLabel: 'x', onPick() {} }))).toContain('lk-pickable');
  });
});

describe('Plot2D', () => {
  it('renders axes labels and a line for the series', () => {
    const markup = html(
      h(Plot2D, {
        series: [{ points: [[0, 1], [1, 0.5], [2, 0.25]], className: 'lk-series-loss', label: 'loss' }],
        xLabel: 'step',
        yLabel: 'loss',
        ariaLabel: 'Loss chart',
        cursorX: 1,
      }),
    );
    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="Loss chart"');
    expect(markup).toContain('>step<');
    expect(markup).toContain('lk-cursor-line');
    expect(markup).toContain('lk-cursor-dot');
    expect(markup).not.toMatch(/NaN|Infinity/);
  });

  it('filters non-finite values and, on a log axis, non-positive ones', () => {
    const markup = html(
      h(Plot2D, {
        series: [{ points: [[0, 1], [1, 0], [2, -3], [3, NaN], [4, Infinity], [5, 1e-3], [6, 1e7]], className: 'c', label: 'l' }],
        xLabel: 'k',
        yLabel: 'L',
        yScale: 'log',
        ariaLabel: 'a',
      }),
    );
    expect(markup).not.toMatch(/NaN|Infinity/);
    expect(markup).toContain('lk-line');
  });

  it('renders an empty chart without throwing', () => {
    expect(() => html(h(Plot2D, { series: [], xLabel: 'x', yLabel: 'y', ariaLabel: 'a', yScale: 'log' }))).not.toThrow();
    expect(() => html(h(Plot2D, { series: [{ points: [[0, 5]], className: 'c', label: 'l' }], xLabel: 'x', yLabel: 'y', ariaLabel: 'a' }))).not.toThrow();
  });
});
