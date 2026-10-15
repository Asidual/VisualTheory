import { useMemo } from 'react';
import BarList from '../../components/lab-kit/BarList';
import Plot2D from '../../components/lab-kit/Plot2D';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import { argmax, centered, implicitReward, type PrefProblem, type PrefRun } from './model';
import { fill, strings } from './strings';
import { withSub } from './sub';

interface Props {
  lang: Lang;
  problem: PrefProblem;
  run: PrefRun;
  step: number;
  beta: number;
}

/** Bars of π and π*, π_ref, implicit reward, the two KL curves and a table with every number. */
export default function PreferenceView({ lang, problem, run, step, beta }: Props) {
  const current = run.steps[step];
  const labels = problem.answers.map((a) => a.label[lang]);
  const top = argmax(run.star);
  const truth = useMemo(() => centered(run.rewards), [run.rewards]);
  const implicit = implicitReward(current.pi, run.ref, beta);
  const klRefPoints = useMemo(() => run.steps.map((s, k) => [k, s.klRef] as const), [run]);
  const klStarPoints = useMemo(() => run.steps.map((s, k) => [k, s.klStar] as const), [run]);

  return (
    <>
      <div className="lt-bars">
        <h5>{fill(strings.policiesTitle, lang)}</h5>
        <BarList
          items={labels.map((label, i) => ({ label, value: current.pi[i], reference: run.star[i] }))}
          domain={[0, 1]}
          highlight={top}
          ariaLabel={fill(strings.prefAria, lang, {
            prompt: problem.prompt[lang],
            k: step,
            beta: formatNumber(beta, 3),
            top: labels[top],
            p: `${(run.star[top] * 100).toFixed(1)}%`,
          })}
          testId="lab-chart"
        />
        <h5>{withSub(fill(strings.refTitle, lang))}</h5>
        <BarList
          items={labels.map((label, i) => ({ label, value: run.ref[i], className: 'lt-bar-ref' }))}
          domain={[0, 1]}
          ariaLabel={fill(strings.refAria, lang)}
          testId="lab-chart-ref"
        />
        <h5>{withSub(fill(strings.rewardTitle, lang))}</h5>
        <BarList
          items={labels.map((label, i) => ({ label, value: implicit[i], reference: truth[i], className: 'lt-bar-reward' }))}
          domain={[-3, 3]}
          format={(v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2)}
          ariaLabel={fill(strings.rewardAria, lang)}
          testId="lab-chart-reward"
        />
        <h5>{fill(strings.klTitle, lang)}</h5>
        <Plot2D
          series={[
            { points: klRefPoints, className: 'lk-series-loss', label: 'KL(π, ref)' },
            { points: klStarPoints, className: 'lk-path', label: 'KL(π, π*)' },
          ]}
          xLabel={fill(strings.klX, lang)}
          yLabel={fill(strings.klY, lang)}
          cursorX={step}
          cursorAll
          ariaLabel={fill(strings.klAria, lang)}
          testId="lab-kl-chart"
        />
      </div>
      <h4 className="lab-subtitle">{fill(strings.tableTitle, lang)}</h4>
      <div className="lt-table-wrap">
        <table className="lt-table" data-testid="lt-table">
          <caption>{withSub(fill(strings.tableCaption, lang))}</caption>
          <thead>
            <tr>
              <th scope="col">{fill(strings.colAnswer, lang)}</th>
              <th scope="col">{fill(strings.colReward, lang)}</th>
              <th scope="col">{withSub(fill(strings.colRef, lang))}</th>
              <th scope="col">{fill(strings.colStar, lang)}</th>
              <th scope="col">{fill(strings.colPi, lang)}</th>
            </tr>
          </thead>
          <tbody>
            {labels.map((label, i) => (
              <tr key={i}>
                <th scope="row">{label}</th>
                <td>{run.rewards[i].toFixed(1)}</td>
                <td>{run.ref[i].toFixed(3)}</td>
                <td>{run.star[i].toFixed(3)}</td>
                <td>{current.pi[i].toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
