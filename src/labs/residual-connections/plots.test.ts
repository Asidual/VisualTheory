import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { scenarioIds } from '../types';
import { landscapeFileSchema } from './data.schema';
import LandscapePlot from './LandscapePlot';
import { LEVELS } from './landscape';
import LogLines from './LogLines';

const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'residual-connections');
const loadFile = (id: string) => landscapeFileSchema.parse(JSON.parse(readFileSync(join(dataDir, `${id}.json`), 'utf8')));

describe('LandscapePlot (server render)', () => {
  for (const id of scenarioIds) {
    it(`${id}: draws finite contour bands, tick labels and the star for every slice`, () => {
      const { meta } = loadFile(id);
      for (const surface of [meta.surfaces.plain, ...meta.surfaces.residual]) {
        const markup = renderToStaticMarkup(
          h(LandscapePlot, { loss: surface.loss, size: meta.gridSize, half: meta.halfRange, levels: LEVELS, ariaLabel: 'slice', testId: 'plot' }),
        );
        expect(markup).toContain('role="img"');
        expect(markup).toContain('lk-marker-min');
        expect(markup).not.toMatch(/NaN|Infinity|undefined/);
        expect(markup).toContain('−0.5');
        expect(markup).toContain('0.5');
        const fills = [...markup.matchAll(/<path d="([^"]*)" fill="(?!none)[^"]*" fill-rule="evenodd"/g)];
        // A flat slice (the plateau) has one band, the others several.
        expect(fills.length).toBeGreaterThanOrEqual(1);
        for (const [, d] of fills) expect(d.length).toBeGreaterThan(0);
        if (surface.kind === 'residual') expect(fills.length).toBeGreaterThanOrEqual(4);
      }
    });
  }
});

describe('LogLines (server render)', () => {
  it('draws one path per series and stays finite for zero, huge and missing values', () => {
    const xs = [1, 2, 3, 4];
    const markup = renderToStaticMarkup(
      h(LogLines, {
        series: [
          { key: 'a', xs, ys: [1e-30, 1e-20, 0, 5], className: 'rc-line-plain', markers: true },
          { key: 'b', xs, ys: [1, NaN, Infinity, 1e300], className: 'rc-line-res', markers: false },
        ],
        xMin: 1,
        xMax: 4,
        xTicks: xs.map((at) => ({ at, text: String(at) })),
        xLabel: 'x',
        ariaLabel: 'chart',
      }),
    );
    expect((markup.match(/class="rc-line"/g) ?? []).length).toBe(2);
    expect(markup).not.toMatch(/NaN|Infinity|undefined/);
  });
});
