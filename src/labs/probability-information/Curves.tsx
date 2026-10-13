import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { binaryCrossEntropy, binaryEntropy, type Unit } from './model';

const W = 310;
const H = 230;
const LEFT = 44;
const RIGHT = 12;
const TOP = 16;
const BOTTOM = 44;
const X_TICKS = [0, 0.25, 0.5, 0.75, 1] as const;

interface Props {
  /** P(outcome 1) of the true coin. */
  p: number;
  /** Q(outcome 1) of the model coin; when given, the cross-entropy curve of P against Q is drawn too. */
  q?: number;
  unit: Unit;
  /** Top of the vertical axis, in the chosen unit. A curve stops where it goes above it, marked by an arrow. */
  yMax: number;
  yTicks: readonly number[];
  xLabel: string;
  unitLabel: string;
  /** Short text in the top-left corner (preview only). */
  annotation?: string;
  ariaLabel: string;
  testId?: string;
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** Points of a curve that stay within the plot, split where it leaves through the top, plus the x of each crossing. */
export interface ClippedCurve {
  runs: [number, number][][];
  exits: number[];
}

const within = (v: number, yMax: number) => Number.isFinite(v) && v <= yMax;

/** x in [a, b] where f crosses yMax (one end inside the plot, the other above it), found by bisection. */
function crossing(f: (x: number) => number, a: number, b: number, yMax: number): number {
  const inA = within(f(a), yMax);
  let lo = a;
  let hi = b;
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2;
    if (within(f(mid), yMax) === inA) lo = mid;
    else hi = mid;
  }
  return inA ? lo : hi;
}

/**
 * Samples f on [0, 1] with `samples` + 1 points and drops what lies above yMax (or is infinite), instead of drawing it
 * flat along the top edge, which would read as a plateau. Each run ends exactly at yMax where the curve leaves the plot.
 */
export function clipCurve(f: (x: number) => number, samples: number, yMax: number): ClippedCurve {
  const runs: [number, number][][] = [];
  const exits: number[] = [];
  let run: [number, number][] = [];
  let prevX = 0;
  let prevIn = false;
  for (let i = 0; i <= samples; i += 1) {
    const xv = i / samples;
    const v = f(xv);
    const inside = within(v, yMax);
    if (i > 0 && inside !== prevIn) {
      const xc = crossing(f, prevX, xv, yMax);
      exits.push(xc);
      if (inside) run.push([xc, yMax]);
      else {
        run.push([xc, yMax]);
        runs.push(run);
        run = [];
      }
    }
    if (inside) run.push([xv, Math.max(0, v)]);
    prevX = xv;
    prevIn = inside;
  }
  if (run.length > 0) runs.push(run);
  return { runs, exits };
}

/**
 * Entropy of a coin as a function of its bias (and, optionally, the cross-entropy of the current coin P against a
 * model coin whose bias varies). The cross-entropy grows to infinity at the ends: the curve stops at the top edge with an
 * upward arrow there, never an infinite coordinate.
 */
export default function Curves({ p, q, unit, yMax, yTicks, xLabel, unitLabel, annotation, ariaLabel, testId }: Props) {
  const pp = clamp01(p);
  const x = (v: number) => LEFT + clamp01(v) * (W - LEFT - RIGHT);
  const y = (v: number) => H - BOTTOM - (Math.min(yMax, Math.max(0, Number.isFinite(v) ? v : yMax)) / yMax) * (H - TOP - BOTTOM);

  const entropyPath = polylinePath(Array.from({ length: 101 }, (_, i) => [x(i / 100), y(binaryEntropy(i / 100, unit))] as const));
  const cross = q === undefined ? undefined : clipCurve((v) => binaryCrossEntropy(pp, v, unit), 200, yMax);
  const crossPaths = cross === undefined ? [] : cross.runs.map((run) => polylinePath(run.map(([a, b]) => [x(a), y(b)] as const)));

  const qq = q === undefined ? undefined : clamp01(q);
  const crossNow = qq === undefined ? undefined : binaryCrossEntropy(pp, qq, unit);
  const qLabelAnchor = qq !== undefined && qq > 0.8 ? 'end' : 'start';

  return (
    <svg className="lk-plot pi-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="pi-grid" x1={LEFT} x2={W - RIGHT} y1={px(y(v))} y2={px(y(v))} />
            <text className="pi-axis-text" x={LEFT - 6} y={Number(px(y(v))) + 4} textAnchor="end">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {X_TICKS.map((v) => (
          <text key={`x${v}`} className="pi-axis-text" x={px(x(v))} y={H - BOTTOM + 16} textAnchor="middle">
            {v}
          </text>
        ))}
        <line className="pi-axis" x1={LEFT} x2={W - RIGHT} y1={H - BOTTOM} y2={H - BOTTOM} />
        <line className="pi-axis" x1={LEFT} x2={LEFT} y1={TOP} y2={H - BOTTOM} />
        <text className="pi-axis-text" x={4} y={12}>
          {unitLabel}
        </text>
        <text className="pi-axis-text" x={px((LEFT + W - RIGHT) / 2)} y={H - 10} textAnchor="middle">
          {xLabel}
        </text>

        <path className="pi-curve-h" d={entropyPath} />
        {crossPaths.map((d, i) => d !== '' && <path key={`ce${i}`} className="pi-curve-ce" d={d} />)}
        {cross?.exits.map((v, i) => {
          const cx = Number(px(x(v)));
          return (
            <path
              key={`up${i}`}
              className="pi-clip-arrow"
              data-testid="lab-curve-clip"
              d={`M${px(cx - 5)} ${px(TOP + 1)}L${px(cx)} ${px(TOP - 7)}L${px(cx + 5)} ${px(TOP + 1)}Z`}
            />
          );
        })}

        <line className="pi-guide" x1={px(x(pp))} x2={px(x(pp))} y1={H - BOTTOM} y2={px(y(binaryEntropy(pp, unit)))} />
        <circle className="pi-dot-p" cx={px(x(pp))} cy={px(y(binaryEntropy(pp, unit)))} r={5.5} />
        {qq !== undefined && crossNow !== undefined && (
          <>
            <circle className="pi-dot-q" cx={px(x(qq))} cy={px(y(crossNow))} r={5.5} />
            {!Number.isFinite(crossNow) && (
              <text className="pi-value pi-value-bad" x={Number(px(x(qq))) + (qLabelAnchor === 'end' ? -10 : 10)} y={TOP + 16} textAnchor={qLabelAnchor}>
                ∞
              </text>
            )}
          </>
        )}
        {annotation !== undefined && (
          <text className="pi-annot" x={LEFT + 8} y={TOP + 16}>
            {annotation}
          </text>
        )}
      </g>
    </svg>
  );
}
