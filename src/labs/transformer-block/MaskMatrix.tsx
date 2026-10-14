import { interpolateViridis } from 'd3';
import { useMeasuredWidth } from '../normalization/useMeasuredWidth';

const LEFT = 56;
const TOP = 30;
const MAX_CELL = 56;

interface Props {
  /** weights[i][j]: attention of token i on token j (rows sum to 1; masked cells are exactly 0). */
  weights: readonly (readonly number[])[];
  labels: readonly string[];
  selected: number;
  masked: boolean;
  onSelect?(row: number): void;
  ariaLabel: string;
  testId?: string;
}

/**
 * The n × n attention matrix of one head. With the causal mask the cells above the diagonal are drawn as “−∞” (the score
 * before the softmax) and carry weight 0. Colour = weight on a fixed 0…1 viridis scale; every other cell prints its number.
 */
export default function MaskMatrix({ weights, labels, selected, masked, onSelect, ariaLabel, testId }: Props) {
  const [ref, width] = useMeasuredWidth(260, 420, 340);
  const n = weights.length;
  const cell = Math.min(MAX_CELL, (width - LEFT - 6) / Math.max(n, 1));
  const w = LEFT + n * cell + 6;
  const h = TOP + n * cell + 6;
  return (
    <div ref={ref}>
      <svg className="lk-plot tb-matrix" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={w} height={h} />
        <g aria-hidden="true">
          {labels.map((label, j) => (
            <text key={`c${j}`} className="tb-row-label" x={LEFT + (j + 0.5) * cell} y={TOP - 9} textAnchor="middle">
              {label}
            </text>
          ))}
          {weights.map((row, i) => (
            <g key={`r${i}`}>
              <text
                className={`tb-row-label${i === selected ? ' tb-row-selected' : ''}`}
                x={LEFT - 6}
                y={TOP + (i + 0.5) * cell + 4}
                textAnchor="end"
              >
                {labels[i]}
              </text>
              {row.map((value, j) => {
                const hidden = masked && j > i;
                const cx = LEFT + (j + 0.5) * cell - 1;
                const cy = TOP + (i + 0.5) * cell + 4;
                return hidden ? (
                  <g key={`m${i}-${j}`} data-masked="true">
                    <rect className="tb-cell-masked" x={LEFT + j * cell} y={TOP + i * cell} width={cell - 2} height={cell - 2} rx={4} />
                    <text className="tb-cell-masked-text" x={cx} y={cy} textAnchor="middle">
                      −∞
                    </text>
                  </g>
                ) : (
                  <g key={`m${i}-${j}`}>
                    <rect
                      className="tb-cell-fill"
                      x={LEFT + j * cell}
                      y={TOP + i * cell}
                      width={cell - 2}
                      height={cell - 2}
                      rx={4}
                      fill={interpolateViridis(Math.min(1, Math.max(0, value)))}
                    />
                    <text className="tb-cell-text" x={cx} y={cy} textAnchor="middle">
                      {value.toFixed(2)}
                    </text>
                  </g>
                );
              })}
              {onSelect && (
                <rect className="tb-row-hit" x={0} y={TOP + i * cell} width={w} height={cell - 2} onClick={() => onSelect(i)} />
              )}
            </g>
          ))}
          <rect className="tb-row-outline" x={LEFT - 2} y={TOP + selected * cell - 2} width={n * cell + 2} height={cell + 2} rx={6} />
        </g>
      </svg>
    </div>
  );
}
