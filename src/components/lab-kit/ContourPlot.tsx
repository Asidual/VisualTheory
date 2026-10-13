import { useId, useMemo, type PointerEvent } from 'react';
import { contours, interpolateViridis, ticks } from 'd3';
import { contourThresholds, evenThresholds, sampleGrid, type Domain } from './grid';
import { formatNumber } from './format';
import { clampPx, linearMap, polylinePath, px } from './svg-utils';

const SIZE = 400;
const MAX_DOTS = 200;

type Point = readonly [number, number];
export type MarkerKind = 'start' | 'end' | 'min' | 'saddle';

interface Props {
  f: (x: number, y: number) => number;
  domain: Domain;
  paths?: { points: readonly Point[]; className: string; label: string }[];
  markers?: { at: Point; kind: MarkerKind; label: string }[];
  /** Called with domain coordinates when the learner clicks or drags on the chart. */
  onPick?(x: number, y: number): void;
  ariaLabel: string;
  levels?: number;
  /**
   * 'even' (default): equal steps in f, so lines packed together mean steep terrain.
   * 'quantile': equal share of the area between lines, for functions with huge outliers.
   */
  levelSpacing?: 'even' | 'quantile';
  resolution?: number;
  testId?: string;
}

interface Band {
  d: string;
  color: string;
}

/** Converts a d3-contour MultiPolygon (grid coordinates, y down) to an SVG path in viewBox px. */
function multiPolygonToPath(coordinates: number[][][][], nx: number, ny: number): string {
  let d = '';
  for (const polygon of coordinates) {
    for (const ring of polygon) {
      ring.forEach(([gx, gy], i) => {
        d += `${i === 0 ? 'M' : 'L'}${px((gx / nx) * SIZE)} ${px(SIZE - (gy / ny) * SIZE)}`;
      });
      d += 'Z';
    }
  }
  return d;
}

function Marker({ kind, x, y, label }: { kind: MarkerKind; x: number; y: number; label: string }) {
  const cx = clampPx(x);
  const cy = clampPx(y);
  let shape;
  switch (kind) {
    case 'start':
      shape = <circle r={6} />;
      break;
    case 'end':
      shape = <rect x={-5} y={-5} width={10} height={10} transform="rotate(45)" />;
      break;
    case 'min':
      shape = <path d="M0 -8 L2.4 -2.5 L8 -2.5 L3.5 1.5 L5 7.5 L0 4 L-5 7.5 L-3.5 1.5 L-8 -2.5 L-2.4 -2.5 Z" />;
      break;
    default:
      shape = <path d="M0 -7 L7 5 L-7 5 Z" />;
  }
  return (
    <g className={`lk-marker lk-marker-${kind}`} transform={`translate(${px(cx)} ${px(cy)})`}>
      <title>{label}</title>
      {shape}
    </g>
  );
}

export default function ContourPlot({ f, domain, paths = [], markers = [], onPick, ariaLabel, levels = 14, levelSpacing = 'even', resolution = 80, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;

  const bands = useMemo(() => {
    const grid = sampleGrid(f, domain, resolution);
    const thresholds = (levelSpacing === 'even' ? evenThresholds : contourThresholds)(grid.values, levels);
    const generated = contours().size([grid.nx, grid.ny]).thresholds(thresholds)(grid.values);
    const bands: Band[] = generated.map((contour, i) => ({
      d: multiPolygonToPath(contour.coordinates, grid.nx, grid.ny),
      color: interpolateViridis((i + 1) / generated.length),
    }));
    return bands;
  }, [f, domain, resolution, levels, levelSpacing]);

  const toX = linearMap(domain.x[0], domain.x[1], 0, SIZE);
  const toY = linearMap(domain.y[0], domain.y[1], SIZE, 0);
  const project = (p: Point): [number, number] => [toX(p[0]), toY(p[1])];

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    if (!onPick) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const fx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const fy = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    onPick(domain.x[0] + fx * (domain.x[1] - domain.x[0]), domain.y[1] - fy * (domain.y[1] - domain.y[0]));
  };

  // Ticks on the border would be cut off or collide at the corners.
  const inside = (lo: number, hi: number) => (v: number) => v > lo && v < hi;
  const xTicks = ticks(domain.x[0], domain.x[1], 4).filter(inside(domain.x[0], domain.x[1]));
  const yTicks = ticks(domain.y[0], domain.y[1], 4).filter(inside(domain.y[0], domain.y[1]));

  return (
    <svg
      className={`lk-plot lk-contour${onPick ? ' lk-pickable' : ''}`}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
      onPointerDown={
        onPick
          ? (event) => {
              event.currentTarget.setPointerCapture?.(event.pointerId);
              pick(event);
            }
          : undefined
      }
      onPointerMove={onPick ? (event) => event.buttons === 1 && pick(event) : undefined}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width={SIZE} height={SIZE} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={SIZE} height={SIZE} />
      <g clipPath={`url(#${clipId})`}>
        <g className="lk-contour-fill" aria-hidden="true">
          <rect width={SIZE} height={SIZE} fill={interpolateViridis(0)} />
          {bands.map((band, i) => (
            <path key={i} d={band.d} fill={band.color} fillRule="evenodd" />
          ))}
        </g>
        <g aria-hidden="true">
          {bands.map((band, i) => (
            <path key={i} className="lk-contour-line" d={band.d} fill="none" vectorEffect="non-scaling-stroke" />
          ))}
          {domain.x[0] < 0 && domain.x[1] > 0 && <line className="lk-axis-line" x1={toX(0)} x2={toX(0)} y1={0} y2={SIZE} />}
          {domain.y[0] < 0 && domain.y[1] > 0 && <line className="lk-axis-line" y1={toY(0)} y2={toY(0)} x1={0} x2={SIZE} />}
        </g>
        {paths.map((path, i) => {
          const projected = path.points.map(project).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
          const dots = projected.length <= MAX_DOTS ? projected : [];
          return (
            <g key={i} className={path.className} aria-hidden="true">
              <title>{path.label}</title>
              <path className="lk-path-line" d={polylinePath(projected)} fill="none" />
              {dots.map(([x, y], k) => (
                <circle key={k} className="lk-dot" cx={px(x)} cy={px(y)} r={2.6} />
              ))}
            </g>
          );
        })}
      </g>
      <g className="lk-tick-labels" aria-hidden="true">
        {xTicks.map((v) => (
          <text key={`x${v}`} x={toX(v)} y={SIZE - 5} textAnchor="middle">
            {formatNumber(v, 2)}
          </text>
        ))}
        {yTicks.map((v) => (
          <text key={`y${v}`} x={5} y={toY(v) + 3} textAnchor="start">
            {formatNumber(v, 2)}
          </text>
        ))}
      </g>
      <g aria-hidden="true">
        {markers.map((marker, i) => {
          const [x, y] = project(marker.at);
          return Number.isFinite(x) && Number.isFinite(y) ? <Marker key={i} kind={marker.kind} x={x} y={y} label={marker.label} /> : null;
        })}
      </g>
    </svg>
  );
}
