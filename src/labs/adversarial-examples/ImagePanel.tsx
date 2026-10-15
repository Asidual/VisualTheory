import { useEffect, useRef } from 'react';
import { interpolateRdBu, rgb } from 'd3';
import { formatNumber } from '../../components/lab-kit/format';
import { gradientCss } from '../cnn-interpretability/MapPanel';

export type ImageScheme = 'gray' | 'diverging';
const SIDE = 28;

/** 256-entry colour tables built with d3 (never with a regex on the strings): gray and blue-white-red. */
const tables: Partial<Record<ImageScheme, Uint8ClampedArray>> = {};

function table(scheme: ImageScheme): Uint8ClampedArray {
  let lut = tables[scheme];
  if (!lut) {
    lut = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
      const { r, g, b } = scheme === 'gray' ? { r: i, g: i, b: i } : rgb(interpolateRdBu(1 - i / 255));
      lut.set([r, g, b], i * 3);
    }
    tables[scheme] = lut;
  }
  return lut;
}

interface Props {
  title: string;
  /** 784 values, row-major. */
  values: ArrayLike<number>;
  /** [low, high]: values are mapped linearly to the colour scheme and clamped. */
  domain: readonly [number, number];
  scheme: ImageScheme;
  label: string;
  testId?: string;
  /** Text under the colour bar. */
  note?: string;
}

/** A 28 x 28 image painted pixel by pixel, enlarged by CSS without smoothing, with a titled colour bar. */
export default function ImagePanel({ title, values, domain, scheme, label, testId, note }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [lo, hi] = domain;

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(SIDE, SIDE);
    const lut = table(scheme);
    const span = hi - lo || 1;
    for (let i = 0; i < SIDE * SIDE; i++) {
      const level = Math.max(0, Math.min(255, Math.round(((values[i] - lo) / span) * 255)));
      image.data[i * 4] = lut[level * 3];
      image.data[i * 4 + 1] = lut[level * 3 + 1];
      image.data[i * 4 + 2] = lut[level * 3 + 2];
      image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, [values, lo, hi, scheme]);

  const mid = scheme === 'diverging' ? '0' : formatNumber((lo + hi) / 2, 2);
  return (
    <figure className="adv-panel">
      <figcaption className="adv-panel-title">{title}</figcaption>
      <canvas ref={ref} width={SIDE} height={SIDE} className="adv-canvas" role="img" aria-label={label} data-testid={testId} />
      <div className="adv-bar" style={{ background: gradientCss(scheme === 'gray' ? 'gray' : 'diverging') }} aria-hidden="true" />
      <div className="adv-bar-labels" aria-hidden="true">
        <span>{formatNumber(lo, 2)}</span>
        <span>{mid}</span>
        <span>{formatNumber(hi, 2)}</span>
      </div>
      {note && <p className="adv-bar-note">{note}</p>}
    </figure>
  );
}
