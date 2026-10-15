import { useId, useMemo } from 'react';
import { scaleLinear } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import type { Lang } from '../../i18n';
import { MAX_EPOCHS, NOISE_FLOOR, type Run, type Tracking } from './early';
import { fill, strings } from './strings';

const MARGIN = { top: 14, right: 12, bottom: 36, left: 44 };
export const CURVES_HEIGHT = 230;
const X_TICKS = [0, 100, 200, 300, 400, 500];
/** Room (px) a label such as "stop 136" needs next to its line. */
const LABEL_ROOM = 58;

/** Top of the loss axis: the largest loss from epoch 3 on (the first epochs start high and run off the top), in tenths. */
export function lossAxisMax(run: Run): number {
  let max = 0;
  for (let e = Math.min(3, run.epochs); e <= run.epochs; e++) max = Math.max(max, run.trainLoss[e], run.valLoss[e]);
  if (!Number.isFinite(max)) return 1;
  return Math.min(5, Math.max(0.3, Math.ceil(max * 1.05 * 10) / 10));
}

interface Props {
  lang: Lang;
  /** Width of the chart in CSS pixels (the box that holds it, measured). */
  width: number;
  run: Run;
  /** Epoch shown now (0..stop). */
  epoch: number;
  /** Bookkeeping as of `epoch`. */
  now: Tracking;
  /** Outcome of the whole run. */
  final: Tracking;
  ariaLabel: string;
  testId?: string;
}

const pairs = (values: ArrayLike<number>, from: number, to: number): [number, number][] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => [from + i, values[from + i]] as [number, number]);

