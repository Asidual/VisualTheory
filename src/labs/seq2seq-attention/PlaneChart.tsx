import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { ENCODER_2D } from './data';

const LIMIT = 2.8;
const TICKS = [-2, -1, 1, 2];
const SUB = ['₁', '₂', '₃', '₄'];

interface Props {
  s: readonly [number, number];
  c: readonly [number, number];
  alpha: readonly number[];
  best: number;
  ariaLabel: string;
  testId?: string;
}

/** The plane of the toy: encoder states (dots sized by weight), decoder state (arrow) and context (diamond). */
export default function PlaneChart({ s, c, alpha, best, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(320, 240, 460);
  const size = width;
  const pad = 22;
  const scale = (size - 2 * pad) / (2 * LIMIT);
  const X = (v: number) => pad + (v + LIMIT) * scale;
  const Y = (v: number) => size - pad - (v + LIMIT) * scale;

  // Arrow head: a small triangle at the tip of s, in the direction of s.
  const length = Math.hypot(s[0], s[1]);
  const ux = length > 1e-9 ? s[0] / length : 1;
  const uy = length > 1e-9 ? s[1] / length : 0;
  const tipX = X(s[0]);
  const tipY = Y(s[1]);
  const head = 9;
  // Screen y points down, so the direction in pixels is (ux, −uy).
  const baseX = tipX - ux * head;
  const baseY = tipY + uy * head;
  const wing = 4.5;
  const headPoints = `${px(tipX)},${px(tipY)} ${px(baseX + uy * wing)},${px(baseY + ux * wing)} ${px(baseX - uy * wing)},${px(baseY - ux * wing)}`;

  const cx = X(c[0]);
  const cy = Y(c[1]);
  const diamond = 6;

  return (
    <div ref={ref} className="s2s-plane-box">
      <svg className="lk-plot s2s-plane" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={size} height={size} />
        <g aria-hidden="true">
          {TICKS.map((v) => (
            <g key={v}>
              <line className="s2s-grid" x1={px(X(v))} x2={px(X(v))} y1={px(Y(-LIMIT))} y2={px(Y(LIMIT))} />
              <line className="s2s-grid" x1={px(X(-LIMIT))} x2={px(X(LIMIT))} y1={px(Y(v))} y2={px(Y(v))} />
              {/* Tick numbers sit on the border of the plot, not along the axes: next to the axes they collide with the point labels. */}
              <text className="s2s-tick" x={px(X(v))} y={px(Y(-LIMIT) + 14)} textAnchor="middle">
                {v}
              </text>
              <text className="s2s-tick" x={px(X(-LIMIT) - 4)} y={px(Y(v) + 4)} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <line className="s2s-axis" x1={px(X(-LIMIT))} x2={px(X(LIMIT))} y1={px(Y(0))} y2={px(Y(0))} />
          <line className="s2s-axis" x1={px(X(0))} x2={px(X(0))} y1={px(Y(-LIMIT))} y2={px(Y(LIMIT))} />

          {ENCODER_2D.map((h, j) => {
            const radius = 4.5 + 13 * alpha[j];
            return (
              <g key={j}>
                <circle className={j === best ? 's2s-point s2s-point-best' : 's2s-point'} cx={px(X(h[0]))} cy={px(Y(h[1]))} r={px(radius)} />
                <text className="s2s-label" x={px(X(h[0]) + radius + 3)} y={px(Y(h[1]) - radius - 1)}>
                  {`h${SUB[j]}`}
                </text>
              </g>
            );
          })}

          {/* Arrow and diamond are drawn after the dots, with a halo in the page color: they stay readable on top of a big dot. */}
          <line className="s2s-arrow-halo" x1={px(X(0))} y1={px(Y(0))} x2={px(baseX)} y2={px(baseY)} />
          <line className="s2s-arrow" x1={px(X(0))} y1={px(Y(0))} x2={px(baseX)} y2={px(baseY)} />
          <polygon className="s2s-arrow-head" points={headPoints} />
          <text className="s2s-label s2s-label-s" x={px(tipX + 8)} y={px(tipY - 6)}>
            s
          </text>

          <polygon
            className="s2s-context"
            points={`${px(cx)},${px(cy - diamond)} ${px(cx + diamond)},${px(cy)} ${px(cx)},${px(cy + diamond)} ${px(cx - diamond)},${px(cy)}`}
          />
          <text className="s2s-label s2s-label-c" x={px(cx + diamond + 3)} y={px(cy + diamond + 9)}>
            c
          </text>
        </g>
      </svg>
    </div>
  );
}
