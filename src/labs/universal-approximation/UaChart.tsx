import { useId, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { linearMap, polylinePath, px } from '../../components/lab-kit/svg-utils';
import { formatNumber } from '../../components/lab-kit/format';
import {
  CUSTOM_POINTS,
  DOMAIN,
  EXACT_TOLERANCE,
  POINT_RANGE,
  Y_DOMAIN,
  maxErrorSegment,
  networkCurve,
  pieceCurve,
  pointX,
  targetCurve,
  type Fit,
} from './model';

const W = 340;
const H = 240;
const M = { top: 10, right: 12, bottom: 30, left: 36 };
const X_TICKS = [-2, -1, 0, 1, 2];
const Y_TICKS = [-1, 0, 1];

const sx = linearMap(DOMAIN[0], DOMAIN[1], M.left, W - M.right);
const sy = linearMap(Y_DOMAIN[0], Y_DOMAIN[1], H - M.bottom, M.top);

const round2 = (v: number) => Math.round(v * 100) / 100;

interface Props {
  fit: Fit;
  points: readonly number[];
  showPieces: boolean;
  ariaLabel: string;
  testId?: string;
  /** When given, the control points of the "your curve" target are draggable (and focusable) handles. */
  handles?: {
    onChange(index: number, y: number): void;
    group: string;
    label(index: number, x: string): string;
    valueText(y: string): string;
  };
}

/** Target (dashed), network output (solid), optional pieces, knots on the axis, the point of largest error and the handles. */
export default function UaChart({ fit, points, showPieces, ariaLabel, testId, handles }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);

  const targetPath = useMemo(
    () => polylinePath(targetCurve(fit.target, points).map(([x, y]) => [sx(x), sy(y)] as const)),
    [fit.target, points],
  );
  const networkPath = useMemo(() => polylinePath(networkCurve(fit).map(([x, y]) => [sx(x), sy(y)] as const)), [fit]);
  const piecePaths = useMemo(
    () =>
      showPieces
        ? fit.knots.map((_, j) => polylinePath(pieceCurve(fit, j).map(([x, y]) => [sx(x), sy(y)] as const)))
        : [],
    [fit, showPieces],
  );
  const [segTarget, segNet] = maxErrorSegment(fit, points);
  const showError = fit.maxError >= EXACT_TOLERANCE;
  const errorX = Number(px(sx(fit.maxErrorAt)));

  const valueFromEvent = (clientY: number): number | null => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box || box.height <= 0) return null;
    const svgY = ((clientY - box.top) / box.height) * H;
    const raw = Y_DOMAIN[1] - ((svgY - M.top) / (H - M.top - M.bottom)) * (Y_DOMAIN[1] - Y_DOMAIN[0]);
    return round2(Math.min(POINT_RANGE[1], Math.max(POINT_RANGE[0], raw)));
  };

  const onPointerDown = (index: number) => (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = index;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
    const value = valueFromEvent(event.clientY);
    if (value !== null) handles?.onChange(index, value);
  };
  const onPointerMove = (index: number) => (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current !== index) return;
    const value = valueFromEvent(event.clientY);
    if (value !== null) handles?.onChange(index, value);
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const current = points[index];
    let next: number | null = null;
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowRight':
        next = current + (event.shiftKey ? 0.02 : 0.1);
        break;
      case 'ArrowDown':
      case 'ArrowLeft':
        next = current - (event.shiftKey ? 0.02 : 0.1);
        break;
      case 'PageUp':
        next = current + 0.5;
        break;
      case 'PageDown':
        next = current - 0.5;
        break;
      case 'Home':
        next = POINT_RANGE[1];
        break;
      case 'End':
        next = POINT_RANGE[0];
        break;
    }
    if (next === null) return;
    event.preventDefault();
    const clamped = round2(Math.min(POINT_RANGE[1], Math.max(POINT_RANGE[0], next)));
    if (clamped !== current) handles?.onChange(index, clamped);
  };

  return (
    <div className="ua-chart" ref={wrapRef}>
      <svg className="lk-plot ua-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <defs>
          <clipPath id={clipId}>
            <rect x={M.left} y={M.top} width={W - M.left - M.right} height={H - M.top - M.bottom} />
          </clipPath>
        </defs>
        <rect className="lk-plot-bg" width={W} height={H} />
        <g aria-hidden="true">
          {Y_TICKS.map((v) => (
            <g key={`y${v}`}>
              <line className="lk-grid-line" x1={M.left} x2={W - M.right} y1={px(sy(v))} y2={px(sy(v))} />
              <text className="lk-tick-text" x={M.left - 6} y={Number(px(sy(v))) + 4} textAnchor="end">
                {formatNumber(v)}
              </text>
            </g>
          ))}
          {X_TICKS.map((v) => (
            <g key={`x${v}`}>
              <line className="lk-tick-line" x1={px(sx(v))} x2={px(sx(v))} y1={H - M.bottom} y2={H - M.bottom + 4} />
              <text className="lk-tick-text" x={px(sx(v))} y={H - M.bottom + 17} textAnchor="middle">
                {formatNumber(v)}
              </text>
            </g>
          ))}
          <line className="lk-axis-line" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />
          <line className="lk-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={H - M.bottom} />
          <text className="lk-axis-label" x={(M.left + W - M.right) / 2} y={H - 3} textAnchor="middle">
            x
          </text>
          <text className="lk-axis-label" transform={`translate(11 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
            y
          </text>
        </g>
        <g clipPath={`url(#${clipId})`} aria-hidden="true">
          {piecePaths.map((d, j) => (
            <path key={j} className="ua-piece" d={d} />
          ))}
          <path className="ua-target" d={targetPath} />
          <path className="ua-network" d={networkPath} />
          {showError && (
            <g>
              <line className="ua-maxerr" x1={errorX} x2={errorX} y1={px(sy(segTarget))} y2={px(sy(segNet))} />
              <circle className="ua-maxerr-dot" cx={errorX} cy={px(sy(segNet))} r={3.5} />
            </g>
          )}
        </g>
        <g aria-hidden="true">
          {fit.knots.map((t) => {
            const cx = Number(px(sx(t)));
            const base = H - M.bottom;
            return <path key={t} className="ua-knot" d={`M${cx - 3.5} ${base}L${cx + 3.5} ${base}L${cx} ${base - 7}Z`} />;
          })}
        </g>
      </svg>
      {handles && (
        <div className="ua-handles" role="group" aria-label={handles.group}>
          {Array.from({ length: CUSTOM_POINTS }, (_, k) => {
            const x = pointX(k);
            const y = points[k];
            return (
              <div
                key={k}
                className="ua-handle"
                role="slider"
                tabIndex={0}
                aria-orientation="vertical"
                aria-valuemin={POINT_RANGE[0]}
                aria-valuemax={POINT_RANGE[1]}
                aria-valuenow={y}
                aria-valuetext={handles.valueText(formatNumber(y))}
                aria-label={handles.label(k, formatNumber(x))}
                style={{ left: `${(Number(px(sx(x))) / W) * 100}%`, top: `${(Number(px(sy(y))) / H) * 100}%` }}
                onPointerDown={onPointerDown(k)}
                onPointerMove={onPointerMove(k)}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onKeyDown={onKeyDown(k)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
