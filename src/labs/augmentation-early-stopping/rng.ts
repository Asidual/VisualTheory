/**
 * Seeded randomness of the augmentation lab. Every random draw of the lab is a pure function of integers
 * (a seed and one or two indices), so the page, the tests and the guided examples always see the same numbers.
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

/** A 32-bit hash of up to three integers: a stream of its own for every (seed, index, index) triple. */
export function hashSeed(a: number, b = 0, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483629)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Standard normal sample (Box–Muller). Rounded to 6 decimals: Math.log and Math.cos can differ in the last bits
 * between JavaScript engines, and rounding keeps the data (and so the training) identical everywhere.
 */
export function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-12);
  return Math.round(Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random()) * 1e6) / 1e6;
}

/** Uniform sample in [-1, 1]. */
export const symmetric = (random: () => number): number => 2 * random() - 1;
