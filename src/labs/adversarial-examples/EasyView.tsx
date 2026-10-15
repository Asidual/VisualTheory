import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { ImageRow, Probabilities } from './AttackPanels';
import SamplePicker from './SamplePicker';
import { BADGE, dash, type ViewProps } from './shared';
import { EPS_MAX, EPS_STEP } from './params';
import { fill, percent, strings, tex } from './strings';
import { outcomeOf, useFgsm, type Outcome } from './useAttacks';

/** Easy scenario: one step along the sign of the gradient (FGSM), or random signs of the same size. */
export default function EasyView({ lang, data, params, edit, prompts, loadState, failed }: ViewProps) {
  const attacked = useFgsm(data, params);
  const outcome: Outcome | null = attacked ? outcomeOf(attacked.clean, attacked.adv, attacked.label) : null;

  const status = (() => {
    if (failed && !attacked) return { title: fill(strings.statusError, lang), hint: fill(strings.statusErrorHint, lang) };
    if (!attacked || !outcome) return { title: fill(strings.statusWaiting, lang), hint: fill(strings.statusWaitingHint, lang) };
    const vars = { pred: attacked.adv.prediction, p: percent(attacked.adv.confidence), label: attacked.label, before: attacked.clean.prediction };
    if (outcome === 'robust') return { title: fill(strings.statusRobust, lang), hint: fill(strings.statusRobustHint, lang, vars) };
    if (outcome === 'fooled') return { title: fill(strings.statusFooled, lang), hint: fill(strings.statusFooledHint, lang, vars) };
    return { title: fill(strings.statusWrong, lang), hint: fill(strings.statusWrongHint, lang, vars) };
  })();

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.imagesTitle, lang)}</h4>
        <ImageRow lang={lang} x={attacked?.x ?? null} delta={attacked?.delta ?? null} xAdv={attacked?.xAdv ?? null} />
        <h4 className="lab-subtitle">{fill(strings.probTitle, lang)}</h4>
        <Probabilities lang={lang} before={attacked?.clean.probabilities ?? null} after={attacked?.adv.probabilities ?? null} prediction={attacked?.adv.prediction ?? null} />
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider id="eps" label={fill(strings.epsSlider, lang)} value={params.eps} min={0} max={EPS_MAX} step={EPS_STEP} format={(v) => v.toFixed(2)} onChange={(eps) => edit({ eps })} />
          <label className="adv-check">
            <input type="checkbox" checked={params.noise} onChange={(event) => edit({ noise: event.currentTarget.checked })} />
            <span>{fill(strings.noiseCheck, lang)}</span>
          </label>
          <SamplePicker lang={lang} samples={data?.samples ?? []} value={params.sample} onPick={(sample) => edit({ sample })} />
        </div>
        {loadState}

        <div data-testid="lab-status" className={`lk-badge ${outcome ? BADGE[outcome] : failed ? 'lk-badge-diverged' : 'lk-badge-slow'}`} role="status">
          <strong>{status.title}</strong>
          <span>{status.hint}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: tex.linf, value: attacked ? formatNumber(attacked.norms.linf, 3) : dash, testId: 'readout-linf' },
            { label: tex.l2, value: attacked ? formatNumber(attacked.norms.l2, 3) : dash, testId: 'readout-l2' },
            { label: tex.pred, value: attacked ? String(attacked.adv.prediction) : dash, testId: 'readout-pred' },
            { label: tex.predProb, value: attacked ? percent(attacked.adv.confidence) : dash, testId: 'readout-conf' },
            { label: tex.trueProb, value: attacked ? percent(attacked.adv.probabilities[attacked.label]) : dash, testId: 'readout-true' },
            { label: tex.loss, value: attacked ? formatNumber(attacked.adv.loss, 3) : dash, testId: 'readout-loss' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'adv-sw-gray', label: fill(strings.legendGray, lang) },
            { swatchClass: 'adv-sw-div', label: fill(strings.legendDelta, lang) },
            { swatchClass: 'lk-swatch-bar lk-bar-default', label: fill(strings.legendBar, lang) },
            { swatchClass: 'adv-sw-ref', label: fill(strings.legendRef, lang) },
          ]}
          howToRead={fill(strings.howToReadEasy, lang)}
        />
      </div>
    </div>
  );
}
