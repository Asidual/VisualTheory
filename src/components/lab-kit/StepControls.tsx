import { t, type Lang } from '../../i18n';

interface Props {
  lang: Lang;
  playing: boolean;
  atEnd: boolean;
  step: number;
  total: number;
  speed: 1 | 2 | 4;
  onPlayPause(): void;
  onStep(): void;
  onReset(): void;
  onSpeed(s: 1 | 2 | 4): void;
}

const SPEEDS = [1, 2, 4] as const;

export default function StepControls({ lang, playing, atEnd, step, total, speed, onPlayPause, onStep, onReset, onSpeed }: Props) {
  return (
    <div className="lk-steps">
      <div className="lk-steps-buttons">
        <button type="button" className="lk-btn lk-btn-primary" onClick={onPlayPause} aria-pressed={playing}>
          <span aria-hidden="true">{playing ? '⏸' : '▶'}</span> {t(lang, playing ? 'lab.pause' : 'lab.play')}
        </button>
        <button type="button" className="lk-btn" onClick={onStep} disabled={atEnd}>
          <span aria-hidden="true">⏭</span> {t(lang, 'lab.step')}
        </button>
        <button type="button" className="lk-btn" onClick={onReset}>
          <span aria-hidden="true">⏮</span> {t(lang, 'lab.reset')}
        </button>
      </div>
      <div className="lk-speed" role="group" aria-label={t(lang, 'lab.speed')}>
        <span className="lk-speed-label" aria-hidden="true">
          {t(lang, 'lab.speed')}
        </span>
        {SPEEDS.map((s) => (
          <button key={s} type="button" className="lk-btn lk-btn-small" aria-pressed={speed === s} onClick={() => onSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>
      <p className="lk-step-count" data-testid="lab-step-count" aria-live="off">
        {t(lang, 'lab.stepOf', { k: step, n: total })}
      </p>
    </div>
  );
}
