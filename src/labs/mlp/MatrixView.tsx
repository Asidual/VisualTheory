interface Props {
  /** Rows of numbers. */
  values: readonly (readonly number[])[];
  /** Accessible name, e.g. "W of layer 2, 4 by 5". */
  label: string;
  /** Row to highlight (the selected neuron). */
  highlightRow?: number | null;
  /** Visible caption under the matrix: the symbol and its shape. */
  caption: string;
  /** Adds a last column of dots: the matrix has more columns than the one shown (the other examples of the batch). */
  moreColumns?: boolean;
}

const fmt = (v: number) => (Math.abs(v) < 0.005 ? '0' : String(Math.round(v * 100) / 100).replace('-', '−'));

/** A small matrix drawn as a bracketed table. */
export default function MatrixView({ values, label, highlightRow = null, caption, moreColumns = false }: Props) {
  return (
    <figure className="mlp-matrix-fig">
      <table className="mlp-matrix" aria-label={label}>
        <tbody>
          {values.map((row, i) => (
            <tr key={i} className={highlightRow === i ? 'mlp-row-hi' : undefined}>
              {row.map((v, j) => (
                <td key={j}>{fmt(v)}</td>
              ))}
              {moreColumns && <td aria-hidden="true">⋯</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
