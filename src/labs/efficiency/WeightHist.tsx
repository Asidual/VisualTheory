import { scaleLinear } from 'd3';
import { binSamples } from '../../components/lab-kit/Histogram';
import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { formatNumber } from '../../components/lab-kit/format';
import { qmaxOf, type QuantResult } from './quant';

export const VIEW = 0.1;
const BINS = 40;
const Y_MAX = 60;
const H = 250;
const M = { top: 14, right: 12, bottom: 64, left: 44 };

interface Props {
  weights: readonly number[];
  result: QuantResult;
  xLabel: string;
  yLabel: string;
  denseNote: (step: string) => string;
  ariaLabel: string;
  testId?: string;
}

/** Levels k · scale of one scale factor that fall inside the view. */
function levelsOf(scale: number, bits: number): number[] {
  const qmax = qmaxOf(bits);
  const out: number[] = [];
  for (let k = -qmax; k <= qmax; k++) {
    const v = k * scale;
    if (Math.abs(v) <= VIEW) out.push(v);
  }
  return out;
}

/** Histogram of the weights (bars) and of the quantized weights (line), with the available levels as ticks. */
export default function WeightHist({ weights, result, xLabel, yLabel, denseNote, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(400, 260, 640);
  const original = binSamples(weights, [-VIEW, VIEW], BINS).bins;
  const quantized = binSamples(result.dequantized, [-VIEW, VIEW], BINS).bins;
  const x = scaleLinear().domain([-VIEW, VIEW]).range([M.left, width - M.right]);
  const y = scaleLinear().domain([0, Y_MAX]).range([H - M.bottom, M.top]);

  // One row of ticks for the tensor (or for the group with the median scale), a second one for the largest scale.
  const sorted = result.scales.map((s, i) => [s, i] as const).sort((a, b) => a[0] - b[0]);
  const typical = sorted[Math.floor((sorted.length - 1) / 2)][0];
  const largest = sorted[sorted.length - 1][0];
  const second = result.scales.length > 1 && largest > 1.5 * typical;
  const rows = [
    { scale: typical, className: 'ef-tick-a' },
    ...(second ? [{ scale: largest, className: 'ef-tick-b' }] : []),
  ];
  const stepOf = (scale: number) => scale * (width - M.left - M.right) / (2 * VIEW);
  const tooDense = rows.some((r) => stepOf(r.scale) < 3);

  const stepsPath = quantized
    .map((b, k) => {
      const top = px(y(Math.min(b.count, Y_MAX)));
      return `${k === 0 ? 'M' : 'L'}${px(x(b.x0))} ${top}L${px(x(b.x1))} ${top}`;
    })
    .join('');

  return (
    <div ref={ref} className="lk-histogram-box">
      <svg className="lk-plot lk-histogram" viewBox={`0 0 ${width} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={H} />
        <g aria-hidden="true">
          {[0, 20, 40, 60].map((v) => (
            <g key={`y${v}`}>
              <line className="ef-grid-line" x1={M.left} x2={width - M.right} y1={px(y(v))} y2={px(y(v))} />
              <text className="ef-axis-text" x={M.left - 6} y={Number(px(y(v))) + 3} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[-0.1, -0.05, 0, 0.05, 0.1].map((v) => (
            <text key={`x${v}`} className="ef-axis-text" x={px(x(v))} y={H - M.bottom + 14} textAnchor="middle">
              {formatNumber(v, 2)}
            </text>
          ))}
          {original.map((b, k) => {
            const h = Math.max(0, y(0) - y(Math.min(b.count, Y_MAX)));
            return h > 0 ? <rect key={k} className="ef-hist-bar" x={px(x(b.x0) + 0.5)} y={px(y(0) - h)} width={px(Math.max(0, x(b.x1) - x(b.x0) - 1))} height={px(h)} /> : null;
          })}
          <path className="ef-hist-quant" d={stepsPath} />
          {quantized.map((b, k) =>
            b.count > Y_MAX ? (
              <text key={`s${k}`} className="ef-spike" x={px((x(b.x0) + x(b.x1)) / 2)} y={px(y(Y_MAX) - 2)} textAnchor="middle">
                {b.count}↑
              </text>
            ) : null,
          )}
          <line className="ef-axis" x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} />
          {!tooDense &&
            rows.map((row, r) =>
              levelsOf(row.scale, result.bits).map((v) => (
                <line
                  key={`${r}-${v}`}
                  className={row.className}
                  x1={px(x(v))}
                  x2={px(x(v))}
                  y1={H - M.bottom + 20 + r * 10}
                  y2={H - M.bottom + 28 + r * 10}
                />
              )),
            )}
          {tooDense && (
            <text className="ef-axis-text" x={M.left} y={H - M.bottom + 34}>
              {denseNote(formatNumber(rows[0].scale, 2))}
            </text>
          )}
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
