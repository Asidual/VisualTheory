import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import BarList, { barDomain } from '../../../src/components/lab-kit/BarList';
import Heatmap, { darkTextOn, heatColor, heatDomain } from '../../../src/components/lab-kit/Heatmap';
import Histogram, { binSamples } from '../../../src/components/lab-kit/Histogram';
import Plot2D from '../../../src/components/lab-kit/Plot2D';
import Readout from '../../../src/components/lab-kit/Readout';
import { Tex, renderTex } from '../../../src/components/lab-kit/tex';

const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);
const noBadNumbers = (markup: string) => expect(markup).not.toMatch(/NaN|Infinity/);

describe('tex (KaTeX loaded eagerly on the server)', () => {
  it('renders TeX on the server, so the static HTML always has the formula', () => {
    expect(renderTex(String.raw`\frac{a}{b}`)).toContain('class="katex"');
    expect(html(h(Tex, { tex: 'x^2', as: 'dt', output: 'htmlAndMathml' }))).toMatch(/^<dt><span class="katex"><span class="katex-mathml"><math/);
  });
  it('the Readout labels are rendered with KaTeX', () => {
    expect(html(h(Readout, { items: [{ label: String.raw`\eta`, value: '0.1' }] }))).toContain('<math');
  });
  it('a TeX error never throws', () => {
    expect(() => renderTex(String.raw`\frac{`)).not.toThrow();
  });
});

describe('Heatmap', () => {
  const values = [
    [0.1, 0.9],
    [0.5, Number.NaN],
  ];
  it('default domains: [min, max] sequential, symmetric diverging', () => {
    expect(heatDomain(values, 'sequential')).toEqual([0.1, 0.9]);
    expect(heatDomain([[-0.5, 2]], 'diverging')).toEqual([-2, 2]);
    expect(heatDomain([], 'sequential')).toEqual([0, 1]);
    expect(heatDomain([[3, 3]], 'sequential')).toEqual([2.5, 3.5]);
  });
  it('diverging colors: blue below zero, red above, light at zero', () => {
    const blue = heatColor(-1, [-1, 1], 'diverging');
    const red = heatColor(1, [-1, 1], 'diverging');
    expect(blue).not.toBe(red);
    expect(darkTextOn(heatColor(0, [-1, 1], 'diverging'))).toBe(true);
    // viridis: dark purple at the bottom (light text), yellow at the top (dark text)
    expect(darkTextOn(heatColor(0, [0, 1], 'sequential'))).toBe(false);
    expect(darkTextOn(heatColor(1, [0, 1], 'sequential'))).toBe(true);
  });
  it('draws one cell per value, prints values, marks NaN cells and the selection', () => {
    const markup = html(
      h(Heatmap, { values, rowLabels: ['a', 'b'], colLabels: ['x', 'y'], selected: { row: 1 }, scaleLabel: 'peso', ariaLabel: 'map', testId: 'hm' }),
    );
    expect(markup.match(/class="lk-heat-cell/g)).toHaveLength(4);
    expect(markup).toContain('lk-heat-nan');
    expect(markup).toContain('>0.9<');
    expect(markup).toContain('lk-heat-outline');
    expect(markup).toContain('linearGradient');
    expect(markup).toContain('data-testid="hm"');
    noBadNumbers(markup);
  });
  it('an empty matrix renders without NaN', () => {
    noBadNumbers(html(h(Heatmap, { values: [], ariaLabel: 'empty' })));
  });
});

describe('BarList', () => {
  it('the domain always contains 0', () => {
    expect(barDomain([{ label: 'a', value: 0.3 }, { label: 'b', value: 0.6 }])).toEqual([0, 0.6]);
    expect(barDomain([{ label: 'a', value: -2 }, { label: 'b', value: 1 }])).toEqual([-2, 1]);
    expect(barDomain([])).toEqual([0, 1]);
  });
  it('draws a bar, a label and a value per item; a zero line for negative values', () => {
    const markup = html(
      h(BarList, {
        items: [
          { label: 'gatto', value: 0.62, reference: 0.4 },
          { label: 'cane', value: -0.2, className: 'lk-series-loss' },
          { label: 'nan', value: Number.NaN },
        ],
        highlight: 0,
        ariaLabel: 'bars',
      }),
    );
    expect(markup.match(/class="lk-bar( |")/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(markup).toContain('gatto');
    expect(markup).toContain('0.62');
    expect(markup).toContain('lk-bar-ref');
    expect(markup).toContain('lk-bar-strong');
    expect(markup).toContain('lk-axis-line');
    expect(markup).toContain('>—<');
    noBadNumbers(markup);
  });
});

describe('Histogram', () => {
  it('bins samples, counting the ones outside the domain apart', () => {
    const { bins, outside } = binSamples([0, 0.1, 0.5, 0.99, 1, 2, Number.NaN], [0, 1], 2);
    expect(bins.map((b) => b.count)).toEqual([2, 3]);
    expect(outside).toBe(2);
    // density integrates to the share of samples inside the domain
    expect(bins.reduce((s, b) => s + b.density * (b.x1 - b.x0), 0)).toBeCloseTo(5 / 7);
  });
  it('renders bars and a density curve without NaN, also with no samples', () => {
    const curve = Array.from({ length: 21 }, (_, i) => [-3 + i * 0.3, Math.exp(-((-3 + i * 0.3) ** 2) / 2) / Math.sqrt(2 * Math.PI)] as const);
    const markup = html(
      h(Histogram, { samples: [-1, 0, 0, 0.2, 1.5], domain: [-3, 3], bins: 12, curves: [{ points: curve, className: 'lk-series-loss', label: 'N(0,1)' }], xLabel: 'x', yLabel: 'densità', ariaLabel: 'hist' }),
    );
    expect(markup).toContain('lk-hist-bar');
    expect(markup).toContain('lk-line');
    noBadNumbers(markup);
    noBadNumbers(html(h(Histogram, { samples: [], domain: [0, 1], xLabel: 'x', yLabel: 'y', ariaLabel: 'empty' })));
  });
});

describe('Plot2D bands and cursor', () => {
  const series = [
    { points: [[0, 0], [1, 1], [2, 4]] as const, className: 'lk-path', label: 'a' },
    { points: [[0, 1], [1, 2], [2, 3]] as const, className: 'lk-series-loss', label: 'b' },
  ];
  it('draws a band clipped to the x domain, with its label', () => {
    const markup = html(h(Plot2D, { series, bands: [{ from: 1.5, to: 9, className: 'lk-series-loss', label: 'saturazione' }], xLabel: 'x', yLabel: 'y', ariaLabel: 'p' }));
    expect(markup).toContain('lk-band');
    expect(markup).toContain('saturazione');
    noBadNumbers(markup);
  });
  it('cursorAll puts a dot on every series', () => {
    const one = html(h(Plot2D, { series, cursorX: 1, xLabel: 'x', yLabel: 'y', ariaLabel: 'p' }));
    const all = html(h(Plot2D, { series, cursorX: 1, cursorAll: true, xLabel: 'x', yLabel: 'y', ariaLabel: 'p' }));
    expect(one.match(/lk-cursor-dot/g)).toHaveLength(1);
    expect(all.match(/lk-cursor-dot/g)).toHaveLength(2);
  });
});
