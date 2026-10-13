import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import Lab from './Lab';
import { layout } from './NetworkDiagram';
import { networks } from './model';
import { scenarios } from './scenarios';

describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no legend, prompts or buttons`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-lab-id="mlp"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      // The neurons are not focusable in the preview; the only tab stop is the scroll region around the diagram.
      expect(markup).not.toMatch(/<g[^>]*tabindex/);
      expect((markup.match(/tabindex/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const id of scenarioIds) {
      it(`full (${lang}, ${id}): scenarios, sliders, readout, status, prompts, legend, diagram and matrices`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: id }));
        const scenario = scenarios.find((s) => s.id === id)!;
        const net = networks[scenario.params.network];
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect(markup).toContain('data-testid="mlp-neuron-panel"');
        expect(markup).toContain('data-testid="mlp-matrix-panel"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
        // Every neuron except the inputs is a focusable button.
        const neurons = net.sizes.slice(1).reduce((a, b) => a + b, 0);
        expect((markup.match(/data-testid="neuron-\d+-\d+"/g) ?? []).length).toBe(neurons);
        // one range input per network input, plus the batch slider for the bigger networks
        const sliders = net.sizes[0] + (id === 'easy' ? 0 : 1);
        expect((markup.match(/type="range"/g) ?? []).length).toBe(sliders);
        // the KaTeX of the underbraced matrix equation is rendered on the server
        expect(markup).toContain('katex');
      });
    }
  }

  it('the first range input of the full lab is the first network input x₁', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-x1"/);
  });

  it('shows the real shapes in the hard scenario (batch 1 by default)', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en', initialScenario: 'hard' }));
    expect(markup).toContain('5×4'); // W of layer 1 is 5×4
    expect(markup).toContain('4-5-4-3');
    expect(markup).toContain('64 (4-5-4-3)');
  });
});

describe('diagram layout', () => {
  it('places one point per neuron, layers left to right, neurons top to bottom', () => {
    const { positions, height } = layout(networks.deep.sizes);
    expect(positions.map((c) => c.length)).toEqual([4, 5, 4, 3]);
    for (let l = 1; l < positions.length; l++) expect(positions[l][0].x).toBeGreaterThan(positions[l - 1][0].x);
    for (const column of positions) {
      for (let i = 1; i < column.length; i++) expect(column[i].y).toBeGreaterThan(column[i - 1].y);
      for (const p of column) {
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(height);
      }
    }
  });

  it('centres each column on the same axis', () => {
    const { positions } = layout([2, 5, 3]);
    const mid = (column: { y: number }[]) => (column[0].y + column[column.length - 1].y) / 2;
    expect(mid(positions[0])).toBeCloseTo(mid(positions[1]), 9);
    expect(mid(positions[2])).toBeCloseTo(mid(positions[1]), 9);
  });
});
