import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import { contexts, junkOf, logitsOf } from './data';
import Histogram, { type HistogramRow } from './Histogram';
import { argmax, classifyRegime, drawTokens, entropyBits, pipeline, riskMass, softmaxT } from './model';
import { TEMPERATURE_RANGE, TOP_P_RANGE, getScenario, scenarios, type SamplingParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'sampling';
const RECENT_MAX = 16;
const pct = (p: number) => `${(p * 100).toFixed(1)}%`;

interface Draws {
  counts: number[];
  total: number;
  recent: number[];
}

const noDraws = (n: number): Draws => ({ counts: new Array<number>(n).fill(0), total: 0, recent: [] });

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  // The preview is always the confident "capital of France" context.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<SamplingParams>(firstScenario.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [draws, setDraws] = useState<Draws>(() => noDraws(contexts[firstScenario.params.context].candidates.length));

  const scenario = getScenario(scenarioId);
  const context = contexts[params.context];
  const n = context.candidates.length;
  const logits = useMemo(() => logitsOf(context), [context]);
  const junk = useMemo(() => junkOf(context), [context]);
  const reference = useMemo(() => softmaxT(logits, 1), [logits]);
  const result = useMemo(
    () => pipeline(logits, { temperature: params.temperature, topK: params.topK, topP: params.topP }),
    [logits, params.temperature, params.topK, params.topP],
  );
  const risk = riskMass(result.final, junk);
  const regime = classifyRegime(result.final, junk);
  const top = argmax(result.final);
  const tokenOf = (i: number) => context.candidates[i].token[lang];

  /** Any change of the settings invalidates the draws made with the old distribution. */
  const load = (next: SamplingParams) => {
    setParams(next);
    setDraws(noDraws(contexts[next.context].candidates.length));
  };
  const edit = (changes: Partial<SamplingParams>) => {
    setAppliedPrompt(null);
    load({ ...params, ...changes });
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    load(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    load({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const sample = (count: number) => {
    const fresh = drawTokens(result.final, params.seed, count, draws.total);
    const counts = draws.counts.slice();
    for (const i of fresh) counts[i] += 1;
    setDraws({ counts, total: draws.total + count, recent: [...draws.recent, ...fresh].slice(-RECENT_MAX) });
  };

  const rows: HistogramRow[] = context.candidates.map((candidate, i) => ({
    label: candidate.token[lang],
    junk: Boolean(candidate.junk),
    reference: reference[i],
    tempered: result.probs[i],
    final: result.final[i],
    kept: result.kept[i],
    empirical: draws.total > 0 ? draws.counts[i] / draws.total : undefined,
  }));
  const histogramAria = fill(strings.histogramAria, lang, {
    prompt: context.prompt[lang],
    top: tokenOf(top),
    p: pct(result.final[top]),
    survivors: result.survivors,
    n,
    risk: pct(risk),
  });
  const histogram = <Histogram rows={rows} ariaLabel={histogramAria} junkMark={fill(strings.junkMark, lang)} regionLabel={fill(strings.histogramRegion, lang)} testId="lab-chart" />;

  const temperatureSlider = (
    <Slider
      id="temperature"
      label={fill(strings.temperature, lang)}
      value={params.temperature}
      min={TEMPERATURE_RANGE.min}
      max={TEMPERATURE_RANGE.max}
      step={TEMPERATURE_RANGE.step}
      format={(v) => (v === 0 ? `0 (${fill(strings.greedy, lang)})` : v.toFixed(2))}
      onChange={(temperature) => edit({ temperature })}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <p className="sm-context">
          {context.prompt[lang]} <strong>…</strong>
        </p>
        {histogram}
        {temperatureSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const regimeText = strings.regime[regime];
  const badgeClass = regime === 'balanced' ? 'converged' : regime === 'risky' ? 'diverged' : 'slow';
  const legendItems = [
    { swatchClass: 'sm-swatch-kept', label: fill(strings.legendKept, lang) },
    { swatchClass: 'sm-swatch-removed', label: fill(strings.legendRemoved, lang) },
    { swatchClass: 'sm-swatch-ghost', label: fill(strings.legendGhost, lang) },
    { swatchClass: 'sm-swatch-draw', label: fill(strings.legendDraw, lang) },
    ...(junk.some(Boolean) ? [{ swatchClass: 'sm-swatch-junk', label: fill(strings.legendJunk, lang) }] : []),
  ];
  const lastDraw = draws.recent.length > 0 ? tokenOf(draws.recent[draws.recent.length - 1]) : fill(strings.none, lang);
  const temperatureText = params.temperature === 0 ? `0 (${fill(strings.greedy, lang)})` : params.temperature.toFixed(2);

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={regime} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.contextLabel, lang)}</h4>
            <p className="sm-context" data-testid="sm-context">
              {context.prompt[lang]} <strong>…</strong>
            </p>

            <h4 className="lab-subtitle">{fill(strings.histogramTitle, lang)}</h4>
            {histogram}

            <h4 className="lab-subtitle">{fill(strings.tableTitle, lang)}</h4>
            <div className="sm-table-wrap">
            <table className="sm-table" data-testid="sm-table">
              <caption>{fill(strings.tableCaption, lang)}</caption>
              <thead>
                <tr>
                  <th scope="col">{fill(strings.colToken, lang)}</th>
                  <th scope="col">{fill(strings.colLogit, lang)}</th>
                  <th scope="col">{fill(strings.colProb, lang)}</th>
                  <th scope="col">{fill(strings.colCumulative, lang)}</th>
                  <th scope="col">{fill(strings.colFinal, lang)}</th>
                </tr>
              </thead>
              <tbody>
                {context.candidates.map((candidate, i) => (
                  <tr key={i} className={result.kept[i] ? undefined : 'sm-removed'}>
                    <th scope="row">
                      {candidate.junk ? `${fill(strings.junkMark, lang)} ` : ''}
                      {candidate.token[lang]}
                    </th>
                    <td>{formatNumber(candidate.logit, 3)}</td>
                    <td>{formatNumber(result.probs[i], 3)}</td>
                    <td>{Number.isNaN(result.cumulative[i]) ? '—' : formatNumber(result.cumulative[i], 3)}</td>
                    <td>{result.kept[i] ? formatNumber(result.final[i], 3) : '✕'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {temperatureSlider}
              <Slider
                id="top-k"
                label={fill(strings.topK, lang)}
                value={Math.min(params.topK, n)}
                min={1}
                max={n}
                step={1}
                format={(v) => (v >= n ? fill(strings.off, lang) : String(Math.round(v)))}
                onChange={(topK) => edit({ topK: Math.round(topK) })}
              />
              <Slider
                id="top-p"
                label={fill(strings.topP, lang)}
                value={params.topP}
                min={TOP_P_RANGE.min}
                max={TOP_P_RANGE.max}
                step={TOP_P_RANGE.step}
                format={(v) => (v >= 1 ? fill(strings.off, lang) : v.toFixed(2))}
                onChange={(topP) => edit({ topP })}
              />
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{fill(regimeText.hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`T`, value: temperatureText, testId: 'readout-temperature' },
                { label: String.raw`|S|`, value: `${result.survivors} / ${n}`, testId: 'readout-survivors' },
                { label: String.raw`\sum_{i\in S} p_i`, value: pct(result.keptMass), testId: 'readout-mass' },
                { label: String.raw`\max_i \tilde{p}_i`, value: `${pct(result.final[top])} ${tokenOf(top)}`, testId: 'readout-top' },
                { label: String.raw`H(\tilde{\mathbf{p}})\ [\mathrm{bit}]`, value: formatNumber(entropyBits(result.final), 3), testId: 'readout-entropy' },
                { label: String.raw`P(\mathrm{nonsense})`, value: pct(risk), testId: 'readout-risk' },
                { label: `\\text{${fill(strings.lastToken, lang)}}`, value: lastDraw, testId: 'readout-last' },
              ]}
            />

            <h4 className="lab-subtitle">{fill(strings.samplingTitle, lang)}</h4>
            <div className="sm-actions">
              <button type="button" className="lk-btn lk-btn-primary" onClick={() => sample(1)} data-testid="sm-sample">
                {fill(strings.sample, lang)}
              </button>
              <button type="button" className="lk-btn" onClick={() => sample(100)} data-testid="sm-sample-100">
                {fill(strings.sample100, lang)}
              </button>
              <button type="button" className="lk-btn" onClick={() => setDraws(noDraws(n))} disabled={draws.total === 0}>
                {fill(strings.resetDraws, lang)}
              </button>
            </div>
            <ul className="sm-draws" aria-live="polite" aria-label={fill(strings.lastToken, lang)} data-testid="sm-draws">
              {draws.recent.map((index, k) => (
                <li key={`${draws.total}-${k}`}>{tokenOf(index)}</li>
              ))}
            </ul>
            <p className="sm-summary">
              {draws.total === 0 ? fill(strings.noDraws, lang) : fill(strings.drawsSummary, lang, { n: draws.total })}{' '}
              {fill(strings.seedNote, lang, { seed: params.seed })}
            </p>

            <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
            <div className="lab-prompts">
              {scenario.prompts.map((prompt, index) => (
                <GuidedPrompt
                  key={`${scenario.id}-${index}`}
                  lang={lang}
                  text={prompt.text[lang]}
                  explanation={prompt.explanation[lang]}
                  applied={appliedPrompt === index}
                  onApply={() => tryPrompt(index)}
                />
              ))}
            </div>

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
