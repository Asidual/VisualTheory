import { useId } from 'react';
import { interpolateRdBu, interpolateViridis, lab as labColor } from 'd3';
import { formatNumber } from './format';
import { useMeasuredWidth } from './useMeasuredWidth';

export type HeatScheme = 'sequential' | 'diverging';

/** Default color domain: [min, max] for a sequential map, [−m, m] with m = max |v| for a diverging one. */
export function heatDomain(values: readonly (readonly number[])[], scheme: HeatScheme): [number, number] {
  const finite = values.flat().filter(Number.isFinite);
  if (finite.length === 0) return scheme === 'diverging' ? [-1, 1] : [0, 1];
  if (scheme === 'diverging') {
    const m = Math.max(...finite.map(Math.abs)) || 1;
    return [-m, m];
  }
  const lo = Math.min(...finite);
  const hi = Math.max(...finite);
  return lo === hi ? [lo - 0.5, hi + 0.5] : [lo, hi];
}

/**
 * Fill color of a value. Sequential: viridis (dark purple = low, yellow = high). Diverging: blue for negative values,
 * near-white at 0, red for positive ones. The same colors in both themes: the scale itself carries the meaning.
 */
export function heatColor(value: number, domain: readonly [number, number], scheme: HeatScheme): string {
  const [lo, hi] = domain;
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo || 1)));
  return scheme === 'diverging' ? interpolateRdBu(1 - t) : interpolateViridis(t);
}

/** Advance (px) of one character of the cell numbers (10.5px monospace, `.lk-heat-value`). */
export const HEAT_CHAR = 6.4;

/**
 * Whether the numbers of `values` (formatted with `digits`) fit in cells of side `cell` px: the longest one plus a
 * small margin must fit inside the drawn square, otherwise neighbouring numbers overlap (`−0.0029` in a 37px cell).
 */
export function heatValuesFit(values: readonly (readonly number[])[], cell: number, digits = 2): boolean {
  let longest = 0;
  for (const row of values) for (const v of row) if (Number.isFinite(v)) longest = Math.max(longest, formatNumber(v, digits).length);
  return cell >= 30 && longest * HEAT_CHAR + 2 <= cell - GAP;
}

/** True when dark text reads better than light text on this fill (colors are parsed with d3, never by regex). */
export function darkTextOn(fill: string): boolean {
  return labColor(fill).l > 58;
}

interface Props {
  /** values[row][col]; NaN cells are drawn as empty. */
  values: readonly (readonly number[])[];
  rowLabels?: readonly string[];
  colLabels?: readonly string[];
  /** Short caption above the column labels (e.g. "keys"). */
  colCaption?: string;
  /** Short caption above the row labels (e.g. "queries"). */
  rowCaption?: string;
  scheme?: HeatScheme;
  /** Fixed color domain (recommended when the map changes over time, so colors stay comparable). */
  domain?: readonly [number, number];
  /** Print the number in each cell when the longest number fits in a cell (default true); otherwise no cell shows it. */
  showValues?: boolean;
  digits?: number;
  /** Outlines a row and/or a column. */
  selected?: { row?: number; col?: number };
  /** Click on a cell. The chart is not focusable: give the same choice to keyboard users with a slider or buttons. */
  onSelect?(row: number, col: number): void;
  /** Caption of the color bar under the map; omit to hide the bar. */
  scaleLabel?: string;
  /** Largest cell side in px. */
  maxCell?: number;
  ariaLabel: string;
  testId?: string;
}

const CHAR_W = 6.6; // average width of an 11px label character
const GAP = 2;
const BAR_H = 10;

