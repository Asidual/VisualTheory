import { useId, useMemo, type ReactNode } from 'react';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import {
  FIT,
  FITTED_RANGE,
  GRID_N,
  LOGC,
  RUNS,
  curvePoints,
  envelopePoints,
  humanCount,
  optimalClosedForm,
  optimalLinePoints,
  type Allocation,
} from './model';

const num = (v: number): number => Number(px(v));
const lg = Math.log10;
/** Rough width of one character of the 11px chart labels, to decide where a label fits. */
const LABEL_CHAR_W = 6.6;

/** Linear map of log10(v) from [min, max] to [a, b]. */
const logMap = (min: number, max: number, a: number, b: number) => (v: number) => a + ((lg(v) - lg(min)) / (lg(max) - lg(min))) * (b - a);

/** "10" with a small exponent: the mono and body fonts do not have every superscript digit. */
function PowerTick({ x, y, exponent }: { x: number; y: number; exponent: number }): ReactNode {
  return (
    <text className="lt-tick" x={num(x)} y={num(y)} textAnchor="middle">
      10
      <tspan dy={-4} fontSize="80%">
        {exponent}
      </tspan>
    </text>
  );
}

export interface CurvesLabels {
  xAxis: string;
  yAxis: string;
  optimal: string;
  floor: string;
}

interface CurvesProps {
  logC: number;
  /** log10 of the chosen N (full lab); undefined in the preview. */
  chosenLogN?: number;
  labels: CurvesLabels;
  ariaLabel: string;
  testId?: string;
}

const LOSS_MIN = 1.6;
const LOSS_MAX = 4.5;

