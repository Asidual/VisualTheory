import { interpolateViridis } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';

interface Props {
  /** Row-stochastic matrix: weights[i][j] = attention of query i on key j. */
  weights: readonly (readonly number[])[];
  labels: readonly string[];
  selected: number;
  onSelect?(row: number): void;
  keysCaption: string;
  queriesCaption: string;
  ariaLabel: string;
  testId?: string;
}

const LEFT = 64;
const TOP = 46;
const MAX_CELL = 62;

/** Attention heat map. Colour = weight on a fixed 0..1 scale (viridis); every cell also prints its number. */
export default function Heatmap({ weights, labels, selected, onSelect, keysCaption, queriesCaption, ariaLabel, testId }: Props) {
  const n = weights.length;
  const cell = Math.min(MAX_CELL, 310 / Math.max(n, 1));
  const width = LEFT + n * cell + 6;
  const height = TOP + n * cell + 6;
  return (
    <svg className="lk-plot sa-heatmap" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="lk-plot-bg" width={width} height={height} />
      <g aria-hidden="true">
        <text className="sa-caption-text" x={LEFT} y={11}>
          {keysCaption}
        </text>
        <text className="sa-caption-text" x={4} y={TOP - 8}>
          {queriesCaption}
        </text>
        {labels.map((label, j) => (
          <text key={`col${j}`} className="sa-label-text" x={LEFT + (j + 0.5) * cell} y={TOP - 8} textAnchor="middle">
            {label}
          </text>
        ))}
        {weights.map((row, i) => (
          <g key={`row${i}`}>
            <text
              className={`sa-label-text${i === selected ? ' sa-label-selected' : ''}`}
              x={LEFT - 6}
              y={TOP + (i + 0.5) * cell + 4}
              textAnchor="end"
            >
              {labels[i]}
            </text>
            {row.map((w, j) => (
              <g key={`c${i}-${j}`}>
                <rect
                  className="sa-cell-fill"
                  x={LEFT + j * cell}
                  y={TOP + i * cell}
                  width={cell - 2}
                  height={cell - 2}
                  rx={4}
                  fill={interpolateViridis(Math.min(1, Math.max(0, w)))}
                />
                <text className="sa-cell-text" x={LEFT + (j + 0.5) * cell - 1} y={TOP + (i + 0.5) * cell + 4} textAnchor="middle">
                  {formatNumber(w, 2)}
                </text>
              </g>
            ))}
            {onSelect && (
              <rect
                className="sa-row-hit"
                x={0}
                y={TOP + i * cell}
                width={width}
                height={cell - 2}
                onClick={() => onSelect(i)}
              />
            )}
          </g>
        ))}
        <rect
          className="sa-row-outline"
          x={LEFT - 2}
          y={TOP + selected * cell - 2}
          width={n * cell + 2}
          height={cell + 2}
          rx={6}
        />
      </g>
    </svg>
  );
}
