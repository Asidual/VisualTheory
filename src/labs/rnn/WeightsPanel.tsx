import type { CSSProperties } from 'react';
import { cellColour } from './chart';
import { HIDDEN, weights } from './model';

const CELL = 12;
/** All three matrices share the same scale (±1): full colour means an entry of size 1 or more. */
const SCALE = 1;

interface MatrixProps {
  rows: number;
  cols: number;
  value: (row: number, col: number) => number;
  ariaLabel: string;
}

function Matrix({ rows, cols, value, ariaLabel }: MatrixProps) {
  return (
    <svg width={cols * CELL + 2} height={rows * CELL + 2} viewBox={`0 0 ${cols * CELL + 2} ${rows * CELL + 2}`} role="img" aria-label={ariaLabel}>
      {Array.from({ length: rows }, (_, i) =>
        Array.from({ length: cols }, (_, j) => {
          const { sign, amount } = cellColour(value(i, j), SCALE);
          return (
            <rect
              key={`${i}-${j}`}
              className={`rnn-cell ${sign === 'neg' ? 'rnn-neg' : 'rnn-pos'}`}
              style={{ '--m': amount } as CSSProperties}
              x={1 + j * CELL}
              y={1 + i * CELL}
              width={CELL}
              height={CELL}
            />
          );
        }),
      )}
    </svg>
  );
}

export interface WeightsPanelProps {
  /** Spectral scale ρ: W_hh = ρ·Q. */
  rho: number;
  ariaLabels: { hh: string; xh: string; b: string };
  note: string;
}

/** The parameters of the network as three small coloured matrices: the same numbers are used in every column of the diagram. */
export default function WeightsPanel({ rho, ariaLabels, note }: WeightsPanelProps) {
  const w = weights();
  return (
    <div className="rnn-weights" data-testid="rnn-weights">
      <figure>
        <Matrix rows={HIDDEN} cols={HIDDEN} value={(i, j) => rho * w.q[i][j]} ariaLabel={ariaLabels.hh} />
        <figcaption>
          W<sub>hh</sub> = ρ·Q
        </figcaption>
      </figure>
      <figure>
        <Matrix rows={HIDDEN} cols={1} value={(i) => w.wxh[i]} ariaLabel={ariaLabels.xh} />
        <figcaption>
          W<sub>xh</sub>
        </figcaption>
      </figure>
      <figure>
        <Matrix rows={HIDDEN} cols={1} value={(i) => w.b[i]} ariaLabel={ariaLabels.b} />
        <figcaption>b</figcaption>
      </figure>
      <p className="rnn-weights-note">{note}</p>
    </div>
  );
}
