import { px } from '../../components/lab-kit/svg-utils';
import { formatNumber } from '../../components/lab-kit/format';
import type { RopePair, Vec2 } from './model';

interface Props {
  pairs: readonly RopePair[];
  /** Drawing width in px of the whole 2x2 grid (the measured width of the column). */
  width: number;
  /** Text of the title under which each plane is drawn, by pair index. */
  title(k: number, omega: number): string;
  contributionLabel: string;
  ariaLabel: string;
  testId?: string;
}

const GAP = 8;
const SCALE_UNITS = 1.8; // the ring has this radius in vector units (the longest arrow is 1.58)
const HEAD = 9;

const num = (v: number) => formatNumber(Math.abs(v) < 1e-9 ? 0 : v, 3).replace('-', '−');

function Arrow({ cx, cy, scale, v, shaft, head }: { cx: number; cy: number; scale: number; v: Vec2; shaft: string; head?: string }) {
  const tx = cx + v[0] * scale;
  const ty = cy - v[1] * scale;
  const length = Math.hypot(tx - cx, ty - cy);
  if (length < 1) return null;
  const ux = (tx - cx) / length;
  const uy = (ty - cy) / length;
  const bx = tx - ux * HEAD;
  const by = ty - uy * HEAD;
  return (
    <g>
      <line className={shaft} x1={px(cx)} y1={px(cy)} x2={px(head ? bx : tx)} y2={px(head ? by : ty)} />
      {head && (
        <path
          className={head}
          d={`M${px(tx)} ${px(ty)}L${px(bx - uy * HEAD * 0.45)} ${px(by + ux * HEAD * 0.45)}L${px(bx + uy * HEAD * 0.45)} ${px(by - ux * HEAD * 0.45)}Z`}
        />
      )}
    </g>
  );
}

/** Four planes, one per pair of dimensions: the original q and k (dashed) and the same arrows rotated by m*w and n*w. */
export default function RopePlanes({ pairs, width, title, contributionLabel, ariaLabel, testId }: Props) {
  const w = Math.max(100, (width - GAP) / 2);
  const radius = w / 2 - 8;
  const scale = radius / SCALE_UNITS;
  const cx = w / 2;
  const cy = 24 + radius;
  const height = 24 + 2 * radius + 22;
  return (
    <div className="pe-planes" role="img" aria-label={ariaLabel} data-testid={testId}>
      {pairs.map((p, k) => (
        <div className="pe-plane-wrap" key={k}>
          <svg className="pe-svg" viewBox={`0 0 ${px(w)} ${px(height)}`} aria-hidden="true">
            <text className="pe-plane-title" x={6} y={15}>
              {title(k, p.omega)}
            </text>
            <circle className="pe-plane-ring" cx={px(cx)} cy={px(cy)} r={px(radius)} />
            <line className="pe-axis" x1={px(cx - radius)} x2={px(cx + radius)} y1={px(cy)} y2={px(cy)} />
            <line className="pe-axis" x1={px(cx)} x2={px(cx)} y1={px(cy - radius)} y2={px(cy + radius)} />
            <Arrow cx={cx} cy={cy} scale={scale} v={p.q} shaft="pe-arrow-q-ghost" />
            <Arrow cx={cx} cy={cy} scale={scale} v={p.k} shaft="pe-arrow-k-ghost" />
            <Arrow cx={cx} cy={cy} scale={scale} v={p.kRot} shaft="pe-arrow-k" head="pe-arrow-head-k" />
            <Arrow cx={cx} cy={cy} scale={scale} v={p.qRot} shaft="pe-arrow-q" head="pe-arrow-head-q" />
            <text className="pe-plane-sub" x={6} y={height - 7}>
              {contributionLabel} {num(p.contribution)}
            </text>
          </svg>
        </div>
      ))}
    </div>
  );
}
