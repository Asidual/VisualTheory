import { useId, useMemo } from 'react';
import { scaleLinear } from 'd3';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { FIT_Y_DOMAIN, X_DOMAIN, target, type Dataset } from './model';

const W = 300;
const H = 210;
const M = { top: 8, right: 8, bottom: 30, left: 34 };
const X_TICKS = [-1, -0.5, 0, 0.5, 1];
const Y_TICKS = [-2, -1, 0, 1, 2];

interface Props {
  dataset: Dataset;
  /** Prediction on dataset.grid of the network shown (dropout off); null while it is training. */
  fit: ArrayLike<number> | null;
  /** Prediction of the same network trained without dropout; drawn dashed when given. */
  baseline: ArrayLike<number> | null;
  ariaLabel: string;
  testId?: string;
}

export default function FitChart({ dataset, fit, baseline, ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const sx = useMemo(() => scaleLinear().domain(X_DOMAIN).range([M.left, W - M.right]), []);
  const sy = useMemo(() => scaleLinear().domain(FIT_Y_DOMAIN).range([H - M.bottom, M.top]), []);

  const truth = useMemo(() => polylinePath(dataset.grid.map((x) => [sx(x), sy(target(x))] as const)), [dataset, sx, sy]);
  const line = (values: ArrayLike<number> | null) =>
    values ? polylinePath(dataset.grid.map((x, i) => [sx(x), sy(values[i])] as const)) : '';

  return (
    <svg className="lk-plot dr-fit" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={M.left} y={M.top} width={W - M.left - M.right} height={H - M.top - M.bottom} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        {Y_TICKS.map((v) => (
          <g key={`y${v}`}>
            <line className="lk-grid-line" x1={M.left} x2={W - M.right} y1={px(sy(v))} y2={px(sy(v))} />
            <text className="lk-tick-text" x={M.left - 6} y={Number(px(sy(v))) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {X_TICKS.map((v) => (
          <g key={`x${v}`}>
            <line className="lk-tick-line" x1={px(sx(v))} x2={px(sx(v))} y1={H - M.bottom} y2={H - M.bottom + 4} />
            <text className="lk-tick-text" x={px(sx(v))} y={H - M.bottom + 16} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <line className="lk-axis-line" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />
        <line className="lk-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={H - M.bottom} />
        <text className="lk-axis-label" x={(M.left + W - M.right) / 2} y={H - 4} textAnchor="middle">
          x
        </text>
        <text className="lk-axis-label" transform={`translate(11 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
          y
        </text>
      </g>
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        <path className="dr-true-line" d={truth} />
        {baseline && <path className="dr-base-line" d={line(baseline)} />}
        {fit && <path className="dr-fit-line" d={line(fit)} />}
        {dataset.xs.map((x, i) => (
          <circle key={i} className="dr-train-dot" cx={px(sx(x))} cy={px(sy(dataset.ys[i]))} r={3.6} />
        ))}
      </g>
    </svg>
  );
}
