export interface Domain {
  x: [number, number];
  y: [number, number];
}

export interface Grid {
  nx: number;
  ny: number;
  /** Row-major: index `j * nx + i`, with y increasing with j. */
  values: number[];
}

/** Samples `f` at the centers of an `nx` × `ny` grid of cells covering the domain. */
export function sampleGrid(f: (x: number, y: number) => number, d: Domain, nx: number, ny = nx): Grid {
  const values = new Array<number>(nx * ny);
  const dx = (d.x[1] - d.x[0]) / nx;
  const dy = (d.y[1] - d.y[0]) / ny;
  for (let j = 0; j < ny; j++) {
    const y = d.y[0] + (j + 0.5) * dy;
    for (let i = 0; i < nx; i++) {
      values[j * nx + i] = f(d.x[0] + (i + 0.5) * dx, y);
    }
  }
  return { nx, ny, values };
}

/**
 * `count` contour levels placed at evenly spaced quantiles of the finite values
 * (so contours are dense where the function is flat). Strictly increasing.
 */
export function contourThresholds(values: number[], count: number): number[] {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0 || count <= 0) return [];
  const result: number[] = [];
  for (let k = 1; k <= count; k++) {
    const position = (k / (count + 1)) * (sorted.length - 1);
    const lo = Math.floor(position);
    const hi = Math.ceil(position);
    const level = sorted[lo] + (sorted[hi] - sorted[lo]) * (position - lo);
    if (result.length === 0 || level > result[result.length - 1]) result.push(level);
  }
  // A constant function has no contour at all.
  return result.filter((level) => level > sorted[0] && level <= sorted[sorted.length - 1]);
}

/**
 * `count` contour levels evenly spaced between the smallest and largest finite value. Equal steps in the
 * function value mean that closer contour lines always indicate steeper terrain.
 */
export function evenThresholds(values: number[], count: number): number[] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!(hi > lo) || count <= 0) return [];
  return Array.from({ length: count }, (_, k) => lo + ((k + 1) / (count + 1)) * (hi - lo));
}
