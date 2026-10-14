import { interpolateViridis } from 'd3';
import type { Matrix } from './model';
import { formatWeight } from './model';

function shade(w: number): string {
  return interpolateViridis(Math.min(1, Math.max(0, Number.isFinite(w) ? w : 0)));
}

interface SingleProps {
  weights: Matrix;
  labels: readonly string[];
  selected: number;
  onSelect?(row: number): void;
  /** Measured width of the container: the SVG is drawn at exactly this size, so the text keeps its pixel size. */
  width: number;
  ariaLabel: string;
  testId?: string;
}

const LEFT = 54;
const TOP = 56;
const MAX_CELL = 48;

/** One head: an n x n heat map with the token names on both axes and the weight printed in every cell. */
export function SingleMap({ weights, labels, selected, onSelect, width, ariaLabel, testId }: SingleProps) {
  const n = weights.length;
  const cell = Math.max(8, Math.min(MAX_CELL, Math.floor((width - LEFT - 2) / Math.max(n, 1))));
  const size = { w: LEFT + n * cell + 2, h: TOP + n * cell + 2 };
  const showNumbers = cell >= 21;
  return (
    <svg className="mha-svg" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="mha-map-bg" width={size.w} height={size.h} />
      <g aria-hidden="true">
        {labels.map((label, j) => (
          <text
            key={`col${j}`}
            className="mha-label-text"
            transform={`translate(${LEFT + (j + 0.5) * cell + 4},${TOP - 6}) rotate(-90)`}
            textAnchor="start"
          >
            {label}
          </text>
        ))}
        {weights.map((row, i) => (
          <g key={`row${i}`}>
            <text
              className={`mha-label-text${i === selected ? ' mha-label-selected' : ''}`}
              x={LEFT - 5}
              y={TOP + (i + 0.5) * cell + 4}
              textAnchor="end"
            >
              {labels[i]}
            </text>
            {row.map((w, j) => (
              <g key={`c${i}-${j}`}>
                <rect className="mha-cell" x={LEFT + j * cell} y={TOP + i * cell} width={cell - 1} height={cell - 1} rx={2} fill={shade(w)} />
                {showNumbers && (
                  <text className="mha-cell-text" x={LEFT + (j + 0.5) * cell - 0.5} y={TOP + (i + 0.5) * cell + 4} textAnchor="middle">
                    {formatWeight(w)}
                  </text>
                )}
              </g>
            ))}
            {onSelect && <rect className="mha-row-hit" x={0} y={TOP + i * cell} width={size.w} height={cell - 1} onClick={() => onSelect(i)} />}
          </g>
        ))}
        <rect className="mha-row-outline" x={LEFT - 1.5} y={TOP + selected * cell - 1.5} width={n * cell + 2} height={cell + 2} rx={3} />
      </g>
    </svg>
  );
}

interface SmallProps {
  weights: Matrix;
  selected: number;
  onSelect?(row: number): void;
  /** Width available to this map (one cell of the small-multiples grid). */
  width: number;
  ariaLabel: string;
  testId?: string;
}

const SMALL_EDGE = 16;

/** A small multiple: the same heat map without numbers; rows and columns carry only the token numbers 1..n. */
export function SmallMap({ weights, selected, onSelect, width, ariaLabel, testId }: SmallProps) {
  const n = weights.length;
  const cell = Math.max(6, Math.floor((width - SMALL_EDGE - 2) / Math.max(n, 1)));
  const size = SMALL_EDGE + n * cell + 2;
  return (
    <svg className="mha-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="mha-map-bg" width={size} height={size} />
      <g aria-hidden="true">
        {weights.map((_, k) => (
          <g key={`idx${k}`}>
            <text className="mha-idx-text" x={SMALL_EDGE + (k + 0.5) * cell} y={SMALL_EDGE - 4} textAnchor="middle">
              {k + 1}
            </text>
            <text
              className={`mha-idx-text${k === selected ? ' mha-idx-selected' : ''}`}
              x={SMALL_EDGE - 4}
              y={SMALL_EDGE + (k + 0.5) * cell + 4}
              textAnchor="end"
            >
              {k + 1}
            </text>
          </g>
        ))}
        {weights.map((row, i) => (
          <g key={`row${i}`}>
            {row.map((w, j) => (
              <rect key={`c${i}-${j}`} className="mha-cell-small" x={SMALL_EDGE + j * cell} y={SMALL_EDGE + i * cell} width={cell - 1} height={cell - 1} fill={shade(w)} />
            ))}
            {onSelect && <rect className="mha-row-hit" x={0} y={SMALL_EDGE + i * cell} width={size} height={cell - 1} onClick={() => onSelect(i)} />}
          </g>
        ))}
        <rect className="mha-row-outline" x={SMALL_EDGE - 1.5} y={SMALL_EDGE + selected * cell - 1.5} width={n * cell + 2} height={cell + 2} rx={2} />
      </g>
    </svg>
  );
}

/** Number of columns of the small-multiples grid for a container width. */
export function gridColumns(h: number, width: number): number {
  if (h <= 1) return 1;
  if (h >= 4 && width >= 560) return 4;
  return 2;
}

export const GRID_GAP = 8;

/** Width of one cell of the small-multiples grid. */
export function gridCellWidth(h: number, width: number): number {
  const cols = gridColumns(h, width);
  return Math.floor((width - GRID_GAP * (cols - 1)) / cols);
}
