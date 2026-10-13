import { formatNumber } from '../../components/lab-kit/format';
import { px } from '../../components/lab-kit/svg-utils';

const W = 400;
const H = 230;
const TOP = 34;
const BOTTOM = H - 34;

interface Props {
  /** Softmax probabilities, one per class. */
  probs: readonly number[];
  /** Gradient of the loss with respect to each logit. */
  grads: readonly number[];
  trueClass: number;
  titles: { probs: string; grads: string };
  /** Label of each class, e.g. "z1". */
  classLabels: readonly string[];
  trueMark: string;
  ariaLabel: string;
  testId?: string;
}

/** Two bar panels: probabilities in [0, 1] (left) and gradient components in [-1, 1] (right). Presentational only. */
export default function BarCharts({ probs, grads, trueClass, titles, classLabels, trueMark, ariaLabel, testId }: Props) {
  const count = probs.length;
  const panelWidth = 168;
  const gap = 8;
  const barWidth = Math.min(36, panelWidth / count - gap);
  const leftX = 22;
  const rightX = 214;

  // Probabilities: 0 at the bottom, 1 at the top.
  const probY = (v: number) => BOTTOM - Math.max(0, Math.min(1, v)) * (BOTTOM - TOP);
  // Gradients: -1 at the bottom, +1 at the top, 0 in the middle.
  const gradY = (v: number) => BOTTOM - ((Math.max(-1, Math.min(1, v)) + 1) / 2) * (BOTTOM - TOP);
  const slot = (panelX: number, k: number) => panelX + (panelWidth / count) * (k + 0.5) - barWidth / 2;

  return (
    <svg className="lk-plot lf-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        <text className="lf-panel-title" x={leftX} y={16}>
          {titles.probs}
        </text>
        <text className="lf-panel-title" x={rightX} y={16}>
          {titles.grads}
        </text>

        {/* Probability panel */}
        {[0, 0.5, 1].map((v) => (
          <g key={`p${v}`}>
            <line className="lk-grid-line" x1={leftX - 4} x2={leftX + panelWidth} y1={px(probY(v))} y2={px(probY(v))} />
            <text className="lk-tick-text" x={leftX - 6} y={Number(px(probY(v))) + 3} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {probs.map((p, k) => (
          <g key={`pb${k}`}>
            <rect
              className={k === trueClass ? 'lf-bar-true' : 'lf-bar'}
              x={slot(leftX, k)}
              y={px(probY(p))}
              width={barWidth}
              height={Math.max(0, BOTTOM - probY(p))}
            />
            <text className="lf-bar-label" x={slot(leftX, k) + barWidth / 2} y={Math.max(TOP - 2, probY(p) - 4)}>
              {formatNumber(p, 2)}
            </text>
            <text className="lk-tick-text" x={slot(leftX, k) + barWidth / 2} y={BOTTOM + 14} textAnchor="middle">
              {classLabels[k]}
            </text>
            {k === trueClass && (
              <text className="lk-tick-text" x={slot(leftX, k) + barWidth / 2} y={BOTTOM + 27} textAnchor="middle">
                {trueMark}
              </text>
            )}
          </g>
        ))}
        <line className="lk-axis-line" x1={leftX} x2={leftX + panelWidth} y1={BOTTOM} y2={BOTTOM} />

        {/* Gradient panel */}
        {[-1, 0, 1].map((v) => (
          <g key={`g${v}`}>
            <line className={v === 0 ? 'lf-zero' : 'lk-grid-line'} x1={rightX - 4} x2={rightX + panelWidth} y1={px(gradY(v))} y2={px(gradY(v))} />
            <text className="lk-tick-text" x={rightX - 6} y={Number(px(gradY(v))) + 3} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {grads.map((g, k) => {
          const top = Math.min(gradY(g), gradY(0));
          const height = Math.abs(gradY(g) - gradY(0));
          return (
            <g key={`gb${k}`}>
              <rect
                className={g >= 0 ? 'lf-bar-pos' : 'lf-bar-neg'}
                x={slot(rightX, k)}
                y={px(top)}
                width={barWidth}
                height={Math.max(height, 0.5)}
              />
              <text className="lf-bar-label" x={slot(rightX, k) + barWidth / 2} y={g >= 0 ? Math.max(TOP - 2, top - 4) : Math.min(BOTTOM - 2, top + height + 12)}>
                {formatNumber(Math.abs(g) < 1e-12 ? 0 : g, 2)}
              </text>
              <text className="lk-tick-text" x={slot(rightX, k) + barWidth / 2} y={BOTTOM + 14} textAnchor="middle">
                {classLabels[k]}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
