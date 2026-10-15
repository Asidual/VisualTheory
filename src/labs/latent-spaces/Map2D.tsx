import { useMemo, type MouseEvent as ReactMouseEvent } from 'react';
import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { fitBounds } from './model';

interface Props {
  /** n x 2; null when there is nothing to draw yet. */
  map: Float64Array | null;
  n: number;
  colors: readonly string[];
  fade: readonly number[];
  probe: number;
  neighbours: readonly number[];
  /** `pca` draws the labels of the two axes in the corners; `none` (t-SNE) draws none, because its axes mean nothing. */
  axes: 'pca' | 'none';
  ariaLabel: string;
  emptyText: string;
  testId?: string;
  /** Radius of a dot. */
  dot?: number;
  onPick?(index: number): void;
}

const MARGIN = 16;
const PICK_RADIUS = 14;

/** The 2D map (PCA or t-SNE), fitted to the chart at every frame, drawn at the measured width of its column. */
export default function Map2D({ map, n, colors, fade, probe, neighbours, axes, ariaLabel, emptyText, testId = 'lab-map', dot = 3, onPick }: Props) {
  const { ref, width } = useMeasuredWidth(360, 240, 520);
  const size = width;

  const placed = useMemo(() => {
    if (!map) return null;
    const { cx, cy, half } = fitBounds(map, n);
    const scale = (size / 2 - MARGIN) / half;
    const xy = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) {
      xy[2 * i] = size / 2 + (map[2 * i] - cx) * scale;
      xy[2 * i + 1] = size / 2 - (map[2 * i + 1] - cy) * scale;
    }
    return xy;
  }, [map, n, size]);

  const onClick = (event: ReactMouseEvent<SVGSVGElement>) => {
    if (!onPick || !placed) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const k = size / (rect.width || size);
    const x = (event.clientX - rect.left) * k;
    const y = (event.clientY - rect.top) * k;
    let best = -1;
    let bestDist = PICK_RADIUS;
    for (let i = 0; i < n; i++) {
      const dist = Math.hypot(placed[2 * i] - x, placed[2 * i + 1] - y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best >= 0) onPick(best);
  };

  return (
    <div ref={ref} className="ls-chart-box">
      <svg className="lk-plot ls-plot ls-plot-2d" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} data-testid={testId} onClick={onPick ? onClick : undefined}>
        <rect className="lk-plot-bg" width={size} height={size} />
        {!placed && (
          <text className="ls-empty" x={px(size / 2)} y={px(size / 2)} textAnchor="middle">
            {emptyText}
          </text>
        )}
        {placed && (
          <g aria-hidden="true">
            {axes === 'pca' && (
              <>
                <text className="ls-axis-label ls-axis-label-edge" x={px(size - 8)} y={px(size - 8)} textAnchor="end">
                  PC1 →
                </text>
                <text className="ls-axis-label ls-axis-label-edge" x={px(8)} y={px(18)} textAnchor="start">
                  ↑ PC2
                </text>
              </>
            )}
            {Array.from({ length: n }, (_, i) => (
              <circle key={i} className="ls-dot" cx={px(placed[2 * i])} cy={px(placed[2 * i + 1])} r={dot} style={{ fill: colors[i], opacity: fade[i] }} />
            ))}
            {neighbours.map((i) => (
              <circle key={`nb-${i}`} className="ls-ring-neighbour" cx={px(placed[2 * i])} cy={px(placed[2 * i + 1])} r={dot + 3} />
            ))}
            {probe >= 0 && probe < n && <circle className="ls-ring-probe" cx={px(placed[2 * probe])} cy={px(placed[2 * probe + 1])} r={dot + 6} />}
          </g>
        )}
      </svg>
    </div>
  );
}
