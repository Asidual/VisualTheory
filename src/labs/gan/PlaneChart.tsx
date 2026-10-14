import { useEffect, useRef } from 'react';
import { scaleLinear } from 'd3';
import { px } from '../../components/lab-kit/svg-utils';
import { MODE_RADIUS } from './model';
import { heatColor, type Palette } from './palette';
import { HEAT_GRID, type PlaneView } from './view';

interface Props {
  view: PlaneView;
  /** Side of the square plot, in px (measured). */
  size: number;
  palette: Palette;
  showArrows: boolean;
  ariaLabel: string;
  testId?: string;
}

const TICKS = [-2, 0, 2];
const minus = (v: number) => String(v).replace('-', '−');

/**
 * The plane: a canvas with the discriminator heat map (opaque cells, bilinearly smoothed when scaled up) and an SVG on top
 * with the real points (dots), the generated points (crosses), the arrows of the generator's gradient and the 8 target modes.
 */
export default function PlaneChart({ view, size, palette, showArrows, ariaLabel, testId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const target = Math.max(1, Math.round(size * dpr));
    if (canvas.width !== target) canvas.width = target;
    if (canvas.height !== target) canvas.height = target;
    const small = document.createElement('canvas');
    small.width = HEAT_GRID;
    small.height = HEAT_GRID;
    const sctx = small.getContext('2d');
    if (!sctx) return;
    const image = sctx.createImageData(HEAT_GRID, HEAT_GRID);
    for (let i = 0; i < HEAT_GRID * HEAT_GRID; i++) {
      const { r, g, b } = heatColor(view.heat[i], palette);
      image.data[4 * i] = r;
      image.data[4 * i + 1] = g;
      image.data[4 * i + 2] = b;
      image.data[4 * i + 3] = 255;
    }
    sctx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, 0, 0, target, target);
  }, [view, size, palette]);

  const e = view.extent;
  const x = scaleLinear().domain([-e, e]).range([0, size]);
  const y = scaleLinear().domain([-e, e]).range([size, 0]);
  const unit = size / (2 * e);

  const dots = (pts: Float64Array) => {
    let d = '';
    for (let i = 0; i < pts.length / 2; i++) {
      const cx = x(pts[2 * i]);
      const cy = y(pts[2 * i + 1]);
      if (cx < -4 || cx > size + 4 || cy < -4 || cy > size + 4) continue;
      d += `M${px(cx)} ${px(cy)}h0`;
    }
    return d;
  };
  const crosses = (pts: Float64Array) => {
    let d = '';
    const r = 2.6;
    for (let i = 0; i < pts.length / 2; i++) {
      const cx = x(pts[2 * i]);
      const cy = y(pts[2 * i + 1]);
      if (cx < -4 || cx > size + 4 || cy < -4 || cy > size + 4) continue;
      d += `M${px(cx - r)} ${px(cy - r)}l${2 * r} ${2 * r}M${px(cx - r)} ${px(cy + r)}l${2 * r} ${-2 * r}`;
    }
    return d;
  };
  const arrowPath = view.arrows
    .map((a) => {
      const x0 = x(a.x);
      const y0 = y(a.y);
      const x1 = x(a.x + a.dx);
      const y1 = y(a.y + a.dy);
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 1) return '';
      const ux = (x1 - x0) / len;
      const uy = (y1 - y0) / len;
      const head = Math.min(6, len * 0.6);
      const lx = x1 - head * (ux * 0.87 - uy * 0.5);
      const ly = y1 - head * (uy * 0.87 + ux * 0.5);
      const rx = x1 - head * (ux * 0.87 + uy * 0.5);
      const ry = y1 - head * (uy * 0.87 - ux * 0.5);
      return `M${px(x0)} ${px(y0)}L${px(x1)} ${px(y1)}M${px(lx)} ${px(ly)}L${px(x1)} ${px(y1)}L${px(rx)} ${px(ry)}`;
    })
    .join('');

  return (
    <div className="gan-chart gan-plane" style={{ width: size, height: size }} role="img" aria-label={ariaLabel} data-testid={testId}>
      <canvas ref={canvasRef} className="gan-canvas" style={{ width: size, height: size }} aria-hidden="true" />
      <svg className="gan-svg gan-overlay" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        {view.centers.map(([cx, cy], k) => (
          <circle key={k} className="gan-mode" cx={px(x(cx))} cy={px(y(cy))} r={px(MODE_RADIUS * unit)} />
        ))}
        {TICKS.map((v) => (
          <g key={v}>
            <text className="gan-tick gan-tick-halo" x={px(x(v))} y={size - 4} textAnchor="middle">
              {minus(v)}
            </text>
            <text className="gan-tick gan-tick-halo" x={4} y={Number(px(y(v))) + 4}>
              {minus(v)}
            </text>
          </g>
        ))}
        <path className="gan-dot-halo" d={dots(view.real)} />
        <path className="gan-dot" d={dots(view.real)} />
        <path className="gan-cross-halo" d={crosses(view.gen)} />
        <path className="gan-cross" d={crosses(view.gen)} />
        {showArrows && arrowPath !== '' && (
          <g>
            <path className="gan-arrow-halo" d={arrowPath} />
            <path className="gan-arrow" d={arrowPath} />
          </g>
        )}
      </svg>
    </div>
  );
}
