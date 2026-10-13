/** Coordinates beyond this many px are clamped so a diverging path never yields huge or non-finite SVG attributes. */
export const MAX_PX = 1e5;

export const clampPx = (v: number): number => Math.min(MAX_PX, Math.max(-MAX_PX, v));

/** Formats a pixel coordinate for an SVG attribute (2 decimals, no trailing zeros). */
export const px = (v: number): string => String(Math.round(clampPx(v) * 100) / 100);

/**
 * Builds the `d` attribute of a polyline from already-projected points, dropping non-finite ones.
 * Returns '' when fewer than one point survives.
 */
export function polylinePath(points: readonly (readonly [number, number])[]): string {
  let d = '';
  for (const [x, y] of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    d += `${d === '' ? 'M' : 'L'}${px(x)} ${px(y)}`;
  }
  return d;
}

/** Linear map [a0, a1] → [b0, b1]. */
export function linearMap(a0: number, a1: number, b0: number, b1: number): (v: number) => number {
  const k = (b1 - b0) / (a1 - a0);
  return (v) => b0 + (v - a0) * k;
}
