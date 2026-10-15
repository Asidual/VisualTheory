import { useState, type ReactNode } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import type { Lang } from '../../i18n';
import { useMnistData } from '../mnist-live/data';
import type { LabProps, ScenarioId } from '../types';
import { ImageRow } from './AttackPanels';
import EasyView from './EasyView';
import LinearView from './LinearView';
import MediumView from './MediumView';
import TrainView from './TrainView';
import { EPS_MAX, EPS_STEP, type AdvParams, type Toy } from './params';
import { getScenario, previewParams, scenarios } from './scenarios';
import { dash } from './shared';
import { fill, percent, strings } from './strings';
import { css } from './styles';
import { useFgsm } from './useAttacks';

const LAB_ID = 'adversarial-examples';

function LoadState({ lang, status, retry }: { lang: Lang; status: 'loading' | 'error'; retry(): void }) {
  if (status === 'loading') {
    return (
      <div className="adv-state" role="status">
        <p>{fill(strings.loading, lang)}</p>
      </div>
    );
  }
  return (
    <div className="adv-state adv-state-error" role="alert">
      <p>{fill(strings.loadError, lang)}</p>
      {/* In the preview too: it is a separate copy of the loader and would not otherwise recover from the error. */}
      <button type="button" className="lk-btn lk-btn-small" onClick={retry}>
        {fill(strings.retry, lang)}
      </button>
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');
  const { state, retry } = useMnistData();
  const data = state.status === 'ready' ? state.data : null;

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<AdvParams>(full ? firstScenario.params : previewParams);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  /** Increases at every guided prompt: restarts the live training of the hard scenario even when nothing else changed. */
  const [runKey, setRunKey] = useState(0);
  const scenario = getScenario(scenarioId);

  const edit = (changes: Partial<AdvParams>) => {
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, ...changes }));
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
    setRunKey((k) => k + 1);
  };

  const loadState = state.status !== 'ready' ? <LoadState lang={lang} status={state.status} retry={retry} /> : null;
  const failed = state.status === 'error';

  // ---- Preview: the FGSM step on the clean 9, with one slider ------------------------------------
  const preview = useFgsm(full ? null : data, params);
  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview lab-adv">
        <style>{css}</style>
        {loadState}
        <ImageRow lang={lang} x={preview?.x ?? null} delta={preview?.delta ?? null} xAdv={preview?.xAdv ?? null} />
        <Slider id="eps" label={fill(strings.epsSlider, lang)} value={params.eps} min={0} max={EPS_MAX} step={EPS_STEP} format={(v) => v.toFixed(2)} onChange={(eps) => edit({ eps })} />
        <p className="adv-caption" data-testid="lab-caption" role="status" data-prediction={preview ? preview.adv.prediction : undefined}>
          {preview
            ? fill(strings.previewCaption, lang, {
                eps: params.eps.toFixed(2),
                pred: preview.adv.prediction,
                p: percent(preview.adv.confidence),
                before: preview.clean.prediction,
                pBefore: percent(preview.clean.confidence),
              })
            : state.status === 'error'
              ? dash
              : fill(strings.waiting, lang)}
        </p>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const prompts: ReactNode = scenario.prompts.map((prompt, index) => (
    <GuidedPrompt
      key={`${scenario.id}-${prompt.key}`}
      lang={lang}
      text={prompt.text[lang]}
      explanation={prompt.explanation[lang]}
      applied={appliedPrompt === index}
      onApply={() => tryPrompt(index)}
    />
  ));
  const common = { lang, params, edit, prompts };
  const dataProps = { data, loadState, failed };

  const toyButton = (toy: Toy, label: string) => (
    <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.toy === toy} data-toy={toy} onClick={() => edit({ toy })}>
      {label}
    </button>
  );

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-scenario={scenarioId} data-toy={scenarioId === 'hard' ? params.toy : undefined} className="lab lab-full lab-adv">
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {scenarioId === 'easy' && <EasyView {...common} {...dataProps} />}
        {scenarioId === 'medium' && <MediumView {...common} {...dataProps} />}
        {scenarioId === 'hard' && (
          <>
            <div className="adv-group">
              <p className="adv-subhead">{fill(strings.toyTitle, lang)}</p>
              <div className="adv-buttons" role="group" aria-label={fill(strings.toyTitle, lang)}>
                {toyButton('linear', fill(strings.toyLinear, lang))}
                {toyButton('train', fill(strings.toyTrain, lang))}
              </div>
            </div>
            {params.toy === 'linear' ? <LinearView {...common} runKey={runKey} autoStart={appliedPrompt !== null} /> : <TrainView {...common} runKey={runKey} autoStart={appliedPrompt !== null} />}
          </>
        )}
      </div>
    </div>
  );
}
