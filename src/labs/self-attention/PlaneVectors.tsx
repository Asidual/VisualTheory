import { useId } from 'react';
import { px } from '../../components/lab-kit/svg-utils';
import type { Matrix } from './model';

interface Props {
  K: Matrix;
  q: readonly number[];
  labels: readonly string[];
  queryLabel: string;
  ariaLabel: string;
  testId?: string;
}

const SIZE = 300;
const LIMIT = 2.5; // the plane shows [-LIMIT, LIMIT] on both axes

/** Arrows in the plane (only for d = 2): the K of every word and the Q of the selected one. */
export default function PlaneVectors({ K, q, labels, queryLabel, ariaLabel, testId }: Props) {
  const id = useId().replace(/:/g, '');
  const scale = SIZE / (2 * LIMIT);
  const X = (v: number) => SIZE / 2 + v * scale;
  const Y = (v: number) => SIZE / 2 - v * scale;
  const tip = (v: readonly number[]) => [X(v[0]), Y(v[1])] as const;
  // Labels near the right edge are anchored at their end so they stay inside the plot.
  const labelX = (x: number) => (x > SIZE * 0.7 ? { x: px(x - 6), textAnchor: 'end' as const } : { x: px(x + 6) });

  return (
    <svg className="lk-plot sa-plane" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={ariaLabel} data-testid={testId} style={{ aspectRatio: '1' }}>
      <defs>
        <marker id={`${id}-k`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="sa-arrow-k" />
        </marker>
        <marker id={`${id}-q`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="sa-arrow-q" />
        </marker>
      </defs>
      <rect className="lk-plot-bg" width={SIZE} height={SIZE} />
      <g aria-hidden="true">
        <line className="sa-plane-axis" x1={0} x2={SIZE} y1={Y(0)} y2={Y(0)} />
        <line className="sa-plane-axis" x1={X(0)} x2={X(0)} y1={0} y2={SIZE} />
        {K.map((k, j) => {
          const [x, y] = tip(k);
          return (
            <g key={`k${j}`}>
              <line className="sa-arrow-k-line" x1={X(0)} y1={Y(0)} x2={px(x)} y2={px(y)} markerEnd={`url(#${id}-k)`} />
              <text className="sa-plane-label" {...labelX(x)} y={px(y - 6)}>
                {labels[j]}
              </text>
            </g>
          );
        })}
        {(() => {
          const [x, y] = tip(q);
          return (
            <g>
              <line className="sa-arrow-q-line" x1={X(0)} y1={Y(0)} x2={px(x)} y2={px(y)} markerEnd={`url(#${id}-q)`} />
              <text className="sa-plane-label sa-label-selected" {...labelX(x)} y={px(y + 14)}>
                {queryLabel}
              </text>
            </g>
          );
        })()}
      </g>
    </svg>
  );
}
