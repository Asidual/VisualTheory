import { renderTex, useTex } from '../../components/lab-kit/tex';
import type { Lang } from '../../i18n';
import { formatInt, type ShapeSummary } from './model';
import { fill, strings } from './strings';

function tex(source: string): string {
  return renderTex(source, { output: 'htmlAndMathml' });
}

interface Props {
  lang: Lang;
  summary: ShapeSummary;
  /** True when the maps above come from the toy model (which has no biases). */
  toy: boolean;
}

interface Row {
  key: string;
  name: string;
  label: string;
  symbolic: string;
  numeric: string;
  times?: number;
}

/** The path of the tensors through one multi-head attention layer, with the real numbers for the chosen n, d_model, h. */
export default function ShapesPanel({ lang, summary, toy }: Props) {
  useTex();
  const { n, dModel, h, dK, dV, params } = summary;
  const rows: Row[] = [
    { key: 'x', name: String.raw`\mathbf{X}`, label: fill(strings.shapeX, lang), symbolic: String.raw`n\times d_{\text{model}}`, numeric: `${n} × ${dModel}` },
    {
      key: 'qkv',
      name: String.raw`\mathbf{Q}_m,\ \mathbf{K}_m,\ \mathbf{V}_m`,
      label: fill(strings.shapeQKV, lang),
      symbolic: String.raw`n\times d_k,\quad n\times d_k,\quad n\times d_v`,
      numeric: dK === dV ? `${n} × ${dK}` : `${n} × ${dK} / ${n} × ${dV}`,
      times: h,
    },
    { key: 'a', name: String.raw`\mathbf{A}_m`, label: fill(strings.shapeScores, lang), symbolic: String.raw`n\times n`, numeric: `${n} × ${n}`, times: h },
    {
      key: 'head',
      name: String.raw`\mathrm{head}_m=\mathbf{A}_m\mathbf{V}_m`,
      label: fill(strings.shapeHead, lang),
      symbolic: String.raw`n\times d_v`,
      numeric: `${n} × ${dV}`,
      times: h,
    },
    {
      key: 'concat',
      name: String.raw`\mathrm{Concat}(\mathrm{head}_m)`,
      label: fill(strings.shapeConcat, lang),
      symbolic: String.raw`n\times h\,d_v`,
      numeric: `${n} × ${h * dV}`,
    },
    {
      key: 'wo',
      name: String.raw`\mathbf{W}_O`,
      label: fill(strings.shapeWO, lang),
      symbolic: String.raw`(h\,d_v)\times d_{\text{model}}`,
      numeric: `${h * dV} × ${dModel}`,
    },
    { key: 'out', name: String.raw`\mathrm{Concat}\,\mathbf{W}_O`, label: fill(strings.shapeOut, lang), symbolic: String.raw`n\times d_{\text{model}}`, numeric: `${n} × ${dModel}` },
  ];
  const blocks = Array.from({ length: h }, (_, t) => t);
  return (
    <div data-testid="mha-shapes">
      <p className="mha-note">
        {fill(h === 1 ? strings.splitBarLabelOne : strings.splitBarLabel, lang, { d: dModel, h, k: dK })}
      </p>
      <div className="mha-split" role="img" aria-label={fill(h === 1 ? strings.splitBarAriaOne : strings.splitBarAria, lang, { d: dModel, h, k: dK })} data-testid="mha-split">
        {blocks.map((t) => (
          <span className="mha-split-block" key={t} aria-hidden="true">
            {dK}
          </span>
        ))}
      </div>
      <ol className="mha-shapes" style={{ marginTop: '0.75rem' }}>
        {rows.map((row) => (
          <li className="mha-shape" key={row.key} data-testid={`mha-shape-${row.key}`}>
            <span className="mha-shape-name">
              <span suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(row.name) }} /> <span className="mha-note">{row.label}</span>
            </span>
            <span className="mha-shape-num">
              {row.numeric}
              {row.times !== undefined && row.times > 1 && <span className="mha-shape-times"> ×{row.times}</span>}
            </span>
            <span className="mha-shape-sym" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(row.symbolic) }} />
          </li>
        ))}
      </ol>
      <p className="mha-params" data-testid="mha-params-line" style={{ marginTop: '0.75rem' }}>
        {fill(strings.paramsLine, lang, {
          d: dModel,
          w: formatInt(params.weightsOnly),
          b: formatInt(params.biases),
          t: formatInt(params.total),
        })}
      </p>
      {toy && <p className="mha-note">{fill(strings.noBiasNote, lang)}</p>}
    </div>
  );
}
