import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import type { Shape } from './palette';

export interface CircleDot {
  /** Position on the unit circle (x, y in [−1, 1]). */
  at: readonly [number, number];
  color: string;
  /** 'dot' (default) is a filled marker of `shape`; 'ring' is hollow; 'prompt' is a large diamond with a black outline. */
  kind?: 'dot' | 'ring' | 'prompt';
  shape?: Shape;
  r?: number;
  selected?: boolean;
  /** Text next to the marker (kept short). */
  label?: string;
}

export interface CircleLink {
  from: readonly [number, number];
  to: readonly [number, number];
  /** Stroke width in px. */
  width: number;
  positive: boolean;
}

interface Props {
  dots: readonly CircleDot[];
  links?: readonly CircleLink[];
  ariaLabel: string;
  testId?: string;
  /** Largest side of the square in px. */
  maxSize?: number;
}

/** Room around the circle for the labels (a class name is up to 5 letters). */
const MARGIN = 48;

/** Marker path centered at (0, 0) for a given shape and radius. */
function markerPath(shape: Shape, r: number): string {
  const f = (v: number) => String(Math.round(v * 100) / 100);
  switch (shape) {
    case 'square':
      return `M${f(-r)} ${f(-r)}H${f(r)}V${f(r)}H${f(-r)}Z`;
    case 'triangle':
      return `M0 ${f(-r * 1.2)}L${f(r * 1.1)} ${f(r * 0.8)}H${f(-r * 1.1)}Z`;
    case 'diamond':
      return `M0 ${f(-r * 1.3)}L${f(r * 1.3)} 0L0 ${f(r * 1.3)}L${f(-r * 1.3)} 0Z`;
    default:
      return '';
  }
}

/** The unit circle with markers, drawn at the measured width of its column (square). */
export default function CircleChart({ dots, links = [], ariaLabel, testId, maxSize = 420 }: Props) {
  const { ref, width } = useMeasuredWidth(360, 240, maxSize);
  const size = width;
  const c = size / 2;
  const R = c - MARGIN;
  const X = (v: number) => px(c + R * v);
  const Y = (v: number) => px(c - R * v);
  const drawLink = (l: CircleLink, key: string) => (
    <line
      key={key}
      className={`cl-link ${l.positive ? 'cl-link-pos' : 'cl-link-neg'}`}
      x1={X(l.from[0])}
      y1={Y(l.from[1])}
      x2={X(l.to[0])}
      y2={Y(l.to[1])}
      strokeWidth={px(l.width)}
      strokeOpacity={l.positive ? 1 : 0.85}
    />
  );

  return (
    <div ref={ref} className="cl-circle-box">
      <svg className="lk-plot cl-circle" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={size} height={size} />
        <g aria-hidden="true">
          <line className="cl-axis" x1={px(c - R - 8)} x2={px(c + R + 8)} y1={px(c)} y2={px(c)} />
          <line className="cl-axis" x1={px(c)} x2={px(c)} y1={px(c - R - 8)} y2={px(c + R + 8)} />
          <circle className="cl-ring-guide" cx={px(c)} cy={px(c)} r={px(R)} />
          {links.filter((l) => !l.positive).map((l, i) => drawLink(l, `n${i}`))}
          {dots.map((d, i) => {
            const cx = c + R * d.at[0];
            const cy = c - R * d.at[1];
            const r = d.r ?? 4;
            const kind = d.kind ?? 'dot';
            const shape = d.shape ?? 'circle';
            let marker;
            if (kind === 'ring') {
              marker = <circle className="cl-ring" cx={px(cx)} cy={px(cy)} r={px(r)} style={{ stroke: d.color }} />;
            } else if (kind === 'prompt') {
              marker = <path className="cl-prompt" transform={`translate(${px(cx)} ${px(cy)})`} d={markerPath('diamond', r)} style={{ fill: d.color }} />;
            } else if (shape === 'circle') {
              marker = <circle className={d.selected ? 'cl-dot cl-dot-selected' : 'cl-dot'} cx={px(cx)} cy={px(cy)} r={px(r)} style={{ fill: d.color }} />;
            } else {
              marker = (
                <path
                  className={d.selected ? 'cl-dot cl-dot-selected' : 'cl-dot'}
                  transform={`translate(${px(cx)} ${px(cy)})`}
                  d={markerPath(shape, r)}
                  style={{ fill: d.color }}
                />
              );
            }
            // labels sit outside the circle, along the radius; the anchor of the text depends on the side
            const len = Math.hypot(d.at[0], d.at[1]) || 1;
            const dx = d.at[0] / len;
            const dy = d.at[1] / len;
            const lx = cx + dx * (r + 6);
            const ly = cy - dy * (r + 10) + 4;
            const anchor = dx > 0.35 ? 'start' : dx < -0.35 ? 'end' : 'middle';
            return (
              <g key={`d${i}`}>
                {marker}
                {d.label && (
                  <text className="cl-label" x={px(lx)} y={px(ly)} textAnchor={anchor}>
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
          {/* the positive link goes on top of the markers: when the positive is close it is only a few pixels long and
              would otherwise be hidden under the anchor and the ring */}
          {links.filter((l) => l.positive).map((l, i) => drawLink(l, `p${i}`))}
        </g>
      </svg>
    </div>
  );
}
