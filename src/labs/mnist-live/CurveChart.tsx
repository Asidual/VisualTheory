import type { Lang } from '../../i18n';
import type { CurveRow } from './data';
import { fill, strings } from './strings';

const W = 300;
const H = 176;
const M = { left: 40, right: 10, top: 24, bottom: 34 };

const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;

/** Training and test accuracy at each epoch (epoch 0, the untrained network, is left out: its 11% would squash the rest). */
export default function CurveChart({ rows, lang }: { rows: readonly CurveRow[]; lang: Lang }) {
  const trained = rows.filter((r) => r.epoch >= 1);
  if (trained.length < 2) return null;
  const values = trained.flatMap((r) => [r.testAccuracy, r.trainAccuracy ?? r.testAccuracy]);
  const low = Math.floor((Math.min(...values) * 100) / 4) * 4;
  const lowest = Math.min(low, 96) / 100;
  const first = trained[0].epoch;
  const last = trained[trained.length - 1].epoch;
  const x = (epoch: number) => M.left + ((epoch - first) / Math.max(1, last - first)) * (W - M.left - M.right);
  const y = (v: number) => M.top + (1 - (v - lowest) / (1 - lowest)) * (H - M.top - M.bottom);
  const yTicks: number[] = [];
  for (let v = lowest; v < 1 + 1e-9; v += 0.04) yTicks.push(Number(v.toFixed(2)));
  const line = (pick: (r: CurveRow) => number | null) =>
    trained
      .map((r) => ({ epoch: r.epoch, v: pick(r) }))
      .filter((p): p is { epoch: number; v: number } => p.v !== null)
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.epoch).toFixed(1)} ${y(p.v).toFixed(1)}`)
      .join(' ');

  return (
    <figure className="mn-curve">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={fill(strings.curveAria, lang, { first: pct(trained[0].testAccuracy), last: pct(trained[trained.length - 1].testAccuracy), epochs: last })}
        data-testid="lab-curve"
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line className="lk-grid-line" x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} />
            <text className="lk-tick-text" x={M.left - 6} y={y(v) + 4} textAnchor="end">
              {Math.round(v * 100)}
            </text>
          </g>
        ))}
        {trained.map((r) => (
          <text key={r.epoch} className="lk-tick-text" x={x(r.epoch)} y={H - M.bottom + 16} textAnchor="middle">
            {r.epoch}
          </text>
        ))}
        <text className="lk-axis-label" x={(M.left + W - M.right) / 2} y={H - 4} textAnchor="middle">
          {fill(strings.curveX, lang)}
        </text>
        <text className="lk-axis-label" x={M.left} y={13} textAnchor="start">
          {fill(strings.curveY, lang)}
        </text>
        <path className="mn-line-train" d={line((r) => r.trainAccuracy)} />
        <path className="mn-line-test" d={line((r) => r.testAccuracy)} />
        {trained.map((r) => (
          <circle key={r.epoch} className="mn-dot-test" cx={x(r.epoch)} cy={y(r.testAccuracy)} r={2.5} />
        ))}
      </svg>
      <figcaption className="mn-curve-legend">
        <span>
          <i className="mn-key mn-key-test" aria-hidden="true" />
          {fill(strings.legendCurveTest, lang)}
        </span>
        <span>
          <i className="mn-key mn-key-train" aria-hidden="true" />
          {fill(strings.legendCurveTrain, lang)}
        </span>
      </figcaption>
    </figure>
  );
}
