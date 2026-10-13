import { useId, useMemo, type PointerEvent } from 'react';
import { contours, interpolateViridis, ticks } from 'd3';
import { evenThresholds, sampleGrid } from '../../components/lab-kit/grid';
import { formatNumber } from '../../components/lab-kit/format';
import { clampPx, linearMap, polylinePath, px } from '../../components/lab-kit/svg-utils';
import type { OptimizerId, Surface, Vec2 } from './model';

const WIDTH = 400;
const RESOLUTION = 80;
const LEVELS = 14;
/** Dots on a path are thinned so that long paths stay legible. */
const MAX_DOTS = 70;

export interface Racer {
  id: OptimizerId;
  /** Visible part of the path: θ_0 … θ_k. */
  points: readonly Vec2[];
}

interface Props {
  surface: Surface;
  racers: Racer[];
  start: Vec2;
  /** Called with domain coordinates when the learner clicks or drags on the chart. */
  onPick?(x: number, y: number): void;
  ariaLabel: string;
  startLabel: string;
  minLabel: string;
  saddleLabel: string;
  testId?: string;
}

/** Converts a d3-contour MultiPolygon (grid coordinates, y down) to an SVG path in viewBox px. */
function multiPolygonToPath(coordinates: number[][][][], nx: number, ny: number, height: number): string {
  let d = '';
  for (const polygon of coordinates) {
    for (const ring of polygon) {
      ring.forEach(([gx, gy], i) => {
        d += `${i === 0 ? 'M' : 'L'}${px((gx / nx) * WIDTH)} ${px(height - (gy / ny) * height)}`;
      });
      d += 'Z';
    }
  }
  return d;
}

/** One marker per optimizer: the shape differs, so the racers can be told apart without color. */
export function RacerShape({ id }: { id: OptimizerId }) {
  switch (id) {
    case 'sgd':
      return <circle r={5} />;
    case 'momentum':
      return <rect x={-4.5} y={-4.5} width={9} height={9} />;
    case 'nesterov':
      return <path d="M0 6 L6.5 -5 L-6.5 -5 Z" />;
    case 'rmsprop':
      return <path d="M0 -6.5 L6.5 0 L0 6.5 L-6.5 0 Z" />;
    case 'adam':
      return <path d="M-2 -6 H2 V-2 H6 V2 H2 V6 H-2 V2 H-6 V-2 H-2 Z" />;
  }
}

/** Small inline icon with the same shape and color as the racer's marker (toggles and legend). */
export function RacerIcon({ id }: { id: OptimizerId }) {
  return (
    <svg className={`lab-opt lab-opt-${id} lab-opt-icon`} viewBox="-8 -8 16 16" width={14} height={14} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <RacerShape id={id} />
      </g>
    </svg>
  );
}

function StaticMarker({ kind, x, y, label }: { kind: 'start' | 'min' | 'saddle'; x: number; y: number; label: string }) {
  let shape;
  switch (kind) {
    case 'start':
      shape = <circle r={6} />;
      break;
    case 'min':
      shape = <path d="M0 -8 L2.4 -2.5 L8 -2.5 L3.5 1.5 L5 7.5 L0 4 L-5 7.5 L-3.5 1.5 L-8 -2.5 L-2.4 -2.5 Z" />;
      break;
    default:
      shape = <path d="M0 -7 L7 5 L-7 5 Z" />;
  }
  return (
    <g className={`lk-marker lk-marker-${kind}`} transform={`translate(${px(clampPx(x))} ${px(clampPx(y))})`}>
      <title>{label}</title>
      {shape}
    </g>
  );
}

/**
 * Contour map with several optimizer paths on top of it. Same look as the kit's ContourPlot, but with the
 * true aspect ratio of the domain (a stretched valley must look stretched), one color/dash/shape per racer
 * and a marker at each racer's current position.
 */
