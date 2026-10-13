import { scaleLinear } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath } from '../../components/lab-kit/svg-utils';

const HEIGHT = 156;
const LEFT = 46;
const RIGHT = 12;
const TOP = 18;
const BOTTOM = 30;

interface Props {
  title: string;
  xLabel: string;
  /** Statistic of every batch, one value per step (null when it does not exist). trace[t - 1] is step t. */
  batch: readonly (number | null)[];
  /** Running estimate: run[0] is the initial value, run[t] the value after step t. */
  run: readonly number[];
  /** Population value the running estimate should reach. */
  truth: number;
  width: number;
  ariaLabel: string;
  testId?: string;
}

/**
 * Evolution of one statistic over the training steps: grey dots = the value computed on each batch, blue line = the
 * running estimate (starts from its initial value), green dashed line = the true population value.
 */
export default function StatTrace({ title, xLabel, batch, run, truth, width, ariaLabel, testId }: Props) {
  const steps = run.length - 1;
  const xMax = Math.max(10, steps);
  const numbers = [truth, ...run, ...batch.filter((v): v is number => v !== null)].filter(Number.isFinite);
  let lo = Math.min(...numbers);
  let hi = Math.max(...numbers);
  if (hi - lo < 1e-9) [lo, hi] = [lo - 1, hi + 1];
  const x = scaleLinear().domain([0, xMax]).range([LEFT, Math.max(LEFT + 40, width - RIGHT)]);
  const y = scaleLinear().domain([lo, hi]).nice(4).range([HEIGHT - BOTTOM, TOP]);
  const yTicks = y.ticks(4);
  const xTicks = x.ticks(5).filter((t) => Number.isInteger(t));
  const line = polylinePath(run.map((v, t) => [x(t), y(v)] as const));
  const axisY = HEIGHT - BOTTOM;

  return (
    <svg className="nm-svg" viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <g aria-hidden="true">
        <text className="nm-panel-title" x={LEFT} y={12}>
          {title}
        </text>
        {yTicks.map((t) => (
          <g key={t}>
            <line className="nm-grid" x1={LEFT} x2={x(xMax)} y1={y(t)} y2={y(t)} />
            <text className="nm-tick" x={LEFT - 6} y={y(t) + 4} textAnchor="end">
              {formatNumber(t, 3).replace('-', '−')}
            </text>
          </g>
        ))}
        <line className="nm-axis" x1={LEFT} x2={x(xMax)} y1={axisY} y2={axisY} />
        {xTicks.map((t) => (
          <text key={t} className="nm-tick" x={x(t)} y={axisY + 14} textAnchor="middle">
            {t}
          </text>
        ))}
        <text className="nm-tick" x={x(xMax)} y={axisY + 27} textAnchor="end">
          {xLabel}
        </text>
        <line className="nm-true" x1={LEFT} x2={x(xMax)} y1={y(truth)} y2={y(truth)} />
        {batch.map((v, t) => (v === null ? null : <circle key={t} className="nm-batchdot" cx={x(t + 1)} cy={y(v)} r={2.5} />))}
        <path className="nm-run" d={line} />
        <circle className="nm-run-dot" cx={x(steps)} cy={y(run[steps])} r={3.5} />
      </g>
    </svg>
  );
}