/** Loss against compute for models of fixed size, on log-log axes, with the envelope of the minima. */
export function CurvesChart({ logC, chosenLogN, labels, ariaLabel, testId }: CurvesProps) {
  const clipId = `lt${useId().replace(/:/g, '')}`;
  const { ref, width } = useMeasuredWidth(360, 280, 640);
  const height = Math.round(Math.max(230, Math.min(340, width * 0.68)));
  const m = { top: 12, right: 14, bottom: 42, left: 44 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;

  const curves = useMemo(() => GRID_N.map((N) => ({ N, points: curvePoints(N) })), []);
  const envelope = useMemo(() => envelopePoints(), []);
  const chosenN = chosenLogN === undefined ? undefined : 10 ** chosenLogN;
  const chosen = useMemo(() => (chosenN === undefined ? [] : curvePoints(chosenN)), [chosenN]);

  const sx = (x: number) => m.left + ((x - LOGC.min) / (LOGC.max - LOGC.min)) * plotW;
  const sy = (v: number) => m.top + ((Math.log(LOSS_MAX) - Math.log(v)) / (Math.log(LOSS_MAX) - Math.log(LOSS_MIN))) * plotH;
  const project = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => [sx(x), sy(y)] as const);

  const xTicks = [18, 19, 20, 21, 22, 23, 24, 25].filter((e) => width >= 420 || e % 2 === 0);
  const best = optimalClosedForm(10 ** logC);
  const chosenPoint = chosen.find((p) => p[0] === logC);
  const envPoint = envelope.find((p) => p[0] === logC);

  return (
    <div ref={ref} className="lt-box">
      <svg className="lt-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <defs>
          <clipPath id={clipId}>
            <rect x={m.left} y={m.top} width={plotW} height={plotH} />
          </clipPath>
        </defs>
        <g aria-hidden="true">
          {[2, 3, 4].map((v) => (
            <g key={v}>
              <line className="lt-grid" x1={m.left} x2={m.left + plotW} y1={num(sy(v))} y2={num(sy(v))} />
              <text className="lt-tick" x={m.left - 6} y={num(sy(v)) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {xTicks.map((e) => (
            <g key={e}>
              <line className="lt-axis" x1={num(sx(e))} x2={num(sx(e))} y1={m.top + plotH} y2={m.top + plotH + 4} />
              <PowerTick x={sx(e)} y={m.top + plotH + 17} exponent={e} />
            </g>
          ))}
          <line className="lt-axis" x1={m.left} x2={m.left + plotW} y1={m.top + plotH} y2={m.top + plotH} />
          <line className="lt-axis" x1={m.left} x2={m.left} y1={m.top} y2={m.top + plotH} />
          <text className="lt-axis-title" x={num(m.left + plotW / 2)} y={height - 5} textAnchor="middle">
            {labels.xAxis}
          </text>
          <text className="lt-axis-title" transform={`translate(12 ${num(m.top + plotH / 2)}) rotate(-90)`} textAnchor="middle">
            {labels.yAxis}
          </text>
        </g>
        <g clipPath={`url(#${clipId})`} aria-hidden="true">
          <line className="lt-floor" x1={m.left} x2={m.left + plotW} y1={num(sy(FIT.E))} y2={num(sy(FIT.E))} />
          <text className="lt-note" x={m.left + plotW - 4} y={num(sy(FIT.E)) - 4} textAnchor="end">
            {labels.floor}
          </text>
          {curves.map(({ N, points }) => (
            <g key={N}>
              <path className="lt-curve" d={polylinePath(project(points))} />
              {points.length > 0 &&
                (() => {
                  const text = humanCount(N);
                  // A label that would run past the right edge of the plot (the largest model) goes to the left of the curve start.
                  const flip = sx(points[0][0]) + 4 + text.length * LABEL_CHAR_W > m.left + plotW - 2;
                  return (
                    <text
                      className="lt-label lt-label-muted"
                      x={num(sx(points[0][0]) + (flip ? -4 : 4))}
                      y={num(Math.max(m.top + 11, sy(points[0][1]) - 5))}
                      textAnchor={flip ? 'end' : 'start'}
                    >
                      {text}
                    </text>
                  );
                })()}
              {points.find((p) => p[0] === logC) && (
                <circle className="lt-dot-muted" cx={num(sx(logC))} cy={num(sy(points.find((p) => p[0] === logC)![1]))} r={3.5} />
              )}
            </g>
          ))}
          {chosen.length > 0 && <path className="lt-chosen-curve" d={polylinePath(project(chosen))} />}
          <path className="lt-envelope" d={polylinePath(project(envelope))} />
          <line className="lt-cursor" x1={num(sx(logC))} x2={num(sx(logC))} y1={m.top} y2={m.top + plotH} />
          {envPoint && <circle className="lt-dot-path" cx={num(sx(envPoint[0]))} cy={num(sy(envPoint[1]))} r={5} />}
          {chosenPoint && <circle className="lt-dot-start" cx={num(sx(chosenPoint[0]))} cy={num(sy(chosenPoint[1]))} r={5} />}
        </g>
        <text className="lt-label lt-label-path" x={m.left + 6} y={m.top + plotH - 8} aria-hidden="true">
          {labels.optimal}: N* = {humanCount(best.N)}
        </text>
      </svg>
    </div>
  );
}

export interface PlaneLabels {
  xAxis: string;
  yAxis: string;
  fitRange: string;
  rule: string;
  optimal: string;
  chosen: string;
}

interface PlaneProps {
  logC: number;
  chosenLogN: number;
  optimum: Allocation;
  labels: PlaneLabels;
  ariaLabel: string;
  testId?: string;
}

const N_RANGE: [number, number] = [1e7, 1e13];
const D_RANGE: [number, number] = [1e9, 1e14];
/**
 * Per-run label placement (offset from the dot and alignment), chosen by hand because several runs nearly coincide.
 * Chinchilla, LLaMA 65B and Llama 2 70B sit within a few pixels of each other, so the first two labels go to the right
 * of the cluster, away from the line of optima, and the LLaMA 65B one is tied to its dot by a short leader line.
 */
const RUN_LABELS: Record<string, { dx: number; dy: number; anchor: 'start' | 'end'; leader?: boolean }> = {
  gpt3: { dx: -7, dy: -8, anchor: 'end' },
  gopher: { dx: 7, dy: 14, anchor: 'start' },
  chinchilla: { dx: 9, dy: 4, anchor: 'start' },
  llama65: { dx: 12, dy: 18, anchor: 'start', leader: true },
  llama2: { dx: 7, dy: -7, anchor: 'start' },
};

/** The (N, D) plane on log-log axes: line of constant compute, compute-optimal line, the 20 tokens-per-parameter rule and real runs. */
export function PlaneChart({ logC, chosenLogN, optimum, labels, ariaLabel, testId }: PlaneProps) {
  const clipId = `lt${useId().replace(/:/g, '')}`;
  const { ref, width } = useMeasuredWidth(360, 280, 640);
  const height = Math.round(Math.max(280, Math.min(420, width * 0.85)));
  const m = { top: 12, right: 16, bottom: 42, left: 52 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const sx = logMap(N_RANGE[0], N_RANGE[1], m.left, m.left + plotW);
  const sy = logMap(D_RANGE[0], D_RANGE[1], m.top + plotH, m.top);

  const C = 10 ** logC;
  const optLine = useMemo(() => optimalLinePoints(18, 26), []);
  const iso = [N_RANGE[0], N_RANGE[1]].map((N) => [sx(N), sy(C / (6 * N))] as const);
  const rule = [N_RANGE[0], N_RANGE[1]].map((N) => [sx(N), sy(20 * N)] as const);
  const N = 10 ** chosenLogN;
  const D = C / (6 * N);
  const chosenText = `${labels.chosen}: ${humanCount(N)} · ${humanCount(D)}`;
  const optimalText = `${labels.optimal}: ${humanCount(optimum.N)} · ${humanCount(optimum.D)}`;

  const xTicks = [1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13].filter((v) => width >= 420 || lg(v) % 2 !== 0);
  const yTicks = [1e9, 1e10, 1e11, 1e12, 1e13, 1e14];
  const [fN0, fN1] = FITTED_RANGE.N;
  const [fD0, fD1] = FITTED_RANGE.D;

  return (
    <div ref={ref} className="lt-box">
      <svg className="lt-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <defs>
          <clipPath id={clipId}>
            <rect x={m.left} y={m.top} width={plotW} height={plotH} />
          </clipPath>
        </defs>
        <g aria-hidden="true">
          {yTicks.map((v) => (
            <g key={v}>
              <line className="lt-grid" x1={m.left} x2={m.left + plotW} y1={num(sy(v))} y2={num(sy(v))} />
              <text className="lt-tick" x={m.left - 6} y={num(sy(v)) + 4} textAnchor="end">
                {humanCount(v)}
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <g key={v}>
              <line className="lt-grid" x1={num(sx(v))} x2={num(sx(v))} y1={m.top} y2={m.top + plotH} />
              <text className="lt-tick" x={num(sx(v))} y={m.top + plotH + 16} textAnchor="middle">
                {humanCount(v)}
              </text>
            </g>
          ))}
          <line className="lt-axis" x1={m.left} x2={m.left + plotW} y1={m.top + plotH} y2={m.top + plotH} />
          <line className="lt-axis" x1={m.left} x2={m.left} y1={m.top} y2={m.top + plotH} />
          <text className="lt-axis-title" x={num(m.left + plotW / 2)} y={height - 5} textAnchor="middle">
            {labels.xAxis}
          </text>
          <text className="lt-axis-title" transform={`translate(12 ${num(m.top + plotH / 2)}) rotate(-90)`} textAnchor="middle">
            {labels.yAxis}
          </text>
        </g>
        <g clipPath={`url(#${clipId})`} aria-hidden="true">
          <rect className="lt-fit-box" x={num(sx(fN0))} y={num(sy(fD1))} width={num(sx(fN1) - sx(fN0))} height={num(sy(fD0) - sy(fD1))} />
          <text className="lt-note" x={num(sx(fN0) + 4)} y={num(sy(fD0) - 5)}>
            {labels.fitRange}
          </text>
          <path className="lt-rule-line" d={polylinePath(rule)} />
          <path className="lt-iso" d={polylinePath(iso)} />
          <path className="lt-opt-line" d={polylinePath(optLine.map(([n, d]) => [sx(n), sy(d)] as const))} />
          {RUNS.map((run) => {
            const place = RUN_LABELS[run.id];
            const cx = sx(run.N);
            const cy = sy(run.D);
            return (
              <g key={run.id}>
                {place.leader && <line className="lt-leader" x1={num(cx)} y1={num(cy)} x2={num(cx + place.dx - 2)} y2={num(cy + place.dy - 4)} />}
                <text className="lt-label" x={num(cx + place.dx)} y={num(cy + place.dy)} textAnchor={place.anchor}>
                  {run.name}
                </text>
              </g>
            );
          })}
          {RUNS.map((run) => (
            <circle key={run.id} className="lt-run" cx={num(sx(run.N))} cy={num(sy(run.D))} r={4.5} />
          ))}
          <rect
            className="lt-dot-path"
            x={num(sx(optimum.N) - 5.5)}
            y={num(sy(optimum.D) - 5.5)}
            width={11}
            height={11}
            transform={`rotate(45 ${num(sx(optimum.N))} ${num(sy(optimum.D))})`}
          />
          <circle className="lt-dot-start" cx={num(sx(N))} cy={num(sy(D))} r={6} />
        </g>
        <rect
          className="lt-label-bg"
          x={m.left + 2}
          y={m.top + 2}
          width={Math.round(Math.max(chosenText.length, optimalText.length) * LABEL_CHAR_W + 12)}
          height={34}
          rx={4}
          aria-hidden="true"
        />
        <text className="lt-label lt-label-start" x={m.left + 6} y={m.top + 14} aria-hidden="true">
          {chosenText}
        </text>
        <text className="lt-label lt-label-path" x={m.left + 6} y={m.top + 28} aria-hidden="true">
          {optimalText}
        </text>
        <text className="lt-label lt-label-muted" x={num(sx(1e12) - 8)} y={num(sy(2e13) + 15)} textAnchor="end" aria-hidden="true">
          {labels.rule}
        </text>
      </svg>
    </div>
  );
}
