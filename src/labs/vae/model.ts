/**
 * Maths of the VAE lab, in plain TypeScript: the decoder of a trained 2D-latent VAE, the Gaussian KL term, the
 * reparameterization step, a seeded random generator and a few measurements on the latent plane.
 *
 * Notation of lesson 8.1: x is an image (784 values in [0, 1]), z the 2D latent vector, mu and sigma the outputs of
 * the encoder, eps standard normal noise, z = mu + sigma ⊙ eps. The decoder is 2 -> 256 (ReLU) -> 784 -> sigmoid.
 */

export const SIDE = 28;
export const PIXELS = SIDE * SIDE;
export const HIDDEN = 256;
export const LATENT = 2;
export const CLASSES = 10;

export type Vec2 = readonly [number, number];

/** The three trained models, by value of beta: almost a plain autoencoder, the standard VAE, a large beta. */
export const MODEL_NAMES = ['low', 'standard', 'high'] as const;
export type ModelName = (typeof MODEL_NAMES)[number];

// ---------------------------------------------------------------------------------------------------
// Decoder
// ---------------------------------------------------------------------------------------------------

/** What public/data/vae/model-*.json stores for the decoder (see scripts/precompute/vae.py). */
export interface DecoderFile {
  w1: number[]; // 2 x 256, row-major: w1[i * 256 + j]
  b1: number[]; // 256
  w2: { scale: number; int8: string }; // 256 x 784 quantized to int8 (base64), row-major: w2[j * 784 + p] = int8 * scale
  b2: number[]; // 784
}

export interface Decoder {
  w1: Float64Array;
  b1: Float64Array;
  w2: Float64Array;
  b2: Float64Array;
}

