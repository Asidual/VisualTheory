import { useId } from 'react';
import { scaleLinear } from 'd3';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { BIN_WIDTH, DOMAIN_1D, type DensityView } from './view';

const MARGIN = { top: 10, right: 12, left: 40 };
const GAP = 22;
const AXIS_H = 30;
const X_TICKS = [-2, 0, 2, 4, 6];

export interface DensityLabels {
  density: string;
  discriminator: string;
  x: string;
}

interface Props {
  view: DensityView;
  width: number;
  labels: DensityLabels;
  showArrows: boolean;
  showOptimal: boolean;
  ariaLabel: string;
  testId?: string;
}

const minus = (v: number) => String(v).replace('-', '−');

/**
 * Two stacked panels sharing the x axis. Top: the real density (line) and the histogram of the generated points (bars).
 * Bottom: the discriminator D(x) (solid), the optimal discriminator p_data/(p_data + p_g) (dashed) and, optionally,
 * arrows that show where the generator's gradient pushes the generated points. Drawn at the measured width.
 */
export default function DensityChart({ view, width, labels, showArrows, showOptimal, ariaLabel, testId }: Props) {
  const clipId = `gan-clip-${useId().replace(/:/g, '')}`;
  const plotLeft = MARGIN.left;
  const plotRight = width - MARGIN.right;
  const h1 = Math.max(100, Math.min(170, Math.round(width * 0.36)));
  const h2 = Math.max(76, Math.min(120, Math.round(width * 0.26)));
  const top1 = MARGIN.top;
  const bottom1 = top1 + h1;
  const top2 = bottom1 + GAP;
  const bottom2 = top2 + h2;
  const height = bottom2 + AXIS_H;

  const x = scaleLinear().domain([DOMAIN_1D[0], DOMAIN_1D[1]]).range([plotLeft, plotRight]);
  const y1 = scaleLinear().domain([0, view.yMax]).range([bottom1, top1]);
  const y2 = scaleLinear().domain([0, 1]).range([bottom2, top2]);
  const densityTicks = y1.ticks(3).filter((v) => v > 0);

  const realPath = polylinePath(Array.from(view.xs, (v, i) => [x(v), Math.max(top1, y1(view.real[i]))] as const));
  const dPath = polylinePath(Array.from(view.xs, (v, i) => [x(v), y2(view.d[i])] as const));
  // The optimal discriminator is undefined where both densities vanish: draw it in separate pieces.
  const pieces: (readonly [number, number])[][] = [];
  let current: (readonly [number, number])[] = [];
  view.dStar.forEach((v, i) => {
    if (Number.isNaN(v)) {
      if (current.length > 0) pieces.push(current);
      current = [];
    } else {
      current.push([x(view.xs[i]), y2(v)] as const);
    }
  });
  if (current.length > 0) pieces.push(current);
  const dStarPath = pieces.map((p) => polylinePath(p)).join('');

  const arrowY = y2(0.09);
  const shafts = view.arrows.map((a) => `M${px(x(a.x))} ${px(arrowY)}L${px(x(a.x + a.dx))} ${px(arrowY)}`).join('');
  const heads = view.arrows
    .map((a) => {
      const tip = x(a.x + a.dx);
      const dir = Math.sign(a.dx);
      return `M${px(tip - dir * 5)} ${px(arrowY - 3.5)}L${px(tip)} ${px(arrowY)}L${px(tip - dir * 5)} ${px(arrowY + 3.5)}`;
    })
    .join('');

  return (
    <div className="gan-chart" role="img" aria-label={ariaLabel} data-testid={testId}>
      <svg className="gan-svg" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect x={plotLeft} y={top1} width={plotRight - plotLeft} height={h1} />
          </clipPath>
        </defs>
        <rect className="gan-bg" x={plotLeft} y={top1} width={plotRight - plotLeft} height={h1} />
        <rect className="gan-bg" x={plotLeft} y={top2} width={plotRight - plotLeft} height={h2} />

        {densityTicks.map((v) => (
          <g key={`d${v}`}>
            <line className="gan-grid" x1={plotLeft} x2={plotRight} y1={px(y1(v))} y2={px(y1(v))} />
            <text className="gan-tick" x={plotLeft - 6} y={Number(px(y1(v))) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[0, 0.5, 1].map((v) => (
          <g key={`p${v}`}>
            <line className={v === 0.5 ? 'gan-half' : 'gan-grid'} x1={plotLeft} x2={plotRight} y1={px(y2(v))} y2={px(y2(v))} />
            <text className="gan-tick" x={plotLeft - 6} y={Number(px(y2(v))) + 4} textAnchor="end">
              {v === 0.5 ? '½' : v}
            </text>
          </g>
        ))}
        {X_TICKS.map((v) => (
          <g key={`x${v}`}>
            <line className="gan-tickline" x1={px(x(v))} x2={px(x(v))} y1={bottom2} y2={bottom2 + 4} />
            <text className="gan-tick" x={px(x(v))} y={bottom2 + 17} textAnchor="middle">
              {minus(v)}
            </text>
          </g>
        ))}
        <text className="gan-axis" x={plotLeft + (plotRight - plotLeft) / 2} y={height - 3} textAnchor="middle">
          {labels.x}
        </text>

        <g clipPath={`url(#${clipId})`}>
          {Array.from(view.hist, (v, b) =>
            v > 0 ? (
              <rect
                key={b}
                className="gan-bar"
                x={px(x(DOMAIN_1D[0] + b * BIN_WIDTH))}
                y={px(y1(Math.min(v, view.yMax)))}
                width={px(x(DOMAIN_1D[0] + (b + 1) * BIN_WIDTH) - x(DOMAIN_1D[0] + b * BIN_WIDTH))}
                height={px(bottom1 - y1(Math.min(v, view.yMax)))}
              />
            ) : null,
          )}
          <path className="gan-real-halo" d={realPath} />
          <path className="gan-real" d={realPath} />
        </g>

        {showOptimal && dStarPath !== '' && <path className="gan-dstar" d={dStarPath} />}
        <path className="gan-dcurve" d={dPath} />
        {showArrows && shafts !== '' && (
          <g>
            <path className="gan-arrow-halo" d={shafts + heads} />
            <path className="gan-arrow" d={shafts + heads} />
          </g>
        )}
        {/* the titles go last, with a halo, so that the curves near 1 do not cover them */}
        <text className="gan-panel-title" x={plotLeft + 6} y={top1 + 14}>
          {labels.density}
        </text>
        <text className="gan-panel-title" x={plotLeft + 6} y={top2 + 14}>
          {labels.discriminator}
        </text>
      </svg>
    </div>
  );
}
