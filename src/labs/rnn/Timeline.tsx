import type { CSSProperties } from 'react';
import { cellColour, labelStride, labelledSteps } from './chart';
import { HIDDEN, type Vec } from './model';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';

const MAX_WIDTH = 640;
const MIN_WIDTH = 240;
const LEFT = 28;
const RIGHT = 6;
const TOP = 6;
const OUT_H = 22;
const GAP_Y = 16;
const IN_H = 22;
const AXIS_H = 38;
/** Output values are drawn on a scale of ±2, hidden units (tanh) on ±1. */
const Y_SCALE = 2;

export interface TimelineProps {
  /** h₀ … h_T. */
  h: readonly Vec[];
  /** y₁ … y_T. */
  y: readonly number[];
  /** x₁ … x_T. */
  bits: readonly number[];
  /** Steps already computed: columns 0 … step are filled, the rest only outlined. */
  step: number;
  /** Label of the time axis (already translated); the symbols x, h, y, W are language independent. */
  labels: { time: string };
  ariaLabel: string;
  testId?: string;
  /** Width used until the first measurement (server render, tests). */
  initialWidth?: number;
}

/** A symbol with a subscript, drawn with a lowered tspan: `Sym('W', 'hh')` is Wₕₕ (no reliance on Unicode subscripts). */
const Sym = ({ base, sub }: { base: string; sub: string }) => (
  <>
    {base}
    <tspan dy="3" fontSize="80%">
      {sub}
    </tspan>
  </>
);

const signed = (v: number, digits: number) => v.toFixed(digits).replace('-', '−');
const colourStyle = (value: number, scale: number): { className: string; style: CSSProperties } => {
  const { sign, amount } = cellColour(value, scale);
  return { className: sign === 'neg' ? 'rnn-neg' : 'rnn-pos', style: { '--m': amount } as CSSProperties };
};

/**
 * The network unrolled in time: one column per step t = 0 … T. From bottom to top: the input xₜ, the hidden state hₜ
 * (one coloured cell per unit, diverging scale) and the output yₜ. The same arrows (the same weights) join every
 * pair of columns.
 */
