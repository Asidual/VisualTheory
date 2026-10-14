import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import type { Curve } from './model';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';

const MAX_WIDTH = 560;
const MIN_WIDTH = 240;
const LEFT = 36;
const RIGHT = 14;
const TOP = 26;
const PLOT_H = 150;
const AXIS_H = 46;

/** Round tick values (steps of 1, 2 or 5 times a power of ten) covering [lo, hi] with at most `count` ticks. */
export function niceTicks(lo: number, hi: number, count: number): number[] {
  if (!(hi > lo)) return [lo];
  const rough = (hi - lo) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

export interface VocabChartProps {
  curve: Curve;
  /** Current number of merges (index into the curve). */
  k: number;
  xLabel: string;
  yLabel: string;
  ariaLabel: string;
  testId?: string;
  initialWidth?: number;
}

/**
 * Tokens per word (vertical) against vocabulary size (horizontal) while the merges are applied one by one:
 * solid line for the training corpus, dashed line for the test phrase, a cursor on the current k.
 * It is drawn at the measured width of its box, so nothing hides in a horizontal scroll on phones.
 */
export default function VocabChart({ curve, k, xLabel, yLabel, ariaLabel, testId, initialWidth = MAX_WIDTH }: VocabChartProps) {
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(initialWidth, MIN_WIDTH, MAX_WIDTH);
  const last = curve.vocab.length - 1;
  const x0 = curve.vocab[0];
  const x1 = curve.vocab[last];
  const all = [...curve.corpus, ...(curve.phrase ?? [])].filter(Number.isFinite);
  const yMax = Math.max(2, Math.ceil(Math.max(...all, 1)));
  const plotW = width - LEFT - RIGHT;
  const floorY = TOP + PLOT_H;
  const x = (v: number) => LEFT + ((v - x0) / Math.max(1, x1 - x0)) * plotW;
  const y = (v: number) => floorY - ((v - 1) / Math.max(1e-9, yMax - 1)) * PLOT_H;
  const xTicks = niceTicks(x0, x1, plotW < 320 ? 4 : 6);
  const yTicks = niceTicks(1, yMax, 5);
  const line = (values: readonly number[]) => polylinePath(values.map((v, j) => [x(curve.vocab[j]), y(v)] as const));
  const cursor = Math.min(Math.max(0, k), last);

  return (
    <div ref={ref} className="bpe-chart-box">
      <svg className="lk-plot bpe-chart" viewBox={`0 0 ${width} ${floorY + AXIS_H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={floorY + AXIS_H} />
        <g aria-hidden="true">
          {yTicks.map((v) => (
            <g key={`y${v}`}>
              <line className="bpe-grid" x1={LEFT} x2={width - RIGHT} y1={px(y(v))} y2={px(y(v))} />
              <text className="bpe-tick" x={LEFT - 6} y={Number(px(y(v))) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <line className="bpe-axis" x1={LEFT} x2={width - RIGHT} y1={floorY} y2={floorY} />
          {xTicks.map((v) => (
            <text key={`x${v}`} className="bpe-tick" x={px(x(v))} y={floorY + 15} textAnchor="middle">
              {v}
            </text>
          ))}
          <text className="bpe-axis-label" x={LEFT} y={TOP - 10}>
            {yLabel}
          </text>
          <text className="bpe-axis-label" x={width - RIGHT} y={floorY + 36} textAnchor="end">
            {xLabel}
          </text>

          {curve.phrase && <path className="bpe-line-phrase" d={line(curve.phrase)} />}
          <path className="bpe-line-corpus" d={line(curve.corpus)} />

          <line className="bpe-cursor" x1={px(x(curve.vocab[cursor]))} x2={px(x(curve.vocab[cursor]))} y1={TOP} y2={floorY} />
          {curve.phrase && (
            <rect
              className="bpe-dot-phrase"
              x={Number(px(x(curve.vocab[cursor]))) - 4}
              y={Number(px(y(curve.phrase[cursor]))) - 4}
              width={8}
              height={8}
            />
          )}
          <circle className="bpe-dot-corpus" cx={px(x(curve.vocab[cursor]))} cy={px(y(curve.corpus[cursor]))} r={4.5} />
        </g>
      </svg>
    </div>
  );
}
