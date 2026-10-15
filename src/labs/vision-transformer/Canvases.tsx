import { useEffect, useRef, type MouseEvent } from 'react';
import { interpolateViridis, rgb } from 'd3';
import { IMAGE } from './model';

/** Painted canvases of the lab: the digit with its patch grid (and an attention overlay) and the matrix of tokens. */

const SCALE = 10; // canvas pixels per image pixel: lines stay thin and crisp

/** Fill colour of a value in [0, 1] on the fixed viridis scale (parsed with d3, never with a regex). */
export function viridisRgb(t: number): [number, number, number] {
  const c = rgb(interpolateViridis(Math.min(1, Math.max(0, t))));
  return [Math.round(c.r), Math.round(c.g), Math.round(c.b)];
}

/** Colour of the [CLS] row of the token matrix: it has no pixels, it is a learned vector, so it gets its own flat colour. */
export const CLS_COLOR = viridisRgb(0.28);

interface DigitProps {
  /** 28 x 28 values in [0, 1], row-major. */
  pixels: ArrayLike<number>;
  /** Side of a patch in pixels (4, 7 or 14); the grid is drawn when `grid` is true. */
  patch: number;
  grid?: boolean;
  /** One value per patch (row-major); each patch is filled with the viridis color of value / heatMax, solid, under the ink. */
  heat?: ArrayLike<number> | null;
  heatMax?: number;
  /** Patch outlined with the path color (0-based, row-major), or null. */
  selected?: number | null;
  onSelect?(patch: number): void;
  small?: boolean;
  ariaLabel: string;
  testId?: string;
}

/** The digit as white ink on black, with a patch grid and, optionally, solid attention colors under the ink. */
export function DigitView({ pixels, patch, grid = true, heat = null, heatMax = 1, selected = null, onSelect, small = false, ariaLabel, testId }: DigitProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const per = IMAGE / patch;

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const side = IMAGE * SCALE;
    context.fillStyle = '#000';
    context.fillRect(0, 0, side, side);
    if (heat) {
      for (let k = 0; k < per * per; k++) {
        const [r, g, b] = viridisRgb(heatMax > 0 ? heat[k] / heatMax : 0);
        context.fillStyle = `rgb(${r},${g},${b})`;
        context.fillRect((k % per) * patch * SCALE, Math.floor(k / per) * patch * SCALE, patch * SCALE, patch * SCALE);
      }
    }
    for (let y = 0; y < IMAGE; y++) {
      for (let x = 0; x < IMAGE; x++) {
        const v = pixels[y * IMAGE + x];
        if (v > 0.02) {
          context.fillStyle = `rgba(255,255,255,${Math.min(1, v * (heat ? 0.9 : 1)).toFixed(3)})`;
          context.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
        }
      }
    }
    if (grid) {
      context.strokeStyle = 'rgba(255,255,255,0.45)';
      context.lineWidth = 1;
      context.beginPath();
      for (let k = 1; k < per; k++) {
        const at = k * patch * SCALE + 0.5;
        context.moveTo(at, 0);
        context.lineTo(at, side);
        context.moveTo(0, at);
        context.lineTo(side, at);
      }
      context.stroke();
    }
  }, [pixels, patch, per, grid, heat, heatMax]);

  const click = (event: MouseEvent<HTMLCanvasElement>) => {
    if (!onSelect) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const col = Math.min(per - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * per)));
    const row = Math.min(per - 1, Math.max(0, Math.floor(((event.clientY - box.top) / box.height) * per)));
    onSelect(row * per + col);
  };

  const side = patch;
  return (
    <div className={`vt-digit${small ? ' vt-digit-small' : ''}${onSelect ? ' vt-digit-pick' : ''}`}>
      <canvas
        ref={ref}
        width={IMAGE * SCALE}
        height={IMAGE * SCALE}
        className="vt-digit-canvas"
        role="img"
        aria-label={ariaLabel}
        data-testid={testId}
        onClick={click}
      />
      <svg className="vt-digit-overlay" viewBox={`0 0 ${IMAGE} ${IMAGE}`} aria-hidden="true" focusable="false">
        {selected !== null && selected >= 0 && selected < per * per && (
          <rect className="vt-outline" x={(selected % per) * side} y={Math.floor(selected / per) * side} width={side} height={side} />
        )}
      </svg>
    </div>
  );
}

interface TokenProps {
  /** Patches as flattened vectors (row-major), values in [0, 1]. */
  patches: readonly Float64Array[];
  /** True: a first row for the [CLS] token (no pixels). */
  withCls: boolean;
  /** Selected row of the matrix: 0 is [CLS] when withCls is true. */
  selected: number;
  onSelect?(row: number): void;
  ariaLabel: string;
  testId?: string;
}

/** The token matrix: one row per token, one column per pixel of the flattened patch, white = ink. */
export function TokenMatrix({ patches, withCls, selected, onSelect, ariaLabel, testId }: TokenProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cols = patches[0]?.length ?? 1;
  const rows = patches.length + (withCls ? 1 : 0);
  const rowHeight = Math.max(5, Math.min(26, Math.round(300 / rows)));

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(cols, rows);
    for (let r = 0; r < rows; r++) {
      const isCls = withCls && r === 0;
      const patch = patches[r - (withCls ? 1 : 0)];
      for (let c = 0; c < cols; c++) {
        const gray = isCls ? 0 : Math.round(255 * Math.min(1, Math.max(0, patch[c])));
        const o = (r * cols + c) * 4;
        image.data[o] = isCls ? CLS_COLOR[0] : gray;
        image.data[o + 1] = isCls ? CLS_COLOR[1] : gray;
        image.data[o + 2] = isCls ? CLS_COLOR[2] : gray;
        image.data[o + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }, [patches, withCls, cols, rows]);

  const click = (event: MouseEvent<HTMLCanvasElement>) => {
    if (!onSelect) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (box.height === 0) return;
    onSelect(Math.min(rows - 1, Math.max(0, Math.floor(((event.clientY - box.top) / box.height) * rows))));
  };

  return (
    <div className={`vt-tokens${onSelect ? ' vt-tokens-pick' : ''}`}>
      <canvas
        ref={ref}
        width={cols}
        height={rows}
        className="vt-tokens-canvas"
        style={{ height: rows * rowHeight }}
        role="img"
        aria-label={ariaLabel}
        data-testid={testId}
        onClick={click}
      />
      <svg className="vt-tokens-overlay" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {selected >= 0 && selected < rows && <rect className="vt-outline" x={0} y={selected} width={cols} height={1} />}
      </svg>
    </div>
  );
}
