import { useId, useMemo, useRef, type PointerEvent } from 'react';
import { scaleLinear } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import type { Point } from './model';

const W = 400;
const H = 250;
const MARGIN = { top: 14, right: 16, bottom: 44, left: 48 };

export interface Curve {
  id: 'mse' | 'mae' | 'bce';
  points: readonly Point[];
  label: string;
  /** Value of the curve at the current x, drawn as a marker. */
  at: number;
}

interface Props {
  curves: Curve[];
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
  xLabel: string;
  yLabel: string;
  cursorX: number;
  /** Called with the data x under the pointer while the learner drags. */
  onPick?(x: number): void;
  ariaLabel: string;
  testId?: string;
}

/** Marker shapes differ per curve so the chart does not rely on color alone. */
function Marker({ id, cx, cy }: { id: Curve['id']; cx: number; cy: number }) {
  const className = `lf-dot lf-dot-${id}`;
  if (id === 'mae') return <rect className={className} x={cx - 4.5} y={cy - 4.5} width={9} height={9} />;
  if (id === 'bce') return <rect className={className} x={cx - 4.5} y={cy - 4.5} width={9} height={9} transform={`rotate(45 ${cx} ${cy})`} />;
  return <circle className={className} cx={cx} cy={cy} r={5} />;
}

/** Line chart of several loss curves with a draggable x cursor. Presentational only. */
export default function LossChart({ curves, xDomain, yDomain, xLabel, yLabel, cursorX, onPick, ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const { x, y, xTicks, yTicks } = useMemo(() => {
    const xs = scaleLinear().domain([xDomain[0], xDomain[1]]).range([MARGIN.left, W - MARGIN.right]);
    const ys = scaleLinear().domain([yDomain[0], yDomain[1]]).range([H - MARGIN.bottom, MARGIN.top]);
    return { x: xs, y: ys, xTicks: xs.ticks(6), yTicks: ys.ticks(5) };
  }, [xDomain, yDomain]);

  const pick = (event: PointerEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg || !onPick) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return;
    const px_ = ((event.clientX - rect.left) / rect.width) * W;
    onPick(x.invert(Math.min(W - MARGIN.right, Math.max(MARGIN.left, px_))));
  };

  const plotLeft = MARGIN.left;
  const plotTop = MARGIN.top;
  const plotWidth = W - MARGIN.left - MARGIN.right;
  const plotHeight = H - MARGIN.top - MARGIN.bottom;
  const inside = cursorX >= xDomain[0] && cursorX <= xDomain[1];
  const zeroInside = yDomain[0] < 0 && yDomain[1] > 0;

  return (
    <svg ref={svgRef} className="lk-plot lf-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={plotLeft} y={plotTop} width={plotWidth} height={plotHeight} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="lk-grid-line" x1={plotLeft} x2={W - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
            <text className="lk-tick-text" x={plotLeft - 6} y={Number(px(y(v))) + 3} textAnchor="end">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {xTicks.map((v) => (
          <g key={`x${v}`}>
            <line className="lk-tick-line" x1={px(x(v))} x2={px(x(v))} y1={H - MARGIN.bottom} y2={H - MARGIN.bottom + 4} />
            <text className="lk-tick-text" x={px(x(v))} y={H - MARGIN.bottom + 16} textAnchor="middle">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {zeroInside && <line className="lf-zero" x1={plotLeft} x2={W - MARGIN.right} y1={px(y(0))} y2={px(y(0))} />}
        <line className="lk-axis-line" x1={plotLeft} x2={W - MARGIN.right} y1={H - MARGIN.bottom} y2={H - MARGIN.bottom} />
        <line className="lk-axis-line" x1={plotLeft} x2={plotLeft} y1={plotTop} y2={H - MARGIN.bottom} />
        <text className="lk-axis-label" x={plotLeft + plotWidth / 2} y={H - 6} textAnchor="middle">
          {xLabel}
        </text>
        <text className="lk-axis-label" transform={`translate(12 ${plotTop + plotHeight / 2}) rotate(-90)`} textAnchor="middle">
          {yLabel}
        </text>
      </g>
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        {curves.map((c) => (
          <path key={c.id} className={`lf-curve lf-c-${c.id}`} d={polylinePath(c.points.map(([cx, cy]) => [x(cx), y(cy)] as const))}>
            <title>{c.label}</title>
          </path>
        ))}
        {inside && <line className="lf-handle-line" x1={px(x(cursorX))} x2={px(x(cursorX))} y1={plotTop} y2={H - MARGIN.bottom} />}
        {inside && curves.map((c) => Number.isFinite(c.at) && <Marker key={c.id} id={c.id} cx={Number(px(x(cursorX)))} cy={Number(px(y(c.at)))} />)}
      </g>
      {inside && <circle className="lf-handle" cx={px(x(cursorX))} cy={H - MARGIN.bottom} r={7} aria-hidden="true" />}
      {onPick && (
        <rect
          className="lf-pick"
          x={plotLeft}
          y={plotTop}
          width={plotWidth}
          height={plotHeight + 14}
          aria-hidden="true"
          onPointerDown={(event) => {
            dragging.current = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            pick(event);
          }}
          onPointerMove={(event) => {
            if (dragging.current) pick(event);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
        />
      )}
    </svg>
  );
}
