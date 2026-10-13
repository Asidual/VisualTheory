import { useId, type PointerEvent } from 'react';
import { polylinePath } from '../../components/lab-kit/svg-utils';
import { DOMAIN, decisionLine, positiveRegion, preactivation, type Params, type Sample } from './model';

const SIZE = 400;
const LEFT = 34;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 34;
const PLOT_W = SIZE - LEFT - RIGHT;
const PLOT_H = SIZE - TOP - BOTTOM;
const TICKS = [-0.5, 0, 0.5, 1, 1.5];

const sx = (x: number) => LEFT + ((x - DOMAIN.x[0]) / (DOMAIN.x[1] - DOMAIN.x[0])) * PLOT_W;
const sy = (y: number) => TOP + PLOT_H - ((y - DOMAIN.y[0]) / (DOMAIN.y[1] - DOMAIN.y[0])) * PLOT_H;
const ux = (px: number) => DOMAIN.x[0] + ((px - LEFT) / PLOT_W) * (DOMAIN.x[1] - DOMAIN.x[0]);
const uy = (py: number) => DOMAIN.y[0] + ((TOP + PLOT_H - py) / PLOT_H) * (DOMAIN.y[1] - DOMAIN.y[0]);

interface Props {
  samples: readonly Sample[];
  params: Params;
  /** Earlier positions of the line, oldest first. */
  trail?: readonly Params[];
  /** Indices of misclassified samples. */
  wrong: ReadonlySet<number>;
  /** Index of the sample used by the last update. */
  last?: number | null;
  /** Called with domain coordinates while the learner drags on the chart. */
  onDrag?(x: number, y: number): void;
  ariaLabel: string;
  testId?: string;
  /** Titles of the two classes for the point tooltips. */
  classNames: [string, string];
}

function linePath(p: Params): string {
  const line = decisionLine(p, DOMAIN);
  if (!line) return '';
  return polylinePath(line.map(([x, y]) => [sx(x), sy(y)] as const));
}

/** Scatter of the labelled points with the decision line, the region of answer 1 and the weight vector. */
export default function PerceptronPlot({ samples, params, trail = [], wrong, last = null, onDrag, ariaLabel, testId, classNames }: Props) {
  const clipId = `pc-clip${useId().replace(/:/g, '')}`;

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    if (!onDrag) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const x = ux(((event.clientX - rect.left) / rect.width) * SIZE);
    const y = uy(((event.clientY - rect.top) / rect.height) * SIZE);
    onDrag(Math.round(x * 100) / 100, Math.round(y * 100) / 100);
  };

  const region = positiveRegion(params, DOMAIN);
  const norm = Math.hypot(params.w1, params.w2);
  let arrow: { x1: number; y1: number; x2: number; y2: number; head: string } | null = null;
  if (norm > 0) {
    // Foot of the perpendicular from the middle of the box to the line, then 0.3 units along w.
    const cx = (DOMAIN.x[0] + DOMAIN.x[1]) / 2;
    const cy = (DOMAIN.y[0] + DOMAIN.y[1]) / 2;
    const k = preactivation(params, [cx, cy]) / (norm * norm);
    const ax = cx - k * params.w1;
    const ay = cy - k * params.w2;
    const dx = (params.w1 / norm) * 0.3;
    const dy = (params.w2 / norm) * 0.3;
    const x1 = sx(ax);
    const y1 = sy(ay);
    const x2 = sx(ax + dx);
    const y2 = sy(ay + dy);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const h = 9;
    const left = [x2 - h * Math.cos(angle - 0.45), y2 - h * Math.sin(angle - 0.45)];
    const right = [x2 - h * Math.cos(angle + 0.45), y2 - h * Math.sin(angle + 0.45)];
    arrow = { x1, y1, x2, y2, head: `M${x2} ${y2}L${left[0]} ${left[1]}L${right[0]} ${right[1]}Z` };
  }

  return (
    <svg
      className={`pc-plot${onDrag ? ' pc-pickable' : ''}`}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
      onPointerDown={(event) => {
        if (!onDrag) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pick(event);
      }}
      onPointerMove={(event) => {
        if (event.buttons === 1) pick(event);
      }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={LEFT} y={TOP} width={PLOT_W} height={PLOT_H} />
        </clipPath>
      </defs>
      <rect className="pc-bg" x={LEFT} y={TOP} width={PLOT_W} height={PLOT_H} />
      <g aria-hidden="true">
        {TICKS.map((v) => (
          <g key={v}>
            <line className="pc-grid" x1={sx(v)} x2={sx(v)} y1={TOP} y2={TOP + PLOT_H} />
            <line className="pc-grid" x1={LEFT} x2={LEFT + PLOT_W} y1={sy(v)} y2={sy(v)} />
            <text className="pc-tick" x={sx(v)} y={TOP + PLOT_H + 14} textAnchor="middle">
              {v}
            </text>
            <text className="pc-tick" x={LEFT - 6} y={sy(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text className="pc-axis-label" x={LEFT + PLOT_W / 2} y={SIZE - 4} textAnchor="middle">
          x₁
        </text>
        <text className="pc-axis-label" transform={`translate(11 ${TOP + PLOT_H * 0.3}) rotate(-90)`} textAnchor="middle">
          x₂
        </text>
      </g>
      <g clipPath={`url(#${clipId})`}>
        {region.length >= 3 && (
          <path className="pc-region" d={`${polylinePath(region.map(([x, y]) => [sx(x), sy(y)] as const))}Z`} aria-hidden="true" />
        )}
        {trail.map((p, i) => (
          <path key={i} className="pc-trail" d={linePath(p)} aria-hidden="true" />
        ))}
        <path className="pc-line" d={linePath(params)} aria-hidden="true" />
        {arrow && (
          <g className="pc-arrow" aria-hidden="true">
            <line x1={arrow.x1} y1={arrow.y1} x2={arrow.x2} y2={arrow.y2} />
            <path d={arrow.head} />
          </g>
        )}
        {samples.map((s, i) => {
          const cx = sx(s.x[0]);
          const cy = sy(s.x[1]);
          const z = preactivation(params, s.x);
          return (
            <g key={i} className={`pc-point pc-point-${s.y}`}>
              <title>{`(${s.x[0]}, ${s.x[1]}) · ${classNames[s.y]} · z = ${Math.round(z * 100) / 100}`}</title>
              {last === i && <circle className="pc-last" cx={cx} cy={cy} r={15} />}
              {wrong.has(i) && <circle className="pc-wrong" cx={cx} cy={cy} r={12} />}
              {s.y === 1 ? (
                <circle className="pc-mark" cx={cx} cy={cy} r={7} />
              ) : (
                <rect className="pc-mark" x={cx - 6.5} y={cy - 6.5} width={13} height={13} />
              )}
            </g>
          );
        })}
      </g>
      <rect className="pc-frame" x={LEFT} y={TOP} width={PLOT_W} height={PLOT_H} aria-hidden="true" />
    </svg>
  );
}
