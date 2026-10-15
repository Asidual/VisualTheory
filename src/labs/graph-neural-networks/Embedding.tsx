import { formatNumber } from '../../components/lab-kit/format';
import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { LEADERS, N } from './data';
import type { NodeVisual } from './GraphView';

interface Props {
  /** N × 2 hidden activations (tanh, so inside [-1, 1]); null before any training step. */
  hidden: readonly (readonly number[])[] | null;
  nodes: readonly NodeVisual[];
  xLabel: string;
  yLabel: string;
  ariaLabel: string;
  testId?: string;
}

const MARGIN = { top: 10, right: 14, bottom: 36, left: 44 };
const TICKS = [-1, -0.5, 0, 0.5, 1];

/** The 2D hidden embedding of the nodes (fixed axes [-1, 1]²), drawn at the measured width of its column. */
export default function Embedding({ hidden, nodes, xLabel, yLabel, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(360, 240, 560);
  const height = Math.round(Math.min(300, width * 0.78));
  const x0 = MARGIN.left;
  const x1 = width - MARGIN.right;
  const y0 = height - MARGIN.bottom;
  const y1 = MARGIN.top;
  const sx = (v: number) => x0 + ((Math.max(-1.05, Math.min(1.05, v)) + 1.05) / 2.1) * (x1 - x0);
  const sy = (v: number) => y0 - ((Math.max(-1.05, Math.min(1.05, v)) + 1.05) / 2.1) * (y0 - y1);

  return (
    <div ref={ref} className="gnn-box">
      <svg className="lk-plot gnn-graph" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {TICKS.map((v) => (
            <g key={v}>
              <line className="gnn-grid" x1={px(x0)} x2={px(x1)} y1={px(sy(v))} y2={px(sy(v))} />
              <line className="gnn-grid" x1={px(sx(v))} x2={px(sx(v))} y1={px(y1)} y2={px(y0)} />
              <text className="gnn-tick" x={px(x0 - 6)} y={px(sy(v) + 4)} textAnchor="end">
                {formatNumber(v, 2).replace('-', '−')}
              </text>
              <text className="gnn-tick" x={px(sx(v))} y={px(y0 + 15)} textAnchor="middle">
                {formatNumber(v, 2).replace('-', '−')}
              </text>
            </g>
          ))}
          <line className="gnn-axis" x1={px(x0)} x2={px(x1)} y1={px(y0)} y2={px(y0)} />
          <line className="gnn-axis" x1={px(x0)} x2={px(x0)} y1={px(y1)} y2={px(y0)} />
          <text className="gnn-axis-label" x={px((x0 + x1) / 2)} y={height - 4} textAnchor="middle">
            {xLabel}
          </text>
          <text className="gnn-axis-label" transform={`translate(11 ${px((y0 + y1) / 2)}) rotate(-90)`} textAnchor="middle">
            {yLabel}
          </text>
          {hidden &&
            Array.from({ length: N }, (_, i) => {
              const node = nodes[i] ?? { tone: 'n' as const };
              const cx = sx(hidden[i][0]);
              const cy = sy(hidden[i][1]);
              const cls = `gnn-node${node.thick ? ' gnn-node-thick' : ''} gnn-fill-${node.tone ?? 'n'}`;
              const leader = LEADERS.includes(i);
              return (
                <g key={i}>
                  {node.square ? (
                    <rect className={cls} x={px(cx - 6)} y={px(cy - 6)} width={12} height={12} rx={2} />
                  ) : (
                    <circle className={cls} cx={px(cx)} cy={px(cy)} r={6} />
                  )}
                  {leader && (
                    <text className="gnn-caption" x={px(cx + 9)} y={px(cy - 8)}>
                      {i}
                    </text>
                  )}
                </g>
              );
            })}
        </g>
      </svg>
    </div>
  );
}
