import { useMemo, useState } from 'react';
import BarList from '../../components/lab-kit/BarList';
import Heatmap from '../../components/lab-kit/Heatmap';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import CircleChart, { type CircleDot, type CircleLink } from './CircleChart';
import { HAND_TAU_RANGE, analyseHand, wrapDeg, type HandParams } from './hand';
import { unit } from './math';
import { classColor } from './palette';
import Prompts from './Prompts';
import { easy } from './scenarios';
import { fill, strings } from './strings';

const percent = (p: number) => (p * 100).toFixed(1);
const probText = (p: number) => (p < 0.0005 ? '<0.001' : p.toFixed(3));

/** Width in px of the line from the chosen anchor to a candidate: thicker where the softmax gives more probability. */
const linkWidth = (p: number) => Math.round((1 + 7 * p) * 10) / 10;

export default function EasyPanel({ lang }: { lang: Lang }) {
  const [params, setParams] = useState<HandParams>(easy.params);
  const [applied, setApplied] = useState<number | null>(null);
  const a = useMemo(() => analyseHand(params), [params]);
  const { row, tau } = params;
  const edit = (changes: Partial<HandParams>) => {
    setApplied(null);
    setParams({ ...params, ...changes });
  };
  const setAngle = (key: 'anchors' | 'positives', deg: number) => {
    const next = [...params[key]];
    next[row] = wrapDeg(deg);
    edit({ [key]: next });
  };

  const n = params.anchors.length;
  const dots: CircleDot[] = [];
  for (let i = 0; i < n; i++) {
    dots.push({ at: unit(params.positives[i]), color: classColor(i), kind: 'ring', r: i === row ? 8 : 6 });
  }
  for (let i = 0; i < n; i++) {
    dots.push({ at: unit(params.anchors[i]), color: classColor(i), r: i === row ? 7 : 5, selected: i === row, label: String(i + 1) });
  }
  const links: CircleLink[] = params.positives.map((deg, j) => ({
    from: unit(params.anchors[row]),
    to: unit(deg),
    width: linkWidth(a.info.probs[j]),
    positive: j === row,
  }));

  const bars = a.info.probs.map((p, j) => ({
    label: fill(j === row ? strings.positiveBar : strings.negativeBar, lang, { j: j + 1 }),
    value: p,
    className: j === row ? 'cl-bar-pos' : 'cl-bar-neg',
  }));
  const rowLabels = params.anchors.map((_, i) => `a${i + 1}`);
  const colLabels = params.positives.map((_, j) => `p${j + 1}`);
  const hardLabel = a.hardest + 1;
  const pPos = a.info.probs[row];

  const legendItems = [
    { swatchClass: 'cl-swatch-c3', label: fill(strings.legendAnchor, lang) },
    { swatchClass: 'cl-swatch-ring', label: fill(strings.legendPositive, lang) },
    { swatchClass: 'cl-swatch-pos', label: fill(strings.legendLinkPos, lang) },
    { swatchClass: 'cl-swatch-neg', label: fill(strings.legendLinkNeg, lang) },
    { swatchClass: 'lk-swatch-bar cl-bar-pos', label: fill(strings.legendBarPos, lang) },
    { swatchClass: 'lk-swatch-bar cl-bar-neg', label: fill(strings.legendBarNeg, lang) },
  ];

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.circleTitle, lang)}</h4>
        <CircleChart
          dots={dots}
          links={links}
          testId="lab-chart"
          ariaLabel={fill(strings.handAria, lang, {
            i: row + 1,
            a: params.anchors[row],
            b: params.positives[row],
            tau: formatNumber(tau),
            p: percent(pPos),
            loss: formatNumber(a.info.loss),
          })}
        />
        <h4 className="lab-subtitle">{fill(strings.matrixTitle, lang)}</h4>
        <Heatmap
          values={a.sims}
          rowLabels={rowLabels}
          colLabels={colLabels}
          scheme="diverging"
          domain={[-1, 1]}
          selected={{ row }}
          onSelect={(i) => edit({ row: i })}
          scaleLabel={fill(strings.cosine, lang)}
          ariaLabel={fill(strings.matrixAria, lang, { i: row + 1 })}
          testId="lab-matrix"
        />
        <p className="lab-hint">{fill(strings.pickHint, lang)}</p>
        <h4 className="lab-subtitle">{fill(strings.barsTitle, lang, { row: row + 1 })}</h4>
        <BarList
          items={bars}
          domain={[0, 1]}
          highlight={row}
          format={probText}
          ariaLabel={fill(strings.barsAria, lang, {
            i: row + 1,
            list: a.info.probs.map((p, j) => `${j + 1}: ${probText(p)}`).join(', '),
          })}
          testId="lab-bars"
        />
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider
            id="tau"
            label={fill(strings.tau, lang)}
            value={tau}
            min={HAND_TAU_RANGE.min}
            max={HAND_TAU_RANGE.max}
            scale="log"
            onChange={(v) => edit({ tau: v })}
          />
          <Slider id="row" label={fill(strings.row, lang)} value={row + 1} min={1} max={n} step={1} format={(v) => String(v)} onChange={(v) => edit({ row: v - 1 })} />
          <Slider
            id="anchor"
            label={fill(strings.anchorDeg, lang)}
            value={params.anchors[row]}
            min={0}
            max={359}
            step={1}
            format={(v) => `${v}°`}
            onChange={(v) => setAngle('anchors', v)}
          />
          <Slider
            id="positive"
            label={fill(strings.positiveDeg, lang)}
            value={params.positives[row]}
            min={0}
            max={359}
            step={1}
            format={(v) => `${v}°`}
            onChange={(v) => setAngle('positives', v)}
          />
        </div>

        <p className="cl-note" data-testid="lab-status" role="status">
          {fill(strings.statusHand, lang, { i: row + 1, tau: formatNumber(tau), p: percent(pPos), loss: formatNumber(a.info.loss) })}
        </p>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`\ell_i`, value: formatNumber(a.info.loss), testId: 'readout-loss' },
            { label: String.raw`p_{\mathrm{pos}}`, value: formatNumber(pPos), testId: 'readout-ppos' },
            { label: String.raw`\partial\ell/\partial s_{\mathrm{pos}}`, value: formatNumber(a.info.grad[row], 3), testId: 'readout-gpos' },
            { label: String.raw`j^{*}`, value: String(hardLabel), testId: 'readout-hard' },
            { label: String.raw`\partial\ell/\partial s_{j^{*}}`, value: formatNumber(a.info.grad[a.hardest], 3), testId: 'readout-ghard' },
            { label: String.raw`\text{share}(j^{*})`, value: `${percent(a.shares[a.hardest])} %`, testId: 'readout-share' },
            { label: String.raw`\bar\ell`, value: formatNumber(a.batchLoss), testId: 'readout-batch' },
          ]}
        />

        <Prompts
          lang={lang}
          prompts={easy.prompts}
          scenarioId="easy"
          applied={applied}
          onApply={(index) => {
            setApplied(index);
            setParams({ ...easy.params, ...easy.prompts[index].apply });
          }}
        />

        <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToReadEasy, lang)} />
      </div>
    </div>
  );
}
