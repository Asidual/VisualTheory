import type { MouseEvent } from 'react';
import type { CellState, Matrix } from './model';

interface Props {
  /** The values, or null for a stage that has not been reached yet (an empty placeholder is drawn). */
  matrix: Matrix | null;
  /** Number of cells per side (needed for the placeholder). */
  side: number;
  /** Width of the drawing as a fraction of the available width, (1 = full column width). */
  scale: number;
  color(value: number): string;
  /** Orange outline of `size` x `size` cells with its top-left corner at (row, col). */
  box?: { row: number; col: number; size: number };
  /** Marks drawn on non-zero cells: a ring where the value is unchanged, a cross where it changed. */
  marks?: CellState[][];
  onCell?(row: number, col: number): void;
  onHover?(cell: [number, number] | null): void;
  ariaLabel: string;
  testId?: string;
}

/** A matrix drawn as a grid of colored cells (SVG, one unit per cell). */
export default function MapView({ matrix, side, scale, color, box, marks, onCell, onHover, ariaLabel, testId }: Props) {
  const locate = (event: MouseEvent<SVGSVGElement>): [number, number] | null => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return null;
    const col = Math.min(side - 1, Math.max(0, Math.floor(((event.clientX - bounds.left) / bounds.width) * side)));
    const row = Math.min(side - 1, Math.max(0, Math.floor(((event.clientY - bounds.top) / bounds.height) * side)));
    return [row, col];
  };

  const interactive = Boolean(onCell || onHover) && matrix !== null;
  return (
    <svg
      className={`lp-svg${interactive ? ' lp-pickable' : ''}${matrix ? '' : ' lp-pending'}`}
      style={{ width: `${Math.round(scale * 1000) / 10}%` }}
      viewBox={`0 0 ${side} ${side}`}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
      shapeRendering="crispEdges"
      onClick={
        interactive && onCell
          ? (event) => {
              const cell = locate(event);
              if (cell) onCell(cell[0], cell[1]);
            }
          : undefined
      }
      onMouseMove={interactive && onHover ? (event) => onHover(locate(event)) : undefined}
      onMouseLeave={interactive && onHover ? () => onHover(null) : undefined}
    >
      {matrix ? (
        matrix.map((line, r) => line.map((value, c) => <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill={color(value)} />))
      ) : (
        <rect x={0} y={0} width={side} height={side} className="lp-empty" />
      )}
      {matrix &&
        marks?.map((line, r) =>
          line.map((state, c) =>
            state === 'off' ? null : state === 'same' ? (
              <g key={`m${r}-${c}`}>
                <rect x={c + 0.2} y={r + 0.2} width={0.6} height={0.6} className="lp-halo" />
                <rect x={c + 0.2} y={r + 0.2} width={0.6} height={0.6} className="lp-ring" />
              </g>
            ) : (
              <g key={`m${r}-${c}`}>
                <path d={`M${c + 0.2} ${r + 0.2}L${c + 0.8} ${r + 0.8}M${c + 0.8} ${r + 0.2}L${c + 0.2} ${r + 0.8}`} className="lp-halo" />
                <path d={`M${c + 0.2} ${r + 0.2}L${c + 0.8} ${r + 0.8}M${c + 0.8} ${r + 0.2}L${c + 0.2} ${r + 0.8}`} className="lp-cross" />
              </g>
            ),
          ),
        )}
      {matrix && box && <rect className="lp-window" x={box.col + 0.1} y={box.row + 0.1} width={box.size - 0.2} height={box.size - 0.2} />}
    </svg>
  );
}
