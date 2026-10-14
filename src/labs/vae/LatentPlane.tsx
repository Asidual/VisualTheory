import { useId, type KeyboardEvent, type PointerEvent } from 'react';
import { clamp, signedNumber, type Vec2 } from './model';

export interface Mark {
  id: string;
  z: Vec2;
  /** One or two characters drawn inside the marker. */
  text: string;
}

interface Props {
  /** Side of the drawing in CSS pixels (the SVG is drawn at this size, so its text keeps its size on a phone). */
  size: number;
  /** Half-width of the plane: the square [-R, R] x [-R, R]. */
  radius: number;
  points: readonly Vec2[];
  labels: readonly number[];
  /** When set, the other classes are drawn faint. */
  focus: number | null;
  cursor?: Vec2 | null;
  /** When given, the plane is a pointer and keyboard (arrow keys) control for the cursor. */
  onCursor?(z: Vec2): void;
  /** A straight segment of the plane (the interpolation path). */
  segment?: readonly [Vec2, Vec2] | null;
  marks?: readonly Mark[];
  /** Hollow rings, e.g. samples drawn from the prior. */
  rings?: readonly Vec2[];
  /** The circle of radius 2 around the origin: 95% of the mass of N(0, I) lies within about this distance. */
  showPrior: boolean;
  ariaLabel: string;
  testId?: string;
}

const LEFT = 36;
const TOP = 8;
const RIGHT = 10;
const BOTTOM = 34;

const fmt = (v: number): string => signedNumber(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1);

/** The latent plane (z₁, z₂) with the encoded test digits as dots coloured by class. */
export default function LatentPlane({ size, radius, points, labels, focus, cursor = null, onCursor, segment = null, marks = [], rings = [], showPrior, ariaLabel, testId }: Props) {
  const id = useId();
  const inner = Math.max(40, size - LEFT - RIGHT);
  const innerH = Math.max(40, size - TOP - BOTTOM);
  const side = Math.min(inner, innerH);
  const x0 = LEFT;
  const y0 = TOP;
  const height = TOP + side + BOTTOM;
  const sx = (v: number) => x0 + ((clamp(Number.isFinite(v) ? v : 0, -radius * 1.5, radius * 1.5) + radius) / (2 * radius)) * side;
  const sy = (v: number) => y0 + ((radius - clamp(Number.isFinite(v) ? v : 0, -radius * 1.5, radius * 1.5)) / (2 * radius)) * side;
  const rPrior = (2 / (2 * radius)) * side;

  const toZ = (event: PointerEvent<SVGSVGElement>): Vec2 => {
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = size / rect.width;
    const px = (event.clientX - rect.left) * scale;
    const py = (event.clientY - rect.top) * scale;
    return [clamp(((px - x0) / side) * 2 * radius - radius, -radius, radius), clamp(radius - ((py - y0) / side) * 2 * radius, -radius, radius)];
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!onCursor) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    onCursor(toZ(event));
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!onCursor || event.buttons === 0) return;
    onCursor(toZ(event));
  };
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (!onCursor || !cursor) return;
    const dx = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const dy = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (dx === 0 && dy === 0) return;
    event.preventDefault();
    const step = (radius / 40) * (event.shiftKey ? 5 : 1);
    onCursor([clamp(cursor[0] + dx * step, -radius, radius), clamp(cursor[1] + dy * step, -radius, radius)]);
  };

  const dots = (wanted: boolean) =>
    points.map((p, i) => {
      const inFocus = focus === null || labels[i] === focus;
      if (inFocus !== wanted) return null;
      return <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={3.2} className={`vae-dot vae-c${labels[i]}${inFocus ? '' : ' vae-dot-dim'}`} />;
    });

  const interactive = Boolean(onCursor);
  return (
    <svg
      viewBox={`0 0 ${size} ${height}`}
      width={size}
      height={height}
      className={`vae-plane${interactive ? '' : ' vae-plane-static'}`}
      role={interactive ? 'application' : 'img'}
      aria-label={ariaLabel}
      data-testid={testId}
      tabIndex={interactive ? 0 : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    >
      <clipPath id={`${id}-clip`}>
        <rect x={x0} y={y0} width={side} height={side} />
      </clipPath>
      <rect x={x0} y={y0} width={side} height={side} className="vae-frame" />
      <line x1={x0} x2={x0 + side} y1={sy(0)} y2={sy(0)} className="vae-zero" />
      <line x1={sx(0)} x2={sx(0)} y1={y0} y2={y0 + side} className="vae-zero" />
      {[-radius, 0, radius].map((v) => (
        <text key={`x${v}`} x={sx(v)} y={y0 + side + 14} textAnchor={v < 0 ? 'start' : v > 0 ? 'end' : 'middle'} className="vae-tick">
          {fmt(v)}
        </text>
      ))}
      {[-radius, 0, radius].map((v) => (
        <text key={`y${v}`} x={x0 - 5} y={sy(v) + (v < 0 ? -2 : v > 0 ? 10 : 4)} textAnchor="end" className="vae-tick">
          {fmt(v)}
        </text>
      ))}
      <text x={x0 + side / 2} y={y0 + side + 30} textAnchor="middle" className="vae-axis">
        z₁
      </text>
      <text x={10} y={y0 + side / 2} textAnchor="middle" className="vae-axis" transform={`rotate(-90 10 ${y0 + side / 2})`}>
        z₂
      </text>
      <g clipPath={`url(#${id}-clip)`}>
        {dots(false)}
        {dots(true)}
        {showPrior && <circle cx={sx(0)} cy={sy(0)} r={rPrior} className="vae-prior" />}
        {segment && (
          <>
            <line x1={sx(segment[0][0])} y1={sy(segment[0][1])} x2={sx(segment[1][0])} y2={sy(segment[1][1])} className="vae-seg-halo" />
            <line x1={sx(segment[0][0])} y1={sy(segment[0][1])} x2={sx(segment[1][0])} y2={sy(segment[1][1])} className="vae-seg" />
          </>
        )}
        {rings.map((z, i) => (
          <g key={`ring${i}`}>
            <circle cx={sx(z[0])} cy={sy(z[1])} r={5.5} className="vae-ring-halo" />
            <circle cx={sx(z[0])} cy={sy(z[1])} r={5.5} className="vae-ring" />
          </g>
        ))}
        {marks.map((m) => (
          <g key={m.id}>
            <circle cx={sx(m.z[0])} cy={sy(m.z[1])} r={10} className="vae-mark" />
            <text x={sx(m.z[0])} y={sy(m.z[1])} className="vae-mark-text">
              {m.text}
            </text>
          </g>
        ))}
        {cursor && (
          <g data-testid={testId ? `${testId}-cursor` : undefined}>
            <circle cx={sx(cursor[0])} cy={sy(cursor[1])} r={9} className="vae-cursor-halo" />
            <circle cx={sx(cursor[0])} cy={sy(cursor[1])} r={9} className="vae-cursor-ring" />
            <circle cx={sx(cursor[0])} cy={sy(cursor[1])} r={2} className="vae-sample" />
          </g>
        )}
      </g>
    </svg>
  );
}
