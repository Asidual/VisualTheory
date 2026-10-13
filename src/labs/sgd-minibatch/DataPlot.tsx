import { useId, useMemo } from 'react';
import { extent, scaleLinear, ticks } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import type { Dataset, Vec2 } from './model';

const W = 400;
const H = 220;
const MARGIN = { top: 10, right: 14, bottom: 30, left: 38 };

interface Props {
  dataset: Dataset;
  /** Lines y = w·x + b to draw over the data (the optimum and the current line of each path). */
  lines: { theta: Vec2; className: string; label: string }[];
  ariaLabel: string;
  testId?: string;
}

/** The data behind the loss: a scatter of the N examples and the regression lines the paths are currently at. */
export default function DataPlot({ dataset, lines, ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;

  const { x, y, xTicks, yTicks } = useMemo(() => {
    const [x0 = -3, x1 = 3] = extent(dataset.x);
    const [y0 = -3, y1 = 3] = extent(dataset.y);
    const xs = scaleLinear().domain([x0 - 0.2, x1 + 0.2]).range([MARGIN.left, W - MARGIN.right]);
    const ys = scaleLinear()
      .domain([y0 - 0.5, y1 + 0.5])
      .nice()
      .range([H - MARGIN.bottom, MARGIN.top]);
    return { x: xs, y: ys, xTicks: ticks(x0, x1, 5), yTicks: ys.ticks(4) };
  }, [dataset]);

  const [xLo, xHi] = x.domain();

  return (
    <svg className="lk-plot lk-plot2d" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={MARGIN.left} y={MARGIN.top} width={W - MARGIN.left - MARGIN.right} height={H - MARGIN.top - MARGIN.bottom} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="lk-grid-line" x1={MARGIN.left} x2={W - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
            <text className="lk-tick-text" x={MARGIN.left - 6} y={Number(px(y(v))) + 3} textAnchor="end">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {xTicks.map((v) => (
          <g key={`x${v}`}>
            <line className="lk-tick-line" x1={px(x(v))} x2={px(x(v))} y1={H - MARGIN.bottom} y2={H - MARGIN.bottom + 4} />
            <text className="lk-tick-text" x={px(x(v))} y={H - MARGIN.bottom + 15} textAnchor="middle">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        <line className="lk-axis-line" x1={MARGIN.left} x2={W - MARGIN.right} y1={H - MARGIN.bottom} y2={H - MARGIN.bottom} />
        <line className="lk-axis-line" x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={H - MARGIN.bottom} />
        <text className="lk-axis-label" x={(MARGIN.left + W - MARGIN.right) / 2} y={H - 4} textAnchor="middle">
          x
        </text>
        <text className="lk-axis-label" transform={`translate(11 ${(MARGIN.top + H - MARGIN.bottom) / 2}) rotate(-90)`} textAnchor="middle">
          y
        </text>
      </g>
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        {dataset.x.map((xi, i) => (
          <circle key={i} className="lab-sgd-point" cx={px(x(xi))} cy={px(y(dataset.y[i]))} r={2.4} />
        ))}
        {lines.map((line, i) => {
          const [w, b] = line.theta;
          const ends = [xLo, xHi].map((xv) => [x(xv), y(w * xv + b)] as const);
          return (
            <g key={i} className={line.className}>
              <title>{line.label}</title>
              <path className="lk-line" fill="none" d={polylinePath(ends)} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
