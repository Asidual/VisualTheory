const LEFT = 118;
const BAR_W = 146;
const VALUE_W = 56;
const ROW = 24;
const TOP = 6;
const BAR_H = 14;

export interface HistogramRow {
  label: string;
  junk: boolean;
  /** Probability at T = 1 with no filter: the dashed reference outline. */
  reference: number;
  /** Probability after temperature, before the filters. */
  tempered: number;
  /** Renormalised probability after the filters (0 for removed tokens). */
  final: number;
  kept: boolean;
  /** Share of the draws so far that landed on this token; undefined before the first draw. */
  empirical?: number;
}

interface Props {
  rows: readonly HistogramRow[];
  ariaLabel: string;
  junkMark: string;
  /** Accessible name of the scrollable region around the chart. */
  regionLabel: string;
  testId?: string;
}

const pct = (p: number) => `${(p * 100).toFixed(p >= 0.9995 ? 0 : 1)}%`;

/**
 * Horizontal histogram of the next-token distribution. One row per token (sorted by logit):
 * solid bar = final probability of a surviving token; dashed grey bar = a removed token (its probability after
 * temperature, marked ✕); dashed outline = probability at T = 1; orange tick = empirical frequency of the draws.
 */
export default function Histogram({ rows, ariaLabel, junkMark, regionLabel, testId }: Props) {
  const height = TOP + rows.length * ROW + 18;
  const width = LEFT + BAR_W + VALUE_W;
  const x = (p: number) => LEFT + Math.min(1, Math.max(0, p)) * BAR_W;
  return (
    <div className="lk-hscroll" tabIndex={0} role="region" aria-label={regionLabel}>
    <svg
      className="lk-plot sm-hist"
      viewBox={`0 0 ${width} ${height}`}
      style={{ minWidth: width }}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
    >
      <rect className="lk-plot-bg" width={width} height={height} />
      <g aria-hidden="true">
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
          <g key={tick}>
            <line className="sm-grid" x1={x(tick)} x2={x(tick)} y1={TOP} y2={TOP + rows.length * ROW} />
            <text className="sm-axis-text" x={x(tick)} y={TOP + rows.length * ROW + 12} textAnchor="middle">
              {tick === 0 ? '0' : `${tick * 100}%`}
            </text>
          </g>
        ))}
        {rows.map((row, i) => {
          const y = TOP + i * ROW;
          const barY = y + (ROW - BAR_H) / 2;
          return (
            <g key={i}>
              <text className={`sm-label${row.junk ? ' sm-label-junk' : ''}`} x={LEFT - 8} y={y + ROW / 2 + 4} textAnchor="end">
                {row.junk ? `${junkMark} ${row.label}` : row.label}
              </text>
              <rect
                className={row.kept ? 'sm-bar-kept' : 'sm-bar-removed'}
                x={LEFT}
                y={barY}
                width={Math.max(0, x(row.kept ? row.final : row.tempered) - LEFT)}
                height={BAR_H}
                rx={2}
              />
              <rect className="sm-ghost" x={LEFT} y={barY - 2} width={Math.max(0, x(row.reference) - LEFT)} height={BAR_H + 4} rx={3} />
              {row.empirical !== undefined && row.empirical > 0 && (
                <rect className="sm-draw" x={x(row.empirical) - 2} y={y + 2} width={4} height={ROW - 4} rx={1} />
              )}
              <text className={`sm-value${row.kept ? '' : ' sm-value-removed'}`} x={LEFT + BAR_W + 8} y={y + ROW / 2 + 4}>
                {row.kept ? pct(row.final) : `✕ ${pct(row.tempered)}`}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
    </div>
  );
}
