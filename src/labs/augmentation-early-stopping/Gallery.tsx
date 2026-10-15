import { useEffect, useRef } from 'react';
import type { Lang } from '../../i18n';
import { PIXELS, SIDE } from './augment';
import { fill, strings } from './strings';
import type { Gallery as GalleryData } from './view';
import type { Verdict } from './validity';

/** A 28 x 28 picture on a canvas of `size` CSS pixels: white ink on black, as in MNIST, without smoothing. */
export function DigitCanvas({ image, size, label, testId }: { image: ArrayLike<number>; size: number; label: string; testId?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const data = context.createImageData(SIDE, SIDE);
    for (let p = 0; p < PIXELS; p++) {
      const level = Math.max(0, Math.min(255, Math.round(image[p] * 255)));
      data.data[p * 4] = level;
      data.data[p * 4 + 1] = level;
      data.data[p * 4 + 2] = level;
      data.data[p * 4 + 3] = 255;
    }
    context.putImageData(data, 0, 0);
  }, [image]);
  return (
    <canvas
      ref={ref}
      className="aes-canvas"
      width={SIDE}
      height={SIDE}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
      data-testid={testId}
    />
  );
}

/** Columns of the grid of copies: 4 on a phone, 6 when the box is wide enough. */
export const columnsFor = (width: number): number => (width >= 430 ? 6 : 4);
const GAP = 6;

/** Side of a cell in CSS pixels, so that `cols` cells and their gaps fit exactly in `width`. */
export const cellSize = (width: number, cols: number): number => Math.max(28, Math.floor((width - GAP * (cols - 1)) / cols));

const markText = (v: Verdict, lang: Lang): string =>
  v.kind === 'same' ? fill(strings.marks.same, lang) : v.kind === 'swap' ? fill(strings.marks.swap, lang, { d: v.digit }) : fill(strings.marks.lost, lang);

const describe = (v: Verdict, digit: number, lang: Lang): string =>
  v.kind === 'same'
    ? fill(strings.whatSame, lang, { c: digit })
    : v.kind === 'swap'
      ? fill(strings.whatSwap, lang, { d: v.digit })
      : fill(strings.whyLost[v.why], lang);

/** The twelve copies in a grid that fills `width` exactly, each with the mark of the rules under it. */
export default function Gallery({ lang, width, data }: { lang: Lang; width: number; data: GalleryData }) {
  const cols = columnsFor(width);
  const size = cellSize(width, cols);
  const aria = fill(strings.gridAria, lang, { c: data.digit, kept: data.tally.same, swapped: data.tally.swap, lost: data.tally.lost });
  return (
    <div className="aes-grid" role="group" aria-label={aria} data-testid="lab-gallery" style={{ gridTemplateColumns: `repeat(${cols}, ${size}px)`, gap: GAP }}>
      {data.copies.map((copy, i) => (
        <figure key={i} className="aes-cell" data-verdict={copy.verdict.kind}>
          <DigitCanvas
            image={copy.image}
            size={size}
            label={fill(strings.copyAria, lang, { i: i + 1, what: describe(copy.verdict, data.digit, lang) })}
          />
          <figcaption className={`aes-mark aes-mark-${copy.verdict.kind}`} aria-hidden="true">
            {markText(copy.verdict, lang)}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
