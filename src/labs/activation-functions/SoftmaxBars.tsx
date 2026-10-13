import { formatNumber } from '../../components/lab-kit/format';

const W = 400;
const H = 150;
const LEFT = 36;
const TOP = 16;
const BOTTOM = 34;
const BAR_AREA = H - TOP - BOTTOM;

interface Props {
  logits: readonly number[];
  probs: readonly number[];
  ariaLabel: string;
  testId?: string;
}

/** Bar chart of softmax probabilities: height = probability, label = logit and probability. */
export default function SoftmaxBars({ logits, probs, ariaLabel, testId }: Props) {
  const slot = (W - LEFT - 10) / probs.length;
  const barW = Math.min(64, slot * 0.6);
  return (
    <svg className="ap-plot ap-softmax" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="ap-bg" width={W} height={H} />
      <g aria-hidden="true">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line className="ap-grid" x1={LEFT} x2={W - 10} y1={TOP + BAR_AREA * (1 - v)} y2={TOP + BAR_AREA * (1 - v)} />
            <text className="ap-tick" x={LEFT - 6} y={TOP + BAR_AREA * (1 - v) + 3} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {probs.map((p, i) => {
          const cx = LEFT + slot * (i + 0.5);
          const h = Math.max(1, BAR_AREA * p);
          return (
            <g key={i}>
              <rect className="ap-bar" x={cx - barW / 2} y={TOP + BAR_AREA - h} width={barW} height={h} />
              <text className="ap-bar-value" x={cx} y={TOP + BAR_AREA - h - 4} textAnchor="middle">
                {formatNumber(p, 3)}
              </text>
              <text className="ap-tick" x={cx} y={H - 16} textAnchor="middle">
                {`z${i + 1} = ${formatNumber(logits[i], 3)}`}
              </text>
              <text className="ap-axis-label" x={cx} y={H - 3} textAnchor="middle">
                {`p${i + 1}`}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
