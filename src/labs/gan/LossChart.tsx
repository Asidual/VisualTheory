import { scaleLinear } from 'd3';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { LOSS_D_EQUILIBRIUM, LOSS_G_EQUILIBRIUM, type Series } from './view';

const MARGIN = { top: 12, right: 12, bottom: 34, left: 38 };

export interface LossLabels {
  x: string;
  lossD: string;
  lossG: string;
}

interface Props {
  series: Series;
  totalSteps: number;
  width: number;
  labels: LossLabels;
  ariaLabel: string;
  testId?: string;
}

/** Minimum vertical distance between the baselines of the two line labels, in px. */
const LABEL_GAP = 14;

/**
 * Baselines of the ℒD label (above its line) and of the ℒG label (below its line); when the two would overlap,
 * the lower one moves down (or the upper one up, at the bottom edge) until they are LABEL_GAP apart.
 */
export function lossLabelY(lineD: number, lineG: number, minY: number, maxY: number): { d: number; g: number } {
  const clamp = (v: number) => Math.min(maxY, Math.max(minY, v));
  let d = clamp(lineD - 6);
  let g = clamp(lineG + 15);
  if (Math.abs(d - g) < LABEL_GAP) {
    const [upper, lower] = d <= g ? [d, g] : [g, d];
    let top = upper;
    let bottom = Math.max(lower, upper + LABEL_GAP);
    if (bottom > maxY) {
      bottom = maxY;
      top = maxY - LABEL_GAP;
    }
    if (d <= g) [d, g] = [top, bottom];
    else [g, d] = [top, bottom];
  }
  return { d, g };
}

/** Losses against the generator step: ℒD solid, ℒG dashed, with the equilibrium values as thin reference lines. */
export default function LossChart({ series, totalSteps, width, labels, ariaLabel, testId }: Props) {
  const height = Math.max(150, Math.min(220, Math.round(width * 0.5)));
  const peak = Math.max(0, ...series.lossD, ...series.lossG);
  const yMax = Math.min(12, Math.max(2, Math.ceil(peak * 1.1)));
  const x = scaleLinear().domain([0, totalSteps]).range([MARGIN.left, width - MARGIN.right]);
  const y = scaleLinear().domain([0, yMax]).range([height - MARGIN.bottom, MARGIN.top]);
  const yTicks = y.ticks(4);
  const xTicks = x.ticks(4);
  const line = (values: number[]) => polylinePath(values.map((v, i) => [x(series.steps[i]), y(Math.min(v, yMax))] as const));
  const last = series.steps.length - 1;
  const labelY = last >= 0 ? lossLabelY(y(Math.min(series.lossD[last], yMax)), y(Math.min(series.lossG[last], yMax)), MARGIN.top + 10, height - MARGIN.bottom - 4) : null;

  return (
    <div className="gan-chart" role="img" aria-label={ariaLabel} data-testid={testId}>
      <svg className="gan-svg" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
        <rect className="gan-bg" x={MARGIN.left} y={MARGIN.top} width={width - MARGIN.left - MARGIN.right} height={height - MARGIN.top - MARGIN.bottom} />
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="gan-grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
            <text className="gan-tick" x={MARGIN.left - 6} y={Number(px(y(v))) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {xTicks.map((v) => (
          <g key={`x${v}`}>
            <line className="gan-tickline" x1={px(x(v))} x2={px(x(v))} y1={height - MARGIN.bottom} y2={height - MARGIN.bottom + 4} />
            <text className="gan-tick" x={px(x(v))} y={height - MARGIN.bottom + 17} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <text className="gan-axis" x={MARGIN.left + (width - MARGIN.left - MARGIN.right) / 2} y={height - 3} textAnchor="middle">
          {labels.x}
        </text>
        {[LOSS_D_EQUILIBRIUM, LOSS_G_EQUILIBRIUM].map((v, k) => (
          <line key={k} className="gan-half" x1={MARGIN.left} x2={width - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
        ))}
        <path className="gan-loss-d" d={line(series.lossD)} />
        <path className="gan-loss-g" d={line(series.lossG)} />
        {labelY && (
          <g>
            <text className="gan-line-label" x={width - MARGIN.right - 4} y={px(labelY.d)} textAnchor="end">
              {labels.lossD}
            </text>
            <text className="gan-line-label gan-line-label-g" x={width - MARGIN.right - 4} y={px(labelY.g)} textAnchor="end">
              {labels.lossG}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
