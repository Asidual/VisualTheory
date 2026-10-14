import { useMemo, type PointerEvent } from 'react';
import { interpolateViridis } from 'd3';
import { px } from '../../components/lab-kit/svg-utils';
import { POSITIONS, cellValue, pairCount } from './model';

interface Props {
  /** Vector size d (columns). */
  d: number;
  base: number;
  /** Highlighted pair (two columns) and position (one row). */
  pair: number;
  pos: number;
  /** Drawing width in px (the measured width of the column). */
  width: number;
  /** Called with the pair and the position under the pointer; omit for a non-interactive chart. */
  onPick?(pick: { pair: number; pos: number }): void;
  rowsCaption: string;
  columnsCaption: string;
  ariaLabel: string;
  testId?: string;
  /** Show the pair numbers under the map (full lab). */
  pairTicks?: boolean;
}

const LEFT = 30;
const RIGHT = 8;
const TOP = 20;
const BOTTOM_TICKS = 20;
const CELL_H = 3;
const ROW_TICKS = [0, 16, 32, 48, 63];

/** Position x dimension map of the sinusoidal code: viridis from -1 (dark) to +1 (yellow). Rows are positions. */
export default function PeHeatmap({ d, base, pair, pos, width, onPick, rowsCaption, columnsCaption, ariaLabel, testId, pairTicks = true }: Props) {
  const plotW = Math.max(60, width - LEFT - RIGHT);
  const cw = plotW / d;
  const plotH = POSITIONS * CELL_H;
  const bottom = pairTicks ? BOTTOM_TICKS : 6;
  const height = TOP + plotH + bottom;
  const pairs = pairCount(d);

  const cells = useMemo(() => {
    const rects = [];
    for (let m = 0; m < POSITIONS; m++) {
      for (let j = 0; j < d; j++) {
        rects.push(
          <rect
            key={`${m}-${j}`}
            x={px(LEFT + j * cw)}
            y={px(TOP + m * CELL_H)}
            width={px(cw + 0.4)}
            height={CELL_H + 0.4}
            fill={interpolateViridis((cellValue(m, j, d, base) + 1) / 2)}
          />,
        );
      }
    }
    return rects;
  }, [d, base, cw]);

  const pick = (event: PointerEvent<SVGRectElement>) => {
    if (!onPick) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const x = ((event.clientX - box.left) / box.width) * plotW;
    const y = ((event.clientY - box.top) / box.height) * plotH;
    onPick({
      pair: Math.min(pairs - 1, Math.max(0, Math.floor(x / cw / 2))),
      pos: Math.min(POSITIONS - 1, Math.max(0, Math.floor(y / CELL_H))),
    });
  };

  // Label every pair when there are few, every second/fourth one otherwise.
  const labelEvery = pairs <= 8 ? 1 : pairs <= 16 ? 2 : 4;

  return (
    <div className="pe-frame">
      <svg className="pe-svg" viewBox={`0 0 ${px(width)} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <g aria-hidden="true">
          <text className="pe-axis-label" x={4} y={12}>
            {rowsCaption}
          </text>
          <text className="pe-axis-label" x={width - RIGHT} y={12} textAnchor="end">
            {columnsCaption}
          </text>
          {cells}
          {ROW_TICKS.map((m) => (
            <text key={`t${m}`} className="pe-tick" x={LEFT - 5} y={TOP + (m + 0.5) * CELL_H + 4} textAnchor="end">
              {m}
            </text>
          ))}
          {pairTicks && (
            <text className="pe-tick" x={LEFT - 5} y={TOP + plotH + 14} textAnchor="end">
              k
            </text>
          )}
          {pairTicks &&
            Array.from({ length: pairs }, (_, k) => k)
              .filter((k) => k % labelEvery === 0 || k === pairs - 1)
              .map((k) => (
                <text key={`k${k}`} className="pe-tick" x={px(LEFT + (2 * k + 1) * cw)} y={TOP + plotH + 14} textAnchor="middle">
                  {k}
                </text>
              ))}
          <rect className="pe-outline-col" x={px(LEFT + 2 * pair * cw - 1)} y={TOP - 1} width={px(2 * cw + 2)} height={plotH + 2} />
          <rect className="pe-outline" x={LEFT - 1} y={px(TOP + pos * CELL_H - 1)} width={px(plotW + 2)} height={CELL_H + 2} />
          {onPick && (
            <rect
              className="pe-hit"
              x={LEFT}
              y={TOP}
              width={px(plotW)}
              height={plotH}
              onPointerDown={pick}
              onPointerMove={(event) => {
                if (event.buttons === 1) pick(event);
              }}
            />
          )}
        </g>
      </svg>
    </div>
  );
}
