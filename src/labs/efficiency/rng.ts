/**
 * Seeded randomness of the efficiency lab: every random number comes from a fixed seed, so the page, the tests and the
 * guided examples always see the same data.
 */

/** Mulberry32: tiny seeded PRNG, uniform in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Standard normal sample (Box-Muller), rounded to 6 decimals: Math.log and Math.cos can differ in the last bits between
 * JavaScript engines, and rounding keeps the data identical everywhere.
 */
export function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-12);
  return Math.round(Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random()) * 1e6) / 1e6;
}
