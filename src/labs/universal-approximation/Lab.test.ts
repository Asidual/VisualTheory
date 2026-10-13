import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { DEFAULT_POINTS, M_MAX, M_MIN, fitNetwork, targetIds } from './model';
import { scenarios } from './scenarios';
import UaChart from './UaChart';

describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no legend, prompts or buttons`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="universal-approximation"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect((markup.match(/<(input|button|select|textarea)\b/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('role="slider"');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    it(`full (${lang}): scenarios, slider, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect((markup.match(/data-target="/g) ?? []).length).toBe(targetIds.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('the first range input of the full lab is the neuron-count slider', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-neurons"/);
    expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
  });

  it('the readout shows the number of neurons, so it reacts to the slider at once', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toMatch(/data-testid="readout-m">1</);
  });

  it('honours initialScenario', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toMatch(/id="scenario-tab-hard"[^>]*aria-selected="true"/);
    expect(markup).toContain('data-outcome="stuck"');
  });

  it('the easy scenario starts rough and with the pieces shown', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'it' }));
    expect(markup).toContain('data-outcome="rough"');
    expect(markup).toContain('class="ua-piece"');
  });
});

describe('UaChart', () => {
  const render = (m: number, handles: boolean, showPieces = false) =>
    renderToStaticMarkup(
      h(UaChart, {
        fit: fitNetwork('custom', m, DEFAULT_POINTS),
        points: DEFAULT_POINTS,
        showPieces,
        ariaLabel: 'chart',
        handles: handles
          ? { onChange: () => undefined, group: 'points', label: (k, x) => `point ${k + 1} at ${x}`, valueText: (y) => `y = ${y}` }
          : undefined,
      }),
    );

  it('draws 7 keyboard-focusable vertical sliders for the control points', () => {
    const markup = render(10, true);
    expect((markup.match(/role="slider"/g) ?? []).length).toBe(7);
    expect((markup.match(/tabindex="0"/g) ?? []).length).toBe(7);
    expect(markup).toContain('aria-valuemin="-1"');
    expect(markup).toContain('aria-valuemax="1"');
    expect(markup).toContain('aria-valuenow="0.6"');
    expect(markup).toContain('aria-orientation="vertical"');
  });

  it('draws no handles by default and one dashed piece per neuron on request', () => {
    expect(render(10, false)).not.toContain('role="slider"');
    expect((render(10, false, true).match(/class="ua-piece"/g) ?? []).length).toBe(10);
    expect((render(10, false, false).match(/class="ua-piece"/g) ?? []).length).toBe(0);
  });

  it('draws one knot marker per neuron, for every width, without non-finite numbers', () => {
    for (const target of targetIds) {
      for (const m of [M_MIN, 2, 7, 25, M_MAX]) {
        const markup = renderToStaticMarkup(
          h(UaChart, { fit: fitNetwork(target, m, DEFAULT_POINTS), points: DEFAULT_POINTS, showPieces: true, ariaLabel: 'chart' }),
        );
        expect((markup.match(/class="ua-knot"/g) ?? []).length).toBe(m);
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it('hides the largest-error marker when the fit is exact', () => {
    const exact = renderToStaticMarkup(
      h(UaChart, { fit: fitNetwork('triangle', 3), points: DEFAULT_POINTS, showPieces: false, ariaLabel: 'chart' }),
    );
    expect(exact).not.toContain('ua-maxerr');
    const rough = renderToStaticMarkup(
      h(UaChart, { fit: fitNetwork('triangle', 4), points: DEFAULT_POINTS, showPieces: false, ariaLabel: 'chart' }),
    );
    expect(rough).toContain('ua-maxerr');
  });
});
