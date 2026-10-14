import { formatNumber } from './format';
import { useMeasuredWidth } from './useMeasuredWidth';

export interface BarItem {
  label: string;
  value: number;
  /** Color class (e.g. `lk-series-loss`, or a lab class that sets `color`); default: `--accent`. */
  className?: string;
  /** Dashed outline at this value (e.g. the value before a change). */
  reference?: number;
}

/** Domain of the bars: always contains 0, so a bar's length is its value. */
export function barDomain(items: readonly BarItem[]): [number, number] {
  const values = items.flatMap((item) => [item.value, item.reference ?? 0]).filter(Number.isFinite);
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  return lo === hi ? [0, 1] : [lo, hi];
}

interface Props {
  items: readonly BarItem[];
  /** Fixed domain (recommended for probabilities: [0, 1]); default: from the values, always including 0. */
  domain?: readonly [number, number];
  format?(value: number): string;
  /** Index of a row to emphasize (bold label, outlined bar). */
  highlight?: number;
  ariaLabel: string;
  testId?: string;
}

const ROW = 24;
const BAR_H = 14;
const TOP = 4;
const CHAR_W = 6.6;
const VALUE_W = 58;

/**
 * Horizontal bars with a label on the left and the value on the right (probabilities, softmax outputs, the entries
 * of a vector). Negative values grow to the left of a zero line. Drawn at the measured width of its column.
 */
export default function BarList({ items, domain, format = (v) => formatNumber(v, 3), highlight, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(360, 240, 560);
  const [lo, hi] = domain ?? barDomain(items);
  const longest = Math.max(1, ...items.map((item) => item.label.length));
  const left = Math.min(Math.ceil(longest * CHAR_W) + 10, Math.round(width * 0.4));
  const plotW = Math.max(40, width - left - VALUE_W);
  const x = (v: number) => left + ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo || 1)) * plotW;
  const zero = x(0);
  const height = TOP * 2 + items.length * ROW;

  return (
    <div ref={ref} className="lk-barlist-box">
      <svg className="lk-plot lk-barlist" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {items.map((item, i) => {
            const y = TOP + i * ROW;
            const barY = y + (ROW - BAR_H) / 2;
            const finite = Number.isFinite(item.value);
            const end = finite ? x(item.value) : zero;
            const strong = i === highlight;
            return (
              <g key={i} className={item.className ?? 'lk-bar-default'}>
                <text className={strong ? 'lk-bar-label lk-bar-label-strong' : 'lk-bar-label'} x={left - 6} y={y + ROW / 2 + 4} textAnchor="end">
                  {item.label}
                </text>
                <rect className={strong ? 'lk-bar lk-bar-strong' : 'lk-bar'} x={Math.min(zero, end)} y={barY} width={Math.abs(end - zero)} height={BAR_H} rx={2} />
                {item.reference !== undefined && Number.isFinite(item.reference) && (
                  <rect
                    className="lk-bar-ref"
                    x={Math.min(zero, x(item.reference))}
                    y={barY - 2}
                    width={Math.abs(x(item.reference) - zero)}
                    height={BAR_H + 4}
                    rx={3}
                  />
                )}
                <text className="lk-bar-value" x={left + plotW + 6} y={y + ROW / 2 + 4}>
                  {finite ? format(item.value) : '—'}
                </text>
              </g>
            );
          })}
          {lo < 0 && <line className="lk-axis-line" x1={zero} x2={zero} y1={TOP} y2={height - TOP} />}
        </g>
      </svg>
    </div>
  );
}
