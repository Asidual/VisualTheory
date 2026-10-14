import { useId, useMemo } from 'react';
import { extent, scaleLinear, scaleLog } from 'd3';
import { formatNumber } from './format';
import { polylinePath, px } from './svg-utils';

const W = 400;
const H = 220;
const MARGIN = { top: 12, right: 14, bottom: 38, left: 50 };

type Point = readonly [number, number];

interface Props {
  series: { points: readonly Point[]; className: string; label: string }[];
  xLabel: string;
  yLabel: string;
  yScale?: 'linear' | 'log';
  /** Draws a vertical cursor (and a dot on the first series, or on every series with `cursorAll`) at this x value. */
  cursorX?: number;
  cursorAll?: boolean;
  /** Shaded x ranges behind the curves (e.g. saturation zones); `className` sets their color. */
  bands?: readonly { from: number; to: number; className: string; label?: string }[];
  ariaLabel: string;
  testId?: string;
}

/** Tick label that stays short on a log axis: 1e-4, 0.01, 1, 100, 1e6. */
function logTick(v: number): string {
  return v >= 0.001 && v < 10000 ? String(v) : v.toExponential(0).replace('e+', 'e');
}

export default function Plot2D({ series, xLabel, yLabel, yScale = 'linear', cursorX, cursorAll = false, bands = [], ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const log = yScale === 'log';

  const model = useMemo(() => {
    const cleaned = series.map((s) => ({
      ...s,
      points: s.points.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && (!log || y > 0)),
    }));
    const all = cleaned.flatMap((s) => s.points);
    let [x0, x1] = extent(all, (p) => p[0]);
    let [y0, y1] = extent(all, (p) => p[1]);
    if (x0 === undefined || x1 === undefined || y0 === undefined || y1 === undefined) {
      [x0, x1, y0, y1] = [0, 1, log ? 1e-3 : 0, log ? 1 : 1];
    }
    if (x0 === x1) x1 = x0 + 1;
    if (y0 === y1) [y0, y1] = log ? [y0 / 10, y1 * 10] : [y0 - 1, y1 + 1];

    const x = scaleLinear().domain([x0, x1]).range([MARGIN.left, W - MARGIN.right]);
    const yRange: [number, number] = [H - MARGIN.bottom, MARGIN.top];
    const y = log ? scaleLog().domain([y0, y1]).nice().range(yRange) : scaleLinear().domain([y0, y1]).nice().range(yRange);
    let yTicks = y.ticks(4);
    if (log) {
      const decades = yTicks.filter((v) => Math.abs(Math.log10(v) - Math.round(Math.log10(v))) < 1e-9);
      if (decades.length >= 2) yTicks = decades;
    }
    return { cleaned, x, y, xTicks: x.ticks(5), yTicks };
  }, [series, log]);

  const { cleaned, x, y } = model;
  const cursorPoints =
    cursorX === undefined
      ? []
      : (cursorAll ? cleaned : cleaned.slice(0, 1)).flatMap((s) => {
          const p = s.points.find((q) => q[0] === cursorX);
          return p ? [{ p, className: s.className }] : [];
        });

  return (
    <svg className="lk-plot lk-plot2d" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={MARGIN.left} y={MARGIN.top} width={W - MARGIN.left - MARGIN.right} height={H - MARGIN.top - MARGIN.bottom} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        {model.yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="lk-grid-line" x1={MARGIN.left} x2={W - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
            <text className="lk-tick-text" x={MARGIN.left - 6} y={Number(px(y(v))) + 3} textAnchor="end">
              {log ? logTick(v) : formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {model.xTicks.map((v) => (
          <g key={`x${v}`}>
            <line className="lk-tick-line" x1={px(x(v))} x2={px(x(v))} y1={H - MARGIN.bottom} y2={H - MARGIN.bottom + 4} />
            <text className="lk-tick-text" x={px(x(v))} y={H - MARGIN.bottom + 15} textAnchor="middle">
              {formatNumber(v, 3)}
            </text>
          </g>
        ))}
        <line className="lk-axis-line" x1={MARGIN.left} x2={W - MARGIN.right} y1={H - MARGIN.bottom} y2={H - MARGIN.bottom} />
        <line className="lk-axis-line" x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={H - MARGIN.bottom} />
        <text className="lk-axis-label" x={(MARGIN.left + W - MARGIN.right) / 2} y={H - 4} textAnchor="middle">
          {xLabel}
        </text>
        <text className="lk-axis-label" transform={`translate(12 ${(MARGIN.top + H - MARGIN.bottom) / 2}) rotate(-90)`} textAnchor="middle">
          {yLabel}
        </text>
      </g>
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        {bands.map((band, i) => {
          const [d0, d1] = x.domain();
          const a = x(Math.max(d0, Math.min(band.from, band.to)));
          const b = x(Math.min(d1, Math.max(band.from, band.to)));
          return b > a ? (
            <g key={`band${i}`} className={band.className}>
              <rect className="lk-band" x={px(a)} y={MARGIN.top} width={px(b - a)} height={H - MARGIN.top - MARGIN.bottom} />
              {band.label && (
                <text className="lk-band-label" x={px((a + b) / 2)} y={MARGIN.top + 12} textAnchor="middle">
                  {band.label}
                </text>
              )}
            </g>
          ) : null;
        })}
        {cleaned.map((s, i) => (
          <g key={i} className={s.className}>
            <title>{s.label}</title>
            <path className="lk-line" fill="none" d={polylinePath(s.points.map(([px_, py_]) => [x(px_), y(py_)] as const))} />
          </g>
        ))}
        {cursorX !== undefined && cursorX >= x.domain()[0] && cursorX <= x.domain()[1] && (
          <line className="lk-cursor-line" x1={px(x(cursorX))} x2={px(x(cursorX))} y1={MARGIN.top} y2={H - MARGIN.bottom} />
        )}
        {cursorPoints.map(({ p, className }, i) => (
          <circle key={`cur${i}`} className={`lk-cursor-dot ${className}`} cx={px(x(p[0]))} cy={px(y(p[1]))} r={4} />
        ))}
      </g>
    </svg>
  );
}
