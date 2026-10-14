import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { exponentText, labelStride, logDomain, logY, tickExponents } from './chart';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';

const MAX_WIDTH = 560;
const MIN_WIDTH = 240;
const LEFT = 56;
const RIGHT = 12;
const TOP = 12;
const PLOT_H = 150;
const AXIS_H = 46;
const FLOOR = 1e-30;

export interface InfluenceChartProps {
  /** ‖∂hₜ/∂h₁‖ for t = 1 … T. */
  influence: readonly number[];
  /** ‖hₜ − h′ₜ‖ for t = 1 … T (first input flipped). */
  flip: readonly number[];
  /** ρᵗ⁻¹ for t = 1 … T. */
  bound: readonly number[];
  /** Current time step (0 = nothing computed yet): a cursor is drawn on it. */
  step: number;
  xLabel: string;
  yLabel: string;
  ariaLabel: string;
  testId?: string;
  /** Width used until the first measurement (server render, tests). */
  initialWidth?: number;
}

const clampSeries = (values: readonly number[]) => values.map((v) => (Number.isFinite(v) ? Math.max(FLOOR, v) : FLOOR));

/**
 * Log-scale line chart of how much the first step still matters at step t: the norm of the Jacobian product
 * ∂hₜ/∂h₁ (solid), the real change of hₜ when the first input is flipped (dashed) and the bound ρᵗ⁻¹ (dotted).
 */
export default function InfluenceChart({
  influence,
  flip,
  bound,
  step,
  xLabel,
  yLabel,
  ariaLabel,
  testId,
  initialWidth = MAX_WIDTH,
}: InfluenceChartProps) {
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(initialWidth, MIN_WIDTH, MAX_WIDTH);
  const steps = influence.length;
  const inf = clampSeries(influence);
  const fl = clampSeries(flip);
  const bd = clampSeries(bound);
  // The bound is drawn only where it is useful: inside the same decades as the two measured curves.
  const domain = logDomain([...inf, ...fl].filter((v) => v > FLOOR));
  const plotW = width - LEFT - RIGHT;
  const floorY = TOP + PLOT_H;
  const x = (t: number) => LEFT + ((t - 1) / Math.max(1, steps - 1)) * plotW;
  const y = (v: number) => logY(v, domain, TOP, PLOT_H);
  const pitch = plotW / Math.max(1, steps - 1);
  const stride = labelStride(pitch);
  const xTicks = Array.from({ length: steps }, (_, i) => i + 1).filter((t) => (t - 1) % stride === 0);
  const path = (values: readonly number[]) =>
    polylinePath(values.map((v, i) => (Number.isFinite(v) ? ([x(i + 1), y(v)] as const) : ([Number.NaN, Number.NaN] as const))));
  // The bound can leave the chart (ρ = 4 over 30 steps is 10¹⁷): points outside the decades shown are left out, not squashed on the edge.
  const inside = (values: readonly number[]) =>
    values.map((v) => (Math.log10(v) >= domain.lo && Math.log10(v) <= domain.hi ? v : Number.NaN));
  const cursor = step >= 1 && step <= steps ? step : null;

  return (
    <div ref={ref} className="rnn-box">
      <svg className="lk-plot rnn-chart" viewBox={`0 0 ${width} ${floorY + AXIS_H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={floorY + AXIS_H} />
        <g aria-hidden="true">
          {tickExponents(domain).map((e) => (
            <g key={e}>
              <line className="rnn-grid" x1={LEFT} x2={width - RIGHT} y1={px(y(10 ** e))} y2={px(y(10 ** e))} />
              <text className="rnn-tick" x={LEFT - 6} y={Number(px(y(10 ** e))) + 4} textAnchor="end">
                10<tspan dy="-4" fontSize="80%">{exponentText(e)}</tspan>
              </text>
            </g>
          ))}
          <line className="rnn-axis" x1={LEFT} x2={width - RIGHT} y1={floorY} y2={floorY} />
          {xTicks.map((t) => (
            <text key={t} className="rnn-tick" x={px(x(t))} y={floorY + 14} textAnchor="middle">
              {t}
            </text>
          ))}
          <text className="rnn-axis-label" x={LEFT} y={floorY + 32}>
            {xLabel}
          </text>
          <text className="rnn-axis-label" x={width - RIGHT} y={floorY + 32} textAnchor="end">
            {yLabel}
          </text>

          <path className="rnn-line-bound" d={path(inside(bd))} />
          <path className="rnn-line-flip" d={path(fl)} />
          <path className="rnn-line-influence" d={path(inf)} />

          {cursor !== null && (
            <g>
              <line className="rnn-cursor" x1={px(x(cursor))} x2={px(x(cursor))} y1={TOP} y2={floorY} />
              <circle className="rnn-dot-flip" cx={px(x(cursor))} cy={px(y(fl[cursor - 1]))} r={4} />
              <circle className="rnn-dot-influence" cx={px(x(cursor))} cy={px(y(inf[cursor - 1]))} r={4} />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
