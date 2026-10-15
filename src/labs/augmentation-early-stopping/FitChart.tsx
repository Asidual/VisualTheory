import { useId, useMemo } from 'react';
import { scaleLinear } from 'd3';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { X_DOMAIN, target, type Dataset, type TrainingSet } from './early';

const M = { top: 8, right: 10, bottom: 30, left: 34 };
export const FIT_Y_DOMAIN: readonly [number, number] = [-2.2, 2.2];
const X_TICKS = [-1, -0.5, 0, 0.5, 1];
const Y_TICKS = [-2, -1, 0, 1, 2];

interface Props {
  /** Width of the chart in CSS pixels (measured). */
  width: number;
  data: Dataset;
  /** Training set the model used (originals and jittered copies). */
  training: TrainingSet;
  /** Curve of the epoch shown, and curve of the best epoch so far (null when there is none yet). */
  now: ArrayLike<number>;
  best: ArrayLike<number> | null;
  ariaLabel: string;
  testId?: string;
}

/** The polynomial at the current epoch and at the best epoch over the training, copy and validation points. */
export default function FitChart({ width, data, training, now, best, ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const W = Math.max(220, Math.round(width));
  const H = Math.round(W * 0.62);
  const sx = useMemo(() => scaleLinear().domain(X_DOMAIN).range([M.left, W - M.right]), [W]);
  const sy = useMemo(() => scaleLinear().domain(FIT_Y_DOMAIN).range([H - M.bottom, M.top]), [H]);

  const truth = useMemo(() => polylinePath(data.grid.map((x) => [sx(x), sy(target(x))] as const)), [data, sx, sy]);
  const line = (values: ArrayLike<number> | null) => (values ? polylinePath(data.grid.map((x, i) => [sx(x), sy(values[i])] as const)) : '');
  const copies = training.xs.length - training.original;

  return (
    <svg className="lk-plot aes-fit" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={ariaLabel} data-testid={testId}>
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
        <path className="aes-truth" d={truth} />
        {data.valXs.map((x, i) => (
          <rect key={`v${i}`} className="aes-pt-val" x={Number(px(sx(x))) - 2.5} y={Number(px(sy(data.valYs[i]))) - 2.5} width={5} height={5} />
        ))}
        {copies > 0 &&
          training.xs.slice(training.original).map((x, i) => (
            <circle key={`c${i}`} className="aes-pt-copy" cx={px(sx(x))} cy={px(sy(training.ys[training.original + i]))} r={2.5} />
          ))}
        {best && <path className="aes-fit-best" d={line(best)} />}
        <path className="aes-fit-now" d={line(now)} />
        {data.xs.map((x, i) => (
          <circle key={`t${i}`} className="aes-pt-train" cx={px(sx(x))} cy={px(sy(data.ys[i]))} r={4} />
        ))}
      </g>
    </svg>
  );
}
