import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { px } from '../../components/lab-kit/svg-utils';

export type ArrowKind = 'arrow' | 'active' | 'dim' | 'ray';

export interface ArrowVec {
  id: string;
  /** Components in the plane. */
  x: number;
  y: number;
  /** Text at the tip of the arrow. */
  label: string;
  kind: ArrowKind;
}

interface Props {
  vectors: readonly ArrowVec[];
  /** Half-width of the visible square, in the units of the vectors (the unit circle has radius 1). */
  extent?: number;
  /** Short note drawn in a corner (e.g. which features have no arrow). */
  note?: string;
  ariaLabel: string;
  testId?: string;
}

const HEAD = 9;
const MIN_LEN = 0.04;

/**
 * Vectors of the plane as arrows from the origin, with the unit circle and the axes behind them. Square, drawn at the
 * measured width of its column. Feature arrows (`arrow`, `active`, `dim`) have a head; `ray` is a dashed line with a
 * diamond at its tip (the true feature directions of the sparse autoencoder lab).
 */
export default function ArrowPlot({ vectors, extent = 1.4, note, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(320, 220, 400);
  const size = width;
  const c = size / 2;
  const scale = (size / 2 - 22) / extent;
  const X = (v: number) => c + v * scale;
  const Y = (v: number) => c - v * scale;

  return (
    <div ref={ref} className="mi-arrowbox">
      <svg className="lk-plot mi-arrowplot" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={size} height={size} />
        <g aria-hidden="true">
          <line className="lk-grid-line" x1={px(X(-extent))} x2={px(X(extent))} y1={px(c)} y2={px(c)} />
          <line className="lk-grid-line" x1={px(c)} x2={px(c)} y1={px(Y(extent))} y2={px(Y(-extent))} />
          <circle className="mi-unit-circle" cx={px(c)} cy={px(c)} r={px(scale)} />
          {vectors.map((v) => {
            const len = Math.hypot(v.x, v.y);
            if (!Number.isFinite(len) || len < MIN_LEN) return null;
            const ux = v.x / len;
            const uy = v.y / len;
            const tx = X(v.x);
            const ty = Y(v.y);
            // Unit direction on screen (y is flipped).
            const dx = ux;
            const dy = -uy;
            const head = Math.min(HEAD, len * scale * 0.5);
            const bx = tx - dx * head;
            const by = ty - dy * head;
            const nx = -dy;
            const ny = dx;
            const labelX = tx + dx * 13;
            const labelY = ty + dy * 13 + 4;
            const clamp = (v_: number) => Math.max(10, Math.min(size - 10, v_));
            return (
              <g key={v.id} className={`mi-vec mi-vec-${v.kind}`}>
                {v.kind === 'ray' ? (
                  <>
                    <line className="mi-vec-line" x1={px(c)} y1={px(c)} x2={px(tx)} y2={px(ty)} />
                    <polygon
                      className="mi-vec-head"
                      points={`${px(tx + dx * 5)},${px(ty + dy * 5)} ${px(tx + nx * 4)},${px(ty + ny * 4)} ${px(tx - dx * 5)},${px(ty - dy * 5)} ${px(tx - nx * 4)},${px(ty - ny * 4)}`}
                    />
                  </>
                ) : (
                  <>
                    <line className="mi-vec-line" x1={px(c)} y1={px(c)} x2={px(bx)} y2={px(by)} />
                    <polygon
                      className="mi-vec-head"
                      points={`${px(tx)},${px(ty)} ${px(bx + nx * 4.5)},${px(by + ny * 4.5)} ${px(bx - nx * 4.5)},${px(by - ny * 4.5)}`}
                    />
                  </>
                )}
                {v.label !== '' && (
                  <text className="mi-vec-label" x={px(clamp(labelX))} y={px(clamp(labelY))} textAnchor="middle">
                    {v.label}
                  </text>
                )}
              </g>
            );
          })}
          <circle className="mi-origin" cx={px(c)} cy={px(c)} r={2.5} />
          {note && (
            <text className="mi-note" x={6} y={size - 8}>
              {note}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
}
