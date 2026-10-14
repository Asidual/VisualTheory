import { useEffect, useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import { Chip, tintOf } from './Chips';
import PreviewDiagram from './PreviewDiagram';
import VocabChart from './VocabChart';
import {
  MAX_CHARS,
  MAX_MERGES,
  MAX_TYPES,
  clampMerges,
  curve as buildCurve,
  nextPairPositions,
  parseCorpus,
  tokenizePhrase,
  train,
  type Training,
} from './model';
import {
  PRESET_CORPORA,
  getScenario,
  previewParams,
  scenarios,
  type BpeParams,
} from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'tokenization-bpe';
const MAX_ROWS = 24;
const BASE_SHOWN = 40;
const MERGES_SHOWN = 12;
const PHRASE_MAX = 200;

type Speed = 1 | 2 | 4;

const perWord = (value: number) => value.toFixed(2);

/** The preview trains once, on the classic corpus. */
const previewTraining = train(parseCorpus(previewParams.corpus));

function Preview({ lang }: { lang: Lang }) {
  const [k, setK] = useState(clampMerges(previewParams.merges, previewTraining));
  const tokens = previewTraining.tokensAt[k];
  const words = previewTraining.states[k]
    .map((symbols, i) => `${previewTraining.corpus.types[i].text}: ${symbols.join(' ')}`)
    .join('; ');
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <style>{css}</style>
      <PreviewDiagram
        training={previewTraining}
        k={k}
        testId="lab-chart"
        tokensLabel={`${tokens} ${fill(strings.tokensWord, lang)}`}
        ariaLabel={fill(strings.previewAria, lang, { k, words, n: tokens })}
      />
      <Slider
        id="merges"
        label={fill(strings.merges, lang)}
        value={k}
        min={0}
        max={previewTraining.merges.length}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => setK(clampMerges(v, previewTraining))}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

function CorpusView({ training, k }: { training: Training; k: number }) {
  const state = training.states[k];
  const next = training.steps[k]?.pair;
  const fresh = k > 0 ? training.steps[k - 1].merged : null;
  const types = training.corpus.types;
  return (
    <ul className="bpe-words" data-testid="bpe-corpus">
      {types.slice(0, MAX_ROWS).map((word, i) => {
        const marked = new Set<number>();
        if (next) for (const p of nextPairPositions(state[i], next)) marked.add(p).add(p + 1);
        return (
          <li key={word.text} className="bpe-word">
            <span className="bpe-word-label">{`${word.text} ×${word.count}`}</span>
            <ul className="bpe-chips" aria-label={word.text}>
              {state[i].map((symbol, j) => (
                <Chip key={j} text={symbol} tint={tintOf(symbol, training)} next={marked.has(j)} fresh={fresh !== null && symbol === fresh} />
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

function PairsTable({ training, k, lang }: { training: Training; k: number; lang: Lang }) {
  const step = training.steps[k];
  const rows = step ? step.top : training.finalTop;
  if (rows.length === 0) return <p className="bpe-note">{fill(strings.pairsNone, lang)}</p>;
  const best = rows[0].count;
  return (
    <table className="bpe-table" data-testid="bpe-pairs">
      <thead>
        <tr>
          <th scope="col">{fill(strings.colPair, lang)}</th>
          <th scope="col">{fill(strings.colCount, lang)}</th>
          <th scope="col">{fill(strings.colMerged, lang)}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const chosen = step !== undefined && i === 0;
          const tie = step !== undefined && !chosen && row.count === best;
          return (
            <tr key={`${row.pair[0]}|${row.pair[1]}`} className={chosen ? 'bpe-row-best' : tie ? 'bpe-row-tie' : undefined} data-chosen={chosen ? 'true' : undefined}>
              <td>
                <span className="bpe-sym">{row.pair[0]}</span> + <span className="bpe-sym">{row.pair[1]}</span>
              </td>
              <td>{row.count}</td>
              <td>{chosen ? `${fill(strings.pairChosen, lang)} → ${step.merged}` : tie ? fill(strings.pairTied, lang) : ''}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function VocabPanel({ training, k, lang }: { training: Training; k: number; lang: Lang }) {
  const shownBase = training.base.slice(0, BASE_SHOWN);
  const firstShown = Math.max(0, k - MERGES_SHOWN);
  const list = training.merges.slice(firstShown, k);
  return (
    <div className="bpe-vocab">
      <p className="bpe-note" data-testid="bpe-vocab-size">
        {fill(strings.vocabSizes, lang, { b: training.base.length, k, v: training.vocabAt[k] })}
      </p>
      <p className="bpe-field-label">{fill(strings.vocabBase, lang)}</p>
      <ul className="bpe-chips" aria-label={fill(strings.vocabBase, lang)}>
        {shownBase.map((symbol) => (
          <Chip key={symbol} text={symbol} tint={tintOf(symbol, training)} />
        ))}
        {training.base.length > shownBase.length && <li className="bpe-note">{`+${training.base.length - shownBase.length}`}</li>}
      </ul>
      <p className="bpe-field-label">{fill(strings.vocabMerges, lang)}</p>
      {k === 0 ? (
        <p className="bpe-note">{fill(strings.vocabNone, lang)}</p>
      ) : (
        <>
          {firstShown > 0 && <p className="bpe-note">{fill(strings.vocabHidden, lang, { n: firstShown })}</p>}
          <ol className="bpe-merge-list" start={firstShown + 1}>
            {list.map((pair, i) => (
              <li key={firstShown + i}>
                <span className="bpe-rank">{`${firstShown + i + 1}:`}</span> {`${pair[0]} + ${pair[1]} → ${pair[0] + pair[1]}`}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  if (mode !== 'full') return <Preview lang={lang} />;
  return <FullLab lang={lang} initialScenario={initialScenario} />;
}

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const firstScenario = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<BpeParams>(firstScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const parsed = useMemo(() => parseCorpus(params.corpus), [params.corpus]);
  const training = useMemo(() => train(parsed), [parsed]);
  const total = training.merges.length;
  const k = clampMerges(params.merges, training);
  const atEnd = k >= total;
  const phrase = useMemo(() => tokenizePhrase(params.phrase, training, k), [params.phrase, training, k]);
  const curve = useMemo(() => buildCurve(training, params.phrase), [training, params.phrase]);

  // Play: one merge every 0.9 s at speed 1 (never started by itself, so reduced motion needs no special case).
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setParams((p) => ({ ...p, merges: Math.min(p.merges + 1, total) }));
    }, 900 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, total]);
  useEffect(() => {
    if (playing && atEnd) setPlaying(false);
  }, [playing, atEnd]);

  const edit = (changes: Partial<BpeParams>) => {
    setParams({ ...params, ...changes, merges: changes.merges ?? k });
    setAppliedPrompt(null);
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setParams(getScenario(id).params);
    setPlaying(false);
    setAppliedPrompt(null);
  };

  const tryPrompt = (index: number) => {
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
    setAppliedPrompt(index);
    setPlaying(false);
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setParams({ ...params, merges: 0 });
    setPlaying(true);
  };

  const step = training.steps[k];
  let statusText: string;
  if (training.stopReason === 'empty') statusText = fill(strings.emptyCorpus, lang);
  else if (total === 0) statusText = fill(strings.noPairs, lang);
  else if (step) {
    statusText =
      fill(strings.next, lang, { n: k + 1, a: step.pair[0], b: step.pair[1], ab: step.merged, c: step.count }) +
      (step.tied > 1 ? fill(strings.nextTie, lang, { t: step.tied }) : '');
  } else {
    statusText = training.stopReason === 'limit' ? fill(strings.doneLimit, lang, { m: MAX_MERGES }) : fill(strings.doneNone, lang);
  }

  const words = Math.max(1, training.corpus.words);
  const corpusTokens = training.tokensAt[k];
  const chartAria = fill(strings.chartAria, lang, {
    v0: curve.vocab[0],
    v1: curve.vocab[curve.vocab.length - 1],
    c0: perWord(curve.corpus[0]),
    c1: perWord(curve.corpus[curve.corpus.length - 1]),
    k,
    v: curve.vocab[k],
    c: perWord(curve.corpus[k]),
    p: curve.phrase ? fill(strings.chartAriaPhrase, lang, { p: perWord(curve.phrase[k]) }) : '',
  });

  const legendItems = [
    { swatchClass: 'bpe-sw bpe-sw-token', label: fill(strings.legendToken, lang) },
    { swatchClass: 'bpe-sw bpe-sw-next', label: fill(strings.legendNext, lang) },
    { swatchClass: 'bpe-sw bpe-sw-new', label: fill(strings.legendNew, lang) },
    { swatchClass: 'bpe-sw bpe-sw-byte', label: fill(strings.legendByte, lang) },
    { swatchClass: 'bpe-sw bpe-sw-corpus', label: fill(strings.legendCorpus, lang) },
    { swatchClass: 'bpe-sw bpe-sw-phrase', label: fill(strings.legendPhrase, lang) },
  ];

  const presets = [
    { id: 'classic', label: strings.presetClassic },
    { id: 'verbs', label: strings.presetVerbs },
    { id: 'english', label: strings.presetEnglish },
  ] as const;

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.mergesTitle, lang)}</h4>
            <div className="lab-controls">
              {total >= 1 && (
                <Slider
                  id="merges"
                  label={fill(strings.merges, lang)}
                  value={k}
                  min={0}
                  max={total}
                  step={1}
                  format={(v) => String(Math.round(v))}
                  onChange={(v) => edit({ merges: Math.round(v) })}
                />
              )}
              <StepControls
                lang={lang}
                playing={playing}
                atEnd={atEnd}
                step={k}
                total={total}
                speed={speed}
                onPlayPause={togglePlay}
                onStep={() => {
                  setPlaying(false);
                  edit({ merges: Math.min(k + 1, total) });
                }}
                onReset={() => {
                  setPlaying(false);
                  edit({ merges: 0 });
                }}
                onSpeed={setSpeed}
              />
            </div>
            <p className="bpe-status" role="status" data-testid="lab-status">
              {statusText}
            </p>

            <h4 className="lab-subtitle">{fill(strings.corpusTitle, lang, { k })}</h4>
            <CorpusView training={training} k={k} />
            {training.corpus.types.length > MAX_ROWS && (
              <p className="bpe-note">{fill(strings.moreWords, lang, { n: training.corpus.types.length - MAX_ROWS })}</p>
            )}

            <h4 className="lab-subtitle">{k < total ? fill(strings.pairsTitle, lang, { n: k + 1 }) : fill(strings.pairsTitleEnd, lang)}</h4>
            <PairsTable training={training} k={k} lang={lang} />

            <h4 className="lab-subtitle">{fill(strings.vocabTitle, lang)}</h4>
            <VocabPanel training={training} k={k} lang={lang} />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <div className="bpe-field">
                <label className="bpe-field-label" htmlFor="bpe-corpus">
                  {fill(strings.corpusLabel, lang)}
                </label>
                <textarea
                  id="bpe-corpus"
                  className="bpe-textarea"
                  value={params.corpus}
                  spellCheck={false}
                  autoComplete="off"
                  aria-describedby="bpe-corpus-help"
                  onChange={(event) => edit({ corpus: event.currentTarget.value })}
                />
                <p id="bpe-corpus-help" className={parsed.truncated ? 'bpe-warn' : 'bpe-note'}>
                  {parsed.truncated
                    ? fill(strings.corpusCut, lang, { chars: MAX_CHARS, types: MAX_TYPES })
                    : fill(strings.corpusCap, lang, { chars: MAX_CHARS, types: MAX_TYPES })}{' '}
                  {fill(strings.corpusStats, lang, { words: parsed.words, types: parsed.types.length, chars: parsed.chars })}
                </p>
              </div>
              <div className="bpe-field">
                <p className="bpe-field-label" id="bpe-presets-label">
                  {fill(strings.presets, lang)}
                </p>
                <div className="lab-toolbar bpe-presets" role="group" aria-labelledby="bpe-presets-label">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="lk-btn lk-btn-small"
                      data-preset={preset.id}
                      aria-pressed={params.corpus === PRESET_CORPORA[preset.id]}
                      onClick={() => edit({ corpus: PRESET_CORPORA[preset.id], merges: 0 })}
                    >
                      {fill(preset.label, lang)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 'k', value: `${k} / ${total}`, testId: 'readout-step' },
                { label: String.raw`|\mathcal{V}|`, value: String(training.vocabAt[k]), testId: 'readout-vocab' },
                { label: fill(strings.readoutCorpus, lang), value: String(corpusTokens), testId: 'readout-corpus' },
                { label: fill(strings.readoutCorpusPerWord, lang), value: perWord(corpusTokens / words), testId: 'readout-corpus-per-word' },
                { label: fill(strings.readoutPhrase, lang), value: String(phrase.nTokens), testId: 'readout-phrase' },
                { label: fill(strings.readoutPhrasePerWord, lang), value: phrase.nWords === 0 ? '—' : perWord(phrase.perWord), testId: 'readout-phrase-per-word' },
              ]}
            />

            <h4 className="lab-subtitle">{fill(strings.phraseTitle, lang)}</h4>
            <div className="bpe-field">
              <label className="bpe-field-label" htmlFor="bpe-phrase">
                {fill(strings.phraseLabel, lang)}
              </label>
              <input
                id="bpe-phrase"
                className="bpe-input"
                type="text"
                value={params.phrase}
                maxLength={PHRASE_MAX}
                spellCheck={false}
                autoComplete="off"
                aria-describedby="bpe-phrase-help"
                onChange={(event) => edit({ phrase: event.currentTarget.value })}
              />
              <p id="bpe-phrase-help" className="bpe-note">
                {fill(strings.phraseHint, lang)}
              </p>
            </div>
            {phrase.nWords === 0 ? (
              <p className="bpe-note">{fill(strings.phraseEmpty, lang)}</p>
            ) : (
              <>
                <ul className="bpe-group-list" data-testid="bpe-phrase-tokens">
                  {phrase.groups.map((group, i) => (
                    <li key={i} className="bpe-group">
                      <ul className="bpe-chips">
                        {group.map((token, j) => (
                          <Chip key={j} text={token.text} tint={token.byte ? 3 : tintOf(token.text, training)} byte={token.byte} id={token.id} />
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
                <p className="bpe-note" data-testid="phrase-stats">
                  {fill(strings.phraseStats, lang, { t: phrase.nTokens, c: phrase.nChars, w: phrase.nWords })}
                </p>
                {phrase.nBytes > 0 && <p className="bpe-note">{fill(strings.phraseBytes, lang, { n: phrase.nBytes })}</p>}
              </>
            )}

            <h4 className="lab-subtitle">{fill(strings.chartTitle, lang)}</h4>
            {total >= 1 ? (
              <VocabChart curve={curve} k={k} xLabel={fill(strings.chartX, lang)} yLabel={fill(strings.chartY, lang)} ariaLabel={chartAria} testId="lab-chart" />
            ) : (
              <p className="bpe-note">{fill(strings.noPairs, lang)}</p>
            )}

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
