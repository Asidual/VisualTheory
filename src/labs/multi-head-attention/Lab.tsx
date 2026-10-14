import { useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import { GRID_GAP, SingleMap, SmallMap, gridCellWidth, gridColumns } from './AttentionMaps';
import { PATTERN_NAMES, SENTENCES, getSentence, headPatterns, sentenceText, tokenLabels } from './data';
import { argmax, favorites, formatInt, formatWeight } from './model';
import { getScenario, scenarios } from './scenarios';
import ShapesPanel from './ShapesPanel';
import { fill, strings } from './strings';
import { css } from './styles';
import { useMeasuredWidth } from './useMeasuredWidth';
import { D_CHOICES, compute, hChoices, type HeadView, type MhaParams, type View } from './view';

const LAB_ID = 'multi-head-attention';
// Split over lines (gathered) so that it fits a 360 px screen without a horizontal scroll.
const FORMULA = String.raw`\begin{gathered}\mathrm{MultiHead}(\mathbf{X})\\ =\mathrm{Concat}(\mathrm{head}_1,\dots,\mathrm{head}_h)\\ \cdot\,\mathbf{W}_O\\ \mathrm{head}_m=\mathrm{softmax}\!\left(\frac{\mathbf{Q}_m\mathbf{K}_m^{\top}}{\sqrt{d_k}}\right)\mathbf{V}_m\end{gathered}`;
const formulaHtml = () => renderTex(FORMULA, { throwOnError: false });

/** Names of the patterns held by head t, joined with " + ". */
function headNames(h: number, t: number, lang: Lang): string {
  const patterns = headPatterns(h)[t];
  return patterns.length === 4 ? fill(strings.oneHeadAll, lang) : patterns.map((p) => PATTERN_NAMES[p][lang]).join(' + ');
}

function quoted(label: string, lang: Lang): string {
  return lang === 'it' ? `«${label}»` : `“${label}”`;
}

interface MapsProps {
  view: View;
  lang: Lang;
  labels: string[];
  interactive: boolean;
  onSelect?(row: number): void;
  ariaKey: 'preview' | 'full';
}

/** The attention maps: one head with numbers, or all heads as small multiples. Drawn at the measured container width. */
function AttentionMaps({ view, lang, labels, interactive, onSelect, ariaKey }: MapsProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>(296);
  const { toy, params } = view;
  if (!toy) return null;
  const selectedLabel = labels[params.query];
  const aria = (t: number) => {
    const row = toy.weights[t][params.query];
    const top = argmax(row);
    return fill(strings.mapAria, lang, {
      head: t + 1,
      name: headNames(toy.h, t, lang),
      n: labels.length,
      token: selectedLabel,
      max: row[top].toFixed(2),
      top: labels[top],
    });
  };
  const single = params.head !== 'all' ? params.head : null;
  const heads = single === null ? toy.weights.map((_, t) => t) : [single];
  const cols = single === null ? gridColumns(toy.h, width) : 1;
  const cellWidth = single === null ? gridCellWidth(toy.h, width) : width;
  return (
    <div ref={ref} className="mha-maps" data-testid="lab-chart" data-view={ariaKey}>
      <div className="mha-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: GRID_GAP }}>
        {heads.map((t) => (
          <figure className="mha-figure" key={t}>
            <figcaption className="mha-caption">{fill(strings.headName, lang, { head: t + 1, name: headNames(toy.h, t, lang) })}</figcaption>
            {single === null ? (
              <SmallMap
                weights={toy.weights[t]}
                selected={params.query}
                onSelect={interactive ? onSelect : undefined}
                width={cellWidth}
                ariaLabel={aria(t)}
                testId={`mha-map-${t}`}
              />
            ) : (
              <SingleMap
                weights={toy.weights[t]}
                labels={labels}
                selected={params.query}
                onSelect={interactive ? onSelect : undefined}
                width={cellWidth}
                ariaLabel={aria(t)}
                testId={`mha-map-${t}`}
              />
            )}
          </figure>
        ))}
      </div>
    </div>
  );
}

function indexOf(choices: readonly number[], value: number): number {
  return Math.max(0, choices.indexOf(value));
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the 4-head toy model on the first sentence.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'medium');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<MhaParams>(
    full ? firstScenario.params : { sentence: 0, h: 4, dModel: 8, head: 'all', query: 2 },
  );
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const view = useMemo(() => compute(params), [params]);
  const { toy } = view;
  const sentence = getSentence(view.params.sentence);
  const labels = tokenLabels(sentence, lang);
  const selectedLabel = labels[view.params.query];

  const edit = (changes: Partial<MhaParams>) => {
    setAppliedPrompt(null);
    setParams(compute({ ...view.params, ...changes }).params);
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams(compute({ ...scenario.params, ...scenario.prompts[index].apply }).params);
  };

  const querySlider = (
    <Slider
      id="query"
      label={fill(strings.query, lang)}
      value={view.params.query}
      min={0}
      max={labels.length - 1}
      step={1}
      format={(v) => labels[Math.round(v)] ?? ''}
      onChange={(query) => edit({ query: Math.round(query) })}
    />
  );

  if (!full) {
    const previewView = compute({ ...view.params, h: 4, dModel: 8, head: 'all' });
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <div role="group" aria-label={fill(strings.previewAria, lang, { token: selectedLabel })}>
          <AttentionMaps view={previewView} lang={lang} labels={labels} interactive={false} ariaKey="preview" />
        </div>
        {querySlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const { params: p, summary } = view;
  const choicesH = hChoices(p.dModel);
  const regimeText = strings.regime[view.regime];
  const badgeClass = view.regime === 'single' ? 'slow' : 'converged';
  const rowOf = (t: number) => (toy ? toy.weights[t][p.query] : []);
  const maxText = toy
    ? (p.head === 'all' ? toy.weights.map((_, t) => Math.max(...rowOf(t)).toFixed(2)) : [Math.max(...rowOf(p.head)).toFixed(2)]).join(' · ')
    : '–';

  const headButtons: { value: HeadView; label: string }[] = [
    { value: 'all', label: fill(strings.viewAll, lang) },
    ...Array.from({ length: p.h }, (_, t) => ({ value: t as HeadView, label: `H${t + 1}` })),
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={view.regime} className="lab lab-full">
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
            {toy ? (
              <>
                <h4 className="lab-subtitle">{fill(strings.tokensTitle, lang)}</h4>
                <ul className="mha-tokens" aria-label={fill(strings.query, lang)}>
                  {labels.map((label, i) => (
                    <li key={i}>
                      <button type="button" className="mha-token" aria-pressed={i === p.query} onClick={() => edit({ query: i })}>
                        <span className="mha-token-index" aria-hidden="true">
                          {i + 1}
                        </span>
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>

                <h4 className="lab-subtitle">{fill(strings.mapsTitle, lang)}</h4>
                <AttentionMaps view={view} lang={lang} labels={labels} interactive onSelect={(query) => edit({ query })} ariaKey="full" />
                <p className="mha-note">{fill(p.head === 'all' ? strings.axesCaptionMultiples : strings.axesCaption, lang)}</p>
                <p className="mha-note">{fill(strings.toyNote, lang, { n: labels.length })}</p>

                <h4 className="lab-subtitle">{fill(strings.bringsTitle, lang)}</h4>
                <p className="mha-note">{fill(strings.bringsLead, lang, { token: selectedLabel })}</p>
                <ul className="mha-brings" data-testid="mha-brings">
                  {toy.weights.map((_, t) => {
                    const row = rowOf(t);
                    const picks = favorites(row, 0.2).slice(0, 3);
                    return (
                      <li key={t}>
                        <span className="mha-brings-head">{fill(strings.headName, lang, { head: t + 1, name: headNames(toy.h, t, lang) })}</span>
                        <span className="mha-brings-reads" data-testid={`mha-brings-${t}`}>
                          {picks.length > 0
                            ? picks.map((j) => `${quoted(labels[j], lang)} ${formatWeight(row[j])}`).join(', ')
                            : fill(strings.bringsSpread, lang, { max: Math.max(...row).toFixed(2) })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="mha-note" data-testid="mha-maps-unavailable">
                {fill(strings.mapsUnavailable, lang)}
              </p>
            )}

            <h4 className="lab-subtitle">{fill(strings.shapesTitle, lang)}</h4>
            <ShapesPanel lang={lang} summary={summary} toy={toy !== null} />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <div className="mha-field" role="group" aria-labelledby="mha-sentence-label">
                <p className="mha-field-label" id="mha-sentence-label">
                  {fill(strings.sentence, lang)}
                </p>
                <ul className="mha-sentences">
                  {SENTENCES.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="mha-sentence"
                        aria-pressed={s.id === p.sentence}
                        onClick={() => edit({ sentence: s.id })}
                        data-testid={`mha-sentence-${s.id}`}
                      >
                        {sentenceText(s, lang)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              {toy && querySlider}
              <Slider
                id="heads"
                label={fill(strings.heads, lang)}
                value={indexOf(choicesH, p.h)}
                min={0}
                max={choicesH.length - 1}
                step={1}
                format={(v) => String(choicesH[Math.round(v)])}
                onChange={(index) => edit({ h: choicesH[Math.round(index)] })}
              />
              <Slider
                id="dmodel"
                label={fill(strings.modelDim, lang)}
                value={indexOf(D_CHOICES, p.dModel)}
                min={0}
                max={D_CHOICES.length - 1}
                step={1}
                format={(v) => String(D_CHOICES[Math.round(v)])}
                onChange={(index) => edit({ dModel: D_CHOICES[Math.round(index)] })}
              />
              {toy && p.h > 1 && (
                <div className="mha-field" role="group" aria-labelledby="mha-head-label">
                  <p className="mha-field-label" id="mha-head-label">
                    {fill(strings.headView, lang)}
                  </p>
                  <div className="mha-seg">
                    {headButtons.map((b) => (
                      <button
                        key={String(b.value)}
                        type="button"
                        className="lk-btn lk-btn-small"
                        aria-pressed={p.head === b.value}
                        onClick={() => edit({ head: b.value })}
                        data-testid={`mha-head-${b.value}`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{fill(regimeText.hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`\max_j\,\alpha_{ij}`, value: maxText, testId: 'readout-max' },
                { label: String.raw`d_k`, value: String(summary.dK), testId: 'readout-dk' },
                { label: String.raw`N_{\text{par}}`, value: formatInt(summary.params.total), testId: 'readout-params' },
                { label: String.raw`h\,n^2`, value: formatInt(summary.weightsStored), testId: 'readout-stored' },
                { label: String.raw`h\,n^2 d_k`, value: formatInt(summary.scoreMacs), testId: 'readout-macs' },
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

            <Legend
              lang={lang}
              items={[
                { swatchClass: 'mha-swatch-low', label: fill(strings.legendLow, lang) },
                { swatchClass: 'mha-swatch-high', label: fill(strings.legendHigh, lang) },
                { swatchClass: 'mha-swatch-row', label: fill(strings.legendRow, lang) },
                { swatchClass: 'mha-swatch-split', label: fill(strings.legendSplit, lang) },
              ]}
              howToRead={fill(strings.howToRead, lang)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
