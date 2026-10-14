import { useEffect, useMemo, useRef, useState } from 'react';
import { linePath, logDomain, logY, exponentText, scaleX, tickExponents } from './chart';

const MAX_WIDTH = 600;
const MIN_WIDTH = 240;
const LEFT = 56;
const RIGHT = 16;
const TOP = 14;
const PLOT_H = 200;
const AXIS_H = 56; // tick numbers + two lines of axis labels
const MARK = 3.2;

export interface LineSeries {
  key: string;
  xs: readonly number[];
  ys: readonly number[];
  /** `rc-line-plain` (dashed, squares) or `rc-line-res` (solid, circles). */
  className: 'rc-line-plain' | 'rc-line-res';
  /** Draw a marker at every point (used for few points). */
  markers: boolean;
}

export interface LogLinesProps {
  series: readonly LineSeries[];
  xMin: number;
  xMax: number;
  xTicks: readonly { at: number; text: string }[];
  xLabel: string;
  xLabelSecond?: string;
  ariaLabel: string;
  testId?: string;
}

/**
 * Lines on a logarithmic vertical axis, drawn at the real width of the column so that the text keeps its size on phones
 * and nothing has to scroll. Plain = dashed line with square markers, residual = solid line with round markers,
 * so the two series do not rely on hue alone.
 */
export default function LogLines({ series, xMin, xMax, xTicks, xLabel, xLabelSecond, ariaLabel, testId }: LogLinesProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(520);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, entry.contentRect.width))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = TOP + PLOT_H + AXIS_H;
  const floorY = TOP + PLOT_H;
  const left = LEFT;
  const right = width - RIGHT;
  const domain = useMemo(() => logDomain(series.flatMap((s) => s.ys)), [series]);
  // Rounded to 0.01 px: Node and the browser can differ in the last digit of Math.log10, which would be a hydration
  // mismatch on the marker attributes.
  const x = (v: number) => Math.round(scaleX(v, xMin, xMax, left + 6, right - 6) * 100) / 100;
  const y = (v: number) => Math.round(logY(v, domain, TOP, PLOT_H) * 100) / 100;

  return (
    <div ref={boxRef} className="rc-chart-box">
      <svg className="lk-plot rc-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {tickExponents(domain).map((e) => (
            <g key={e}>
              <line className="rc-grid" x1={left} x2={right} y1={y(10 ** e)} y2={y(10 ** e)} />
              <text className="rc-tick" x={left - 6} y={y(10 ** e) + 4} textAnchor="end">
                10<tspan dy="-4" fontSize="80%">{exponentText(e)}</tspan>
              </text>
            </g>
          ))}
          <line className="rc-axis" x1={left} x2={right} y1={floorY} y2={floorY} />
          {xTicks.map((tick) => (
            <text key={tick.at} className="rc-tick" x={x(tick.at)} y={floorY + 15} textAnchor="middle">
              {tick.text}
            </text>
          ))}
          {series.map((s) => (
            <g key={s.key} className={s.className}>
              <path className="rc-line" d={linePath(s.xs.map((v, i) => [x(v), y(s.ys[i])] as const))} />
              {s.markers &&
                s.xs.map((v, i) =>
                  s.className === 'rc-line-plain' ? (
                    <rect key={i} className="rc-mark" x={x(v) - MARK} y={y(s.ys[i]) - MARK} width={2 * MARK} height={2 * MARK} />
                  ) : (
                    <circle key={i} className="rc-mark" cx={x(v)} cy={y(s.ys[i])} r={MARK} />
                  ),
                )}
            </g>
          ))}
          <text className="rc-axis-label" x={width / 2} y={floorY + 33} textAnchor="middle">
            {xLabel}
          </text>
          {xLabelSecond && (
            <text className="rc-axis-label" x={width / 2} y={floorY + 49} textAnchor="middle">
              {xLabelSecond}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
}