export default function RacePlot({ surface, racers, start, onPick, ariaLabel, startLabel, minLabel, saddleLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const { domain } = surface;
  const height = Math.round((WIDTH * (domain.y[1] - domain.y[0])) / (domain.x[1] - domain.x[0]));

  const bands = useMemo(() => {
    const ny = Math.max(20, Math.round((RESOLUTION * (domain.y[1] - domain.y[0])) / (domain.x[1] - domain.x[0])));
    const grid = sampleGrid((x, y) => surface.shade(surface.f([x, y])), domain, RESOLUTION, ny);
    const generated = contours().size([grid.nx, grid.ny]).thresholds(evenThresholds(grid.values, LEVELS))(grid.values);
    return generated.map((contour, i) => ({
      d: multiPolygonToPath(contour.coordinates, grid.nx, grid.ny, height),
      color: interpolateViridis((i + 1) / generated.length),
    }));
  }, [surface, domain, height]);

  const toX = linearMap(domain.x[0], domain.x[1], 0, WIDTH);
  const toY = linearMap(domain.y[0], domain.y[1], height, 0);
  const project = (p: Vec2): [number, number] => [toX(p[0]), toY(p[1])];

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    if (!onPick) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const fx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const fy = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    onPick(domain.x[0] + fx * (domain.x[1] - domain.x[0]), domain.y[1] - fy * (domain.y[1] - domain.y[0]));
  };

  const inside = (lo: number, hi: number) => (v: number) => v > lo && v < hi;
  const xTicks = ticks(domain.x[0], domain.x[1], 4).filter(inside(domain.x[0], domain.x[1]));
  const yTicks = ticks(domain.y[0], domain.y[1], 4).filter(inside(domain.y[0], domain.y[1]));
  const finite = ([x, y]: [number, number]) => Number.isFinite(x) && Number.isFinite(y);

  return (
    <svg
      className={`lk-plot lab-opt-plot${onPick ? ' lk-pickable' : ''}`}
      viewBox={`0 0 ${WIDTH} ${height}`}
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
          <rect width={WIDTH} height={height} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={WIDTH} height={height} />
      <g clipPath={`url(#${clipId})`}>
        <g className="lk-contour-fill" aria-hidden="true">
          <rect width={WIDTH} height={height} fill={interpolateViridis(0)} />
          {bands.map((band, i) => (
            <path key={i} d={band.d} fill={band.color} fillRule="evenodd" />
          ))}
        </g>
        <g aria-hidden="true">
          {bands.map((band, i) => (
            <path key={i} className="lk-contour-line" d={band.d} fill="none" vectorEffect="non-scaling-stroke" />
          ))}
          {domain.x[0] < 0 && domain.x[1] > 0 && <line className="lk-axis-line" x1={toX(0)} x2={toX(0)} y1={0} y2={height} />}
          {domain.y[0] < 0 && domain.y[1] > 0 && <line className="lk-axis-line" y1={toY(0)} y2={toY(0)} x1={0} x2={WIDTH} />}
        </g>
        {racers.map((racer) => {
          const projected = racer.points.map(project).filter(finite);
          const stride = Math.max(1, Math.ceil(projected.length / MAX_DOTS));
          return (
            <g key={racer.id} className={`lab-opt lab-opt-${racer.id}`} aria-hidden="true">
              <path className="lab-opt-line" d={polylinePath(projected)} fill="none" vectorEffect="non-scaling-stroke" />
              {projected.map(([x, y], k) =>
                k % stride === 0 && k > 0 ? <circle key={k} className="lab-opt-dot" cx={px(x)} cy={px(y)} r={1.8} /> : null,
              )}
            </g>
          );
        })}
      </g>
      <g className="lk-tick-labels" aria-hidden="true">
        {xTicks.map((v) => (
          <text key={`x${v}`} x={toX(v)} y={height - 5} textAnchor="middle">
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
        {surface.minima.map((m, i) => {
          const [x, y] = project(m);
          return <StaticMarker key={`m${i}`} kind="min" x={x} y={y} label={minLabel} />;
        })}
        {surface.saddle && (() => {
          const [x, y] = project(surface.saddle);
          return <StaticMarker kind="saddle" x={x} y={y} label={saddleLabel} />;
        })()}
        {(() => {
          const [x, y] = project(start);
          return finite([x, y]) ? <StaticMarker kind="start" x={x} y={y} label={startLabel} /> : null;
        })()}
        {racers.map((racer) => {
          const last = racer.points[racer.points.length - 1];
          if (!last) return null;
          const [x, y] = project(last);
          if (!finite([x, y])) return null;
          return (
            <g
              key={racer.id}
              className={`lab-opt lab-opt-${racer.id} lab-opt-head`}
              transform={`translate(${px(clampPx(x))} ${px(clampPx(y))})`}
            >
              <RacerShape id={racer.id} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
