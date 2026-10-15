import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { darkTextOn, heatColor } from '../../components/lab-kit/Heatmap';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import { N } from './data';
import {
  MAX_WL_ROUNDS,
  PAIRS,
  READOUTS,
  colorRange,
  permutationReport,
  smoothingFrames,
  toyReadouts,
  wlRounds,
  type PairId,
  type ReadoutKind,
} from './depth';
import GraphView, { type NodeVisual } from './GraphView';
import MiniGraph, { wlLetter } from './MiniGraph';
import { DEPTH_RANGE, hardScenario, type HardParams } from './scenarios';
import { fill, strings } from './strings';

const readoutLabel = { sum: strings.permSum, max: strings.permMax, flatten: strings.permFlatten } as const;
const pairLabel = { cycles: strings.wlPairCycles, trees: strings.wlPairTrees } as const;

/** Level of the smoothness badge: the normalized Dirichlet energy (0 = every neighbor pair holds the same value). */
export function smoothRegime(energy: number): 'diverse' | 'flattening' | 'over' {
  return energy >= 0.1 ? 'diverse' : energy >= 0.001 ? 'flattening' : 'over';
}
const regimeText = {
  diverse: { label: strings.smoothDiverse, hint: strings.smoothDiverseHint, badge: 'converged' },
  flattening: { label: strings.smoothFlattening, hint: strings.smoothFlatteningHint, badge: 'slow' },
  over: { label: strings.smoothOver, hint: strings.smoothOverHint, badge: 'diverged' },
} as const;

const fmtDiff = (d: number) => (d < 1e-12 ? '< 1e-12' : formatNumber(d, 3));
const fmtVec = (v: readonly number[]) => v.map((x) => (Math.round(x * 1e4) / 1e4).toFixed(4).replace('-', '−')).join(', ');

