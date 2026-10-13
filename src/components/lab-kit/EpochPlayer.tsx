import { t, type Lang } from '../../i18n';

interface Props {
  lang: Lang;
  /** Index of the current frame, 0-based. */
  frame: number;
  /** Number of frames. */
  total: number;
  playing: boolean;
  onFrame(i: number): void;
  onPlayPause(): void;
}

/** Player for precomputed training runs: play/pause and a scrubber over the epochs. */
export default function EpochPlayer({ lang, frame, total, playing, onFrame, onPlayPause }: Props) {
  const last = Math.max(0, total - 1);
  const label = t(lang, 'lab.epochOf', { k: Math.min(frame, last) + 1, n: total });
  return (
    <div className="lk-epoch" data-testid="epoch-player">
      <button type="button" className="lk-btn lk-btn-primary" onClick={onPlayPause} aria-pressed={playing}>
        <span aria-hidden="true">{playing ? '⏸' : '▶'}</span> {t(lang, playing ? 'lab.pause' : 'lab.play')}
      </button>
      <input
        className="lk-slider-input lk-epoch-slider"
        type="range"
        min={0}
        max={last}
        step={1}
        value={Math.min(frame, last)}
        aria-label={label}
        aria-valuetext={label}
        disabled={total <= 1}
        onChange={(event) => onFrame(Number(event.currentTarget.value))}
      />
      <span className="lk-epoch-label" data-testid="epoch-label">
        {label}
      </span>
    </div>
  );
}
