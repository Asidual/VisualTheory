import type { Lang } from '../../i18n';
import { Tex } from '../../components/lab-kit/tex';
import { formatNumber } from '../../components/lab-kit/format';
import { PROBLEMS, STRIP, stripLoss } from './model';
import { fill, strings } from './strings';

const FORMULAS = [
  String.raw`\mathcal{L}(\boldsymbol{\theta})=-\frac{1}{n-1}\sum_{t=2}^{n}\ln p_{\boldsymbol{\theta}}\!\left(x_t\mid x_{<t}\right)`,
  String.raw`\mathcal{L}_{\mathrm{SFT}}(\boldsymbol{\theta})=-\frac{1}{|\mathcal{A}|}\sum_{t\in\mathcal{A}}\ln p_{\boldsymbol{\theta}}\!\left(x_t\mid x_{<t}\right)`,
  String.raw`\mathcal{L}_{\mathrm{DPO}}=-\ln\sigma\!\Big(\beta\Big[\ln\tfrac{\pi_{\boldsymbol{\theta}}(y_w)}{\pi_{\mathrm{ref}}(y_w)}-\ln\tfrac{\pi_{\boldsymbol{\theta}}(y_l)}{\pi_{\mathrm{ref}}(y_l)}\Big]\Big)`,
] as const;

interface Props {
  lang: Lang;
  stage: number;
  onStage(stage: number): void;
}

/** A small diagram of the three training stages, with a stepper and the token strip that shows which tokens count. */
export default function PipelinePanel({ lang, stage, onStage }: Props) {
  const mask = stage === 1 ? 'answer' : 'all';
  const { loss, counted } = stripLoss(mask);
  const current = strings.stages[stage];
  const problem = PROBLEMS[0];

  return (
    <section className="lt-pipeline" data-testid="lt-pipeline" data-stage={stage + 1} aria-label={fill(strings.pipelineTitle, lang)}>
      <h4 className="lab-subtitle">{fill(strings.pipelineTitle, lang)}</h4>
      <ol className="lt-stages">
        {strings.stages.map((s, k) => (
          <li key={k}>
            <button type="button" className="lt-stage" aria-pressed={stage === k} onClick={() => onStage(k)} data-testid={`lt-stage-${k + 1}`}>
              <span className="lt-stage-name">
                {k + 1}. {s.name[lang]}
              </span>
              <span className="lt-stage-meta">{s.meta[lang]}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="lt-actions">
        <button type="button" className="lk-btn" onClick={() => onStage(stage - 1)} disabled={stage === 0}>
          <span aria-hidden="true">←</span> {fill(strings.prevStage, lang)}
        </button>
        <button type="button" className="lk-btn lk-btn-primary" onClick={() => onStage(stage + 1)} disabled={stage === 2}>
          {fill(strings.nextStage, lang)} <span aria-hidden="true">→</span>
        </button>
        <span className="lt-note-text" data-testid="lt-stage-count">
          {fill(strings.stageLabel, lang, { k: stage + 1 })}
        </span>
      </div>
      <div aria-live="polite" className="lt-bars">
        <p className="lt-note-text">{current.detail[lang]}</p>
        <div className="lt-formula">
          <Tex tex={FORMULAS[stage]} display />
        </div>
        {stage < 2 ? (
          <>
            <ul
              className="lt-strip"
              aria-label={fill(strings.stripAria, lang, { n: counted, loss: formatNumber(loss, 3) })}
              data-testid="lt-strip"
            >
              {STRIP.map((token, i) => {
                const context = i === 0;
                const masked = !context && mask === 'answer' && !token.answer;
                const className = context ? 'lt-token lt-token-context' : masked ? 'lt-token lt-token-masked' : 'lt-token';
                return (
                  <li key={i} className={className} data-masked={masked ? 'true' : 'false'}>
                    <span>{token.text}</span>
                    <small>{context || masked ? '—' : (-Math.log(token.p)).toFixed(2)}</small>
                  </li>
                );
              })}
            </ul>
            <p className="lt-note-text">{fill(strings.stripNote, lang)}</p>
            <ul className="lt-facts">
              <li>
                {fill(strings.stripTokens, lang)}: <strong data-testid="lt-counted">{counted}</strong>
              </li>
              <li>
                {fill(strings.stripLoss, lang)}: <strong data-testid="lt-strip-loss">{loss.toFixed(3)}</strong>
              </li>
            </ul>
          </>
        ) : (
          <div className="lt-pair">
            <p className="lt-note-text">
              {fill(strings.pairPrompt, lang)}: {problem.prompt[lang]}
            </p>
            <p className="lt-pair-win">
              <strong>{fill(strings.pairWinner, lang)}</strong> (<Tex tex={String.raw`y_w`} />): {problem.answers[0].label[lang]}
            </p>
            <p className="lt-pair-lose">
              <strong>{fill(strings.pairLoser, lang)}</strong> (<Tex tex={String.raw`y_l`} />): {problem.answers[1].label[lang]}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
