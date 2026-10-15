import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { N_MAX } from './model';

const LABEL_W = 72;
const ROW = 22;

interface Props {
  rows: readonly { label: string; ok: readonly boolean[] }[];
  ariaLabel: string;
  testId?: string;
}

/** One cell per position and per memory: filled = word recovered, hollow with a border = wrong. */
export default function Strip({ rows, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(320, 240, 560);
  const n = Math.max(1, ...rows.map((r) => r.ok.length));
  // Cells keep one size for every n (the strip grows with n and fills the box at n = N_MAX).
  const cell = Math.max(5, Math.min(18, (width - LABEL_W - 4) / N_MAX));
  const height = rows.length * ROW + 4;
  return (
    <div ref={ref} className="s2s-strip-box">
      <svg className="lk-plot s2s-strip" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {rows.map((row, r) => (
            <g key={r}>
              <text className="s2s-strip-label" x={LABEL_W - 8} y={px(2 + r * ROW + ROW / 2 + 4)} textAnchor="end">
                {row.label}
              </text>
              {row.ok.slice(0, n).map((ok, k) => (
                <rect
                  key={k}
                  className={ok ? 's2s-cell-ok' : 's2s-cell-no'}
                  x={px(LABEL_W + k * cell + 0.75)}
                  y={px(2 + r * ROW + 3)}
                  width={px(cell - 1.5)}
                  height={ROW - 6}
                  rx={1.5}
                />
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
