import { useId, useMemo } from 'react';
import { scaleLinear } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';

// Narrow viewBox: on a ~300 px phone column the chart renders close to 1:1, so tick text stays above ~11 px.
const W = 320;
const H = 230;
const MARGIN = { top: 12, right: 12, bottom: 40, left: 54 };

type Point = readonly [number, number];

interface Props {
  curve: readonly Point[];
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
  /** Tangent point and slope. */
  tangent: { x: number; y: number; slope: number };
  /** Second point of the secant, when the secant is shown. */
  secant?: { x: number; y: number; slope: number };
  xLabel: string;
  ariaLabel: string;
  testId?: string;
}

/** A line through (x, y) with the given slope, as two points spanning the whole x domain. */
function lineAcross(x: number, y: number, slope: number, [x0, x1]: readonly [number, number]): [Point, Point] {
  return [
    [x0, y + slope * (x0 - x)],
    [x1, y + slope * (x1 - x)],
  ];
}

/** Curve with a tangent line and an optional secant. Pure SVG, tokens only (styles in derivatives.css). */
export default function SlopePlot({ curve, xDomain, yDomain, tangent, secant, xLabel, ariaLabel, testId }: Props) {
  const clipId = `dcr-clip${useId().replace(/:/g, '')}`;
  const bottom = H - MARGIN.bottom;

  const scales = useMemo(() => {
    const x = scaleLinear().domain([...xDomain]).range([MARGIN.left, W - MARGIN.right]);
    const y = scaleLinear().domain([...yDomain]).range([bottom, MARGIN.top]);
    return { x, y, xTicks: x.ticks(6), yTicks: y.ticks(5) };
  }, [xDomain, yDomain, bottom]);
  const { x, y } = scales;

  const line = (px0: number, py0: number, slope: number): string =>
    polylinePath(lineAcross(px0, py0, slope, xDomain).map(([a, b]) => [x(a), y(b)] as const));

  return (
    <svg className="dcr-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={MARGIN.left} y={MARGIN.top} width={W - MARGIN.left - MARGIN.right} height={bottom - MARGIN.top} />
        </clipPath>
      </defs>
      <rect className="dcr-bg" width={W} height={H} />
      <g aria-hidden="true">
        {scales.yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="dcr-grid" x1={MARGIN.left} x2={W - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
            <text className="dcr-tick" x={MARGIN.left - 6} y={Number(px(y(v))) + 4} textAnchor="end">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {scales.xTicks.map((v) => (
          <g key={`x${v}`}>
            <line className="dcr-tick-line" x1={px(x(v))} x2={px(x(v))} y1={bottom} y2={bottom + 4} />
            <text className="dcr-tick" x={px(x(v))} y={bottom + 18} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <line className="dcr-axis" x1={MARGIN.left} x2={W - MARGIN.right} y1={bottom} y2={bottom} />
        <line className="dcr-axis" x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={bottom} />
        <text className="dcr-axis-label" x={(MARGIN.left + W - MARGIN.right) / 2} y={H - 5} textAnchor="middle">
          {xLabel}
        </text>
        <text className="dcr-axis-label" transform={`translate(14 ${(MARGIN.top + bottom) / 2}) rotate(-90)`} textAnchor="middle">
          y
        </text>
      </g>
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        <path className="dcr-curve" fill="none" d={polylinePath(curve.map(([a, b]) => [x(a), y(b)] as const))} />
        {secant && <path className="dcr-secant" fill="none" d={line(tangent.x, tangent.y, secant.slope)} />}
        <path className="dcr-tangent" fill="none" d={line(tangent.x, tangent.y, tangent.slope)} />
        {secant && <circle className="dcr-dot dcr-dot-q" cx={px(x(secant.x))} cy={px(y(secant.y))} r={4.5} />}
        <circle className="dcr-dot dcr-dot-p" cx={px(x(tangent.x))} cy={px(y(tangent.y))} r={5} />
      </g>
    </svg>
  );
}
