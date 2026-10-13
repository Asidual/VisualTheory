import type { Histogram } from './model';

/** Geometry of one small-multiple panel (SVG user units). */
export const PANEL = { width: 120, height: 56, left: 4, right: 4, baseline: 50, plotHeight: 46, edgeGap: 3 } as const;

export type BarKind = 'bin' | 'low' | 'high';

export interface Bar {
  kind: BarKind;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PanelLayout {
  bars: Bar[];
  /** Horizontal position (SVG units) of the left end, the centre and the right end of the middle region. */
  midStart: number;
  midCenter: number;
  midEnd: number;
}

/** Minimum drawn height for a non-empty bar, so that a tiny share does not disappear. */
const MIN_HEIGHT = 1;

/**
 * One column per middle bin plus an edge column on each side. Middle bins are scaled so the tallest one fills the panel
 * (they show a shape); edge columns use an absolute scale (height = share of all the activations).
 */
export function panelLayout(histogram: Histogram): PanelLayout {
  const columns = histogram.bins.length + 2;
  const usable = PANEL.width - PANEL.left - PANEL.right - 2 * PANEL.edgeGap;
  const columnWidth = usable / columns;
  const tallest = Math.max(...histogram.bins);
  const bars: Bar[] = [];

  const heightOf = (share: number, scale: number) => {
    if (!(share > 0) || !(scale > 0)) return 0;
    return Math.min(PANEL.plotHeight, Math.max(MIN_HEIGHT, (share / scale) * PANEL.plotHeight));
  };
  const push = (kind: BarKind, column: number, share: number, scale: number) => {
    const height = heightOf(share, scale);
    const extra = column === 0 ? 0 : column === columns - 1 ? 2 * PANEL.edgeGap : PANEL.edgeGap;
    bars.push({
      kind,
      x: PANEL.left + column * columnWidth + extra,
      y: PANEL.baseline - height,
      width: Math.max(0, columnWidth - 0.4),
      height,
    });
  };

  push('low', 0, histogram.low, 1);
  histogram.bins.forEach((share, i) => push('bin', i + 1, share, tallest));
  push('high', columns - 1, histogram.high, 1);

  const midStart = PANEL.left + columnWidth + PANEL.edgeGap;
  const midEnd = PANEL.left + (columns - 1) * columnWidth + PANEL.edgeGap - 0.4;
  return { bars, midStart, midCenter: (midStart + midEnd) / 2, midEnd };
}
