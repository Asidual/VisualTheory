import { useEffect, useRef } from 'react';
import { rgb } from 'd3';
import { heatColor } from '../../components/lab-kit/Heatmap';
import type { Matrix } from './linalg';

interface Props {
  values: Matrix;
  /** Fixed symmetric colour domain [−m, m] shared by the maps that are compared. */
  limit: number;
  ariaLabel: string;
  testId?: string;
}

/**
 * A matrix as an image, one pixel per entry (the kit's Heatmap needs at least 8 px per cell, too wide for 64 × 64).
 * Same diverging colours as the kit: blue for negative values, white near zero, red for positive ones.
 */
export default function HeatCanvas({ values, limit, ariaLabel, testId }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rows = values.length;
  const cols = values[0]?.length ?? 0;
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const image = context.createImageData(cols, rows);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const c = rgb(heatColor(values[i][j], [-limit, limit], 'diverging'));
        const k = 4 * (i * cols + j);
        image.data[k] = c.r;
        image.data[k + 1] = c.g;
        image.data[k + 2] = c.b;
        image.data[k + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }, [values, limit, rows, cols]);
  return <canvas ref={ref} className="ef-canvas" width={cols} height={rows} role="img" aria-label={ariaLabel} data-testid={testId} />;
}
