import { useId } from 'react';
import { px } from '../../components/lab-kit/svg-utils';
import type { Preset } from '../diffusion/model';

/** The chart shows [-DOMAIN, DOMAIN] on both axes: wide enough for a standard Gaussian cloud (about 3 std. dev.). */
export const DOMAIN = 2.6;
const TICKS = [-2, 0, 2];

export interface Trail {
  /** Flat [x, y, x, y, ...] points of the path, oldest first (data coordinates). */
  points: ArrayLike<number>;
}

interface Props {
  /** Side of the square chart, in px. */
  size: number;
  preset: Preset;
  /** Flat positions of the cloud. */
  cloud: ArrayLike<number>;
  trails: Trail[];
  /** Flat [x, y, dx, dy, ...] arrows in data coordinates: tail position and displacement; empty = none. */
  arrows?: ArrayLike<number>;
  /** Conditional paths: flat [x0, y0, x1, y1, ...] segments, and flat [x, y, ...] markers of the position at the shown time. */
  conditional?: { segments: ArrayLike<number>; markers: ArrayLike<number> };
  zoneRadius: number;
  ariaLabel: string;
  testId?: string;
}

/** One `M x y h0` per point: a single path element draws the whole cloud as round dots (stroke-linecap round). */
function dotsPath(points: ArrayLike<number>, sx: (v: number) => number, sy: (v: number) => number): string {
  let d = '';
  for (let i = 0; i + 1 < points.length; i += 2) {
    const x = points[i];
    const y = points[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (Math.abs(x) > DOMAIN + 0.5 || Math.abs(y) > DOMAIN + 0.5) continue; // far outliers stay off the chart
    d += `M${px(sx(x))} ${px(sy(y))}h0.01`;
  }
  return d;
}

function linePath(points: ArrayLike<number>, sx: (v: number) => number, sy: (v: number) => number): string {
  let d = '';
  for (let i = 0; i + 1 < points.length; i += 2) {
    const x = points[i];
    const y = points[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    d += `${d === '' ? 'M' : 'L'}${px(sx(x))} ${px(sy(y))}`;
  }
  return d;
}

function segmentsPath(segments: ArrayLike<number>, sx: (v: number) => number, sy: (v: number) => number): string {
  let d = '';
  for (let i = 0; i + 3 < segments.length; i += 4) {
    if (![segments[i], segments[i + 1], segments[i + 2], segments[i + 3]].every(Number.isFinite)) continue;
    d += `M${px(sx(segments[i]))} ${px(sy(segments[i + 1]))}L${px(sx(segments[i + 2]))} ${px(sy(segments[i + 3]))}`;
  }
  return d;
}

/** Arrow = shaft plus two short barbs, all in one path (the vertical axis of the chart points up). */
function arrowsPath(arrows: ArrayLike<number>, sx: (v: number) => number, sy: (v: number) => number): string {
  let d = '';
  for (let i = 0; i + 3 < arrows.length; i += 4) {
    const x0 = sx(arrows[i]);
    const y0 = sy(arrows[i + 1]);
    const x1 = sx(arrows[i] + arrows[i + 2]);
    const y1 = sy(arrows[i + 1] + arrows[i + 3]);
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (!(length > 0.5) || ![x0, y0, x1, y1].every(Number.isFinite)) continue;
    const ux = (x1 - x0) / length;
    const uy = (y1 - y0) / length;
    const barb = Math.min(5, length * 0.45);
    const cos = Math.cos(0.5);
    const sin = Math.sin(0.5);
    const bx = (sign: number) => x1 - barb * (ux * cos - sign * uy * sin);
    const by = (sign: number) => y1 - barb * (uy * cos + sign * ux * sin);
    d += `M${px(x0)} ${px(y0)}L${px(x1)} ${px(y1)}M${px(bx(1))} ${px(by(1))}L${px(x1)} ${px(y1)}L${px(bx(-1))} ${px(by(-1))}`;
  }
  return d;
}

/**
 * Square scatter plot of the 2D cloud: dashed 3σ zones around the modes of the data, optional velocity arrows and
 * conditional (straight) paths, the cloud as one path of round dots, and the numbered ODE paths of the highlighted points.
 */
export default function FieldChart({ size, preset, cloud, trails, arrows, conditional, zoneRadius, ariaLabel, testId }: Props) {
  const clipId = `fl-clip${useId().replace(/:/g, '')}`;
  const sx = (v: number) => ((v + DOMAIN) / (2 * DOMAIN)) * size;
  const sy = (v: number) => ((DOMAIN - v) / (2 * DOMAIN)) * size;
  const radiusPx = (zoneRadius / (2 * DOMAIN)) * size;
  const markerSize = 8;

  return (
    <svg className="fl-chart" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={size} height={size} />
        </clipPath>
      </defs>
      <g aria-hidden="true">
        <line className="fl-axis-strong" x1={px(sx(0))} x2={px(sx(0))} y1={0} y2={size} />
        <line className="fl-axis-strong" x1={0} x2={size} y1={px(sy(0))} y2={px(sy(0))} />
        {TICKS.filter((tick) => tick !== 0).map((tick) => (
          <g key={tick}>
            <line className="fl-axis" x1={px(sx(tick))} x2={px(sx(tick))} y1={0} y2={size} />
            <line className="fl-axis" x1={0} x2={size} y1={px(sy(tick))} y2={px(sy(tick))} />
            <text className="fl-tick" x={px(sx(tick))} y={size - 4} textAnchor="middle">
              {tick < 0 ? `−${-tick}` : tick}
            </text>
            <text className="fl-tick" x={4} y={px(sy(tick) - 3)}>
              {tick < 0 ? `−${-tick}` : tick}
            </text>
          </g>
        ))}
        <g clipPath={`url(#${clipId})`}>
          {preset.centers.map((c, i) => (
            <circle key={i} className="fl-ring" cx={px(sx(c[0]))} cy={px(sy(c[1]))} r={px(radiusPx)} />
          ))}
          {arrows && arrows.length > 0 && <path className="fl-arrows" d={arrowsPath(arrows, sx, sy)} />}
          {conditional && <path className="fl-cond" d={segmentsPath(conditional.segments, sx, sy)} />}
          <path className="fl-cloud" d={dotsPath(cloud, sx, sy)} />
          {trails.map((trail, i) => (
            <path key={i} className="fl-trail" d={linePath(trail.points, sx, sy)} />
          ))}
          {conditional &&
            Array.from({ length: Math.floor(conditional.markers.length / 2) }, (_, i) => {
              const x = conditional.markers[2 * i];
              const y = conditional.markers[2 * i + 1];
              if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
              return <rect key={i} className="fl-cond-marker" x={px(sx(x) - markerSize / 2)} y={px(sy(y) - markerSize / 2)} width={markerSize} height={markerSize} />;
            })}
        </g>
        {trails.map((trail, i) => {
          const n = trail.points.length;
          if (n < 2) return null;
          const x = trail.points[n - 2];
          const y = trail.points[n - 1];
          if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > DOMAIN || Math.abs(y) > DOMAIN) return null;
          return (
            <g key={i}>
              <circle className="fl-point1" cx={px(sx(x))} cy={px(sy(y))} r={4.5} />
              <text className="fl-label" x={px(Math.min(size - 10, sx(x) + 7))} y={px(Math.max(12, sy(y) - 6))}>
                {i + 1}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
