import { interpolateViridis } from 'd3';
import { px } from '../../components/lab-kit/svg-utils';
import type { Matrix } from './model';

interface Props {
  weights: Matrix;
  /** One label per slot (row and column). */
  labels: readonly string[];
  /** Drawing width in px (the measured width of the column). */
  width: number;
  keysCaption: string;
  queriesCaption: string;
  ariaLabel: string;
  testId?: string;
}

const LEFT = 54;
const TOP = 40;
const MAX_CELL = 58;

/** Attention matrix of the sentence in its current order; colour = weight on a fixed 0..1 scale, every cell prints its number. */
export default function AttnMatrix({ weights, labels, width, keysCaption, queriesCaption, ariaLabel, testId }: Props) {
  const n = weights.length;
  const cell = Math.min(MAX_CELL, (width - LEFT - 4) / Math.max(n, 1));
  const height = TOP + n * cell + 4;
  return (
    <div className="pe-frame">
      <svg className="pe-svg" viewBox={`0 0 ${px(width)} ${px(height)}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <g aria-hidden="true">
          <text className="pe-tick" x={LEFT} y={11}>
            {keysCaption}
          </text>
          <text className="pe-tick" x={4} y={TOP - 8}>
            {queriesCaption}
          </text>
          {labels.map((label, j) => (
            <text key={`c${j}`} className="pe-word-text" x={px(LEFT + (j + 0.5) * cell)} y={TOP - 8} textAnchor="middle">
              {label}
            </text>
          ))}
          {weights.map((row, i) => (
            <g key={`r${i}`}>
              <text className="pe-word-text" x={LEFT - 6} y={px(TOP + (i + 0.5) * cell + 4)} textAnchor="end">
                {labels[i]}
              </text>
              {row.map((w, j) => (
                <g key={`${i}-${j}`}>
                  <rect
                    x={px(LEFT + j * cell)}
                    y={px(TOP + i * cell)}
                    width={px(cell - 2)}
                    height={px(cell - 2)}
                    rx={4}
                    fill={interpolateViridis(Math.min(1, Math.max(0, w)))}
                  />
                  <text className="pe-cell-text" x={px(LEFT + (j + 0.5) * cell - 1)} y={px(TOP + (i + 0.5) * cell + 4)} textAnchor="middle">
                    {w.toFixed(2)}
                  </text>
                </g>
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
