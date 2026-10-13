import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Curves, { clipCurve } from './Curves';
import { binaryCrossEntropy } from './model';

describe('clipCurve', () => {
  const ce = (q: number) => binaryCrossEntropy(0.9, q, 'bit');

  it('drops the part above yMax instead of flattening it on the top edge', () => {
    const { runs, exits } = clipCurve(ce, 200, 3);
    const points = runs.flat();
    // Only the crossing points sit exactly on yMax; nothing is drawn along the edge.
    expect(points.every(([, v]) => Number.isFinite(v) && v <= 3)).toBe(true);
    expect(points.filter(([, v]) => v === 3).length).toBe(exits.length);
    // H(P,Q) at q1 = 0.1 is 3.004 bits: that part of the curve is off the plot.
    expect(points.some(([x]) => x <= 0.1)).toBe(false);
  });

  it('marks where the curve leaves through the top, at the true crossing', () => {
    const { runs, exits } = clipCurve(ce, 200, 3);
    expect(runs.length).toBe(1);
    expect(exits.length).toBe(2);
    expect(ce(exits[0])).toBeCloseTo(3, 6);
    expect(exits[0]).toBeGreaterThan(0.1);
    expect(exits[0]).toBeLessThan(0.11);
    expect(exits[1]).toBeGreaterThan(0.995);
    expect(runs[0][0]).toEqual([exits[0], 3]);
  });

  it('leaves a curve that stays inside the plot untouched', () => {
    const { runs, exits } = clipCurve((x) => x, 10, 3);
    expect(exits).toEqual([]);
    expect(runs).toEqual([Array.from({ length: 11 }, (_, i) => [i / 10, i / 10])]);
  });
});

describe('Curves', () => {
  const props = { p: 0.9, unit: 'bit' as const, yMax: 3, yTicks: [0, 1, 2, 3], xLabel: 'q1', unitLabel: 'bit', ariaLabel: 'chart' };

  it('draws an upward arrow where the cross-entropy goes off the plot', () => {
    const markup = renderToStaticMarkup(h(Curves, { ...props, q: 0.3 }));
    expect((markup.match(/data-testid="lab-curve-clip"/g) ?? []).length).toBe(2);
    expect(markup).not.toMatch(/NaN|Infinity/);
  });

  it('draws no arrow without a model coin', () => {
    const markup = renderToStaticMarkup(h(Curves, props));
    expect(markup).not.toContain('lab-curve-clip');
  });
});
