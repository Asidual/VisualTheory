import { useEffect, useRef } from 'react';
import { interpolateRdBu, interpolateViridis, rgb } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { INPUT } from './model';

export type ViewScheme = 'sequential' | 'diverging' | 'gray';

/** 256-entry colour tables built with d3 (never with a regex on the strings): viridis, blue-white-red, gray. */
const tables: Partial<Record<ViewScheme, Uint8ClampedArray>> = {};

function table(scheme: ViewScheme): Uint8ClampedArray {
  let lut = tables[scheme];
  if (!lut) {
    lut = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      const { r, g, b } = scheme === 'gray' ? { r: i, g: i, b: i } : rgb(scheme === 'sequential' ? interpolateViridis(t) : interpolateRdBu(1 - t));
      lut.set([r, g, b], i * 3);
    }
    tables[scheme] = lut;
  }
  return lut;
}

/** CSS colour of a position t in [0, 1] of a scheme (the same colours as the canvas). */
export function schemeColor(scheme: ViewScheme, t: number): string {
  const c = Math.min(1, Math.max(0, t));
  return scheme === 'gray' ? rgb(255 * c, 255 * c, 255 * c).formatRgb() : scheme === 'sequential' ? interpolateViridis(c) : interpolateRdBu(1 - c);
}

/** `linear-gradient(...)` of a scheme, from the left (low) to the right (high), with rounded stops. */
export function gradientCss(scheme: ViewScheme): string {
  const stops = Array.from({ length: 11 }, (_, k) => `${schemeColor(scheme, k / 10)} ${k * 10}%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/** Edges between ink and background cells, as an SVG path with integer coordinates (a 1-cell grid = 1 unit). */
export function outlinePath(mask: ArrayLike<number>): string {
  const at = (x: number, y: number) => x >= 0 && x < INPUT && y >= 0 && y < INPUT && mask[y * INPUT + x] > 0;
  const parts: string[] = [];
  for (let y = 0; y < INPUT; y++) {
    for (let x = 0; x < INPUT; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) parts.push(`M${x} ${y}h1`);
      if (!at(x, y + 1)) parts.push(`M${x} ${y + 1}h1`);
      if (!at(x - 1, y)) parts.push(`M${x} ${y}v1`);
      if (!at(x + 1, y)) parts.push(`M${x + 1} ${y}v1`);
    }
  }
  return parts.join('');
}

interface CanvasProps {
  values: ArrayLike<number>;
  /** [low, high]: values are mapped linearly to the colour scheme and clamped. */
  domain: readonly [number, number];
  scheme: ViewScheme;
  label: string;
  testId?: string;
}

/** A 28 x 28 map painted pixel by pixel and enlarged by CSS without smoothing. */
function MapCanvas({ values, domain, scheme, label, testId }: CanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [lo, hi] = domain;

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(INPUT, INPUT);
    const lut = table(scheme);
    const span = hi - lo || 1;
    for (let i = 0; i < INPUT * INPUT; i++) {
      const level = Math.max(0, Math.min(255, Math.round(((values[i] - lo) / span) * 255)));
      image.data[i * 4] = lut[level * 3];
      image.data[i * 4 + 1] = lut[level * 3 + 1];
      image.data[i * 4 + 2] = lut[level * 3 + 2];
      image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, [values, lo, hi, scheme]);

  return <canvas ref={ref} width={INPUT} height={INPUT} className="ci-canvas" role="img" aria-label={label} data-testid={testId} />;
}

export interface PatchBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface PanelProps extends CanvasProps {
  title: string;
  /** Cells of the digit (ink mask) whose outline is drawn on the map, or null. */
  outline: string | null;
  /** Rectangle drawn on the map (the occlusion patch), in pixels, or null. */
  patch?: PatchBox | null;
  /** Texts under the colour bar: left end, middle (diverging maps) and right end. */
  scaleNote?: string;
}

/** One titled map with an optional outline of the digit, an optional patch, and a colour bar with its numbers. */
export function MapPanel({ title, outline, patch, scaleNote, ...canvas }: PanelProps) {
  const [lo, hi] = canvas.domain;
  const mid = canvas.scheme === 'diverging' ? '0' : formatNumber((lo + hi) / 2, 2);
  return (
    <figure className="ci-panel">
      <figcaption className="ci-panel-title">{title}</figcaption>
      <div className="ci-view">
        <MapCanvas {...canvas} />
        <svg className="ci-overlay" viewBox={`0 0 ${INPUT} ${INPUT}`} aria-hidden="true" focusable="false">
          {outline && (
            <g>
              <path className="ci-outline-casing" d={outline} />
              <path className="ci-outline" d={outline} />
            </g>
          )}
          {patch && (
            <g>
              <rect className="ci-patch-casing" x={patch.x0} y={patch.y0} width={patch.x1 - patch.x0} height={patch.y1 - patch.y0} />
              <rect className="ci-patch" x={patch.x0} y={patch.y0} width={patch.x1 - patch.x0} height={patch.y1 - patch.y0} />
            </g>
          )}
        </svg>
      </div>
      <div className="ci-bar" style={{ background: gradientCss(canvas.scheme) }} aria-hidden="true" />
      <div className="ci-bar-labels" aria-hidden="true">
        <span>{formatNumber(lo, 2)}</span>
        <span>{mid}</span>
        <span>{formatNumber(hi, 2)}</span>
      </div>
      {scaleNote && <p className="ci-bar-note">{scaleNote}</p>}
    </figure>
  );
}
