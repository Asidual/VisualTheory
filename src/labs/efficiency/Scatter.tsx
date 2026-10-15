import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { EXPERTS, GATES, type Dispatch, type Point } from './moe';

export const SHAPES = ['circle', 'square', 'triangle', 'diamond'] as const;
type Shape = (typeof SHAPES)[number];

const X_LIM = 3;
const Y_LIM = 2.6;
const REGION_COLS = 30;
const REGION_ROWS = 22;

interface MarkerProps {
  shape: Shape;
  cx: number;
  cy: number;
  className: string;
}

function Marker({ shape, cx, cy, className }: MarkerProps) {
  switch (shape) {
    case 'circle':
      return <circle className={className} cx={px(cx)} cy={px(cy)} r={5} />;
    case 'square':
      return <rect className={className} x={px(cx - 4.5)} y={px(cy - 4.5)} width={9} height={9} />;
    case 'triangle':
      return <polygon className={className} points={`${px(cx)},${px(cy - 6)} ${px(cx + 6)},${px(cy + 4.5)} ${px(cx - 6)},${px(cy + 4.5)}`} />;
    default:
      return <polygon className={className} points={`${px(cx)},${px(cy - 7)} ${px(cx + 7)},${px(cy)} ${px(cx)},${px(cy + 7)} ${px(cx - 7)},${px(cy)}`} />;
  }
}

interface Props {
  tokens: readonly Point[];
  chosen: readonly number[][];
  dispatched: Dispatch;
  bias: readonly number[];
  ariaLabel: string;
  testId?: string;
}

/** The tokens in the plane, coloured by their experts, over a faint map of the router's regions. */
export default function Scatter({ tokens, chosen, dispatched, bias, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(340, 240, 560);
  const height = Math.round(width * 0.82);
  const sx = (x: number) => ((Math.max(-X_LIM, Math.min(X_LIM, x)) + X_LIM) / (2 * X_LIM)) * (width - 8) + 4;
  const sy = (y: number) => height - 4 - ((Math.max(-Y_LIM, Math.min(Y_LIM, y)) + Y_LIM) / (2 * Y_LIM)) * (height - 8);

  const regions: { cx: number; cy: number; e: number }[] = [];
  for (let i = 0; i < REGION_ROWS; i++) {
    for (let j = 0; j < REGION_COLS; j++) {
      const x = -X_LIM + ((j + 0.5) / REGION_COLS) * 2 * X_LIM;
      const y = -Y_LIM + ((i + 0.5) / REGION_ROWS) * 2 * Y_LIM;
      let best = 0;
      let bestValue = -Infinity;
      for (let e = 0; e < EXPERTS; e++) {
        const v = GATES[e][0] * x + GATES[e][1] * y + bias[e];
        if (v > bestValue) {
          bestValue = v;
          best = e;
        }
      }
      regions.push({ cx: sx(x), cy: sy(y), e: best });
    }
  }

  return (
    <div ref={ref} className="lk-heatmap-box">
      <svg className="lk-plot ef-scatter" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          <line className="ef-axis-line" x1={px(sx(0))} x2={px(sx(0))} y1={4} y2={height - 4} />
          <line className="ef-axis-line" x1={4} x2={width - 4} y1={px(sy(0))} y2={px(sy(0))} />
          {regions.map((r, k) => (
            <circle key={k} className={`ef-region ef-e${r.e}`} cx={px(r.cx)} cy={px(r.cy)} r={1.2} />
          ))}
          {tokens.map(([x, y], t) =>
            chosen[t].length > 1 ? (
              <g key={`ring${t}`} className={`ef-e${chosen[t][1]}`}>
                <circle className={dispatched.kept[t][1] ? 'ef-ring' : 'ef-ring-dropped'} cx={px(sx(x))} cy={px(sy(y))} r={9} />
              </g>
            ) : null,
          )}
          {tokens.map(([x, y], t) => (
            <g key={`mark${t}`} className={`ef-e${chosen[t][0]}`}>
              <Marker shape={SHAPES[chosen[t][0]]} cx={sx(x)} cy={sy(y)} className={dispatched.kept[t][0] ? 'ef-mark' : 'ef-mark-dropped'} />
            </g>
          ))}
          <rect className="ef-frame" x={0.5} y={0.5} width={width - 1} height={height - 1} />
        </g>
      </svg>
    </div>
  );
}
