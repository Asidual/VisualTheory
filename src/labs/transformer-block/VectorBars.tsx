import { useMeasuredWidth } from '../normalization/useMeasuredWidth';

const LEFT = 36;
const RIGHT = 8;
const TOP = 18;
const PLOT_H = 132;
const BOTTOM = 36;
const HEIGHT = TOP + PLOT_H + BOTTOM;

interface Props {
  values: readonly number[];
  /** Outline bars drawn behind the bars (the stream before this stage). Signed mode only. */
  ghost?: readonly number[] | null;
  mode: 'signed' | 'prob';
  /** Labels under the bars; defaults to 1, 2, 3… */
  labels?: readonly string[];
  /** Half-height of the signed scale (the bars span −yMax … +yMax). */
  yMax: number;
  caption: string;
  ariaLabel: string;
  testId?: string;
}

/** A number with one decimal and a real minus sign; −0.0 is written 0.0. */
export function signed1(v: number): string {
  if (!Number.isFinite(v) || Math.abs(v) < 0.05) return '0.0';
  return `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
}

const percent = (p: number) => `${Math.round(p * 100)}%`;

/** The d components of one vector as bars around zero (or, in `prob` mode, the next-word probabilities). */
export default function VectorBars({ values, ghost, mode, labels, yMax, caption, ariaLabel, testId }: Props) {
  const [ref, width] = useMeasuredWidth(300, 520, 420);
  const n = values.length;
  const band = (width - LEFT - RIGHT) / n;
  const barW = Math.min(34, band * 0.6);
  const top = Math.max(yMax, 0.5);

  const probMax = mode === 'prob' ? Math.min(1, Math.max(0.1, Math.ceil(Math.max(...values) * 10) / 10)) : 1;
  const yOf = (v: number) => (mode === 'signed' ? TOP + PLOT_H / 2 - (v / top) * (PLOT_H / 2) : TOP + PLOT_H - (v / probMax) * PLOT_H);
  const zeroY = mode === 'signed' ? TOP + PLOT_H / 2 : TOP + PLOT_H;
  const x = (i: number) => LEFT + i * band + (band - barW) / 2;
  const ticks = mode === 'signed' ? [-top, 0, top] : [0, probMax];

  return (
    <div ref={ref}>
      <svg className="lk-plot tb-bars" viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={HEIGHT} />
        <g aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? 'tb-axis' : 'tb-grid'} x1={LEFT} x2={width - RIGHT} y1={yOf(t)} y2={yOf(t)} />
              <text className="tb-tick" x={LEFT - 6} y={yOf(t) + 4} textAnchor="end">
                {mode === 'signed' ? (t === 0 ? '0' : `${t < 0 ? '−' : ''}${Math.abs(t)}`) : percent(t)}
              </text>
            </g>
          ))}
          {ghost &&
            mode === 'signed' &&
            ghost.map((g, i) => {
              const gw = Math.min(band * 0.86, barW + 10);
              const y0 = Math.min(yOf(g), zeroY);
              return <rect key={`g${i}`} className="tb-ghost" x={LEFT + i * band + (band - gw) / 2} y={y0} width={gw} height={Math.abs(yOf(g) - zeroY)} rx={1} />;
            })}
          {values.map((v, i) => {
            const y = yOf(v);
            // Signed values are printed in one row above the plot, so a long negative bar never reaches its own number.
            const textY = mode === 'signed' ? TOP - 5 : y - 4;
            return (
              <g key={i}>
                <rect
                  className={mode === 'signed' ? 'tb-bar' : 'tb-bar-prob'}
                  x={x(i)}
                  y={Math.min(y, zeroY)}
                  width={barW}
                  height={Math.abs(y - zeroY)}
                  rx={1}
                />
                <text className="tb-value" x={x(i) + barW / 2} y={textY} textAnchor="middle">
                  {mode === 'signed' ? signed1(v) : percent(v)}
                </text>
              </g>
            );
          })}
          {values.map((_, i) => (
            <text key={`l${i}`} className="tb-tick" x={x(i) + barW / 2} y={TOP + PLOT_H + 15} textAnchor="middle">
              {labels?.[i] ?? String(i + 1)}
            </text>
          ))}
          <text className="tb-caption" x={LEFT} y={HEIGHT - 6}>
            {caption}
          </text>
        </g>
      </svg>
    </div>
  );
}
