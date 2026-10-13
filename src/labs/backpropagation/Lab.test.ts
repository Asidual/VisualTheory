import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import GraphView, { graphSize } from './GraphView';
import Lab from './Lab';
import { backward, forward, gradsAfter, graphs, linearGraph, sharedGraph, timeline } from './model';
import { scenarios } from './scenarios';

const linearValues = forward(linearGraph, { w: 2, x: 3, b: 1, y: 10 });
const linearBackward = backward(linearGraph, linearValues);

function renderGraph(forwardDone: number, backwardDone: number): string {
  return renderToStaticMarkup(
    h(GraphView, {
      graph: linearGraph,
      values: linearValues,
      forwardDone,
      grads: gradsAfter(linearBackward.steps, backwardDone),
      backwardDone,
      backSteps: linearBackward.steps,
      ariaLabel: 'graph',
      regionLabel: 'region',
    }),
  );
}

describe('GraphView', () => {
  it('before the forward pass only the leaves have a value', () => {
    const markup = renderGraph(0, 0);
    expect(markup).toContain('data-node="w"');
    expect((markup.match(/>\?</g) ?? []).length).toBe(4); // m, p, e, L are still unknown
    expect(markup).not.toContain('∂L/∂');
  });

  it('after the forward pass every node shows its value', () => {
    const markup = renderGraph(4, 0);
    expect(markup).not.toContain('>?<');
    for (const value of ['>6<', '>7<', '>-3<', '>9<']) expect(markup).toContain(value);
  });

  it('highlights the node that was just computed', () => {
    expect(renderGraph(2, 0)).toMatch(/class="bp-node bp-node-op bp-node-forward"/);
    expect(renderGraph(4, 1)).not.toContain('bp-node-forward');
  });

  it('backward: the seed shows dL/dL = 1, then gradients and local derivatives appear on the edges', () => {
    const seed = renderGraph(4, 1);
    expect(seed).toContain('∂L/∂L');
    expect(seed).not.toContain('bp-edge-label');

    const afterL = renderGraph(4, 2);
    expect(afterL).toContain('×-6'); // ∂L/∂e = 2e
    expect(afterL).toContain('bp-node-backward');

    const done = renderGraph(4, 5);
    for (const text of ['>-18<', '>-12<', '>-6<', '>6<']) expect(done).toContain(text);
    expect(done).toContain('×3'); // ∂m/∂w = x
    expect(done).not.toMatch(/NaN|Infinity/);
  });

  it('two graphs on one page never share marker ids', () => {
    const ids = (markup: string) => [...markup.matchAll(/<marker id="([^"]+)"/g)].map((m) => m[1]);
    const both = renderToStaticMarkup(h('div', null, h(GraphView, graphProps()), h(GraphView, graphProps())));
    const all = ids(both);
    expect(all).toHaveLength(4);
    expect(new Set(all).size).toBe(4);
  });

  it('graphSize fits every node', () => {
    for (const graph of Object.values(graphs)) {
      const { width, height } = graphSize(graph);
      expect(width).toBeGreaterThan(300);
      expect(height).toBeGreaterThan(100);
    }
    expect(graphSize(sharedGraph).width).toBeGreaterThan(graphSize(linearGraph).width);
  });
});

function graphProps() {
  return {
    graph: linearGraph,
    values: linearValues,
    forwardDone: 4,
    grads: {},
    backwardDone: 0,
    backSteps: linearBackward.steps,
    ariaLabel: 'graph',
    regionLabel: 'region',
  };
}

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one graph, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="backpropagation"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect((markup.match(/<button/g) ?? []).length).toBe(0);
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, sliders, readout, status, controls, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-step-count"');
      expect(markup).toContain('data-testid="bp-explanation"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    for (const scenario of scenarios) {
      it(`full (${lang}) renders the ${scenario.id} scenario`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: scenario.id }));
        expect(markup).toMatch(new RegExp(`id="scenario-tab-${scenario.id}"[^>]*aria-selected="true"`));
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        // 4-5 leaves, plus the learning rate.
        const leafCount = Object.keys(scenario.params.leaves).length;
        expect((markup.match(/type="range"/g) ?? []).length).toBe(leafCount + 1);
        expect((markup.match(/data-node="/g) ?? []).length).toBe(graphs[scenario.graph].nodes.length);
        expect(markup).not.toMatch(/NaN|Infinity/);
      });
    }
  }

  it('the first range input of the full lab is the weight w, then the other parameter, the data and the learning rate', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    const ids = [...markup.matchAll(/<input[^>]*type="range"[^>]*id="([^"]+)"/g)].map((m) => m[1].split('-').pop());
    // attribute order differs between React versions: fall back to a looser read if needed
    const fallback = [...markup.matchAll(/<input[^>]*id="([^"]+)"[^>]*type="range"/g)].map((m) => m[1].split('-').pop());
    expect((ids.length > 0 ? ids : fallback).slice(0, 2)).toEqual(['w', 'b']);
  });

  it('the stage-0 readout shows the leaf values and no gradients yet', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('data-testid="readout-w"');
    expect(markup).toMatch(/data-testid="readout-grad-w">–</);
    expect(markup).toMatch(/data-testid="readout-loss">–</);
  });

  it('the timeline lengths match the graph', () => {
    expect(timeline(linearGraph).total).toBe(9);
  });
});