/** Bytes of a base64 string (atob exists in browsers and in Node 16+). */
export function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Unsigned bytes -> signed int8 values. */
function toInt8(bytes: Uint8Array): Int8Array {
  return new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Returns null when the sizes do not match the architecture. */
export function buildDecoder(file: DecoderFile): Decoder | null {
  if (file.w1.length !== LATENT * HIDDEN || file.b1.length !== HIDDEN || file.b2.length !== PIXELS) return null;
  const q = toInt8(base64ToBytes(file.w2.int8));
  if (q.length !== HIDDEN * PIXELS) return null;
  const w2 = new Float64Array(q.length);
  for (let i = 0; i < q.length; i++) w2[i] = q[i] * file.w2.scale;
  return { w1: Float64Array.from(file.w1), b1: Float64Array.from(file.b1), w2, b2: Float64Array.from(file.b2) };
}

/** Non-finite inputs are replaced by 0 so that an SVG attribute can never become NaN. */
const finiteOr0 = (v: number): number => (Number.isFinite(v) ? v : 0);

/** The 784 logits of the decoder at z. */
export function decodeLogits(decoder: Decoder, z: Vec2): Float64Array {
  const z1 = finiteOr0(z[0]);
  const z2 = finiteOr0(z[1]);
  const logits = Float64Array.from(decoder.b2);
  for (let j = 0; j < HIDDEN; j++) {
    const h = Math.max(0, z1 * decoder.w1[j] + z2 * decoder.w1[HIDDEN + j] + decoder.b1[j]);
    if (h === 0) continue;
    const row = j * PIXELS;
    for (let p = 0; p < PIXELS; p++) logits[p] += h * decoder.w2[row + p];
  }
  return logits;
}

export function sigmoid(a: number): number {
  const e = Math.exp(-Math.abs(a));
  return a >= 0 ? 1 / (1 + e) : e / (1 + e);
}

/** The decoded image: 784 pixel intensities in [0, 1] (the mean of the Bernoulli distribution of each pixel). */
export function decode(decoder: Decoder, z: Vec2): Float64Array {
  const logits = decodeLogits(decoder, z);
  for (let p = 0; p < PIXELS; p++) logits[p] = sigmoid(logits[p]);
  return logits;
}

// ---------------------------------------------------------------------------------------------------
// The two terms of the loss
// ---------------------------------------------------------------------------------------------------

/**
 * Reconstruction term -E[log p(x|z)] for one z: the binary cross-entropy summed over the 784 pixels, in nats.
 * Computed from the logits (softplus(l) - x l), which stays finite for any logit.
 */
export function reconstructionLoss(x: ArrayLike<number>, logits: ArrayLike<number>): number {
  let total = 0;
  for (let p = 0; p < PIXELS; p++) {
    const l = logits[p];
    total += Math.max(l, 0) + Math.log1p(Math.exp(-Math.abs(l))) - x[p] * l;
  }
  return total;
}

/** KL( N(mu, sigma^2) || N(0, I) ) = 1/2 sum (mu^2 + sigma^2 - 1 - ln sigma^2), in nats. */
export function klToStandardNormal(mu: ArrayLike<number>, sigma: ArrayLike<number>): number {
  let total = 0;
  for (let i = 0; i < mu.length; i++) {
    const variance = sigma[i] * sigma[i];
    total += 0.5 * (mu[i] * mu[i] + variance - 1 - Math.log(variance));
  }
  return total;
}

/** z = mu + sigma ⊙ eps. */
export function reparameterize(mu: Vec2, sigma: Vec2, eps: Vec2): [number, number] {
  return [mu[0] + sigma[0] * eps[0], mu[1] + sigma[1] * eps[1]];
}

// ---------------------------------------------------------------------------------------------------
// Seeded noise: the same (seed, draw) always gives the same numbers
// ---------------------------------------------------------------------------------------------------

/** mulberry32: a small 32-bit generator with a fixed sequence for each seed. */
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

/** `count` independent N(0, 1) numbers (Box-Muller) for draw number `draw` of the stream `seed`. */
export function gaussians(seed: number, draw: number, count: number): number[] {
  const random = mulberry32((Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(draw + 1, 0x85ebca6b)) >>> 0);
  const out: number[] = [];
  while (out.length < count) {
    const u = Math.max(random(), 1e-12);
    const v = random();
    const radius = Math.sqrt(-2 * Math.log(u));
    out.push(radius * Math.cos(2 * Math.PI * v), radius * Math.sin(2 * Math.PI * v));
  }
  return out.slice(0, count);
}

/** The noise eps of the reparameterization panel: two numbers per draw. */
export function epsilonDraw(seed: number, draw: number): [number, number] {
  const [a, b] = gaussians(seed, draw, 2);
  return [a, b];
}

/** `count` samples of the prior N(0, I) in 2D for draw number `draw`. */
export function priorSamples(seed: number, draw: number, count: number): [number, number][] {
  const flat = gaussians(seed, draw, 2 * count);
  return Array.from({ length: count }, (_, i): [number, number] => [flat[2 * i], flat[2 * i + 1]]);
}

// ---------------------------------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------------------------------

/** Linear interpolation of two points of the latent plane. */
export function lerp2(a: Vec2, b: Vec2, t: number): [number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Interpolation in PIXEL space: (1 - t) a + t b, the cross-fade of the two images. */
export function crossFade(a: ArrayLike<number>, b: ArrayLike<number>, t: number): Float64Array {
  const out = new Float64Array(PIXELS);
  for (let p = 0; p < PIXELS; p++) out[p] = (1 - t) * a[p] + t * b[p];
  return out;
}

/** Number of pixels brighter than `threshold`: a crisp stroke has many, a 50% cross-fade of two strokes has few. */
export function brightPixels(image: ArrayLike<number>, threshold = 0.8): number {
  let n = 0;
  for (let p = 0; p < PIXELS; p++) if (image[p] > threshold) n++;
  return n;
}

export function meanOf(image: ArrayLike<number>): number {
  let total = 0;
  for (let p = 0; p < image.length; p++) total += image[p];
  return total / image.length;
}

export function pearson(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = a.length;
  const ma = meanOf(a);
  const mb = meanOf(b);
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma;
    const db = b[i] - mb;
    sab += da * db;
    saa += da * da;
    sbb += db * db;
  }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
}

/** The class whose mean image (over the test set) is most correlated with `image`, and the correlation. */
export function templateMatch(image: ArrayLike<number>, classMeans: readonly ArrayLike<number>[]): { label: number; correlation: number } {
  let best = 0;
  let bestR = -Infinity;
  classMeans.forEach((mean, c) => {
    const r = pearson(image, mean);
    if (r > bestR) {
      bestR = r;
      best = c;
    }
  });
  return { label: best, correlation: bestR };
}

// ---------------------------------------------------------------------------------------------------
// The latent plane
// ---------------------------------------------------------------------------------------------------

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Index of the encoded point closest to z, and its distance. */
export function nearest(points: readonly Vec2[], z: Vec2): { index: number; distance: number } {
  let index = 0;
  let best = Infinity;
  points.forEach((p, i) => {
    const d = (p[0] - z[0]) ** 2 + (p[1] - z[1]) ** 2;
    if (d < best) {
      best = d;
      index = i;
    }
  });
  return { index, distance: Math.sqrt(best) };
}

/** Indices of the k encoded points closest to z (closest first; `skip` leaves one point out). */
export function nearestIndices(points: readonly Vec2[], z: Vec2, k: number, skip = -1): number[] {
  return points
    .map((p, i) => ({ i, d: (p[0] - z[0]) ** 2 + (p[1] - z[1]) ** 2 }))
    .filter((e) => e.i !== skip)
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .slice(0, k)
    .map((e) => e.i);
}

/** Majority class among the k encoded points closest to z (ties go to the class of the closest point). */
export function neighbourVote(points: readonly Vec2[], labels: readonly number[], z: Vec2, k: number, skip = -1): { label: number; count: number } {
  const order = nearestIndices(points, z, k, skip);
  const counts = new Array<number>(CLASSES).fill(0);
  for (const i of order) counts[labels[i]]++;
  const top = Math.max(...counts);
  const winner = order.find((i) => counts[labels[i]] === top);
  return { label: winner === undefined ? 0 : labels[winner], count: top };
}

/** Leave-one-out accuracy of the k-nearest-neighbour vote on the encoded points: how well the classes are separated in 2D. */
export function separation(points: readonly Vec2[], labels: readonly number[], k = 5): number {
  let right = 0;
  points.forEach((p, i) => {
    if (neighbourVote(points, labels, p, k, i).label === labels[i]) right++;
  });
  return points.length > 0 ? right / points.length : 0;
}

/** Mean of the encoded points of one class. */
export function classCentre(points: readonly Vec2[], labels: readonly number[], label: number): [number, number] {
  let x = 0;
  let y = 0;
  let n = 0;
  points.forEach((p, i) => {
    if (labels[i] === label) {
      x += p[0];
      y += p[1];
      n++;
    }
  });
  return n > 0 ? [x / n, y / n] : [0, 0];
}

/** Centres of the cells of an n x n lattice over [-R, R]^2, row by row from the top (largest z2) to the bottom. */
export function lattice(radius: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      out.push([-radius + ((col + 0.5) * 2 * radius) / n, radius - ((row + 0.5) * 2 * radius) / n]);
    }
  }
  return out;
}

/** Number of steps (images) of the interpolation strips. */
export const STRIP = 9;

/** Positions t = 0, 1/8, ..., 1 of the strips. */
export const stripTimes: readonly number[] = Array.from({ length: STRIP }, (_, i) => i / (STRIP - 1));

/** The images of the decoded latent path and of the pixel cross-fade at the strip times. */
export function interpolationStrips(
  decoder: Decoder,
  a: { mu: Vec2; pixels: ArrayLike<number> },
  b: { mu: Vec2; pixels: ArrayLike<number> },
): { latent: Float64Array[]; pixel: Float64Array[] } {
  return {
    latent: stripTimes.map((t) => decode(decoder, lerp2(a.mu, b.mu, t))),
    pixel: stripTimes.map((t) => crossFade(a.pixels, b.pixels, t)),
  };
}

/** 360 px phones: number formatting of a latent coordinate with the true minus sign. */
export function signedNumber(v: number, digits = 2): string {
  const rounded = Number(finiteOr0(v).toFixed(digits));
  const text = Math.abs(rounded).toFixed(digits);
  return rounded < 0 ? `−${text}` : text;
}
