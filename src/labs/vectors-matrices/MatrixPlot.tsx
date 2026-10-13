import { useId } from 'react';
import { polylinePath, px } from '../../components/lab-kit/svg-utils';
import { apply, det, gridSegments, squareCorners, type Mat2, type Vec2 } from './model';

const SIZE = 400;
const LEFT = 34;
const TOP = 8;
const PLOT = 358;
/** The plane shown is [-R, R] in both directions. */
const R = 5;
/** Grid lines drawn: k = -N..N, long enough to cover the view for any reasonable matrix. */
const N = 20;
const TICKS = [-4, -2, 0, 2, 4];
const ARROW_HEAD = 11;

const sx = (x: number) => LEFT + ((x + R) / (2 * R)) * PLOT;
const sy = (y: number) => TOP + PLOT - ((y + R) / (2 * R)) * PLOT;
const inView = (p: Vec2) => Math.abs(p[0]) <= R && Math.abs(p[1]) <= R;

interface Labels {
  i: string;
  j: string;
  x: string;
  image: string;
}

interface Props {
  /** The matrix that is drawn (already composed, when the lab composes). */
  m: Mat2;
  testPoint: Vec2;
  /** Adds the unit-square image, the test point and its image (the preview keeps only the grid and the two arrows). */
  detailed: boolean;
  labels: Labels;
  ariaLabel: string;
  testId?: string;
}

/** Path of an arrow from the origin to `tip`, as a line plus a closed triangle head; null when the arrow is shorter than its head. */
function arrowParts(tip: Vec2): { line: string; head: string } | null {
  const x1 = sx(0);
  const y1 = sy(0);
  const x2 = sx(tip[0]);
  const y2 = sy(tip[1]);
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (!Number.isFinite(length) || length < ARROW_HEAD * 1.2) return null;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const left: [number, number] = [x2 - ARROW_HEAD * Math.cos(angle - 0.4), y2 - ARROW_HEAD * Math.sin(angle - 0.4)];
  const right: [number, number] = [x2 - ARROW_HEAD * Math.cos(angle + 0.4), y2 - ARROW_HEAD * Math.sin(angle + 0.4)];
  return {
    line: polylinePath([
      [x1, y1],
      [x2, y2],
    ]),
    head: polylinePath([[x2, y2], left, right]) + 'Z',
  };
}

/** Text placed next to a point of the plane; hidden when the point is outside the view so the label never points at nothing. */
function PointLabel({ at, text, dx = 8, dy = -8, className }: { at: Vec2; text: string; dx?: number; dy?: number; className: string }) {
  if (!inView(at)) return null;
  const x = Math.min(LEFT + PLOT - 6, Math.max(LEFT + 6, sx(at[0]) + dx));
  const y = Math.min(TOP + PLOT - 6, Math.max(TOP + 14, sy(at[1]) + dy));
  return (
    <text className={className} x={px(x)} y={px(y)}>
      {text}
    </text>
  );
}

/** The plane after the matrix: reference grid, transformed grid, basis-vector images, unit-square image and test point. */
export default function MatrixPlot({ m, testPoint, detailed, labels, ariaLabel, testId }: Props) {
  const clipId = `vm-clip${useId().replace(/:/g, '')}`;
  const segments = gridSegments(m, N);
  const iTip: Vec2 = [m.a, m.c];
  const jTip: Vec2 = [m.b, m.d];
  const image = apply(m, testPoint);
  const flipped = det(m) < 0;
  const corners = squareCorners(m).map(([x, y]) => [sx(x), sy(y)] as const);
  const iArrow = arrowParts(iTip);
  const jArrow = arrowParts(jTip);
  const pointAt = (p: Vec2) => ({ cx: px(sx(p[0])), cy: px(sy(p[1])) });
  const diamond = (p: Vec2, r: number) => {
    const x = sx(p[0]);
    const y = sy(p[1]);
    return polylinePath([
      [x, y - r],
      [x + r, y],
      [x, y + r],
      [x - r, y],
    ]) + 'Z';
  };

  return (
    <svg className="vm-plot" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <clipPath id={clipId}>
          <rect x={LEFT} y={TOP} width={PLOT} height={PLOT} />
        </clipPath>
      </defs>
      <rect className="vm-bg" x={LEFT} y={TOP} width={PLOT} height={PLOT} />
      <g aria-hidden="true">
        {TICKS.map((v) => (
          <g key={v}>
            <text className="vm-tick" x={px(sx(v))} y={TOP + PLOT + 18} textAnchor="middle">
              {v}
            </text>
            <text className="vm-tick" x={LEFT - 6} y={px(sy(v) + 5)} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
      </g>
      <g clipPath={`url(#${clipId})`} aria-hidden="true">
        {Array.from({ length: 2 * R + 1 }, (_, i) => i - R).map((k) => (
          <g key={k}>
            <line className="vm-ref" x1={px(sx(k))} x2={px(sx(k))} y1={TOP} y2={TOP + PLOT} />
            <line className="vm-ref" x1={LEFT} x2={LEFT + PLOT} y1={px(sy(k))} y2={px(sy(k))} />
          </g>
        ))}
        {segments.map((s) => (
          <path
            key={`${s.family}${s.k}`}
            className={s.k === 0 ? 'vm-axis-img' : 'vm-grid-img'}
            d={polylinePath([
              [sx(s.from[0]), sy(s.from[1])],
              [sx(s.to[0]), sy(s.to[1])],
            ])}
          />
        ))}
        {detailed && <polygon className={flipped ? 'vm-square vm-square-flipped' : 'vm-square'} points={corners.map(([x, y]) => `${px(x)},${px(y)}`).join(' ')} />}
        {jArrow && (
          <g className="vm-arrow vm-arrow-j">
            <path d={jArrow.line} />
            <path className="vm-head" d={jArrow.head} />
          </g>
        )}
        {iArrow && (
          <g className="vm-arrow vm-arrow-i">
            <path d={iArrow.line} />
            <path className="vm-head" d={iArrow.head} />
          </g>
        )}
        {detailed && (
          <>
            <path
              className="vm-link"
              d={polylinePath([
                [sx(testPoint[0]), sy(testPoint[1])],
                [sx(image[0]), sy(image[1])],
              ])}
            />
            <circle className="vm-point" r={6} {...pointAt(testPoint)} />
            <path className="vm-image" d={diamond(image, 8)} />
          </>
        )}
      </g>
      <g aria-hidden="true">
        <PointLabel at={iTip} text={labels.i} className="vm-label vm-label-i" />
        <PointLabel at={jTip} text={labels.j} className="vm-label vm-label-j" />
        {detailed && (
          <>
            <PointLabel at={testPoint} text={labels.x} className="vm-label vm-label-x" dx={-14} dy={-10} />
            <PointLabel at={image} text={labels.image} className="vm-label vm-label-image" dy={20} />
          </>
        )}
      </g>
      <rect className="vm-frame" x={LEFT} y={TOP} width={PLOT} height={PLOT} />
    </svg>
  );
}
