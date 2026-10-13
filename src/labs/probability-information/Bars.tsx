import { px } from '../../components/lab-kit/svg-utils';

const W = 310;
const TOP = 6;
const ROW = 38;
const BAR_H = 13;
const GAP = 3;
const LABEL_X = 48;
const LETTER_X = 58;
const BAR_X = 68;
const BAR_W = 170;
const VALUE_X = 246;
const TICKS = [0, 0.5, 1] as const;

interface Props {
  labels: readonly string[];
  p: readonly number[];
  q: readonly number[];
  /** Outcomes that P can produce but Q rules out (probability 0): flagged with a warning sign. */
  impossible: readonly boolean[];
  ariaLabel: string;
  testId?: string;
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const fixed = (v: number) => clamp01(v).toFixed(3);

/**
 * Horizontal bar chart of the two distributions: for each outcome, a bar for P (truth) above a bar for Q (model),
 * on the same 0..1 scale, with the exact probability written at the end of each bar.
 */
export default function Bars({ labels, p, q, impossible, ariaLabel, testId }: Props) {
  const height = TOP + labels.length * ROW + 22;
  const x = (v: number) => BAR_X + clamp01(v) * BAR_W;
  const bottom = TOP + labels.length * ROW;
  return (
    <svg className="lk-plot pi-chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="lk-plot-bg" width={W} height={height} />
      <g aria-hidden="true">
        {TICKS.map((tick) => (
          <g key={tick}>
            <line className="pi-grid" x1={px(x(tick))} x2={px(x(tick))} y1={TOP} y2={bottom} />
            <text className="pi-axis-text" x={px(x(tick))} y={bottom + 15} textAnchor="middle">
              {tick}
            </text>
          </g>
        ))}
        {labels.map((label, i) => {
          const y0 = TOP + i * ROW;
          const pY = y0 + 4;
          const qY = pY + BAR_H + GAP;
          return (
            <g key={i}>
              <text className="pi-label" x={LABEL_X} y={y0 + 4 + BAR_H + 1} textAnchor="end">
                {label}
              </text>
              <text className="pi-letter" x={LETTER_X} y={pY + BAR_H - 2} textAnchor="middle">
                P
              </text>
              <rect className="pi-bar-p" x={BAR_X} y={pY} width={px(Math.max(0, x(p[i]) - BAR_X))} height={BAR_H} rx={2} />
              <text className="pi-value" x={VALUE_X} y={pY + BAR_H - 2}>
                {fixed(p[i])}
              </text>
              <text className="pi-letter" x={LETTER_X} y={qY + BAR_H - 2} textAnchor="middle">
                Q
              </text>
              <rect className="pi-bar-q" x={BAR_X} y={qY} width={px(Math.max(0, x(q[i]) - BAR_X))} height={BAR_H} rx={2} />
              <text className={impossible[i] ? 'pi-value pi-value-bad' : 'pi-value'} x={VALUE_X} y={qY + BAR_H - 2}>
                {impossible[i] ? `${fixed(q[i])} ⚠` : fixed(q[i])}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