export default function HardPanel({ lang }: { lang: Lang }) {
  const { prompts } = hardScenario;
  const [params, setParams] = useState<HardParams>(hardScenario.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const edit = (changes: Partial<HardParams>) => {
    setParams({ ...params, ...changes });
    setAppliedPrompt(null);
  };

  const tryPrompt = (index: number) => {
    setParams({ ...hardScenario.params, ...prompts[index].apply });
    setAppliedPrompt(index);
  };

  /* ---- oversmoothing ---- */
  const frames = smoothingFrames();
  const frame = frames[params.depth];
  const range = colorRange();
  const nodes: NodeVisual[] = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => {
        const color = heatColor(frame.u[i], [-range, range], 'diverging');
        return { fill: color, textDark: darkTextOn(color) };
      }),
    [frame, range],
  );
  const energyPoints = useMemo(() => frames.map((f, k) => [k, f.energy] as const), [frames]);
  const regime = smoothRegime(frame.energy);
  const regimeInfo = regimeText[regime];
  const energyText = formatNumber(frame.energy, 3);
  const spreadText = formatNumber(frame.spread, 3);

  /* ---- 1-WL ---- */
  const rounds = useMemo(() => wlRounds(params.pair), [params.pair]);
  const wl = rounds[params.wlRounds];
  const toy = useMemo(() => toyReadouts(params.pair, params.wlRounds), [params.pair, params.wlRounds]);
  const palette = wl.histograms[0].length;
  const [graphA, graphB] = PAIRS[params.pair];
  const histText = (counts: readonly number[]) =>
    counts
      .map((c, id) => (c > 0 ? fill(strings.wlHist, lang, { c, l: wlLetter(id) }) : ''))
      .filter(Boolean)
      .join('; ');
  const toyText = [toy[0].toFixed(3), toy[1].toFixed(3)];

  /* ---- permutation ---- */
  const perm = useMemo(() => permutationReport(params.shuffles, params.readout), [params.shuffles, params.readout]);
  const changed = perm.maxDiff >= 1e-12;

  const labels =
    lang === 'it'
      ? { depth: String.raw`\text{strati}`, energy: String.raw`\text{energia}`, spread: String.raw`\text{differenza}`, change: String.raw`\text{cambio}` }
      : { depth: String.raw`\text{layers}`, energy: String.raw`\text{energy}`, spread: String.raw`\text{spread}`, change: String.raw`\text{change}` };

  return (
    <div className="lab-grid" data-regime={regime} data-wl={wl.distinguished ? 'differ' : 'same'} data-perm={changed ? 'changed' : 'same'}>
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.smoothTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider
            id="depth"
            label={fill(strings.depth, lang)}
            value={params.depth}
            min={DEPTH_RANGE.min}
            max={DEPTH_RANGE.max}
            step={1}
            format={(v) => String(Math.round(v))}
            onChange={(depth) => edit({ depth: Math.round(depth) })}
          />
        </div>
        <GraphView
          nodes={nodes}
          ariaLabel={fill(strings.smoothAria, lang, { k: params.depth, e: energyText, s: spreadText })}
          testId="lab-chart"
        />
        <h4 className="lab-subtitle">{fill(strings.energyTitle, lang)}</h4>
        <Plot2D
          series={[{ points: energyPoints, className: 'gnn-series-energy', label: fill(strings.legendEnergy, lang) }]}
          xLabel={fill(strings.energyX, lang)}
          yLabel={fill(strings.energyY, lang)}
          yScale="log"
          cursorX={params.depth}
          ariaLabel={fill(strings.energyAria, lang, { k: params.depth, e: energyText })}
          testId="lab-energy-chart"
        />

        <h4 className="lab-subtitle">{fill(strings.wlTitle, lang)}</h4>
        <div className="gnn-panel" data-testid="wl-panel">
          <div className="gnn-field">
            <p className="gnn-segment-label" id="gnn-pair-label">
              {fill(strings.wlPair, lang)}
            </p>
            <div className="lab-toolbar gnn-group" role="group" aria-labelledby="gnn-pair-label">
              {(Object.keys(PAIRS) as PairId[]).map((pair) => (
                <button key={pair} type="button" className="lk-btn lk-btn-small" aria-pressed={params.pair === pair} data-pair={pair} onClick={() => edit({ pair })}>
                  {fill(pairLabel[pair], lang)}
                </button>
              ))}
            </div>
          </div>
          <Slider
            id="wl-rounds"
            label={fill(strings.wlRounds, lang)}
            value={params.wlRounds}
            min={0}
            max={MAX_WL_ROUNDS}
            step={1}
            format={(v) => String(Math.round(v))}
            onChange={(wlRoundsValue) => edit({ wlRounds: Math.round(wlRoundsValue) })}
          />
          {[graphA, graphB].map((graph, g) => (
            <div key={`${params.pair}-${g}`} className="gnn-field">
              <p className="gnn-line">
                <strong>{graph.name[lang]}</strong> · {histText(wl.histograms[g])}
              </p>
              <MiniGraph
                graph={graph}
                colors={wl.colors[g]}
                palette={palette}
                ariaLabel={fill(strings.wlGraphAria, lang, { name: graph.name[lang], r: params.wlRounds, hist: histText(wl.histograms[g]) })}
                testId={`lab-wl-${g}`}
              />
            </div>
          ))}
          <p className="gnn-line" data-testid="wl-verdict">
            {params.wlRounds === 0 ? fill(strings.wlNote0, lang) : fill(wl.distinguished ? strings.wlDiff : strings.wlSame, lang, { a: toyText[0], b: toyText[1] })}
          </p>
          <p className="gnn-note">{fill(strings.wlToy, lang)}</p>
        </div>

        <h4 className="lab-subtitle">{fill(strings.permTitle, lang)}</h4>
        <div className="gnn-panel" data-testid="perm-panel">
          <div className="gnn-field">
            <p className="gnn-segment-label" id="gnn-readout-label">
              {fill(strings.permReadout, lang)}
            </p>
            <div className="lab-toolbar gnn-group" role="group" aria-labelledby="gnn-readout-label">
              {READOUTS.map((kind: ReadoutKind) => (
                <button key={kind} type="button" className="lk-btn lk-btn-small" aria-pressed={params.readout === kind} data-readout={kind} onClick={() => edit({ readout: kind })}>
                  {fill(readoutLabel[kind], lang)}
                </button>
              ))}
            </div>
          </div>
          <div className="lab-toolbar gnn-group">
            <button type="button" className="lk-btn lk-btn-primary" data-testid="shuffle" onClick={() => edit({ shuffles: params.shuffles + 1 })}>
              {fill(strings.permShuffle, lang)}
            </button>
            <button type="button" className="lk-btn" data-testid="restore" disabled={params.shuffles === 0} onClick={() => edit({ shuffles: 0 })}>
              {fill(strings.permRestore, lang)}
            </button>
          </div>
          <p className="gnn-note">{fill(strings.permShuffles, lang, { n: params.shuffles })}</p>
          <p className="gnn-mono" data-testid="perm-before">
            {fill(strings.permBefore, lang, { v: fmtVec(perm.before) })} {params.readout === 'flatten' ? fill(strings.permFirst, lang) : ''}
          </p>
          <p className="gnn-mono" data-testid="perm-after">
            {fill(strings.permAfter, lang, { v: fmtVec(perm.after) })} {params.readout === 'flatten' ? fill(strings.permFirst, lang) : ''}
          </p>
          <p className="gnn-line" data-testid="perm-verdict">
            {params.shuffles === 0
              ? fill(strings.permNone, lang)
              : fill(changed ? strings.permChanged : strings.permSame, lang, { d: fmtDiff(perm.maxDiff) })}
          </p>
          {params.shuffles > 0 && <p className="gnn-note">{fill(strings.permNode, lang, { r: perm.node0Row, d: fmtDiff(perm.node0Diff) })}</p>}
          <p className="gnn-note">{fill(strings.permNet, lang)}</p>
        </div>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <div data-testid="lab-status" className={`lk-badge lk-badge-${regimeInfo.badge}`} role="status">
          <strong>{fill(regimeInfo.label, lang)}</strong>
          <span>{fill(regimeInfo.hint, lang, { e: energyText, k: params.depth })}</span>
        </div>
        <Readout
          items={[
            { label: labels.depth, value: String(params.depth), testId: 'readout-depth' },
            { label: labels.energy, value: energyText, testId: 'readout-energy' },
            { label: labels.spread, value: spreadText, testId: 'readout-spread' },
            { label: String.raw`\text{1-WL}`, value: params.wlRounds === 0 ? '—' : fill(wl.distinguished ? strings.readWlDiff : strings.readWlSame, lang), testId: 'readout-wl' },
            { label: String.raw`\hat y_A`, value: toyText[0], testId: 'readout-toy-a' },
            { label: String.raw`\hat y_B`, value: toyText[1], testId: 'readout-toy-b' },
            { label: labels.change, value: params.shuffles === 0 ? '—' : fmtDiff(perm.maxDiff), testId: 'readout-perm' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">
          {prompts.map((prompt, index) => (
            <GuidedPrompt
              key={index}
              lang={lang}
              text={prompt.text[lang]}
              explanation={prompt.explanation[lang]}
              applied={appliedPrompt === index}
              onApply={() => tryPrompt(index)}
            />
          ))}
        </div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'gnn-sw-div', label: `${fill(strings.legendNeg, lang)} → ${fill(strings.legendPos, lang)}` },
            { swatchClass: 'lk-swatch-line gnn-series-energy', label: fill(strings.legendEnergy, lang) },
            { swatchClass: 'gnn-sw-heat', label: fill(strings.legendWl, lang) },
            { swatchClass: 'gnn-sw-edge', label: fill(strings.legendEdge, lang) },
          ]}
          howToRead={fill(strings.smoothHowToRead, lang)}
        />
      </div>
    </div>
  );
}
