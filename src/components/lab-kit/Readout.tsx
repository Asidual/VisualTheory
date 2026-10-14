import { Tex } from './tex';

interface Item {
  /** TeX of the quantity name. */
  label: string;
  value: string;
  testId?: string;
}

interface Props {
  items: Item[];
}

export default function Readout({ items }: Props) {
  return (
    <dl className="lk-readout" data-testid="lab-readout">
      {items.map((item) => (
        <div className="lk-readout-row" key={item.label}>
          <Tex as="dt" tex={item.label} output="htmlAndMathml" />
          <dd data-testid={item.testId}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