/** Training and validation loss by epoch, patience window, best epoch (diamond) and stop epoch. Drawn at the real width. */
export default function CurvesChart({ lang, width, run, epoch, now, final, ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const W = Math.max(220, Math.round(width));
  const H = CURVES_HEIGHT;
  const yMax = useMemo(() => lossAxisMax(run), [run]);
  const x = useMemo(() => scaleLinear().domain([0, MAX_EPOCHS]).range([MARGIN.left, W - MARGIN.right]), [W]);
  const y = useMemo(() => scaleLinear().domain([0, yMax]).range([H - MARGIN.bottom, MARGIN.top]), [H, yMax]);
  const yTicks = useMemo(() => y.ticks(4), [y]);

  const stopEpoch = final.stopEpoch;
  const atEnd = epoch >= stopEpoch;
  const solidTo = Math.min(epoch, stopEpoch);
  const toPath = (points: [number, number][]) => polylinePath(points.map(([e, v]) => [x(e), y(v)] as const));
  const trainPath = toPath(pairs(run.trainLoss, 0, solidTo));
  const valPath = toPath(pairs(run.valLoss, 0, solidTo));
  const ghost = atEnd && stopEpoch < run.epochs;
  const trainGhost = ghost ? toPath(pairs(run.trainLoss, stopEpoch, run.epochs)) : '';
  const valGhost = ghost ? toPath(pairs(run.valLoss, stopEpoch, run.epochs)) : '';

  const best = now.bestEpoch;
  const bestX = best > 0 ? Number(px(x(best))) : 0;
  const bestY = best > 0 ? Number(px(y(Math.min(yMax, run.valLoss[best])))) : 0;
  const bandTo = Math.min(epoch, stopEpoch);
  const showBand = best > 0 && bandTo > best;
  const floorY = NOISE_FLOOR < yMax ? Number(px(y(NOISE_FLOOR))) : null;
  const showStop = atEnd && final.stopped;
  const stopX = Number(px(x(stopEpoch)));
  const plotBottom = H - MARGIN.bottom;
  const bestLeft = bestX - MARGIN.left >= LABEL_ROOM;
  const stopRight = stopX + LABEL_ROOM <= W - MARGIN.right;

  return (
    <svg className="lk-plot aes-curves" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={MARGIN.left} y={MARGIN.top} width={W - MARGIN.left - MARGIN.right} height={H - MARGIN.top - MARGIN.bottom} />
        </clipPath>
      </defs>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line className="lk-grid-line" x1={MARGIN.left} x2={W - MARGIN.right} y1={px(y(v))} y2={px(y(v))} />
            <text className="lk-tick-text" x={MARGIN.left - 6} y={Number(px(y(v))) + 3} textAnchor="end">
              {formatNumber(v, 2)}
            </text>
          </g>
        ))}
        {X_TICKS.map((v) => (
          <g key={`x${v}`}>
            <line className="lk-tick-line" x1={px(x(v))} x2={px(x(v))} y1={plotBottom} y2={plotBottom + 4} />
            <text className="lk-tick-text" x={px(x(v))} y={plotBottom + 15} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <line className="lk-axis-line" x1={MARGIN.left} x2={W - MARGIN.right} y1={plotBottom} y2={plotBottom} />
        <line className="lk-axis-line" x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={plotBottom} />
        <text className="lk-axis-label" x={(MARGIN.left + W - MARGIN.right) / 2} y={H - 4} textAnchor="middle">
          {fill(strings.lossAxisX, lang)}
        </text>
        <text className="lk-axis-label" transform={`translate(12 ${(MARGIN.top + plotBottom) / 2}) rotate(-90)`} textAnchor="middle">
          {fill(strings.lossAxisY, lang)}
        </text>
      </g>
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        {floorY !== null && (
          <>
            <line className="aes-floor" x1={MARGIN.left} x2={W - MARGIN.right} y1={floorY} y2={floorY} />
            <text className="aes-floor-label" x={W - MARGIN.right - 4} y={floorY - 4} textAnchor="end">
              {fill(strings.noiseFloorLabel, lang)}
            </text>
          </>
        )}
        {showBand && <rect className="aes-band" x={bestX} y={MARGIN.top} width={Number(px(x(bandTo) - x(best)))} height={plotBottom - MARGIN.top} />}
        {ghost && (
          <>
            <path className="aes-line aes-train aes-ghost" d={trainGhost} />
            <path className="aes-line aes-val aes-ghost" d={valGhost} />
          </>
        )}
        <path className="aes-line aes-train" d={trainPath} />
        <path className="aes-line aes-val" d={valPath} />
        {!atEnd && epoch > 0 && (
          <>
            <line className="lk-cursor-line" x1={px(x(epoch))} x2={px(x(epoch))} y1={MARGIN.top} y2={plotBottom} />
            <circle className="aes-dot aes-train" cx={px(x(epoch))} cy={px(y(Math.min(yMax, run.trainLoss[epoch])))} r={4} />
            <circle className="aes-dot aes-val" cx={px(x(epoch))} cy={px(y(Math.min(yMax, run.valLoss[epoch])))} r={4} />
          </>
        )}
        {showStop && <line className="aes-stop-line" x1={stopX} x2={stopX} y1={MARGIN.top} y2={plotBottom} />}
        {best > 0 && (
          <>
            <line className="aes-best-line" x1={bestX} x2={bestX} y1={bestY} y2={plotBottom} />
            <path className="aes-best-dot" d={`M${bestX} ${bestY - 6}L${bestX + 6} ${bestY}L${bestX} ${bestY + 6}L${bestX - 6} ${bestY}Z`} />
          </>
        )}
      </g>
      <g aria-hidden="true">
        {best > 0 && (
          <text className="aes-best-label" x={bestX + (bestLeft ? -8 : 8)} y={MARGIN.top + 10} textAnchor={bestLeft ? 'end' : 'start'}>
            {fill(strings.bestLabel, lang)} {best}
          </text>
        )}
        {showStop && (
          <text className="aes-stop-label" x={stopX + (stopRight ? 6 : -6)} y={MARGIN.top + 26} textAnchor={stopRight ? 'start' : 'end'}>
            {fill(strings.stopLabel, lang)} {stopEpoch}
          </text>
        )}
      </g>
    </svg>
  );
}
