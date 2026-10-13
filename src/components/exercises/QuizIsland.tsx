import { useEffect, useId, useRef, useState } from 'react';
import { t, type Lang } from '../../i18n';
import { gradeQuiz, type OptionVerdict } from './quiz-logic';

interface QuizOption {
  html: string;
  correct: boolean;
  explanationHtml: string;
}

interface Props {
  lang: Lang;
  questionHtml: string;
  multiple: boolean;
  options: QuizOption[];
}

const VERDICT_ICON: Record<OptionVerdict, string> = {
  'correct-selected': '✓',
  'wrong-selected': '✗',
  missed: '✓',
  neutral: '',
};

export default function QuizIsland({ lang, questionHtml, multiple, options }: Props) {
  const name = useId();
  const [selected, setSelected] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const interacted = useRef(false);

  // Check and Retry swap places: keep the keyboard focus on the button that takes over, not on <body>.
  useEffect(() => {
    if (!interacted.current) return;
    const root = rootRef.current;
    if (!root) return;
    if (checked) root.querySelector<HTMLButtonElement>('[data-quiz-action]')?.focus();
    else root.querySelector<HTMLInputElement>('input')?.focus();
  }, [checked]);

  const grade = checked
    ? gradeQuiz(
        options.map((o) => o.correct),
        selected,
      )
    : null;

  function toggle(index: number) {
    if (checked) return;
    if (!multiple) {
      setSelected([index]);
    } else {
      setSelected((current) =>
        current.includes(index) ? current.filter((i) => i !== index) : [...current, index],
      );
    }
  }

  function retry() {
    interacted.current = true;
    setSelected([]);
    setChecked(false);
  }

  return (
    <div ref={rootRef} className="ex-quiz" data-testid="quiz" data-state={grade ? (grade.correct ? 'correct' : 'incorrect') : 'open'}>
      <fieldset className="ex-quiz-fieldset">
        <legend className="ex-quiz-question">
          <span dangerouslySetInnerHTML={{ __html: questionHtml }} />
        </legend>
        <p className="ex-quiz-hint">{t(lang, multiple ? 'quiz.selectAll' : 'quiz.selectOne')}</p>
        <ul className="ex-quiz-options">
          {options.map((option, index) => {
            const verdict = grade?.perOption[index] ?? null;
            return (
              <li key={index} className="ex-quiz-option" data-verdict={verdict ?? undefined}>
                <label className="ex-quiz-label">
                  <input
                    type={multiple ? 'checkbox' : 'radio'}
                    name={name}
                    checked={selected.includes(index)}
                    disabled={checked}
                    onChange={() => toggle(index)}
                  />
                  <span className="ex-quiz-text" dangerouslySetInnerHTML={{ __html: option.html }} />
                  {verdict && VERDICT_ICON[verdict] && (
                    <span className="ex-quiz-icon" aria-hidden="true">
                      {VERDICT_ICON[verdict]}
                    </span>
                  )}
                </label>
                {checked && (
                  <div
                    className="ex-quiz-explanation"
                    dangerouslySetInnerHTML={{ __html: option.explanationHtml }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="ex-actions">
        {!checked ? (
          <button
            type="button"
            className="ex-btn ex-btn-primary"
            disabled={selected.length === 0}
            onClick={() => {
              interacted.current = true;
              setChecked(true);
            }}
          >
            {t(lang, 'quiz.check')}
          </button>
        ) : (
          <button type="button" className="ex-btn" data-quiz-action onClick={retry}>
            {t(lang, 'quiz.retry')}
          </button>
        )}
        <p
          className="ex-feedback"
          data-testid="quiz-feedback"
          data-correct={grade ? String(grade.correct) : undefined}
          role="status"
        >
          {grade ? t(lang, grade.correct ? 'quiz.correct' : 'quiz.incorrect') : ''}
        </p>
      </div>
    </div>
  );
}
