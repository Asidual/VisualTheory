import { useId, useRef, type PointerEvent } from 'react';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { norm, toPolar, type Polar, type Vec2 } from './model';

const SIZE = 320;
const PAD = 26;
const PLOT = SIZE - 2 * PAD;
/** Half-width of the visible plane, in units. The longest arrow (4) fits with room for its ring. */
const DOMAIN = 4.5;
const TICKS = [-4, -2, 2, 4];
const HEAD = 12;
const RING = 10;

const sx = (x: number) => PAD + ((x + DOMAIN) / (2 * DOMAIN)) * PLOT;
const sy = (y: number) => PAD + ((DOMAIN - y) / (2 * DOMAIN)) * PLOT;
const ux = (p: number) => ((p - PAD) / PLOT) * 2 * DOMAIN - DOMAIN;
const uy = (p: number) => DOMAIN - ((p - PAD) / PLOT) * 2 * DOMAIN;

export type Which = 'a' | 'b';

interface Props {
  a: Vec2;
  b: Vec2;
  /** Vector projection of b on a. */
  projPoint: Vec2;
  /** Angle between the arrows in degrees, for the arc and its label. */
  angle: number;
  /** Called with the new polar coordinates of the arrow being dragged; omit for a non-interactive chart. */
  onDrag?(which: Which, polar: Polar): void;
  ariaLabel: string;
  testId?: string;
}

/** Triangle head of an arrow whose tip is at (x, y) in pixels and whose direction (in pixels) is `angle` radians. */
function headPath(x: number, y: number, angle: number): string {
  const l = [x - HEAD * Math.cos(angle - 0.4), y - HEAD * Math.sin(angle - 0.4)];
  const r = [x - HEAD * Math.cos(angle + 0.4), y - HEAD * Math.sin(angle + 0.4)];
  return `M${px(x)} ${px(y)}L${px(l[0])} ${px(l[1])}L${px(r[0])} ${px(r[1])}Z`;
}

