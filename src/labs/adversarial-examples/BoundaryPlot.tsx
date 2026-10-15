import { useId, useMemo } from 'react';
import { contours } from 'd3';
import { Y_RANGE, X_RANGE, logitGrid, type Dataset } from './toy';

/** The plot is drawn in a 320-px-wide box with the same scale on both axes (y pointing up). */
const W = 320;
const SCALE = W / (2 * X_RANGE);
const H = Math.round(2 * Y_RANGE * SCALE);
const COLS = 72;
const ROWS = 41;

const r1 = (v: number): number => Math.round(v * 10) / 10;
const sx = (x: number): number => r1((x + X_RANGE) * SCALE);
const sy = (y: number): number => r1((Y_RANGE - y) * SCALE);

/** SVG path of the region where the logit is positive (class 1), from a grid of logits (one grid cell is a bit over 4 px). */
export function regionPath(values: Float64Array): string {
  const cellX = W / COLS;
  const cellY = H / ROWS;
  const shapes = contours().size([COLS, ROWS]).thresholds([0])(Array.from(values));
  let d = '';
  for (const shape of shapes) {
    for (const polygon of shape.coordinates) {
      for (const ring of polygon) {
        d += ring.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${r1(x * cellX)} ${r1(y * cellY)}`).join('') + 'Z';
      }
    }
  }
  return d;
}

interface Props {
  /** Parameters of the network; the array is updated in place while training, so `version` says when it changed. */
  theta: Float64Array;
  version: number;
  h: number;
  /** Training points, drawn with the ε-squares. */
  train: Dataset;
  eps: number;
  showSquares: boolean;
  /** For each training point: true when the attack of radius ε flips it. */
  flipped: readonly boolean[];
  ariaLabel: string;
  testId?: string;
}

/** Decision regions of a 2D classifier, the training points (circles: class 0, diamonds: class 1) and the ε-squares. */
export default function BoundaryPlot({ theta, version, h, train, eps, showSquares, flipped, ariaLabel, testId }: Props) {
  const clipId = `clip${useId().replace(/:/g, '')}`;
  const path = useMemo(() => regionPath(logitGrid(theta, h, COLS, ROWS)), [theta, h, version]);
  const half = r1(eps * SCALE);

  return (
    <svg className="adv-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={2} y={2} width={W - 4} height={H - 4} />
        </clipPath>
      </defs>
      <rect className="adv-tint0" x={0} y={0} width={W} height={H} />
      <g clipPath={`url(#${clipId})`}>
        {path && <path className="adv-tint1" d={path} fillRule="evenodd" />}
        {path && <path className="adv-edge" d={path} />}
      </g>
      <g aria-hidden="true">
        {showSquares &&
          eps > 0 &&
          Array.from({ length: train.n }, (_, i) => (
            <rect
              key={`sq${i}`}
              className={`adv-sq${flipped[i] ? ' adv-sq-flip' : ''}`}
              x={r1(sx(train.x[2 * i]) - half)}
              y={r1(sy(train.x[2 * i + 1]) - half)}
              width={r1(2 * half)}
              height={r1(2 * half)}
            />
          ))}
        {Array.from({ length: train.n }, (_, i) =>
          train.y[i] === 0 ? (
            <circle key={`p${i}`} className="adv-pt0" cx={sx(train.x[2 * i])} cy={sy(train.x[2 * i + 1])} r={3.4} />
          ) : (
            <polygon
              key={`p${i}`}
              className="adv-pt1"
              points={`${sx(train.x[2 * i])},${r1(sy(train.x[2 * i + 1]) - 4.6)} ${r1(sx(train.x[2 * i]) + 4.6)},${sy(train.x[2 * i + 1])} ${sx(train.x[2 * i])},${r1(sy(train.x[2 * i + 1]) + 4.6)} ${r1(sx(train.x[2 * i]) - 4.6)},${sy(train.x[2 * i + 1])}`}
            />
          ),
        )}
        <text className="adv-plot-label" x={W - 6} y={H - 6} textAnchor="end">
          x₁
        </text>
        <text className="adv-plot-label" x={6} y={14}>
          x₂
        </text>
      </g>
    </svg>
  );
}
