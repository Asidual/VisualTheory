import type { MouseEvent } from 'react';
import type { Matrix } from './model';

interface Props {
  matrix: Matrix;
  /** CSS color of the cell with this value. */
  color: (value: number) => string;
  /** Cells for which this returns false are drawn empty (not yet computed). Default: all revealed. */
  revealed?: (row: number, col: number) => boolean;
  /** Orange outline of `size` x `size` cells with its top-left corner at (row, col). */
  window?: { row: number; col: number; size: number };
  /** Called with the (row, col) of the clicked cell. */
  onPick?(row: number, col: number): void;
  ariaLabel: string;
  testId?: string;
}

/** A matrix drawn as a grid of colored cells (SVG, one unit per cell). */
export default function GridMap({ matrix, color, revealed, window: box, onPick, ariaLabel, testId }: Props) {
  const rows = matrix.length;
  const cols = matrix[0].length;

  const handleClick = (event: MouseEvent<SVGSVGElement>) => {
    if (!onPick) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    const col = Math.min(cols - 1, Math.max(0, Math.floor(((event.clientX - bounds.left) / bounds.width) * cols)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor(((event.clientY - bounds.top) / bounds.height) * rows)));
    onPick(row, col);
  };

  return (
    <svg
      className={`lc-svg${onPick ? ' lc-pickable' : ''}`}
      viewBox={`0 0 ${cols} ${rows}`}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
      shapeRendering="crispEdges"
      onClick={onPick ? handleClick : undefined}
    >
      {matrix.map((line, r) =>
        line.map((value, c) =>
          !revealed || revealed(r, c) ? (
            <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill={color(value)} />
          ) : (
            <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} className="lc-empty" />
          ),
        ),
      )}
      {box && <rect className="lc-window" x={box.col + 0.1} y={box.row + 0.1} width={box.size - 0.2} height={box.size - 0.2} />}
    </svg>
  );
}
