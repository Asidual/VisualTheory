import { useId, useMemo } from 'react';
import { contours, interpolateViridis } from 'd3';
import { px } from '../../components/lab-kit/svg-utils';

const SIZE = 360;

export interface LandscapePlotProps {
  /** Row-major losses, `loss[j * size + i]`: i along the first direction, j along the second (j grows upward). */
  loss: readonly number[];
  size: number;
  /** The slice covers [−half, half] along both directions. */
  half: number;
  /** Increasing loss levels; the same list for every plot of the lab, so that colors mean the same everywhere. */
  levels: readonly number[];
  ariaLabel: string;
  testId?: string;
}

/** Converts a d3-contour MultiPolygon (grid coordinates, y down) to an SVG path in viewBox px. */
function multiPolygonToPath(coordinates: number[][][][], n: number): string {
  let d = '';
  for (const polygon of coordinates) {
    for (const ring of polygon) {
      ring.forEach(([gx, gy], i) => {
        d += `${i === 0 ? 'M' : 'L'}${px((gx / n) * SIZE)} ${px(SIZE - (gy / n) * SIZE)}`;
      });
      d += 'Z';
    }
  }
  return d;
}

const STAR = 'M0 -9 L2.7 -2.8 L9 -2.8 L4 1.8 L5.6 8.4 L0 4.5 L-5.6 8.4 L-4 1.8 L-9 -2.8 L-2.7 -2.8 Z';

/**
 * Filled contour bands of one slice of the loss. The grid values sit at the centers of `size` × `size` cells, as in the
 * kit's ContourPlot, so the shown window is slightly wider than [−half, half] (half a cell on every side).
 */
export default function LandscapePlot({ loss, size, half, levels, ariaLabel, testId }: LandscapePlotProps) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const bands = useMemo(() => {
    const generated = contours()
      .size([size, size])
      .thresholds([...levels])(loss as number[]);
    // The color follows the level, so bands that no value reaches (empty path) are dropped after coloring.
    return generated
      .map((contour, i) => ({
        d: multiPolygonToPath(contour.coordinates, size),
        color: interpolateViridis((i + 1) / generated.length),
      }))
      .filter((band) => band.d !== '');
  }, [loss, size, levels]);

  // Position of the coordinate v (in [−half, half]) inside the viewBox: node k = (v / half + 1) / 2 · (size − 1), centered in its cell.
  const at = (v: number) => (((v / half + 1) / 2) * (size - 1) + 0.5) * (SIZE / size);
  const centerPx = at(0);
  const tickValues = [-half, 0, half];
  const label = (v: number) => (v === 0 ? '0' : `${v < 0 ? '−' : ''}${Math.abs(v)}`);

  return (
    <svg className="lk-plot lk-contour" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect width={SIZE} height={SIZE} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={SIZE} height={SIZE} />
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        <g className="lk-contour-fill">
          <rect width={SIZE} height={SIZE} fill={interpolateViridis(0)} />
          {bands.map((band, i) => (
            <path key={i} d={band.d} fill={band.color} fillRule="evenodd" />
          ))}
        </g>
        {bands.map((band, i) => (
          <path key={i} className="lk-contour-line" d={band.d} fill="none" vectorEffect="non-scaling-stroke" />
        ))}
        <line className="lk-axis-line" x1={centerPx} x2={centerPx} y1={0} y2={SIZE} />
        <line className="lk-axis-line" y1={SIZE - centerPx} y2={SIZE - centerPx} x1={0} x2={SIZE} />
      </g>
      <g aria-hidden="true">
        {tickValues.map((v) => (
          <text key={`x${v}`} className="rc-tick-text" x={Math.min(SIZE - 18, Math.max(18, at(v)))} y={SIZE - 6} textAnchor="middle">
            {label(v)}
          </text>
        ))}
        {tickValues.map((v) => (
          <text key={`y${v}`} className="rc-tick-text" x={6} y={Math.min(SIZE - 24, Math.max(16, SIZE - at(v) + 5))} textAnchor="start">
            {label(v)}
          </text>
        ))}
        <g className="lk-marker lk-marker-min" transform={`translate(${px(centerPx)} ${px(SIZE - centerPx)}) scale(1.35)`}>
          <path d={STAR} />
        </g>
      </g>
    </svg>
  );
}
