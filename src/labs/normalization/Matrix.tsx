import { D, type Matrix as MatrixData } from './model';

interface Props {
  matrix: MatrixData;
  /** Which values share one mean and variance: a column (BatchNorm) or a row (LayerNorm, RMSNorm). */
  axis: 'column' | 'row';
  /** Highlighted group, 0-based. */
  group: number;
  /** Values of this size (or more) get the darkest shade. */
  half: number;
  caption: string;
  ariaLabel: string;
  /** Accessible name of the header button of group `index` (1-based). */
  pickLabel(index: number): string;
  cornerText: string;
  onPick(index: number): void;
  testId?: string;
}

/** Text of a cell: two decimals below 10, one below 100, none above; always a true minus sign. */
export function cellText(v: number): string {
  if (!Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  const digits = a < 9.995 ? 2 : a < 99.95 ? 1 : 0;
  const text = v.toFixed(digits);
  const zero = Number(text) === 0;
  return (zero ? text.replace('-', '') : text).replace('-', '−');
}

/** Diverging shade built only from tokens: blue for positive values, orange for negative ones. */
export function cellBackground(v: number, half: number): string {
  if (!Number.isFinite(v) || !(half > 0)) return 'transparent';
  const strength = Math.min(1, Math.abs(v) / half);
  const token = v >= 0 ? 'var(--start)' : 'var(--path)';
  return `color-mix(in srgb, ${token} ${(strength * 45).toFixed(1)}%, var(--surface))`;
}

/** The activation matrix as an HTML table: one row per example, one column per feature, the group outlined. */
export default function Matrix({ matrix, axis, group, half, caption, ariaLabel, pickLabel, cornerText, onPick, testId }: Props) {
  const columns = Array.from({ length: D }, (_, j) => j);
  return (
    <table className="nm-mat" aria-label={ariaLabel} data-testid={testId}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="nm-corner">
            {cornerText}
          </th>
          {columns.map((j) => (
            <th scope="col" key={j}>
              {axis === 'column' ? (
                <button
                  type="button"
                  className="nm-head"
                  aria-pressed={group === j}
                  aria-label={pickLabel(j + 1)}
                  onClick={() => onPick(j + 1)}
                >
                  {j + 1}
                </button>
              ) : (
                <span className="nm-rowhead">{j + 1}</span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {matrix.map((row, i) => (
          <tr key={i}>
            <th scope="row">
              {axis === 'row' ? (
                <button
                  type="button"
                  className="nm-head"
                  aria-pressed={group === i}
                  aria-label={pickLabel(i + 1)}
                  onClick={() => onPick(i + 1)}
                >
                  {i + 1}
                </button>
              ) : (
                <span className="nm-rowhead">{i + 1}</span>
              )}
            </th>
            {row.map((v, j) => {
              const inGroup = axis === 'column' ? j === group : i === group;
              return (
                <td key={j} className={inGroup ? 'nm-cell nm-hl' : 'nm-cell'} style={{ background: cellBackground(v, half) }}>
                  {cellText(v)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
