import type { Lang } from '../../i18n';
import type { Sample } from './model';
import { rival } from './params';
import { fill, strings } from './strings';

interface Props {
  lang: Lang;
  samples: readonly Sample[];
  value: string;
  onPick(id: string): void;
}

/** Buttons for the 16 test digits: 10 clean ones (labelled by their digit) and the ambiguous ones (label / rival). */
export default function SamplePicker({ lang, samples, value, onPick }: Props) {
  const clean = samples.filter((s) => s.kind === 'clean');
  const ambiguous = samples.filter((s) => s.kind === 'ambiguous');
  return (
    <div className="adv-group">
      <p className="adv-subhead">{fill(strings.samplesClean, lang)}</p>
      <div className="adv-buttons" role="group" aria-label={fill(strings.samplesClean, lang)}>
        {clean.map((s) => (
          <button
            key={s.id}
            type="button"
            className="lk-btn lk-btn-small"
            aria-pressed={value === s.id}
            aria-label={fill(strings.sampleClean, lang, { label: s.label })}
            data-sample={s.id}
            onClick={() => onPick(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="adv-subhead">{fill(strings.samplesAmbiguous, lang)}</p>
      <div className="adv-buttons" role="group" aria-label={fill(strings.samplesAmbiguous, lang)}>
        {ambiguous.map((s) => {
          const pair = `${s.label}/${rival(s)}`;
          return (
            <button
              key={s.id}
              type="button"
              className="lk-btn lk-btn-small"
              aria-pressed={value === s.id}
              aria-label={fill(strings.sampleAmbiguous, lang, { pair, label: s.label, rival: rival(s) })}
              data-sample={s.id}
              onClick={() => onPick(s.id)}
            >
              {pair}
            </button>
          );
        })}
      </div>
    </div>
  );
}
