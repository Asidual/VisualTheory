import { memo, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { PITCH_RANGE, cloudRadius, rotate, type Vec3 } from './model';

export interface Axis3 {
  /** Unit direction in the displayed space. */
  dir: Vec3;
  /** Half-length of the line, in data units. */
  length: number;
  label: string;
  /** Style class: `ls-axis-1`, `ls-axis-2`, `ls-axis-3`. */
  className: string;
}

interface Props {
  /** n x 3, centred; null while the coordinates are still being computed. */
  points: Float64Array | null;
  n: number;
  colors: readonly string[];
  /** Opacity multiplier of each point (1 for all, lower for the points that are not highlighted). */
  fade: readonly number[];
  axes: readonly Axis3[];
  yaw: number;
  pitch: number;
  probe: number;
  neighbours: readonly number[];
  ariaLabel: string;
  emptyText: string;
  onRotate(yaw: number, pitch: number): void;
  onPick(index: number): void;
}

const MARGIN = 16;
/** Pixels of mouse movement per degree of rotation. */
const DEGREES_PER_PIXEL = 0.5;
const PICK_RADIUS = 14;

/**
 * The cloud in three dimensions, drawn with an orthographic projection (no three.js). Drag to rotate (a horizontal drag
 * on a phone, so that a vertical swipe still scrolls the page); the same rotation is on two sliders next to the chart.
 * A click or tap on a point makes it the probe point.
 */
function Cloud3DView({ points, n, colors, fade, axes, yaw, pitch, probe, neighbours, ariaLabel, emptyText, onRotate, onPick }: Props) {
  const { ref, width } = useMeasuredWidth(360, 240, 520);
  const size = width;
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean; id: number } | null>(null);

  const scene = useMemo(() => {
    if (!points) return null;
    const radius = cloudRadius(points, n);
    const scale = (size / 2 - MARGIN) / radius;
    const projected = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = rotate([points[3 * i], points[3 * i + 1], points[3 * i + 2]], yaw, pitch);
      projected[3 * i] = size / 2 + scale * x;
      projected[3 * i + 1] = size / 2 - scale * y;
      projected[3 * i + 2] = z / radius; // depth in [-1, 1], larger = nearer
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => projected[3 * a + 2] - projected[3 * b + 2] || a - b);
    return { radius, scale, projected, order };
  }, [points, n, size, yaw, pitch]);

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!scene) return;
    drag.current = { x: event.clientX, y: event.clientY, yaw, pitch, moved: false, id: event.pointerId };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    const nextYaw = (((d.yaw + dx * DEGREES_PER_PIXEL) % 360) + 360) % 360;
    const nextPitch = Math.max(PITCH_RANGE.min, Math.min(PITCH_RANGE.max, d.pitch + dy * DEGREES_PER_PIXEL));
    onRotate(Math.round(nextYaw), Math.round(nextPitch));
  };
  const onPointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || !scene) return;
    // a tap or click: pick the nearest point (the nearest one to the viewer when several overlap)
    const rect = event.currentTarget.getBoundingClientRect();
    const k = size / (rect.width || size);
    const x = (event.clientX - rect.left) * k;
    const y = (event.clientY - rect.top) * k;
    let best = -1;
    let bestScore = Infinity;
    for (const i of scene.order) {
      const dist = Math.hypot(scene.projected[3 * i] - x, scene.projected[3 * i + 1] - y);
      if (dist > PICK_RADIUS) continue;
      const score = dist - 2 * scene.projected[3 * i + 2];
      if (score <= bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best >= 0) onPick(best);
  };

  const at = (i: number) => (scene ? ([scene.projected[3 * i], scene.projected[3 * i + 1]] as const) : ([0, 0] as const));

  return (
    <div ref={ref} className="ls-chart-box">
      <svg
        className="lk-plot ls-plot ls-plot-3d"
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={ariaLabel}
        data-testid="lab-cloud"
        data-yaw={yaw}
        data-pitch={pitch}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <rect className="lk-plot-bg" width={size} height={size} />
        {!scene && (
          <text className="ls-empty" x={px(size / 2)} y={px(size / 2)} textAnchor="middle">
            {emptyText}
          </text>
        )}
        {scene && (
          <g aria-hidden="true">
            {axes.map((axis) => {
              const [x0, y0] = project(axis.dir, -axis.length, scene.scale, size, yaw, pitch);
              const [x1, y1] = project(axis.dir, axis.length, scene.scale, size, yaw, pitch);
              return <line key={axis.label} className={`ls-axis ${axis.className}`} x1={px(x0)} y1={px(y0)} x2={px(x1)} y2={px(y1)} />;
            })}
            {scene.order.map((i) => {
              const [x, y] = at(i);
              const near = (scene.projected[3 * i + 2] + 1) / 2;
              return (
                <circle
                  key={i}
                  className="ls-dot"
                  cx={px(x)}
                  cy={px(y)}
                  r={3}
                  style={{ fill: colors[i], opacity: Math.round((0.55 + 0.45 * near) * fade[i] * 100) / 100 }}
                />
              );
            })}
            {neighbours.map((i) => {
              const [x, y] = at(i);
              return <circle key={`nb-${i}`} className="ls-ring-neighbour" cx={px(x)} cy={px(y)} r={6} />;
            })}
            {probe >= 0 && probe < n && <circle className="ls-ring-probe" cx={px(at(probe)[0])} cy={px(at(probe)[1])} r={9} />}
            {axes.map((axis) => {
              const [x, y] = project(axis.dir, axis.length, scene.scale, size, yaw, pitch);
              return (
                <text key={`t-${axis.label}`} className="ls-axis-label" x={px(Math.min(size - 18, Math.max(18, x)))} y={px(Math.min(size - 6, Math.max(12, y - 5)))} textAnchor="middle">
                  {axis.label}
                </text>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}

function project(dir: Vec3, length: number, scale: number, size: number, yaw: number, pitch: number): [number, number] {
  const [x, y] = rotate([dir[0] * length, dir[1] * length, dir[2] * length], yaw, pitch);
  return [size / 2 + scale * x, size / 2 - scale * y];
}

const Cloud3D = memo(Cloud3DView);
export default Cloud3D;
