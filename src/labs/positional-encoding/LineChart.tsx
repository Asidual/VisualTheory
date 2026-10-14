import { scaleLinear } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';

type Point = readonly [number, number];

export interface Series {
  points: readonly Point[];
  /** CSS class of the path (see styles.ts). */
  className: string;
}

export interface Marker {
  x: number;
  y: number;
  className: string;
  /** Radius in px. */
  r?: number;
}

interface Props {
  /** Drawing width in px (the measured width of the column). */
  width: number;
  series: readonly Series[];
  markers?: readonly Marker[];
  /** Vertical dashed line at this x. */
  cursorX?: number;
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
  xTicks: readonly number[];
  yTicks?: number;
  xLabel: string;
  ariaLabel: string;
  testId?: string;
}

const HEIGHT = 176;
const MARGIN = { top: 10, right: 12, bottom: 38, left: 40 };

/** Tick text with a true minus sign and no rounding noise. */
const tick = (v: number) => formatNumber(Math.abs(v) < 1e-9 ? 0 : v, 3).replace('-', '−');

/** A small line chart drawn at the real width of its column, so its text keeps its size on a phone. */
export default function LineChart({ width, series, markers = [], cursorX, xDomain, yDomain, xTicks, yTicks = 4, xLabel, ariaLabel, testId }: Props) {
  const x = scaleLinear()
    .domain([...xDomain])
    .range([MARGIN.left, width - MARGIN.right]);
  const yScale = scaleLinear()
    .domain([...yDomain])
    .nice()
    .range([HEIGHT - MARGIN.bottom, MARGIN.top]);
  const ticksY = yScale.ticks(yTicks);
  const clip = (v: number) => Math.min(HEIGHT, Math.max(0, v));
  const floorY = HEIGHT - MARGIN.bottom;

  return (
    <div className="pe-frame">
      <svg className="pe-svg" viewBox={`0 0 ${px(width)} ${HEIGHT}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <g aria-hidden="true">
          {ticksY.map((v) => (
            <g key={`y${v}`}>
              <line className="pe-grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={px(yScale(v))} y2={px(yScale(v))} />
              <text className="pe-tick" x={MARGIN.left - 5} y={Number(px(yScale(v))) + 4} textAnchor="end">
                {tick(v)}
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <g key={`x${v}`}>
              <line className="pe-axis" x1={px(x(v))} x2={px(x(v))} y1={floorY} y2={floorY + 4} />
              <text className="pe-tick" x={px(x(v))} y={floorY + 16} textAnchor="middle">
                {tick(v)}
              </text>
            </g>
          ))}
          <line className="pe-axis" x1={MARGIN.left} x2={width - MARGIN.right} y1={floorY} y2={floorY} />
          <line className="pe-axis" x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={floorY} />
          {yScale.domain()[0] < 0 && yScale.domain()[1] > 0 && (
            <line className="pe-axis" x1={MARGIN.left} x2={width - MARGIN.right} y1={px(yScale(0))} y2={px(yScale(0))} />
          )}
          <text className="pe-axis-label" x={(MARGIN.left + width - MARGIN.right) / 2} y={HEIGHT - 5} textAnchor="middle">
            {xLabel}
          </text>
          {cursorX !== undefined && cursorX >= xDomain[0] && cursorX <= xDomain[1] && (
            <line className="pe-cursor" x1={px(x(cursorX))} x2={px(x(cursorX))} y1={MARGIN.top} y2={floorY} />
          )}
          {series.map((s, i) => (
            <path key={i} className={s.className} d={polylinePath(s.points.map(([a, b]) => [x(a), clip(yScale(b))] as const))} />
          ))}
          {markers.map((mark, i) => (
            <circle key={i} className={mark.className} cx={px(x(mark.x))} cy={px(clip(yScale(mark.y)))} r={mark.r ?? 4} />
          ))}
        </g>
      </svg>
    </div>
  );
}
