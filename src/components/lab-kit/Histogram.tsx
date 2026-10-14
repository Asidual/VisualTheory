import { scaleLinear } from 'd3';
import { formatNumber } from './format';
import { polylinePath, px } from './svg-utils';
import { useMeasuredWidth } from './useMeasuredWidth';

export interface Bin {
  x0: number;
  x1: number;
  count: number;
  /** count / (total · bin width): comparable with a probability density curve. */
  density: number;
}

/** Splits [lo, hi] into `bins` equal bins. Samples outside the domain (or not finite) are counted in `outside`. */
export function binSamples(samples: readonly number[], domain: readonly [number, number], bins: number): { bins: Bin[]; outside: number } {
  const [lo, hi] = domain;
  const n = Math.max(1, Math.floor(bins));
  const w = (hi - lo) / n;
  const counts = new Array<number>(n).fill(0);
  let outside = 0;
  for (const s of samples) {
    if (!Number.isFinite(s) || s < lo || s > hi) {
      outside += 1;
      continue;
    }
    counts[Math.min(n - 1, Math.floor((s - lo) / w))] += 1;
  }
  const total = samples.length || 1;
  return {
    bins: counts.map((count, k) => ({ x0: lo + k * w, x1: lo + (k + 1) * w, count, density: count / (total * w) })),
    outside,
  };
}

type Point = readonly [number, number];

interface Props {
  samples: readonly number[];
  domain: readonly [number, number];
  bins?: number;
  /** 'density' (default) can be compared with a density curve; 'count' shows raw counts. */
  yMode?: 'density' | 'count';
  /** Color class of the bars; default `--accent`. */
  className?: string;
  /** Curves drawn over the bars (e.g. the true density), each with its color class. */
  curves?: readonly { points: readonly Point[]; className: string; label: string }[];
  /** Fixed top of the y axis, so the bars do not jump while samples arrive. */
  yMax?: number;
  xLabel: string;
  yLabel: string;
  ariaLabel: string;
  testId?: string;
}

const H = 220;
const M = { top: 12, right: 12, bottom: 38, left: 46 };

/** Histogram of samples (vertical bars), optionally with density curves on top. Drawn at the measured width. */
export default function Histogram({
  samples,
  domain,
  bins = 30,
  yMode = 'density',
  className,
  curves = [],
  yMax,
  xLabel,
  yLabel,
  ariaLabel,
  testId,
}: Props) {
  const { ref, width } = useMeasuredWidth(400, 260, 640);
  const { bins: data } = binSamples(samples, domain, bins);
  const value = (b: Bin) => (yMode === 'density' ? b.density : b.count);
  const top = yMax ?? Math.max(1e-9, ...data.map(value), ...curves.flatMap((c) => c.points.map((p) => (Number.isFinite(p[1]) ? p[1] : 0))));
  const x = scaleLinear().domain(domain).range([M.left, width - M.right]);
  const y = scaleLinear().domain([0, top]).nice().range([H - M.bottom, M.top]);

  return (
    <div ref={ref} className="lk-histogram-box">
      <svg className="lk-plot lk-histogram" viewBox={`0 0 ${width} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={H} />
        <g aria-hidden="true">
          {y.ticks(4).map((v) => (
            <g key={`y${v}`}>
              <line className="lk-grid-line" x1={M.left} x2={width - M.right} y1={px(y(v))} y2={px(y(v))} />
              <text className="lk-tick-text" x={M.left - 6} y={Number(px(y(v))) + 3} textAnchor="end">
                {formatNumber(v, 2)}
              </text>
            </g>
          ))}
          {x.ticks(width < 360 ? 4 : 6).map((v) => (
            <text key={`x${v}`} className="lk-tick-text" x={px(x(v))} y={H - M.bottom + 15} textAnchor="middle">
              {formatNumber(v, 3)}
            </text>
          ))}
          <g className={className ?? 'lk-bar-default'}>
            {data.map((b, k) => {
              const h = Math.max(0, y(0) - y(Math.min(value(b), y.domain()[1])));
              return h > 0 ? (
                <rect key={k} className="lk-hist-bar" x={px(x(b.x0) + 0.5)} y={px(y(0) - h)} width={Math.max(0, x(b.x1) - x(b.x0) - 1)} height={px(h)} />
              ) : null;
            })}
          </g>
          {curves.map((c, i) => (
            <g key={i} className={c.className}>
              <path className="lk-line" fill="none" d={polylinePath(c.points.map(([cx, cy]) => [x(cx), y(Math.min(cy, y.domain()[1]))] as const))} />
            </g>
          ))}
          <line className="lk-axis-line" x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} />
          <text className="lk-axis-label" x={(M.left + width - M.right) / 2} y={H - 4} textAnchor="middle">
            {xLabel}
          </text>
          <text className="lk-axis-label" transform={`translate(12 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
            {yLabel}
          </text>
        </g>
      </svg>
    </div>
  );
}
