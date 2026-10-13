import { useId, useMemo } from 'react';
import { scaleLinear } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';

const W = 400;
const H = 230;
const MARGIN = { top: 12, right: 14, bottom: 34, left: 46 };
const STRIP_H = 6;

type Point = readonly [number, number];

export interface PlotCurve {
  id: string;
  /** CSS class that sets stroke color and dash, e.g. `ap-c-sigmoid`. */
  styleClass: string;
  points: readonly Point[];
  label: string;
}

interface Props {
  curves: PlotCurve[];
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
  /** Zones shaded over the full height of the plot. */
  bands?: readonly (readonly [number, number])[];
  /** Thin strips along the bottom edge, one per function. */
  strips?: { styleClass: string; zones: readonly (readonly [number, number])[]; label: string }[];
  cursorX?: number;
  /** Dots on the curves at the cursor. */
  dots?: { x: number; y: number; styleClass: string }[];
  /** Tangent line at a point, drawn 1.5 units on each side. */
  tangent?: { x: number; y: number; slope: number } | null;
  yLabel: string;
  ariaLabel: string;
  testId?: string;
}

/** Line chart of activation functions with saturation bands, tangent and cursor. Pure SVG, tokens only. */
export default function ActivationPlot({ curves, xDomain, yDomain, bands = [], strips = [], cursorX, dots = [], tangent, yLabel, ariaLabel, testId }: Props) {
  const clipId = `ap-clip${useId().replace(/:/g, '')}`;

  const scales = useMemo(() => {
    const x = scaleLinear().domain([...xDomain]).range([MARGIN.left, W - MARGIN.right]);
    const y = scaleLinear().domain([...yDomain]).range([H - MARGIN.bottom, MARGIN.top]);
    return { x, y, xTicks: x.ticks(7), yTicks: y.ticks(5) };
  }, [xDomain, yDomain]);
  const { x, y } = scales;
  const bottom = H - MARGIN.bottom;

  return (
    <svg className="ap-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={MARGIN.left} y={MARGIN.top} width={W - MARGIN.left - MARGIN.right} height={bottom - MARGIN.top} />
        </clipPath>
      </defs>
      <rect className="ap-bg" width={W} height={H} />
      <g aria-hidden="true">
        {scales.yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="ap-grid" x1={MARGIN.left} x2={W - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
            <text className="ap-tick" x={MARGIN.left - 6} y={Number(px(y(v))) + 3} textAnchor="end">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {scales.xTicks.map((v) => (
          <g key={`x${v}`}>
            <line className="ap-tick-line" x1={px(x(v))} x2={px(x(v))} y1={bottom} y2={bottom + 4} />
            <text className="ap-tick" x={px(x(v))} y={bottom + 15} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <line className="ap-axis" x1={MARGIN.left} x2={W - MARGIN.right} y1={bottom} y2={bottom} />
        <line className="ap-axis" x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={bottom} />
        {y.domain()[0] < 0 && y.domain()[1] > 0 && (
          <line className="ap-zero" x1={MARGIN.left} x2={W - MARGIN.right} y1={px(y(0))} y2={px(y(0))} />
        )}
        <text className="ap-axis-label" x={(MARGIN.left + W - MARGIN.right) / 2} y={H - 4} textAnchor="middle">
          x
        </text>
        <text className="ap-axis-label" transform={`translate(11 ${(MARGIN.top + bottom) / 2}) rotate(-90)`} textAnchor="middle">
          {yLabel}
        </text>
      </g>
      <g clipPath={`url(#${clipId})`}>
        {bands.map(([from, to], i) => (
          <rect key={i} className="ap-band" x={px(x(from))} y={MARGIN.top} width={px(Math.max(0, x(to) - x(from)))} height={bottom - MARGIN.top} aria-hidden="true" />
        ))}
        {strips.map((s, i) => (
          <g key={s.styleClass} className={`ap-strip ${s.styleClass}`} aria-hidden="true">
            <title>{s.label}</title>
            {s.zones.map(([from, to], k) => (
              <rect key={k} x={px(x(from))} y={bottom - STRIP_H * (i + 1)} width={px(Math.max(0, x(to) - x(from)))} height={STRIP_H - 1} />
            ))}
          </g>
        ))}
        {curves.map((c) => (
          <g key={c.id} aria-hidden="true">
            <title>{c.label}</title>
            <path className={`ap-curve ${c.styleClass}`} fill="none" d={polylinePath(c.points.map(([a, b]) => [x(a), y(b)] as const))} />
          </g>
        ))}
        {tangent && (
          <line
            className="ap-tangent"
            aria-hidden="true"
            x1={px(x(tangent.x - 1.5))}
            y1={px(y(tangent.y - 1.5 * tangent.slope))}
            x2={px(x(tangent.x + 1.5))}
            y2={px(y(tangent.y + 1.5 * tangent.slope))}
          />
        )}
        {cursorX !== undefined && cursorX >= xDomain[0] && cursorX <= xDomain[1] && (
          <line className="ap-cursor" aria-hidden="true" x1={px(x(cursorX))} x2={px(x(cursorX))} y1={MARGIN.top} y2={bottom} />
        )}
        {dots.map((d, i) => (
          <circle key={i} className={`ap-dot ${d.styleClass}`} aria-hidden="true" cx={px(x(d.x))} cy={px(y(d.y))} r={4.5} />
        ))}
      </g>
    </svg>
  );
}