export default function Timeline({ h, y, bits, step, labels, ariaLabel, testId, initialWidth = MAX_WIDTH }: TimelineProps) {
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(initialWidth, MIN_WIDTH, MAX_WIDTH);
  const steps = bits.length;
  const columns = steps + 1; // t = 0 … T
  const pitch = (width - LEFT - RIGHT) / columns;
  // Wide columns leave room for the arrows (and their labels); narrow ones keep a thin gap so that the cells stay readable.
  const gapX = pitch >= 28 ? Math.min(30, pitch * 0.36) : pitch >= 16 ? 5 : pitch >= 10 ? 3 : 1.5;
  const cellW = Math.max(3, pitch - gapX);
  const rowH = pitch >= 30 ? 16 : 14;
  const hiddenH = HIDDEN * rowH;

  const yOut = TOP;
  const yHidden = yOut + OUT_H + GAP_Y;
  const yIn = yHidden + hiddenH + GAP_Y;
  const yAxis = yIn + IN_H;
  const height = yAxis + AXIS_H;
  const colX = (t: number) => LEFT + t * pitch + gapX / 2;
  const colMid = (t: number) => colX(t) + cellW / 2;
  const hiddenMid = yHidden + hiddenH / 2;

  const digits = cellW >= 40 ? 2 : cellW >= 28 ? 1 : 0;
  const showArrows = gapX >= 10;
  const showWeightLabels = gapX >= 22;
  const stride = labelStride(pitch);
  const ticks = labelledSteps(steps, stride);

  const arrowH = (t: number) => {
    // From column t − 1 to column t at the vertical middle of the hidden block.
    const x1 = colX(t - 1) + cellW + 2;
    const x2 = colX(t) - 2;
    return (
      <g key={`hh${t}`} className={t <= step ? undefined : 'rnn-arrow-faint'}>
        <line className="rnn-arrow" x1={x1} x2={x2 - 5} y1={hiddenMid} y2={hiddenMid} />
        <path className="rnn-arrow-head" d={`M${x2} ${hiddenMid} l-6 -3.5 l0 7 z`} />
        {showWeightLabels && (
          <text className="rnn-w-label" x={(x1 + x2) / 2} y={hiddenMid - 5}>
            <Sym base="W" sub="hh" />
          </text>
        )}
      </g>
    );
  };

  const vertical = (t: number, from: number, to: number, sub: string, key: string) => {
    // Arrow pointing up from y = from to y = to (to < from) at the middle of column t.
    const x = colMid(t);
    return (
      <g key={`${key}${t}`} className={t <= step ? undefined : 'rnn-arrow-faint'}>
        <line className="rnn-arrow" x1={x} x2={x} y1={from} y2={to + 5} />
        <path className="rnn-arrow-head" d={`M${x} ${to} l-3.5 6 l7 0 z`} />
        {cellW >= 44 && (
          <text className="rnn-w-label" x={x + 4} y={(from + to) / 2 + 4} style={{ textAnchor: 'start' }}>
            <Sym base="W" sub={sub} />
          </text>
        )}
      </g>
    );
  };

  return (
    <div ref={ref} className="rnn-box">
      <svg className="lk-plot rnn-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          <text className="rnn-row-label" x={4} y={yOut + OUT_H / 2 + 4}>
            <Sym base="y" sub="t" />
          </text>
          <text className="rnn-row-label" x={4} y={hiddenMid + 4}>
            <Sym base="h" sub="t" />
          </text>
          <text className="rnn-row-label" x={4} y={yIn + IN_H / 2 + 4}>
            <Sym base="x" sub="t" />
          </text>

          {/* Arrows first, so that the cells sit on top of their ends. */}
          {showArrows && Array.from({ length: steps }, (_, i) => arrowH(i + 1))}
          {Array.from({ length: steps }, (_, i) => vertical(i + 1, yIn - 2, yHidden + hiddenH + 2, 'xh', 'xh'))}
          {Array.from({ length: steps }, (_, i) => vertical(i + 1, yHidden - 2, yOut + OUT_H + 2, 'hy', 'hy'))}

          {/* Hidden states h₀ … h_T */}
          {Array.from({ length: columns }, (_, t) =>
            Array.from({ length: HIDDEN }, (_, u) => {
              const x = colX(t);
              const yy = yHidden + u * rowH;
              if (t > step) return <rect key={`h${t}-${u}`} className="rnn-cell-empty" x={x} y={yy} width={cellW} height={rowH} />;
              const value = h[t][u];
              const colour = colourStyle(value, 1);
              return (
                <g key={`h${t}-${u}`}>
                  <rect className={`rnn-cell ${colour.className}`} style={colour.style} x={x} y={yy} width={cellW} height={rowH} />
                  {digits > 0 && (
                    <text className="rnn-num" x={x + cellW / 2} y={yy + rowH / 2 + 4}>
                      {signed(value, digits)}
                    </text>
                  )}
                </g>
              );
            }),
          )}

          {/* Outputs y₁ … y_T (there is no output at t = 0) */}
          {Array.from({ length: steps }, (_, i) => {
            const t = i + 1;
            const x = colX(t);
            if (t > step) return <rect key={`y${t}`} className="rnn-cell-empty" x={x} y={yOut} width={cellW} height={OUT_H} />;
            const colour = colourStyle(y[i], Y_SCALE);
            return (
              <g key={`y${t}`}>
                <rect className={`rnn-cell ${colour.className}`} style={colour.style} x={x} y={yOut} width={cellW} height={OUT_H} />
                {digits > 0 && (
                  <text className="rnn-num" x={x + cellW / 2} y={yOut + OUT_H / 2 + 4}>
                    {signed(y[i], digits)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Inputs x₁ … x_T: always visible, they are the data */}
          {bits.map((bit, i) => {
            const x = colX(i + 1);
            return (
              <g key={`x${i}`}>
                <rect className={`rnn-cell ${bit ? 'rnn-bit-1' : 'rnn-bit-0'}`} x={x} y={yIn} width={cellW} height={IN_H} />
                {cellW >= 9 && (
                  <text className={`rnn-num${bit ? ' rnn-num-bit-1' : ''}`} x={x + cellW / 2} y={yIn + IN_H / 2 + 4}>
                    {bit}
                  </text>
                )}
              </g>
            );
          })}

          {/* Current column */}
          <rect className="rnn-current" x={colX(step) - 2} y={yOut - 2} width={cellW + 4} height={yIn + IN_H - yOut + 4} rx={2} />

          {ticks.map((t) => (
            <text key={t} className={`rnn-tick${t === step ? ' rnn-tick-current' : ''}`} x={colMid(t)} y={yAxis + 14} textAnchor="middle">
              {t}
            </text>
          ))}
          <text className="rnn-axis-label" x={LEFT} y={yAxis + 32}>
            {labels.time}
          </text>
        </g>
      </svg>
    </div>
  );
}
