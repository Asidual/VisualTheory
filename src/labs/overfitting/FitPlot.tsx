import { useId, useMemo } from 'react';
import { linearMap, polylinePath, px } from '../../components/lab-kit/svg-utils';
import { FIT_Y_DOMAIN, X_DOMAIN, sampleCurve, target, type Point } from './model';

const W = 400;
const H = 260;
const M = { top: 10, right: 12, bottom: 30, left: 34 };

const X_TICKS = [-1, -0.5, 0, 0.5, 1];
const Y_TICKS = [-2, -1, 0, 1, 2];

interface Props {
  train: readonly Point[];
  val: readonly Point[];
  /** Coefficients c_0..c_d of the fitted polynomial; omitted while the data are loading. */
  coeffs?: readonly number[];
  ariaLabel: string;
  testId?: string;
}

const sx = linearMap(X_DOMAIN[0], X_DOMAIN[1], M.left, W - M.right);
const sy = linearMap(FIT_Y_DOMAIN[0], FIT_Y_DOMAIN[1], H - M.bottom, M.top);

/** The true function never changes: its path is computed once. */
const TRUE_LINE = polylinePath(
  Array.from({ length: 121 }, (_, i) => {
    const x = X_DOMAIN[0] + ((X_DOMAIN[1] - X_DOMAIN[0]) * i) / 120;
    return [sx(x), sy(target(x))] as const;
  }),
);

/** Scatter plot of the data with the true function (dashed) and the fitted polynomial. Curves are clipped to the plot area. */
export default function FitPlot({ train, val, coeffs, ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const fitLine = useMemo(
    () => (coeffs ? polylinePath(sampleCurve(coeffs, 241).map(([x, y]) => [sx(x), sy(y)] as const)) : ''),
    [coeffs],
  );

  return (
    <svg className="lk-plot ov-fit" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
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
            <text className="lk-tick-text" x={M.left - 6} y={Number(px(sy(v))) + 3} textAnchor="end">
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
        <path className="ov-true-line" d={TRUE_LINE} />
        {fitLine && <path className="ov-fit-line" d={fitLine} />}
        {val.map(([x, y], i) => (
          <rect key={`v${i}`} className="ov-val-square" x={Number(px(sx(x))) - 3} y={Number(px(sy(y))) - 3} width={6} height={6} />
        ))}
        {train.map(([x, y], i) => (
          <circle key={`t${i}`} className="ov-train-dot" cx={px(sx(x))} cy={px(sy(y))} r={3.4} />
        ))}
      </g>
    </svg>
  );
}
