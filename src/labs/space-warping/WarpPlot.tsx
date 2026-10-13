import { useId } from 'react';
import { polylinePath } from '../../components/lab-kit/svg-utils';
import type { Vec2 } from './model';

const SIZE = 400;
/** Pixel cell used to detect stacked points, and the smallest stack that gets a count. */
const STACK_CELL = 28;
const STACK_MIN = 6;

export interface PlotPoint {
  p: Vec2;
  label: 0 | 1;
  /** Validation points are drawn hollow. */
  split: 'train' | 'val';
}

export interface PlotLine {
  points: readonly Vec2[];
  /** 'horizontal' / 'vertical' mark the two original coordinate axes; 'grid' is every other line. */
  kind: 'grid' | 'horizontal' | 'vertical';
}

interface Props {
  points: readonly PlotPoint[];
  lines: readonly PlotLine[];
  boundary: readonly (readonly [Vec2, Vec2])[];
  /** View: centre and half-width of the visible square, in the coordinates of the current stage. */
  view: { cx: number; cy: number; half: number };
  ariaLabel: string;
  testId?: string;
}

/** The plane at one stage of the forward pass: warped grid, labelled points and decision boundary. */
export default function WarpPlot({ points, lines, boundary, view, ariaLabel, testId }: Props) {
  const clipId = `sw-clip${useId().replace(/:/g, '')}`;
  const k = SIZE / (2 * view.half);
  const sx = (x: number) => SIZE / 2 + (x - view.cx) * k;
  const sy = (y: number) => SIZE / 2 - (y - view.cy) * k;
  const project = (pts: readonly Vec2[]) => pts.map(([x, y]) => [sx(x), sy(y)] as const);

  // One path for the whole boundary: "M a L b" pairs.
  let boundaryPath = '';
  for (const [a, b] of boundary) {
    const [ax, ay] = [sx(a[0]), sy(a[1])];
    const [bx, by] = [sx(b[0]), sy(b[1])];
    if (![ax, ay, bx, by].every(Number.isFinite)) continue;
    boundaryPath += `M${ax.toFixed(1)} ${ay.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`;
  }

  // Points that land on (almost) the same pixel hide each other, e.g. when tanh squeezes a whole class into a corner:
  // write how many are stacked there.
  const stacks = new Map<string, { x: number; y: number; n: number }>();
  for (const pt of points) {
    const x = sx(pt.p[0]);
    const y = sy(pt.p[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > SIZE || y < 0 || y > SIZE) continue;
    const key = `${Math.round(x / STACK_CELL)}:${Math.round(y / STACK_CELL)}`;
    const cell = stacks.get(key) ?? { x: 0, y: 0, n: 0 };
    cell.x += x;
    cell.y += y;
    cell.n += 1;
    stacks.set(key, cell);
  }
  const stackLabels = [...stacks.values()].filter((c) => c.n >= STACK_MIN);

  return (
    <svg className="sw-plot" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect width={SIZE} height={SIZE} />
        </clipPath>
      </defs>
      <rect className="sw-bg" width={SIZE} height={SIZE} />
      <g clipPath={`url(#${clipId})`}>
        {lines.map((line, i) => (
          <path key={i} className={`sw-line sw-line-${line.kind}`} fill="none" d={polylinePath(project(line.points))} aria-hidden="true" />
        ))}
        {boundaryPath && <path className="sw-boundary-halo" d={boundaryPath} fill="none" aria-hidden="true" />}
        {boundaryPath && <path className="sw-boundary" d={boundaryPath} fill="none" aria-hidden="true" />}
        {points.map((pt, i) => {
          const x = sx(pt.p[0]);
          const y = sy(pt.p[1]);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
          const cls = `sw-point sw-point-${pt.label}${pt.split === 'val' ? ' sw-val' : ''}`;
          return pt.label === 1 ? (
            <circle key={i} className={cls} cx={x} cy={y} r={4.5} aria-hidden="true" />
          ) : (
            <rect key={i} className={cls} x={x - 4} y={y - 4} width={8} height={8} aria-hidden="true" />
          );
        })}
        {stackLabels.map((c, i) => {
          const x = Math.min(SIZE - 4, c.x / c.n + 9);
          const y = Math.max(12, c.y / c.n - 8);
          return (
            <text key={i} className="sw-stack" x={x} y={y} textAnchor={x > SIZE - 28 ? 'end' : 'start'} aria-hidden="true">
              ×{c.n}
            </text>
          );
        })}
      </g>
      <rect className="sw-frame" width={SIZE} height={SIZE} aria-hidden="true" />
    </svg>
  );
}
