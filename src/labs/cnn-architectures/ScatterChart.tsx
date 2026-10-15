import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { MODELS, getModel, type ModelId } from './data';
import { dotBox, placeLabels, type LabelRequest, type PlacedLabel } from './labels';
import { frontierFor, type AxisId } from './model';

/** Rounded coordinates: Node and the browser can differ in the last digit of Math.log, so nothing unrounded reaches the DOM. */
const r1 = (v: number): number => Math.round(v * 10) / 10;

interface AxisSpec {
  lo: number;
  hi: number;
  log: boolean;
  ticks: { value: number; label: string }[];
  narrowTicks?: number[];
}

const AXIS_SPECS: Record<AxisId, AxisSpec> = {
  year: {
    lo: 1996,
    hi: 2024,
    log: false,
    ticks: [2000, 2005, 2010, 2015, 2020].map((v) => ({ value: v, label: String(v) })),
  },
  params: {
    lo: 0.03,
    hi: 200,
    log: true,
    ticks: [
      { value: 0.1, label: '0.1M' },
      { value: 1, label: '1M' },
      { value: 10, label: '10M' },
      { value: 100, label: '100M' },
    ],
  },
  gflops: {
    lo: 0.1,
    hi: 60,
    log: true,
    ticks: [0.2, 0.5, 1, 2, 5, 10, 20, 50].map((v) => ({ value: v, label: String(v) })),
    narrowTicks: [0.2, 1, 5, 20],
  },
};

const Y_LO = 50;
const Y_HI = 90;
const Y_TICKS = [50, 60, 70, 80, 90];

export const xValue = (id: ModelId, axis: AxisId): number | null => {
  const m = getModel(id);
  return axis === 'year' ? m.year : axis === 'params' ? m.paramsM : m.gflops;
};

export interface ScatterLabels {
  x: string;
  y: string;
  /** Text at the right end of the strip of models without an ImageNet number. */
  strip: string;
}

const LEFT = 44;
const RIGHT = 14;
const TOP = 14;

export interface Dot {
  id: ModelId;
  cx: number;
  cy: number;
  noAcc: boolean;
}

export interface ScatterLayout {
  plotW: number;
  plotH: number;
  plotBottom: number;
  stripY: number;
  axisY: number;
  height: number;
  fx(v: number): number;
  fy(v: number): number;
  ticks: { value: number; label: string }[];
  dots: Dot[];
  labels: PlacedLabel[];
  frontier: ModelId[];
}

/** All the geometry of the chart, so that it can be tested without drawing it. */
export function scatterLayout(axis: AxisId, selected: ModelId, showFrontier: boolean, width: number, compact: boolean): ScatterLayout {
  const spec = AXIS_SPECS[axis];
  const plotW = width - LEFT - RIGHT;
  const plotH = compact ? 150 : 200;
  const plotBottom = TOP + plotH;
  const stripY = plotBottom + 22;
  const axisY = plotBottom + 44;
  const height = axisY + 44;

  const fx = (v: number): number => {
    const t = spec.log ? (Math.log(v) - Math.log(spec.lo)) / (Math.log(spec.hi) - Math.log(spec.lo)) : (v - spec.lo) / (spec.hi - spec.lo);
    return r1(LEFT + t * plotW);
  };
  const fy = (v: number): number => r1(TOP + (1 - (v - Y_LO) / (Y_HI - Y_LO)) * plotH);

  const ticks = width < 460 && spec.narrowTicks ? spec.ticks.filter((t) => spec.narrowTicks!.includes(t.value)) : spec.ticks;
  const frontier = showFrontier ? frontierFor(axis) : [];

  const dots: Dot[] = [];
  for (const m of MODELS) {
    const xv = xValue(m.id, axis);
    if (xv === null) continue;
    const noAcc = m.acc1 === null;
    dots.push({ id: m.id, cx: fx(xv), cy: noAcc ? r1(stripY) : fy(m.acc1 as number), noAcc });
  }

  const wanted: ModelId[] = [selected, ...MODELS.filter((m) => m.acc1 === null).map((m) => m.id), ...frontier];
  const requests: LabelRequest[] = [];
  for (const id of wanted) {
    const dot = dots.find((d) => d.id === id);
    if (!dot || requests.some((r) => r.id === id)) continue;
    requests.push({ id, cx: dot.cx, cy: dot.cy, text: getModel(id).short, bold: id === selected });
  }
  const stripRight = LEFT + plotW - 4;
  const obstacles = [
    ...dots.map((d) => dotBox(d.id, d.cx, d.cy, d.id === selected ? 8 : 6)),
    { id: '_strip', box: { x0: stripRight - 150, y0: stripY - 9, x1: stripRight, y1: stripY + 6 } },
  ];
  const labels = placeLabels(requests, obstacles, { x0: LEFT + 2, y0: TOP, x1: width - 4, y1: axisY - 3 });

  return { plotW, plotH, plotBottom, stripY, axisY, height, fx, fy, ticks, dots, labels, frontier };
}

