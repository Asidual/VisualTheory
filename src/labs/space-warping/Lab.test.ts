import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import Lab from './Lab';
import WarpPlot from './WarpPlot';
import { warpFileSchema } from './data.schema';
import { boundarySegments, gridLines, mapPoint, stageCount } from './model';
import { scenarios } from './scenarios';
import { computeView } from './view';

const load = (id: string) =>
  warpFileSchema.parse(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../public/data/space-warping/${id}.json`), 'utf-8')));

// Server rendering has no data yet (the lab fetches it in an effect): it shows the loading frame of each mode.
describe('Lab (server render, before the data arrive)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no legend, prompts or buttons`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-lab-id="space-warping"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });

    for (const id of scenarioIds) {
      it(`full (${lang}, ${id}): scenarios, stage slider first, readout, status, prompts and legend`, () => {
        const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: id }));
        const scenario = scenarios.find((s) => s.id === id)!;
        expect(markup).toContain('data-mode="full"');
        expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
        expect(markup).toContain('data-testid="lab-readout"');
        expect(markup).toContain('data-testid="lab-status"');
        expect(markup).toContain('data-testid="lab-legend"');
        expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenario.prompts.length);
        expect(markup).not.toContain('guided-explanation');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
        expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-stage"/);
        expect(markup).toContain('type="checkbox"');
      });
    }
  }

  it('shows a loading message and a labelled placeholder chart before the data arrive', () => {
    const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang: 'en' }));
    expect(markup).toContain('Loading');
    expect(markup).toMatch(/role="img"[^>]*aria-label="Loading/);
  });
});

describe.each(scenarioIds)('WarpPlot with the real data (%s)', (id) => {
  const file = load(id);
  const last = file.frames[file.frames.length - 1];
  const stages = stageCount(last.layers);
  const lines = gridLines(file.meta.domain, 12, 40);
  const segments = boundarySegments(last.layers, file.meta.domain, 64);

  for (const stage of [0, stages / 2, stages]) {
    it(`renders every point and a finite drawing at stage ${stage}`, () => {
      const v = computeView(file.meta, last.layers, stage, false, lines, segments);
      const markup = renderToStaticMarkup(h(WarpPlot, { points: v.points, lines: v.lines, boundary: v.boundary, view: v.view, ariaLabel: 'x' }));
      const shapes = (markup.match(/<circle/g) ?? []).length + (markup.match(/<rect class="sw-point/g) ?? []).length;
      expect(shapes).toBe(file.meta.points.length);
      expect((markup.match(/sw-line-/g) ?? []).length).toBe(26);
      expect(markup).not.toMatch(/NaN|Infinity/);
      // the validation points are drawn hollow
      expect((markup.match(/sw-val/g) ?? []).length).toBe(file.meta.points.filter((p) => p.split === 'val').length);
    });
  }

  it('the decision boundary at the last stage is a straight line (the last neuron is a perceptron)', () => {
    const pts = segments.flatMap(([a, b]) => [mapPoint(last.layers, a, stages), mapPoint(last.layers, b, stages)]);
    expect(pts.length).toBeGreaterThan(10);
    // fit the line through the two farthest points and measure the distance of all the others
    let best: [number, number, number, number] = [0, 0, 0, 0];
    let bestDistance = -1;
    for (let i = 0; i < pts.length; i += 7) {
      for (let j = i + 1; j < pts.length; j += 7) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d > bestDistance) {
          bestDistance = d;
          best = [pts[i][0], pts[i][1], pts[j][0], pts[j][1]];
        }
      }
    }
    const [x0, y0, x1, y1] = best;
    const length = Math.hypot(x1 - x0, y1 - y0);
    expect(length).toBeGreaterThan(0);
    for (const [x, y] of pts) {
      const distance = Math.abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / length;
      expect(distance).toBeLessThan(0.02 * Math.max(1, length));
    }
  });

  it('at the last stage the drawn boundary is the whole readout line, and it lies on the carried boundary', () => {
    const v = computeView(file.meta, last.layers, stages, false, lines, segments);
    expect(v.boundary).toHaveLength(1);
    const out = last.layers[last.layers.length - 1];
    for (const [x, y] of v.boundary[0]) {
      expect(out.W[0][0] * x + out.W[0][1] * y + out.b[0]).toBeCloseTo(0, 6);
    }
    // an earlier stage keeps the carried (curved) boundary
    expect(computeView(file.meta, last.layers, 0, false, lines, segments).boundary).toHaveLength(segments.length);
  });

  it('the best line on the mapped points never drops below the chance level of 1/2', () => {
    for (let stage = 0; stage <= stages; stage++) {
      expect(computeView(file.meta, last.layers, stage, false, lines, segments).bestLine).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('the visible window keeps all the data points inside', () => {
    for (let stage = 0; stage <= stages; stage += 0.5) {
      const v = computeView(file.meta, last.layers, stage, false, lines, segments);
      for (const { p } of v.points) {
        expect(Math.abs(p[0] - v.view.cx)).toBeLessThanOrEqual(v.view.half + 1e-9);
        expect(Math.abs(p[1] - v.view.cy)).toBeLessThanOrEqual(v.view.half + 1e-9);
      }
    }
  });
});
