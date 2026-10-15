import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { cellState, STEPS } from './kv';

interface Props {
  words: readonly string[];
  /** Current step: 0 before the first one. */
  step: number;
  cache: boolean;
  ariaLabel: string;
  testId?: string;
}

const TOP = 20;
const ROW = 24;

/** Rows = tokens, columns = steps. A filled cell is a K/V row computed at that step, a dashed one is read from the cache. */
export default function KvGrid({ words, step, cache, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(340, 240, 560);
  const left = Math.min(Math.round(width * 0.3), 76);
  const cell = (width - left - 6) / STEPS;
  const height = TOP + STEPS * ROW + 4;
  const filled = cache ? 'ef-cell-cache' : 'ef-cell-nocache';
  return (
    <div ref={ref} className="lk-heatmap-box">
      <svg className="lk-plot ef-grid-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {Array.from({ length: STEPS }, (_, j) => (
            <text key={`c${j}`} className="ef-col" x={px(left + (j + 0.5) * cell)} y={13} textAnchor="middle">
              {j + 1}
            </text>
          ))}
          {words.map((word, i) => (
            <g key={`r${i}`}>
              <text className="ef-word" x={left - 6} y={px(TOP + (i + 0.5) * ROW + 4)} textAnchor="end">
                {word}
              </text>
              {Array.from({ length: STEPS }, (_, j) => {
                const state = cellState(i + 1, j + 1, cache);
                const x = left + j * cell + 1;
                const y = TOP + i * ROW + 1;
                const w = Math.max(2, cell - 2);
                const h = ROW - 2;
                // Columns after the current step have not happened yet: draw them as faint empty cells.
                const happened = j + 1 <= step;
                const cls = !happened || state === 'future' ? 'ef-cell-future' : state === 'computed' ? filled : 'ef-cell-cached';
                return <rect key={`${i}-${j}`} className={cls} x={px(x)} y={px(y)} width={px(w)} height={px(h)} rx={3} />;
              })}
            </g>
          ))}
          {step > 0 && <rect className="ef-cell-now" x={px(left + (step - 1) * cell)} y={px(TOP - 2)} width={px(cell)} height={px(STEPS * ROW + 4)} rx={4} />}
        </g>
      </svg>
    </div>
  );
}
