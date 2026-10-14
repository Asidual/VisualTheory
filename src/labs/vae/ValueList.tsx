import katex from 'katex';

export interface ValueRow {
  /** TeX of the quantity name. */
  label: string;
  value: string;
  testId?: string;
}

/** Like the lab kit's Readout (same look), but without its `lab-readout` test id: a lab has exactly one of those. */
export default function ValueList({ rows, testId }: { rows: ValueRow[]; testId?: string }) {
  return (
    <dl className="vae-values" data-testid={testId}>
      {rows.map((row) => (
        <div key={row.label}>
          <dt dangerouslySetInnerHTML={{ __html: katex.renderToString(row.label, { throwOnError: false, output: 'htmlAndMathml' }) }} />
          <dd data-testid={row.testId}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
