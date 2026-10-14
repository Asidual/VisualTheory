import { useEffect, useRef, type PointerEvent } from 'react';
import { DRAW, type InkBox, type Point } from './model';

interface Props {
  /** DRAW x DRAW values in [0, 1]; the canvas only displays them (the strokes live in the lab's state). */
  raster: Float32Array;
  /** Rectangle drawn around the ink (canvas pixels), or null. */
  box: InkBox | null;
  ariaLabel: string;
  testId?: string;
  onStart(point: Point): void;
  onMove(point: Point): void;
  onEnd(): void;
}

/** The black drawing square: pointer events (mouse, touch, pen) in, a painted raster and an overlay out. */
export default function DrawPad({ raster, box, ariaLabel, testId, onStart, onMove, onEnd }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<number | null>(null);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(DRAW, DRAW);
    for (let i = 0; i < DRAW * DRAW; i++) {
      const gray = Math.round(255 * Math.min(1, Math.max(0, raster[i])));
      image.data[i * 4] = gray;
      image.data[i * 4 + 1] = gray;
      image.data[i * 4 + 2] = gray;
      image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, [raster]);

  const point = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return [0, 0];
    const x = ((event.clientX - bounds.left) / bounds.width) * DRAW;
    const y = ((event.clientY - bounds.top) / bounds.height) * DRAW;
    return [Math.min(DRAW - 1, Math.max(0, x)), Math.min(DRAW - 1, Math.max(0, y))];
  };

  const finish = (event: PointerEvent<HTMLCanvasElement>) => {
    if (active.current !== event.pointerId) return;
    active.current = null;
    onEnd();
  };

  return (
    <div className="mn-pad">
      <canvas
        ref={canvas}
        width={DRAW}
        height={DRAW}
        className="mn-pad-canvas"
        role="img"
        aria-label={ariaLabel}
        data-testid={testId}
        onPointerDown={(event) => {
          if (event.button !== 0 && event.pointerType === 'mouse') return;
          event.preventDefault();
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // Capture is a convenience: without it the stroke simply ends when the pointer leaves the square.
          }
          active.current = event.pointerId;
          onStart(point(event));
        }}
        onPointerMove={(event) => {
          if (active.current === event.pointerId) onMove(point(event));
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
      <svg className="mn-pad-overlay" viewBox={`0 0 ${DRAW} ${DRAW}`} aria-hidden="true" focusable="false">
        {box && (
          <rect
            className="mn-box"
            x={box.x0}
            y={box.y0}
            width={box.x1 - box.x0 + 1}
            height={box.y1 - box.y0 + 1}
          />
        )}
      </svg>
    </div>
  );
}
