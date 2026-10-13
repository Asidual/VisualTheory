import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { python } from '@codemirror/lang-python';
import { tags } from '@lezer/highlight';
import { EditorView, basicSetup } from 'codemirror';
import { useCallback, useEffect, useRef, useState } from 'react';
import { t, type Lang } from '../../i18n';
import { RunnerError, getSharedRunner } from '../../lib/python/runner';
import { summarizeTests, testLabel, testMessage } from '../../lib/python/results';
import type { RunResult, RunnerStatus } from '../../lib/python/types';

interface Props {
  lang: Lang;
  starter: string;
  solution: string;
  tests: string;
}

// Colors come from the site's CSS tokens so that the editor follows the light/dark theme.
const editorTheme = EditorView.theme({
  '&': { backgroundColor: 'var(--surface)', color: 'var(--text)' },
  '.cm-content': { caretColor: 'var(--text)', fontFamily: 'var(--font-mono)' },
  '.cm-cursor': { borderLeftColor: 'var(--text)' },
  '.cm-gutters': {
    backgroundColor: 'var(--surface-2)',
    color: 'var(--muted)',
    border: 'none',
    borderRight: '1px solid var(--border)',
  },
  '.cm-activeLine': { backgroundColor: 'transparent' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--surface)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--border)',
  },
  '&.cm-focused': { outline: '2px solid var(--accent)', outlineOffset: '1px' },
});

const highlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.controlKeyword], color: 'var(--accent)', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--good)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--accent)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [tags.definition(tags.variableName), tags.function(tags.variableName)], fontWeight: '600' },
]);

const BUSY: readonly RunnerStatus[] = ['loading', 'running'];

export default function CodeRunner({ lang, starter, solution, tests }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [status, setStatus] = useState<RunnerStatus>('idle');
  const [result, setResult] = useState<RunResult | null>(null);
  const [failure, setFailure] = useState<'load' | 'crash' | null>(null);
  const runRef = useRef<HTMLButtonElement>(null);
  const [solutionShown, setSolutionShown] = useState(false);

  useEffect(() => getSharedRunner().subscribe((next) => setStatus(next)), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const view = new EditorView({
      doc: starter,
      parent: host,
      extensions: [
        basicSetup,
        python(),
        editorTheme,
        syntaxHighlighting(highlightStyle),
        EditorView.contentAttributes.of({ 'aria-label': t(lang, 'code.editorLabel') }),
      ],
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [starter, lang]);

  const setCode = useCallback((code: string) => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } });
  }, []);

  const execute = useCallback(async (withTests: boolean) => {
    const view = viewRef.current;
    // The buttons stay focusable while busy (aria-disabled), so a second activation must be ignored here.
    if (!view || BUSY.includes(getSharedRunner().status)) return;
    setResult(null);
    setFailure(null);
    try {
      setResult(await getSharedRunner().run(view.state.doc.toString(), withTests ? tests : ''));
    } catch (error) {
      if (error instanceof Error && error.message === 'busy') return;
      setFailure(error instanceof RunnerError && error.kind === 'crash' ? 'crash' : 'load');
    }
  }, [tests]);

  const stop = () => {
    getSharedRunner().stop();
    // Stop disappears when the run ends: hand the keyboard focus to Run instead of losing it to <body>.
    runRef.current?.focus();
  };

  const busy = BUSY.includes(status);
  const statusText =
    status === 'loading'
      ? t(lang, 'code.loading')
      : status === 'running'
        ? t(lang, 'code.running')
        : status === 'ready'
          ? t(lang, 'code.ready')
          : '';
  const summary = result && result.tests.length > 0 ? summarizeTests(result.tests) : null;

  return (
    <div className="ex-code-runner" data-testid="code-runner">
      <div className="ex-editor" ref={hostRef} />
      <div className="ex-actions">
        <button
          type="button"
          ref={runRef}
          className="ex-btn ex-btn-primary"
          aria-disabled={busy}
          onClick={() => void execute(false)}
        >
          {t(lang, 'code.run')}
        </button>
        <button type="button" className="ex-btn ex-btn-primary" aria-disabled={busy} onClick={() => void execute(true)}>
          {t(lang, 'code.check')}
        </button>
        <button
          type="button"
          className="ex-btn"
          onClick={() => {
            setCode(starter);
            setResult(null);
          }}
        >
          {t(lang, 'code.reset')}
        </button>
        <button type="button" className="ex-btn" aria-expanded={solutionShown} onClick={() => setSolutionShown((v) => !v)}>
          {t(lang, solutionShown ? 'code.hideSolution' : 'code.showSolution')}
        </button>
        {busy && (
          <button type="button" className="ex-btn ex-btn-danger" onClick={stop}>
            {t(lang, 'code.stop')}
          </button>
        )}
        <p className="ex-status" data-testid="code-status" role="status">
          {statusText}
        </p>
      </div>

      {failure && (
        <p className="ex-msg ex-msg-bad" role="alert">
          {t(lang, failure === 'crash' ? 'code.crashed' : 'code.loadFailed')}
        </p>
      )}

      {solutionShown && (
        <div className="ex-solution-code" data-testid="code-solution">
          <pre>
            <code>{solution}</code>
          </pre>
          <button
            type="button"
            className="ex-btn"
            onClick={() => {
              setCode(solution);
              setResult(null);
            }}
          >
            {t(lang, 'code.useSolution')}
          </button>
        </div>
      )}

      <div className="ex-result" data-testid="code-result" data-status={result?.status} aria-live="polite">
        {result?.status === 'timeout' && <p className="ex-msg ex-msg-warn">{t(lang, 'code.timeout')}</p>}
        {result?.status === 'stopped' && <p className="ex-msg ex-msg-warn">{t(lang, 'code.stopped')}</p>}
        {result?.status === 'error' && result.error && (
          <div className="ex-msg ex-msg-bad">
            <p className="ex-msg-title">
              {result.error.line === null
                ? t(lang, 'code.errorNoLine')
                : t(lang, 'code.error', { line: result.error.line })}
            </p>
            <pre>{result.error.message}</pre>
          </div>
        )}
        {result && result.stdout && (
          <div className="ex-output">
            <p className="ex-msg-title">{t(lang, 'code.output')}</p>
            <pre>{result.stdout}</pre>
          </div>
        )}
        {result && summary && (
          <div className="ex-tests" data-testid="code-tests">
            <p className={`ex-msg-title ${summary.allPassed ? 'ex-pass' : 'ex-fail'}`}>
              {summary.allPassed ? t(lang, 'code.allPassed') : t(lang, 'code.someFailed', { n: summary.failed })}
            </p>
            <ul className="ex-test-list" aria-label={t(lang, 'code.tests')}>
              {result.tests.map((test) => (
                <li key={test.name} className={test.passed ? 'ex-pass' : 'ex-fail'} data-passed={test.passed}>
                  <span className="ex-test-icon" aria-hidden="true">
                    {test.passed ? '✓' : '✗'}
                  </span>
                  <span>{testLabel(test, lang)}</span>
                  {!test.passed && test.message && <span className="ex-test-message">{testMessage(test, lang)}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
