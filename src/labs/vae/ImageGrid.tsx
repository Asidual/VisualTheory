import { useEffect, useRef, type MouseEvent } from 'react';
import { PIXELS, SIDE } from './model';

interface Props {
  /** 784-value images in [0, 1]. */
  images: readonly ArrayLike<number>[];
  cols: number;
  /** Width of the whole picture in CSS pixels (the grid is drawn at exactly this size, so nothing needs a horizontal scroll). */
  width: number;
  /** Space between the cells, in CSS pixels. */
  gap?: number;
  /** Index of the highlighted cell. */
  selected?: number | null;
  /** When given, a click or tap on a cell calls it (pointer only: the keyboard has the sliders and buttons of the lab). */
  onPick?(index: number): void;
  /** Accessible name of the whole picture. */
  label: string;
  testId?: string;
}

/** The rows needed for `count` cells in `cols` columns. */
const rowsFor = (count: number, cols: number): number => Math.max(1, Math.ceil(count / cols));

/** Side of one cell in CSS pixels. */
export function cellSize(width: number, cols: number, gap: number): number {
  return Math.max(4, (width - gap * (cols + 1)) / cols);
}

/** A grid of 28 x 28 digit images painted on one canvas, white ink on black, without smoothing. */
export default function ImageGrid({ images, cols, width, gap = 2, selected = null, onPick, label, testId }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rows = rowsFor(images.length, cols);
  const cell = cellSize(width, cols, gap);
  const height = Math.round(gap * (rows + 1) + cell * rows);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const piece = document.createElement('canvas');
    piece.width = SIDE;
    piece.height = SIDE;
    const pieceContext = piece.getContext('2d');
    if (!pieceContext) return;
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    const data = pieceContext.createImageData(SIDE, SIDE);
    images.forEach((image, index) => {
      for (let p = 0; p < PIXELS; p++) {
        const level = Math.max(0, Math.min(255, Math.round(image[p] * 255)));
        data.data[p * 4] = level;
        data.data[p * 4 + 1] = level;
        data.data[p * 4 + 2] = level;
        data.data[p * 4 + 3] = 255;
      }
      pieceContext.putImageData(data, 0, 0);
      const row = Math.floor(index / cols);
      const col = index % cols;
      context.drawImage(piece, gap + col * (cell + gap), gap + row * (cell + gap), cell, cell);
    });
  }, [images, cols, cell, gap, width, height]);

  const pick = (event: MouseEvent<HTMLCanvasElement>) => {
    if (!onPick) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const y = ((event.clientY - rect.top) / rect.height) * height;
    const col = Math.min(cols - 1, Math.max(0, Math.floor((x - gap / 2) / (cell + gap))));
    const row = Math.min(rows - 1, Math.max(0, Math.floor((y - gap / 2) / (cell + gap))));
    const index = row * cols + col;
    if (index < images.length) onPick(index);
  };

  const box =
    selected !== null && selected >= 0 && selected < images.length
      ? { left: gap / 2 + (selected % cols) * (cell + gap), top: gap / 2 + Math.floor(selected / cols) * (cell + gap), size: cell + gap }
      : null;

  return (
    <div className="vae-imgs" style={{ width, height }}>
      <canvas
        ref={ref}
        width={Math.round(width)}
        height={height}
        className={`vae-canvas${onPick ? ' vae-canvas-pick' : ''}`}
        style={{ width, height, imageRendering: 'pixelated' }}
        role="img"
        aria-label={label}
        data-testid={testId}
        onClick={pick}
      />
      {box && <span className="vae-sel" style={{ left: box.left, top: box.top, width: box.size, height: box.size }} aria-hidden="true" />}
    </div>
  );
}
