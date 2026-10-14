import type { Lang } from '../../i18n';
import type { CurveRow } from './data';
import { fill, strings } from './strings';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';

interface ChartProps {
  title: string;
  lang: Lang;
  width: number;
  train: number[];
  test: number[];
}

const LEFT = 46;
const RIGHT = 10;
const TOP = 8;
const BOTTOM = 34;
const HEIGHT = 140;

const fixed = (v: number): string => (Number.isFinite(v) ? v.toFixed(v >= 100 ? 0 : 1) : '0');

function Chart({ title, lang, width, train, test }: ChartProps) {
  const all = [...train, ...test].filter(Number.isFinite);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = (hi - lo) * 0.08 || 1;
  const yLo = lo - pad;
  const yHi = hi + pad;
  const n = test.length;
  const plotW = Math.max(40, width - LEFT - RIGHT);
  const plotH = HEIGHT - TOP - BOTTOM;
  const x = (i: number) => LEFT + (n > 1 ? (i / (n - 1)) * plotW : plotW / 2);
  const y = (v: number) => TOP + (1 - (v - yLo) / (yHi - yLo)) * plotH;
  const line = (values: number[]) => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const label = fill(strings.curveAria, lang, { title, a: fixed(test[0]), b: fixed(test[n - 1]) });
  return (
    <figure className="vae-curve">
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} width={width} height={HEIGHT} role="img" aria-label={label}>
        <rect x={LEFT} y={TOP} width={plotW} height={plotH} className="vae-frame" />
        <text x={LEFT - 5} y={TOP + 9} textAnchor="end" className="vae-tick">
          {fixed(hi)}
        </text>
        <text x={LEFT - 5} y={TOP + plotH} textAnchor="end" className="vae-tick">
          {fixed(lo)}
        </text>
        <text x={LEFT} y={TOP + plotH + 14} textAnchor="start" className="vae-tick">
          1
        </text>
        <text x={LEFT + plotW} y={TOP + plotH + 14} textAnchor="end" className="vae-tick">
          {n}
        </text>
        <text x={LEFT + plotW / 2} y={TOP + plotH + 28} textAnchor="middle" className="vae-axis">
          {fill(strings.curveEpoch, lang)}
        </text>
        <path d={line(train)} className="vae-line-train" />
        <path d={line(test)} className="vae-line-test" />
      </svg>
      <figcaption className="vae-figcap">{title}</figcaption>
    </figure>
  );
}

/** Reconstruction and KL per epoch of the current model (training average and test set). */
export default function Curves({ rows, lang }: { rows: CurveRow[]; lang: Lang }) {
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(300, 200, 440);
  return (
    <div ref={ref} className="vae-curves" data-testid="vae-curves">
      <Chart title={fill(strings.curveRecon, lang)} lang={lang} width={width} train={rows.map((r) => r.trainRecon)} test={rows.map((r) => r.testRecon)} />
      <Chart title={fill(strings.curveKl, lang)} lang={lang} width={width} train={rows.map((r) => r.trainKl)} test={rows.map((r) => r.testKl)} />
      <div className="vae-curve-legend">
        <span>
          <i className="vae-key vae-key-test" aria-hidden="true" />
          {fill(strings.curveTest, lang)}
        </span>
        <span>
          <i className="vae-key vae-key-train" aria-hidden="true" />
          {fill(strings.curveTrain, lang)}
        </span>
      </div>
    </div>
  );
}
