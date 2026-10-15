import { useId } from 'react';
import { heatColor } from '../../components/lab-kit/Heatmap';
import { px } from '../../components/lab-kit/svg-utils';
import { GRID_CELLS, HEAT_MAX } from './coupling';

/** The chart shows [-DOMAIN, DOMAIN] on both axes. */
export const DOMAIN = 5;
const TICKS = [-4, -2, 2, 4];
const BAR_AREA = 44;
const MAJOR_EVERY = 5;

interface Props {
  /** Side of the square plot, in px. */
  size: number;
  /** Warped vertices, row-major, (GRID_CELLS + 1)^2 pairs. */
  vertices: ArrayLike<number>;
  /** Cumulative ln|det| of each cell (GRID_CELLS^2 values), or null to leave the cells uncolored. */
  cellLogDet: ArrayLike<number> | null;
  /** Flat positions of the transported samples. */
  samples: ArrayLike<number>;
  /** Index of the numbered sample (point 1). */
  point?: number;
  colorBarLabel: string;
  ariaLabel: string;
  testId?: string;
}

/**
 * The base grid after some layers of the flow: cells colored by the cumulative ln|det| (fixed color domain), grid lines
 * (the ones at z = 0 and every 1.5 thicker), the transported Gaussian samples and the numbered point 1.
 */
export default function WarpChart({ size, vertices, cellLogDet, samples, point = 0, colorBarLabel, ariaLabel, testId }: Props) {
  const id = useId().replace(/:/g, '');
  const clipId = `fl-clip${id}`;
  const gradId = `fl-grad${id}`;
  const n = GRID_CELLS + 1;
  const sx = (v: number) => ((v + DOMAIN) / (2 * DOMAIN)) * size;
  const sy = (v: number) => ((DOMAIN - v) / (2 * DOMAIN)) * size;
  const vx = (i: number, j: number) => sx(vertices[2 * (j * n + i)]);
  const vy = (i: number, j: number) => sy(vertices[2 * (j * n + i) + 1]);
  const finite = (i: number, j: number) => Number.isFinite(vx(i, j)) && Number.isFinite(vy(i, j));

  const cells: { d: string; fill: string }[] = [];
  if (cellLogDet) {
    for (let j = 0; j < GRID_CELLS; j++) {
      for (let i = 0; i < GRID_CELLS; i++) {
        if (![finite(i, j), finite(i + 1, j), finite(i + 1, j + 1), finite(i, j + 1)].every(Boolean)) continue;
        const d = `M${px(vx(i, j))} ${px(vy(i, j))}L${px(vx(i + 1, j))} ${px(vy(i + 1, j))}L${px(vx(i + 1, j + 1))} ${px(vy(i + 1, j + 1))}L${px(vx(i, j + 1))} ${px(vy(i, j + 1))}Z`;
        cells.push({ d, fill: heatColor(cellLogDet[j * GRID_CELLS + i], [-HEAT_MAX, HEAT_MAX], 'diverging') });
      }
    }
  }

  let minor = '';
  let major = '';
  const line = (points: [number, number][]) => points.map(([x, y], k) => `${k === 0 ? 'M' : 'L'}${px(x)} ${px(y)}`).join('');
  for (let j = 0; j < n; j++) {
    const row = Array.from({ length: n }, (_, i) => [vx(i, j), vy(i, j)] as [number, number]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (j % MAJOR_EVERY === 0) major += line(row);
    else minor += line(row);
  }
  for (let i = 0; i < n; i++) {
    const column = Array.from({ length: n }, (_, j) => [vx(i, j), vy(i, j)] as [number, number]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (i % MAJOR_EVERY === 0) major += line(column);
    else minor += line(column);
  }

  const dots: { x: number; y: number }[] = [];
  for (let i = 0; i + 1 < samples.length; i += 2) {
    const x = samples[i];
    const y = samples[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > DOMAIN || Math.abs(y) > DOMAIN) continue;
    if (i / 2 !== point) dots.push({ x: sx(x), y: sy(y) });
  }
  const px1 = samples[2 * point];
  const py1 = samples[2 * point + 1];
  const showPoint = Number.isFinite(px1) && Number.isFinite(py1) && Math.abs(px1) <= DOMAIN && Math.abs(py1) <= DOMAIN;

  const barLeft = 8;
  const barWidth = Math.max(80, size - 16);
  const height = size + (cellLogDet ? BAR_AREA : 0);

  return (
    <svg className="fl-chart" viewBox={`0 0 ${size} ${height}`} width={size} height={height} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={size} height={size} />
        </clipPath>
        <linearGradient id={gradId}>
          {Array.from({ length: 11 }, (_, k) => (
            <stop key={k} offset={`${k * 10}%`} stopColor={heatColor(-HEAT_MAX + (2 * HEAT_MAX * k) / 10, [-HEAT_MAX, HEAT_MAX], 'diverging')} />
          ))}
        </linearGradient>
      </defs>
      <g aria-hidden="true">
        <line className="fl-axis-strong" x1={px(sx(0))} x2={px(sx(0))} y1={0} y2={size} />
        <line className="fl-axis-strong" x1={0} x2={size} y1={px(sy(0))} y2={px(sy(0))} />
        {TICKS.map((tick) => (
          <g key={tick}>
            <text className="fl-tick" x={px(sx(tick))} y={size - 4} textAnchor="middle">
              {tick < 0 ? `−${-tick}` : tick}
            </text>
            <text className="fl-tick" x={4} y={px(sy(tick) - 3)}>
              {tick < 0 ? `−${-tick}` : tick}
            </text>
          </g>
        ))}
        <g clipPath={`url(#${clipId})`}>
          {cells.map((cell, k) => (
            <path key={k} d={cell.d} fill={cell.fill} />
          ))}
          <path className="fl-grid" d={minor} />
          <path className="fl-grid-major" d={major} />
          {dots.map((dot, k) => (
            <circle key={k} className="fl-sample" cx={px(dot.x)} cy={px(dot.y)} r={2.75} />
          ))}
        </g>
        {showPoint && (
          <g>
            <circle className="fl-point1" cx={px(sx(px1))} cy={px(sy(py1))} r={5.5} />
            <text className="fl-label" x={px(Math.min(size - 10, sx(px1) + 8))} y={px(Math.max(12, sy(py1) - 7))}>
              1
            </text>
          </g>
        )}
        {cellLogDet && (
          <g transform={`translate(${barLeft} ${size + 8})`}>
            <rect width={barWidth} height={10} fill={`url(#${gradId})`} rx={2} />
            <text className="fl-tick" x={0} y={24}>
              {`−${HEAT_MAX}`}
            </text>
            <text className="fl-tick" x={barWidth} y={24} textAnchor="end">
              {`+${HEAT_MAX}`}
            </text>
            <text className="fl-scale-title" x={barWidth / 2} y={24} textAnchor="middle">
              {colorBarLabel}
            </text>
          </g>
        )}
      </g>
    </svg>
  );
}
