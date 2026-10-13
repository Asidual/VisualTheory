import type { WarpFile, WarpLayer } from './data.schema';
import { bestLineAccuracy, mapPoint, readoutLine, squareBounds, stageCount, type GridLine, type Segment, type Vec2 } from './model';
import type { PlotLine, PlotPoint } from './WarpPlot';

export interface WarpView {
  points: PlotPoint[];
  lines: PlotLine[];
  boundary: Segment[];
  /** Square window around the mapped data points. */
  view: { cx: number; cy: number; half: number };
  /** Best accuracy of any straight line on the mapped training points. */
  bestLine: number;
}

/**
 * Everything the plot needs for one (epoch, stage, activation switch): the data points, the grid lines and the decision
 * boundary carried to `stage`, the visible window, and how well a single line separates the classes there.
 */
export function computeView(
  meta: WarpFile['meta'],
  layers: readonly WarpLayer[],
  stage: number,
  linear: boolean,
  baseLines: readonly GridLine[],
  segments: readonly Segment[],
): WarpView {
  const points: PlotPoint[] = meta.points.map((p) => ({ p: mapPoint(layers, [p.x, p.y], stage, linear), label: p.label, split: p.split }));
  const lines: PlotLine[] = baseLines.map((line) => ({
    points: line.points.map((q) => mapPoint(layers, q, stage, linear)),
    kind: line.isAxis ? (line.axis === 'y' ? 'horizontal' : 'vertical') : 'grid',
  }));
  let boundary: Segment[] = segments.map(([a, b]) => [mapPoint(layers, a, stage, linear), mapPoint(layers, b, stage, linear)] as const);
  const view = squareBounds(
    points.map((q) => q.p),
    0.18,
    1.15,
  );
  // At the last stage the boundary is the straight line of the output neuron. The images of the sampled boundary points
  // are only a short piece of it (the data cloud can be a thin strip), so draw the whole line across the view.
  if (stage >= stageCount(layers) - 1e-9) {
    const line = readoutLine(layers, view);
    boundary = line ? [line] : boundary;
  }
  const bestLine = bestLineAccuracy(points.filter((q) => q.split === 'train').map((q) => ({ p: q.p as Vec2, label: q.label })));
  return { points, lines, boundary, view, bestLine };
}
