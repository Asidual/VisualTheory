import { t, type Lang } from '../../i18n';

interface Props {
  lang: Lang;
  text: string;
  explanation: string;
  applied: boolean;
  onApply(): void;
}

export default function GuidedPrompt({ lang, text, explanation, applied, onApply }: Props) {
  return (
    <div className={`lk-prompt${applied ? ' lk-prompt-applied' : ''}`} data-testid="guided-prompt">
      <p className="lk-prompt-kicker">{t(lang, 'lab.tryPrompt')}</p>
      <p className="lk-prompt-text">{text}</p>
      <button type="button" className="lk-btn lk-btn-primary" onClick={onApply} aria-pressed={applied}>
        {t(lang, 'lab.tryIt')}
      </button>
      {/* The live region exists before the explanation so screen readers announce its arrival. */}
      <div aria-live="polite">
        {applied && (
          <div className="lk-prompt-explanation" data-testid="guided-explanation">
            <p className="lk-prompt-explanation-title">{t(lang, 'lab.whatHappened')}</p>
            <p>{explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}