interface Props {
  axis: AxisId;
  selected: ModelId;
  showFrontier: boolean;
  onSelect?(id: ModelId): void;
  labels: ScatterLabels;
  /** Plain-language description (aria-label). */
  ariaLabel: string;
  /** Per-model tooltip text, in the right language. */
  tooltip(id: ModelId): string;
  compact?: boolean;
  testId?: string;
}

export default function ScatterChart({ axis, selected, showFrontier, onSelect, labels, ariaLabel, tooltip, compact = false, testId }: Props) {
  const { ref, width } = useMeasuredWidth(340, 260, 640);
  const layout = scatterLayout(axis, selected, showFrontier, width, compact);
  const { plotW, plotH, plotBottom, stripY, axisY, height, fx, fy } = layout;

  const stair = (() => {
    if (layout.frontier.length === 0) return '';
    let d = '';
    layout.frontier.forEach((id, i) => {
      const x = fx(xValue(id, axis) as number);
      const y = fy(getModel(id).acc1 as number);
      d += i === 0 ? `M${x} ${y}` : `H${x}V${y}`;
    });
    return `${d}H${r1(LEFT + plotW)}`;
  })();

  return (
    <div ref={ref} className="ca-chart-box">
      <svg className="lk-plot ca-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {Y_TICKS.map((v) => (
            <g key={`y${v}`}>
              <line className="lk-grid-line" x1={LEFT} x2={r1(LEFT + plotW)} y1={fy(v)} y2={fy(v)} />
              <text className="lk-tick-text" x={LEFT - 6} y={r1(fy(v) + 3.5)} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <line className="ca-strip-line" x1={LEFT} x2={r1(LEFT + plotW)} y1={r1(plotBottom + 6)} y2={r1(plotBottom + 6)} />
          <line className="lk-axis-line" x1={LEFT} x2={r1(LEFT + plotW)} y1={axisY} y2={axisY} />
          <line className="lk-axis-line" x1={LEFT} x2={LEFT} y1={TOP} y2={axisY} />
          {layout.ticks.map((t) => (
            <g key={`x${t.value}`}>
              <line className="lk-tick-line" x1={fx(t.value)} x2={fx(t.value)} y1={axisY} y2={axisY + 4} />
              <text className="lk-tick-text" x={fx(t.value)} y={axisY + 16} textAnchor="middle">
                {t.label}
              </text>
            </g>
          ))}
          <text className="lk-axis-label" x={r1(LEFT + plotW / 2)} y={height - 5} textAnchor="middle">
            {labels.x}
          </text>
          <text className="lk-axis-label" transform={`translate(12 ${r1(TOP + plotH / 2)}) rotate(-90)`} textAnchor="middle">
            {labels.y}
          </text>
          <text className="ca-strip-text" x={r1(LEFT + plotW - 4)} y={r1(stripY + 4)} textAnchor="end">
            {labels.strip}
          </text>
          {stair && <path className="ca-frontier" d={stair} fill="none" />}
        </g>
        <g>
          {[...layout.dots.filter((d) => d.id !== selected), ...layout.dots.filter((d) => d.id === selected)].map((dot) => {
            const isSel = dot.id === selected;
            const onFrontier = layout.frontier.includes(dot.id);
            const cls = `ca-dot${dot.noAcc ? ' ca-dot-hollow' : ''}${isSel ? ' ca-dot-selected' : ''}${onFrontier ? ' ca-dot-frontier' : ''}`;
            const label = layout.labels.find((l) => l.id === dot.id);
            return (
              <g
                key={dot.id}
                className="ca-point"
                data-testid={`point-${dot.id}`}
                data-selected={isSel ? 'true' : undefined}
                onClick={onSelect ? () => onSelect(dot.id) : undefined}
              >
                <title>{tooltip(dot.id)}</title>
                {label?.leader && <line className="ca-leader" x1={label.leader.x1} y1={label.leader.y1} x2={label.leader.x2} y2={label.leader.y2} />}
                <circle className="ca-hit" cx={dot.cx} cy={dot.cy} r={14} />
                <circle className={cls} cx={dot.cx} cy={dot.cy} r={isSel ? 7 : 5} />
                {label && (
                  <text className={`ca-label${isSel ? ' ca-label-selected' : ''}`} x={label.x} y={label.y} textAnchor={label.anchor} aria-hidden="true">
                    {label.text}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