/** Matrix as a grid of colored cells, drawn at the measured width of its column. */
export default function Heatmap({
  values,
  rowLabels,
  colLabels,
  colCaption,
  rowCaption,
  scheme = 'sequential',
  domain,
  showValues = true,
  digits = 2,
  selected,
  onSelect,
  scaleLabel,
  maxCell = 56,
  ariaLabel,
  testId,
}: Props) {
  const gradientId = `lk-heat-${useId().replace(/:/g, '')}`;
  const { ref, width } = useMeasuredWidth(360, 220, 640);
  const rows = values.length;
  const cols = Math.max(0, ...values.map((row) => row.length));
  const dom = domain ?? heatDomain(values, scheme);

  const longest = Math.max(0, ...(rowLabels ?? []).map((label) => label.length));
  const left = rowLabels ? Math.ceil(longest * CHAR_W) + 10 : 2;
  const top = (colLabels ? 18 : 2) + (colCaption || rowCaption ? 16 : 0);
  const cell = Math.max(8, Math.min(maxCell, (width - left - 4) / Math.max(cols, 1)));
  const gridW = cols * cell;
  const bottomBar = scaleLabel ? 40 : 0;
  const height = top + rows * cell + 4 + bottomBar;
  const svgW = Math.max(width, left + gridW + 4);
  const printValues = showValues && heatValuesFit(values, cell, digits);

  return (
    <div ref={ref} className="lk-heatmap-box">
      <svg className="lk-plot lk-heatmap" viewBox={`0 0 ${svgW} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={svgW} height={height} />
        {scaleLabel && (
          <defs>
            <linearGradient id={gradientId}>
              {Array.from({ length: 11 }, (_, k) => (
                <stop key={k} offset={`${k * 10}%`} stopColor={heatColor(dom[0] + ((dom[1] - dom[0]) * k) / 10, dom, scheme)} />
              ))}
            </linearGradient>
          </defs>
        )}
        <g aria-hidden="true">
          {colCaption && (
            <text className="lk-heat-caption" x={left} y={12}>
              {colCaption}
            </text>
          )}
          {rowCaption && (
            <text className="lk-heat-caption" x={2} y={12}>
              {rowCaption}
            </text>
          )}
          {colLabels?.map((label, j) => (
            <text key={`c${j}`} className="lk-heat-label" x={left + (j + 0.5) * cell} y={top - 6} textAnchor="middle">
              {label}
            </text>
          ))}
          {values.map((row, i) => (
            <g key={`r${i}`}>
              {rowLabels && (
                <text className="lk-heat-label" x={left - 6} y={top + (i + 0.5) * cell + 4} textAnchor="end">
                  {rowLabels[i]}
                </text>
              )}
              {row.map((v, j) => {
                const finite = Number.isFinite(v);
                const fill = finite ? heatColor(v, dom, scheme) : undefined;
                return (
                  <g key={`${i}-${j}`} onClick={onSelect ? () => onSelect(i, j) : undefined} className={onSelect ? 'lk-heat-pick' : undefined}>
                    <rect
                      className={finite ? 'lk-heat-cell' : 'lk-heat-cell lk-heat-nan'}
                      x={left + j * cell}
                      y={top + i * cell}
                      width={cell - GAP}
                      height={cell - GAP}
                      rx={Math.min(4, cell / 6)}
                      fill={fill}
                    />
                    {printValues && finite && (
                      <text
                        className={darkTextOn(fill as string) ? 'lk-heat-value lk-heat-value-dark' : 'lk-heat-value lk-heat-value-light'}
                        x={left + (j + 0.5) * cell - GAP / 2}
                        y={top + (i + 0.5) * cell + 3}
                        textAnchor="middle"
                      >
                        {formatNumber(v, digits)}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          ))}
          {selected?.row !== undefined && selected.row >= 0 && selected.row < rows && (
            <rect className="lk-heat-outline" x={left - 2} y={top + selected.row * cell - 2} width={gridW + 2} height={cell + 2} rx={4} />
          )}
          {selected?.col !== undefined && selected.col >= 0 && selected.col < cols && (
            <rect className="lk-heat-outline" x={left + selected.col * cell - 2} y={top - 2} width={cell + 2} height={rows * cell + 2} rx={4} />
          )}
          {scaleLabel && (
            <g transform={`translate(${left} ${top + rows * cell + 10})`}>
              <rect width={Math.max(gridW - GAP, 80)} height={BAR_H} fill={`url(#${gradientId})`} rx={2} />
              <text className="lk-tick-text" x={0} y={BAR_H + 12}>
                {formatNumber(dom[0], 2)}
              </text>
              <text className="lk-tick-text" x={Math.max(gridW - GAP, 80)} y={BAR_H + 12} textAnchor="end">
                {formatNumber(dom[1], 2)}
              </text>
              <text className="lk-tick-text" x={Math.max(gridW - GAP, 80) / 2} y={BAR_H + 12} textAnchor="middle">
                {scaleLabel}
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
