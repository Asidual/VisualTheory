import katex from 'katex';

interface Item {
  /** TeX of the quantity name. */
  label: string;
  value: string;
  testId?: string;
}

interface Props {
  items: Item[];
}

function renderLabel(tex: string): string {
  return katex.renderToString(tex, { throwOnError: false, output: 'htmlAndMathml' });
}

export default function Readout({ items }: Props) {
  return (
    <dl className="lk-readout" data-testid="lab-readout">
      {items.map((item) => (
        <div className="lk-readout-row" key={item.label}>
          <dt dangerouslySetInnerHTML={{ __html: renderLabel(item.label) }} />
          <dd data-testid={item.testId}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