/** Two arrows from the origin with the projection of b on the line of a; the tips can be dragged. */
export default function DotPlot({ a, b, projPoint, angle, onDrag, ariaLabel, testId }: Props) {
  const clipId = `lab-dot-product-clip${useId().replace(/:/g, '')}`;
  const dragging = useRef<Which | null>(null);

  const tipA: Vec2 = [sx(a[0]), sy(a[1])];
  const tipB: Vec2 = [sx(b[0]), sy(b[1])];
  const origin: Vec2 = [sx(0), sy(0)];

  const toUnits = (event: PointerEvent<SVGSVGElement>): Vec2 | null => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return [ux(((event.clientX - rect.left) / rect.width) * SIZE), uy(((event.clientY - rect.top) / rect.height) * SIZE)];
  };

  const move = (which: Which, point: Vec2) => {
    if (!onDrag) return;
    onDrag(which, toPolar(point[0], point[1]));
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!onDrag) return;
    const point = toUnits(event);
    if (!point) return;
    // The nearest tip follows the pointer, so a click anywhere on the plane also works.
    const da = Math.hypot(point[0] - a[0], point[1] - a[1]);
    const db = Math.hypot(point[0] - b[0], point[1] - b[1]);
    const which: Which = da <= db ? 'a' : 'b';
    dragging.current = which;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    move(which, point);
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const which = dragging.current;
    if (!which || event.buttons !== 1) return;
    const point = toUnits(event);
    if (point) move(which, point);
  };

  const stop = () => {
    dragging.current = null;
  };

  const arrow = (tip: Vec2, className: string) => {
    const dx = tip[0] - origin[0];
    const dy = tip[1] - origin[1];
    const length = Math.hypot(dx, dy);
    if (length === 0) return null;
    const theta = Math.atan2(dy, dx);
    // The shaft stops at the base of the head so the tip stays sharp.
    const baseX = tip[0] - Math.cos(theta) * Math.min(HEAD * 0.8, length);
    const baseY = tip[1] - Math.sin(theta) * Math.min(HEAD * 0.8, length);
    return (
      <g className={className} aria-hidden="true">
        <line x1={px(origin[0])} y1={px(origin[1])} x2={px(baseX)} y2={px(baseY)} />
        <path d={headPath(tip[0], tip[1], theta)} />
      </g>
    );
  };

  // Dotted line along a, long enough to cross the whole plane, so a projection on the "negative side" is visible.
  const normA = norm(a);
  const extend =
    normA > 0
      ? polylinePath([
          [sx((-a[0] / normA) * 2 * DOMAIN), sy((-a[1] / normA) * 2 * DOMAIN)],
          [sx((a[0] / normA) * 2 * DOMAIN), sy((a[1] / normA) * 2 * DOMAIN)],
        ])
      : '';

  // Arc of the angle between the arrows, sampled as a polyline from the direction of a towards b.
  const normB = norm(b);
  let arc = '';
  let arcLabel: Vec2 | null = null;
  if (normA > 0 && normB > 0 && angle > 0.05) {
    const thetaA = Math.atan2(a[1], a[0]);
    const cross = a[0] * b[1] - a[1] * b[0];
    const sign = cross >= 0 ? 1 : -1;
    const radius = Math.min(0.9, 0.7 * Math.min(normA, normB));
    const sweep = (angle * Math.PI) / 180;
    const points: [number, number][] = [];
    const steps = 28;
    for (let k = 0; k <= steps; k++) {
      const t = thetaA + sign * sweep * (k / steps);
      points.push([sx(radius * Math.cos(t)), sy(radius * Math.sin(t))]);
    }
    arc = polylinePath(points);
    const mid = thetaA + sign * sweep * 0.5;
    const labelRadius = radius + 0.55;
    arcLabel = [sx(labelRadius * Math.cos(mid)), sy(labelRadius * Math.sin(mid))];
  }

  const proj: Vec2 = [sx(projPoint[0]), sy(projPoint[1])];
  const projLength = Math.hypot(proj[0] - origin[0], proj[1] - origin[1]);
  const perpLength = Math.hypot(proj[0] - tipB[0], proj[1] - tipB[1]);

  const nameOffset = (tip: Vec2): Vec2 => {
    const dx = tip[0] - origin[0];
    const dy = tip[1] - origin[1];
    const l = Math.hypot(dx, dy) || 1;
    return [tip[0] + (dx / l) * (RING + 8), tip[1] + (dy / l) * (RING + 8) + 5];
  };
  const nameA = nameOffset(tipA);
  const nameB = nameOffset(tipB);

  return (
    <svg
      className={`lab-dot-product-plot${onDrag ? ' lab-dot-product-pickable' : ''}`}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={PAD} y={PAD} width={PLOT} height={PLOT} />
        </clipPath>
      </defs>
      <rect className="lab-dot-product-bg" x={PAD} y={PAD} width={PLOT} height={PLOT} />
      <g aria-hidden="true">
        {TICKS.map((v) => (
          <g key={v}>
            <line className="lab-dot-product-grid" x1={sx(v)} x2={sx(v)} y1={PAD} y2={PAD + PLOT} />
            <line className="lab-dot-product-grid" x1={PAD} x2={PAD + PLOT} y1={sy(v)} y2={sy(v)} />
            <text className="lab-dot-product-tick" x={sx(v)} y={PAD + PLOT + 15} textAnchor="middle">
              {v}
            </text>
            <text className="lab-dot-product-tick" x={PAD - 6} y={sy(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <line className="lab-dot-product-axis" x1={PAD} x2={PAD + PLOT} y1={sy(0)} y2={sy(0)} />
        <line className="lab-dot-product-axis" x1={sx(0)} x2={sx(0)} y1={PAD} y2={PAD + PLOT} />
      </g>
      <g clipPath={`url(#${clipId})`}>
        <g aria-hidden="true">
          {extend && <path className="lab-dot-product-extend" d={extend} />}
          {projLength > 0.5 && <line className="lab-dot-product-proj" x1={px(origin[0])} y1={px(origin[1])} x2={px(proj[0])} y2={px(proj[1])} />}
          {perpLength > 0.5 && <line className="lab-dot-product-perp" x1={px(tipB[0])} y1={px(tipB[1])} x2={px(proj[0])} y2={px(proj[1])} />}
          {arc && <path className="lab-dot-product-arc" d={arc} />}
          {arrow(tipA, 'lab-dot-product-a')}
          {arrow(tipB, 'lab-dot-product-b')}
          <circle className="lab-dot-product-ring-a" cx={px(tipA[0])} cy={px(tipA[1])} r={RING} />
          <rect
            className="lab-dot-product-ring-b"
            x={px(tipB[0] - RING)}
            y={px(tipB[1] - RING)}
            width={2 * RING}
            height={2 * RING}
            rx={3}
          />
        </g>
      </g>
      <g aria-hidden="true">
        <text className="lab-dot-product-name lab-dot-product-name-a" x={px(nameA[0])} y={px(nameA[1])} textAnchor="middle">
          a
        </text>
        <text className="lab-dot-product-name lab-dot-product-name-b" x={px(nameB[0])} y={px(nameB[1])} textAnchor="middle">
          b
        </text>
        {arcLabel && (
          <text className="lab-dot-product-angle-text" x={px(arcLabel[0])} y={px(arcLabel[1] + 4)} textAnchor="middle">
            {`φ ${Math.round(angle)}°`}
          </text>
        )}
      </g>
      <rect className="lab-dot-product-frame" x={PAD} y={PAD} width={PLOT} height={PLOT} aria-hidden="true" />
    </svg>
  );
}
