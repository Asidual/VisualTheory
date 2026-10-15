import { useId, useMemo } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import type { Lang } from '../../i18n';
import { useDigits } from './digits';
import Gallery, { DigitCanvas } from './Gallery';
import { COPIES_SHOWN, RANGES, type LabParams, type LabPrompt } from './scenarios';
import { fill, strings } from './strings';
import { augBadge, gallery } from './view';

interface Props {
  lang: Lang;
  params: LabParams;
  prompts: LabPrompt[];
  appliedPrompt: number | null;
  onEdit(changes: Partial<LabParams>): void;
  onTry(index: number): void;
}

const PER_CLASS = 10;

/** The augmentation view: one MNIST digit, twelve random copies, and the verdict of the rules on each of them. */
export default function AugPanel({ lang, params, prompts, appliedPrompt, onEdit, onTry }: Props) {
  const { state, retry } = useDigits();
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(320, 200, 640);
  const uid = useId();

  const shown = useMemo(
    () => (state.status === 'ready' ? gallery(state.digits.pictures, state.digits.pictureLabels, params) : null),
    [state, params],
  );
  const cls = Math.floor(params.picture / PER_CLASS);
  const k = params.picture % PER_CLASS;
  const original = state.status === 'ready' ? state.digits.pictures[Math.min(params.picture, state.digits.pictures.length - 1)] : null;

  const dash = '—';
  const label = (key: keyof typeof strings.augReadoutLabels) => strings.augReadoutLabels[key][lang];
  const bad = shown ? shown.tally.swap + shown.tally.lost : 0;
  const badge = shown ? augBadge(shown.tally) : null;
  const badgeKind = badge === 'all' ? 'converged' : badge === 'most' ? 'diverged' : 'slow';
  const slider = (key: 'rotation' | 'shift' | 'scale' | 'noise' | 'cutout', text: (v: number) => string, labelText: string) => (
    <Slider
      id={key}
      label={labelText}
      value={params[key]}
      min={RANGES[key].min}
      max={RANGES[key].max}
      step={RANGES[key].step}
      format={text}
      onChange={(v) => onEdit({ [key]: v })}
    />
  );
  const deg = (v: number) => fill(strings.degrees, lang, { v });
  const pix = (v: number) => fill(strings.pixelsUnit, lang, { v });
  const pct = (v: number) => fill(strings.percent, lang, { v });
  const num = (v: number) => String(v);

  const legendItems = [
    { swatchClass: 'aes-sw-same', label: fill(strings.augLegend.same, lang) },
    { swatchClass: 'aes-sw-swap', label: fill(strings.augLegend.swap, lang) },
    { swatchClass: 'aes-sw-lost', label: fill(strings.augLegend.lost, lang) },
  ];

  const toggle = (key: 'flip' | 'halfTurn', title: string) => (
    <div className="aes-toggle">
      <span className="aes-toggle-label" id={`${uid}-${key}`}>
        {title}
      </span>
      <div className="aes-toggle-buttons" role="group" aria-labelledby={`${uid}-${key}`}>
        <button type="button" className="lk-btn lk-btn-small" aria-pressed={params[key]} onClick={() => onEdit({ [key]: true })}>
          {fill(strings.on, lang)}
        </button>
        <button type="button" className="lk-btn lk-btn-small" aria-pressed={!params[key]} onClick={() => onEdit({ [key]: false })}>
          {fill(strings.off, lang)}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="aes-panel"
      data-view="aug"
      data-kept={shown ? shown.tally.same : 'loading'}
      data-swapped={shown ? shown.tally.swap : 'loading'}
      data-lost={shown ? shown.tally.lost : 'loading'}
    >
      <div className="aes-controls">
        {slider('rotation', deg, fill(strings.rotationLabel, lang))}
        {slider('shift', pix, fill(strings.shiftLabel, lang))}
        {slider('scale', pct, fill(strings.scaleLabel, lang))}
        {slider('noise', num, fill(strings.noiseLabel, lang))}
        {slider('cutout', pix, fill(strings.cutoutLabel, lang))}
        {toggle('flip', fill(strings.flipLabel, lang))}
        {toggle('halfTurn', fill(strings.halfTurnLabel, lang))}
      </div>
      <p className="aes-note">{fill(strings.flipNote, lang)}</p>

      <div className="lab-grid">
        <div className="lab-chart-col">
          <h4 className="lab-subtitle">{fill(strings.augTitle, lang)}</h4>
          <div className="aes-picker">
            <div className="aes-original">
              {original ? (
                <DigitCanvas image={original} size={84} label={fill(strings.originalAria, lang, { c: cls })} testId="lab-original" />
              ) : (
                <div className="aes-canvas aes-placeholder" style={{ width: 84, height: 84 }} aria-hidden="true" />
              )}
              <span className="aes-caption">{fill(strings.originalCaption, lang, { c: cls })}</span>
            </div>
            <div className="aes-picker-controls">
              <span className="aes-toggle-label" id={`${uid}-digit`}>
                {fill(strings.pickerLabel, lang)}
              </span>
              <div className="aes-keys" role="group" aria-labelledby={`${uid}-digit`}>
                {Array.from({ length: 10 }, (_, c) => (
                  <button
                    key={c}
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={c === cls}
                    aria-label={fill(strings.pickClass, lang, { c })}
                    data-class={c}
                    onClick={() => onEdit({ picture: c * PER_CLASS + (c === cls ? k : 0) })}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="aes-actions">
                <button
                  type="button"
                  className="lk-btn lk-btn-small"
                  data-testid="next-example"
                  onClick={() => onEdit({ picture: cls * PER_CLASS + ((k + 1) % PER_CLASS) })}
                >
                  {fill(strings.nextExample, lang, { k: k + 1, n: PER_CLASS })}
                </button>
                <button
                  type="button"
                  className="lk-btn lk-btn-small"
                  data-testid="draw-again"
                  onClick={() => onEdit({ seed: params.seed + 1 })}
                >
                  {fill(strings.drawAgain, lang, { seed: params.seed + 1 })}
                </button>
              </div>
            </div>
          </div>
          <div ref={ref} className="aes-gallery-box">
            {shown ? (
              <Gallery lang={lang} width={width} data={shown} />
            ) : state.status === 'error' ? (
              <p className="aes-error" role="alert">
                {fill(strings.digitsError, lang)}{' '}
                <button type="button" className="lk-btn lk-btn-small" onClick={retry}>
                  {fill(strings.retry, lang)}
                </button>
              </p>
            ) : (
              <p className="lab-loading" role="status">
                {fill(strings.loadingDigits, lang)}
              </p>
            )}
          </div>
          <p className="aes-note">{fill(strings.rulesNote, lang)}</p>
        </div>

        <div className="lab-side-col">
          <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeKind}`} role="status">
            {badge ? (
              <>
                <strong>{fill(strings.augBadge[badge].label, lang)}</strong>
                <span>{fill(strings.augBadge[badge].hint, lang, { bad })}</span>
              </>
            ) : (
              <strong>{state.status === 'error' ? fill(strings.digitsError, lang) : fill(strings.loadingDigits, lang)}</strong>
            )}
          </div>

          <h4 className="lab-subtitle">{fill(strings.augReadoutTitle, lang)}</h4>
          <Readout
            items={[
              { label: label('rotation'), value: deg(params.rotation), testId: 'readout-rotation' },
              { label: label('shift'), value: pix(params.shift), testId: 'readout-shift' },
              { label: label('scale'), value: pct(params.scale), testId: 'readout-scale' },
              { label: label('noise'), value: String(params.noise), testId: 'readout-noise' },
              { label: label('cutout'), value: pix(params.cutout), testId: 'readout-cutout' },
              { label: label('kept'), value: shown ? `${shown.tally.same} / ${COPIES_SHOWN}` : dash, testId: 'readout-kept' },
              { label: label('swapped'), value: shown ? String(shown.tally.swap) : dash, testId: 'readout-swapped' },
              { label: label('lost'), value: shown ? String(shown.tally.lost) : dash, testId: 'readout-lost' },
            ]}
          />
          <p className="aes-note">{fill(strings.augReadoutNote, lang)}</p>

          <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
          <div className="lab-prompts">
            {prompts.map((prompt, index) => (
              <GuidedPrompt
                key={index}
                lang={lang}
                text={prompt.text[lang]}
                explanation={prompt.explanation[lang]}
                applied={appliedPrompt === index}
                onApply={() => onTry(index)}
              />
            ))}
          </div>

          <Legend lang={lang} items={legendItems} howToRead={fill(strings.augHowToRead, lang)} />
          <p className="aes-note">{fill(strings.augCredit, lang)}</p>
        </div>
      </div>
    </div>
  );
}
