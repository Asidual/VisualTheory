import type { Lang } from '../../i18n';
import { fill, strings } from './strings';

interface Props {
  lang: Lang;
  /** Visible name of the picker. */
  label: string;
  /** Index 0..(10 * perClass - 1) into the examples, class by class. */
  value: number;
  perClass: number;
  onChange(index: number): void;
  testId?: string;
}

/** Ten buttons to choose the class of a digit and one to cycle through the examples of that class. */
export default function DigitPicker({ lang, label, value, perClass, onChange, testId }: Props) {
  const cls = Math.floor(value / perClass);
  const k = value % perClass;
  return (
    <div className="vae-col" data-testid={testId}>
      <span className="vae-toolbar-label">{label}</span>
      <div className="vae-toolbar">
        <div className="vae-keys" role="group" aria-label={label}>
          {Array.from({ length: 10 }, (_, c) => (
            <button
              key={c}
              type="button"
              className="lk-btn lk-btn-small"
              aria-pressed={c === cls}
              aria-label={fill(strings.pickClass, lang, { c })}
              data-class={c}
              onClick={() => onChange(c * perClass + (c === cls ? k : 0))}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="lk-btn lk-btn-small"
          data-testid={testId ? `${testId}-next` : undefined}
          aria-label={fill(strings.nextExampleAria, lang, { c: cls, k: ((k + 1) % perClass) + 1, n: perClass })}
          onClick={() => onChange(cls * perClass + ((k + 1) % perClass))}
        >
          {fill(strings.nextExample, lang, { k: k + 1, n: perClass })}
        </button>
      </div>
    </div>
  );
}
