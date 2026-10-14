import { useEffect, useRef } from 'react';
import { interpolateViridis, rgb } from 'd3';

export type Scheme = 'viridis' | 'gray';

/** 256-entry color tables, built on first use. The viridis scale is the data scale itself (an allowed exception to "tokens only"). */
const tables: Partial<Record<Scheme, Uint8ClampedArray>> = {};

export function table(scheme: Scheme): Uint8ClampedArray {
  let lut = tables[scheme];
  if (!lut) {
    lut = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
      if (scheme === 'gray') {
        lut.set([i, i, i], i * 3);
      } else {
        const { r, g, b } = rgb(interpolateViridis(i / 255));
        lut.set([r, g, b], i * 3);
      }
    }
    tables[scheme] = lut;
  }
  return lut;
}

interface Props {
  /** A stack of square maps; this one starts at `offset` and has `size * size` values. */
  values: ArrayLike<number>;
  offset?: number;
  size: number;
  /** Value drawn with the brightest colour (values are clamped to [0, max]). */
  max: number;
  scheme?: Scheme;
  /** Accessible name; omit it and pass `decorative` when a parent already names the map. */
  label?: string;
  decorative?: boolean;
  className?: string;
}

/** A square map painted pixel by pixel on a canvas and enlarged by CSS without smoothing. */
export default function HeatCanvas({ values, offset = 0, size, max, scheme = 'viridis', label, decorative = false, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(size, size);
    const lut = table(scheme);
    const scale = max > 0 ? 255 / max : 0;
    for (let i = 0; i < size * size; i++) {
      const level = Math.max(0, Math.min(255, Math.round(values[offset + i] * scale)));
      image.data[i * 4] = lut[level * 3];
      image.data[i * 4 + 1] = lut[level * 3 + 1];
      image.data[i * 4 + 2] = lut[level * 3 + 2];
      image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, [values, offset, size, max, scheme]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={`mn-heat ${className}`.trim()}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    />
  );
}
