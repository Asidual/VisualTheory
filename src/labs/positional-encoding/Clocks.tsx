import { px } from '../../components/lab-kit/svg-utils';
import { pairAt, pairCount } from './model';

interface Props {
  d: number;
  base: number;
  pos: number;
  pair: number;
  /** Drawing width in px (the measured width of the column). */
  width: number;
  onSelect?(pair: number): void;
  ariaLabel: string;
  testId?: string;
}

const MAX_CLOCKS = 8;
const HEIGHT = 74;

/** The pairs shown: all of them when there are few, otherwise evenly spread ones, always including the selected pair. */
export function shownPairs(pairs: number, selected: number): number[] {
  if (pairs <= MAX_CLOCKS) return Array.from({ length: pairs }, (_, k) => k);
  const spread = Array.from({ length: MAX_CLOCKS }, (_, j) => Math.round((j * (pairs - 1)) / (MAX_CLOCKS - 1)));
  if (spread.includes(selected)) return spread;
  // Replace the nearest evenly spread pair by the selected one (the first and last stay).
  let nearest = 1;
  for (let j = 1; j < spread.length - 1; j++) if (Math.abs(spread[j] - selected) < Math.abs(spread[nearest] - selected)) nearest = j;
  return spread.map((k, j) => (j === nearest ? selected : k)).sort((a, b) => a - b);
}

/**
 * Each pair of dimensions is a clock hand: x = sin(m w), y = cos(m w), so the hand points up at m = 0 and turns clockwise.
 * Clock 0 turns fastest; the last one barely moves.
 */
export default function Clocks({ d, base, pos, pair, width, onSelect, ariaLabel, testId }: Props) {
  const shown = shownPairs(pairCount(d), pair);
  const slot = width / shown.length;
  const r = Math.max(8, Math.min(22, slot / 2 - 4));
  const cy = 6 + r;
  return (
    <div className="pe-frame">
      <svg className="pe-svg" viewBox={`0 0 ${px(width)} ${HEIGHT}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <g aria-hidden="true">
          {shown.map((k, j) => {
            const cx = (j + 0.5) * slot;
            const [s, c] = pairAt(pos, k, d, base);
            const tipX = cx + r * 0.85 * s;
            const tipY = cy - r * 0.85 * c;
            return (
              <g key={k}>
                <circle className={k === pair ? 'pe-clock-ring-selected' : 'pe-clock-ring'} cx={px(cx)} cy={px(cy)} r={px(r)} />
                <line className="pe-clock-hand" x1={px(cx)} y1={px(cy)} x2={px(tipX)} y2={px(tipY)} />
                <circle className="pe-clock-tip" cx={px(tipX)} cy={px(tipY)} r={3} />
                <text className="pe-tick" x={px(cx)} y={cy + r + 16} textAnchor="middle">
                  k={k}
                </text>
                {onSelect && <circle className="pe-hit" cx={px(cx)} cy={px(cy + 6)} r={px(r + 10)} onClick={() => onSelect(k)} />}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
