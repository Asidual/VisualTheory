import { useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import { DIM_CHOICES, datasets, type Dataset } from './data';
import Heatmap from './Heatmap';
import {
  argmax,
  attention,
  attentionRow,
  classifyRegime,
  entropy,
  softmaxJacobianNorm,
  stdev,
  truncate,
} from './model';
import PlaneVectors from './PlaneVectors';
import ScoreTable from './ScoreTable';
import { getScenario, scenarios, type SaParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'self-attention';
const SUBSCRIPTS = ['₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
const FORMULA = String.raw`\mathrm{softmax}\!\left(\frac{\mathbf{Q}\mathbf{K}^{\top}}{\sqrt{d}}\right)\mathbf{V}`;
const formulaHtml = () => renderTex(FORMULA, { throwOnError: false });

/** Token labels for the current language; repeated words get a subscript (il₁, il₂) so they can be told apart. */
function tokenLabels(data: Dataset, lang: Lang): string[] {
  const words = data.tokens.map((t) => t[lang]);
  return words.map((word, i) => {
    const same = words.filter((w) => w === word).length;
    if (same === 1) return word;
    return word + SUBSCRIPTS[words.slice(0, i + 1).filter((w) => w === word).length - 1];
  });
}

/** Everything the lab shows is derived from (dataset, d, scaled, query): one memoised bundle. */
function compute(params: SaParams) {
  const data = datasets[params.dataset];
  const d = Math.min(params.d, data.maxDim);
  const Q = truncate(data.Q, d);
  const K = truncate(data.K, d);
  const V = truncate(data.V, d);
  const { weights } = attention(Q, K, V, { scaled: params.scaled });
  const row = attentionRow(Q, K, V, params.query, { scaled: params.scaled });
  const allScores = Q.flatMap((_, i) => attentionRow(Q, K, V, i, { scaled: params.scaled }).scores);
  return { data, d, Q, K, V, weights, row, scoreStd: stdev(allScores), regime: classifyRegime(row.weights) };
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the hand-made d = 2 sentence.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<SaParams>(firstScenario.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const view = useMemo(() => compute(params), [params]);
  const { data, d, row } = view;
  const labels = tokenLabels(data, lang);
  const topKey = argmax(row.weights);
  const selectedLabel = labels[params.query];

  const edit = (changes: Partial<SaParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const heatmapAria = fill(strings.heatmapAria, lang, {
    n: labels.length,
    token: selectedLabel,
    max: formatNumber(row.weights[topKey], 2),
    top: labels[topKey],
  });
  const heatmap = (
    <Heatmap
      weights={view.weights}
      labels={labels}
      selected={params.query}
      onSelect={full ? (query) => edit({ query }) : undefined}
      keysCaption={fill(strings.axisKeys, lang)}
      queriesCaption={fill(strings.axisQueries, lang)}
      ariaLabel={heatmapAria}
      testId="lab-chart"
    />
  );
  const querySlider = (
    <Slider
      id="query"
      label={fill(strings.query, lang)}
      value={params.query}
      min={0}
      max={labels.length - 1}
      step={1}
      format={(v) => labels[Math.round(v)] ?? ''}
      onChange={(query) => edit({ query: Math.round(query) })}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        {heatmap}
        {querySlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const dimIndex = Math.max(0, DIM_CHOICES.findIndex((choice) => choice >= d));
  const regimeText = strings.regime[view.regime];
  const badgeClass = view.regime === 'selective' ? 'converged' : view.regime === 'saturated' ? 'diverged' : 'slow';
  const jacobian = softmaxJacobianNorm(row.weights);
  const legendItems = [
    ...(d === 2
      ? [
          { swatchClass: 'sa-swatch-q', label: fill(strings.legendQuery, lang) },
          { swatchClass: 'sa-swatch-k', label: fill(strings.legendKey, lang) },
        ]
      : []),
    { swatchClass: 'sa-swatch-row', label: fill(strings.legendRow, lang) },
    { swatchClass: 'sa-swatch-low', label: fill(strings.legendLow, lang) },
    { swatchClass: 'sa-swatch-high', label: fill(strings.legendHigh, lang) },
  ];
  const q = view.Q[params.query];
  const shortVec = (v: readonly number[]) => (v.length > 3 ? `${formatVec(v.slice(0, 3))}…` : formatVec(v));

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-regime={view.regime}
      className="lab lab-full"
    >
      <style>{css}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: formulaHtml() }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.tokensTitle, lang)}</h4>
            <ul className="sa-tokens" aria-label={fill(strings.query, lang)}>
              {labels.map((label, i) => (
                <li key={i}>
                  <button type="button" className="sa-token" aria-pressed={i === params.query} onClick={() => edit({ query: i })}>
                    {label}
                  </button>
                </li>
              ))}
            </ul>

            <h4 className="lab-subtitle">{fill(strings.heatmapTitle, lang)}</h4>
            {heatmap}

            <h4 className="lab-subtitle">{fill(strings.tableTitle, lang)}</h4>
            <ScoreTable
              caption={fill(strings.tableCaption, lang, { token: selectedLabel })}
              headers={{
                key: fill(strings.tableKey, lang),
                raw: fill(strings.tableRaw, lang),
                score: params.scaled ? fill(strings.tableScoreScaled, lang, { d }) : fill(strings.tableScoreRaw, lang),
                weight: fill(strings.tableWeight, lang),
              }}
              tokens={labels}
              raw={row.raw}
              scores={row.scores}
              weights={row.weights}
              top={topKey}
            />

            {d === 2 && (
              <>
                <h4 className="lab-subtitle">{fill(strings.planeTitle, lang)}</h4>
                <PlaneVectors
                  K={view.K}
                  q={q}
                  labels={labels}
                  queryLabel={`q(${selectedLabel})`}
                  ariaLabel={fill(strings.planeAria, lang, { token: selectedLabel })}
                  testId="lab-plane"
                />
              </>
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {querySlider}
              <button
                type="button"
                className="lk-btn sa-toggle"
                aria-pressed={params.scaled}
                onClick={() => edit({ scaled: !params.scaled })}
                data-testid="sa-scaling-toggle"
              >
                {fill(params.scaled ? strings.scalingOn : strings.scalingOff, lang)}
              </button>
              {data.maxDim > 2 ? (
                <Slider
                  id="dim"
                  label={fill(strings.dimension, lang)}
                  value={dimIndex}
                  min={0}
                  max={DIM_CHOICES.length - 1}
                  step={1}
                  format={(v) => String(DIM_CHOICES[Math.round(v)])}
                  onChange={(index) => edit({ d: DIM_CHOICES[Math.round(index)] })}
                />
              ) : (
                <p className="lab-hint">{fill(strings.dimsNote, lang, { d })}</p>
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{fill(regimeText.hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`\mathbf{q}_i`, value: shortVec(q), testId: 'readout-q' },
                { label: String.raw`\max_j\,\alpha_{ij}`, value: formatNumber(Math.max(...row.weights), 3), testId: 'readout-max' },
                { label: String.raw`H(\boldsymbol{\alpha}_i)\ [\mathrm{bit}]`, value: formatNumber(entropy(row.weights), 3), testId: 'readout-entropy' },
                { label: String.raw`\mathrm{std}(\mathbf{S})`, value: formatNumber(view.scoreStd, 3), testId: 'readout-std' },
                {
                  label: String.raw`\lVert \mathbf{J}_{\mathrm{softmax}} \rVert_F`,
                  value: formatNumber(jacobian, 3),
                  testId: 'readout-jacobian',
                },
                { label: String.raw`\mathbf{o}_i`, value: shortVec(row.output), testId: 'readout-output' },
              ]}
            />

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
