/**
 * Image augmentations for 28 x 28 digits, implemented from scratch: a random affine map (flip, rotation, zoom,
 * shift) applied with bilinear resampling, then Gaussian pixel noise and a square cutout.
 *
 * Every draw is a pure function of (seed, index): the sample of the copy `index` of draw `seed` never changes, and
 * moving a slider only rescales the same underlying random numbers (the angle is `rotation * u` with the same u),
 * so a copy changes smoothly while a slider moves instead of jumping to a new random picture.
 */
import { gaussian, hashSeed, mulberry32, symmetric } from './rng';

export const SIDE = 28;
export const PIXELS = SIDE * SIDE;
const CENTER = (SIDE - 1) / 2;

export interface AugmentSettings {
  /** The rotation angle is uniform in [-rotation, rotation], in degrees. */
  rotation: number;
  /** The horizontal and the vertical shift are uniform in [-shift, shift], in pixels. */
  shift: number;
  /** The zoom factor is uniform in [1 - scale, 1 + scale]. */
  scale: number;
  /** Each copy is mirrored left-right with probability 1/2. */
  flip: boolean;
  /** Each copy is turned upside down (an extra rotation by 180 degrees) with probability 1/2. */
  halfTurn: boolean;
  /** Standard deviation of the Gaussian noise added to every pixel (pixel values live in [0, 1]). */
  noise: number;
  /** Side, in pixels, of the square erased at a random position (0 = no cutout). */
  cutout: number;
}

export const NO_AUGMENTATION: AugmentSettings = { rotation: 0, shift: 0, scale: 0, flip: false, halfTurn: false, noise: 0, cutout: 0 };

/** The random numbers of one copy, already scaled by the settings. */
export interface Transform {
  /** Total rotation in degrees, in (-180, 180]: the random tilt plus 180 when the copy is upside down. */
  angle: number;
  /** True when the copy was turned upside down (the 180 degrees are already in `angle`). */
  turned: boolean;
  dx: number;
  dy: number;
  zoom: number;
  flipped: boolean;
  /** Centre of the erased square (pixel coordinates), or null. */
  cutoutAt: readonly [number, number] | null;
}

const round3 = (v: number): number => Math.round(v * 1000) / 1000;

/** The same angle in (-180, 180]. */
const wrapAngle = (degrees: number): number => (degrees > 180 ? degrees - 360 : degrees <= -180 ? degrees + 360 : degrees);

/** The transform of copy `index` of draw `seed`. All draws are made even when a setting is 0 (see the file comment). */
export function sampleTransform(settings: AugmentSettings, seed: number, index: number): Transform {
  const random = mulberry32(hashSeed(seed, index, 1));
  const tilt = settings.rotation * symmetric(random);
  const dx = settings.shift * symmetric(random);
  const dy = settings.shift * symmetric(random);
  const zoom = 1 + settings.scale * symmetric(random);
  const flipDraw = random();
  const cx = (SIDE - 1) * random();
  const cy = (SIDE - 1) * random();
  const turned = settings.halfTurn && random() < 0.5;
  return {
    angle: wrapAngle(round3(tilt + (turned ? 180 : 0))),
    turned,
    dx: round3(dx),
    dy: round3(dy),
    zoom: round3(zoom),
    flipped: settings.flip && flipDraw < 0.5,
    cutoutAt: settings.cutout > 0 ? [round3(cx), round3(cy)] : null,
  };
}

/** Bilinear interpolation of a 28 x 28 image at the real coordinates (x, y); outside the picture it is 0 (black). */
export function bilinear(image: ArrayLike<number>, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const at = (col: number, row: number): number => (col < 0 || row < 0 || col >= SIDE || row >= SIDE ? 0 : image[row * SIDE + col]);
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}

/**
 * Applies the geometric part of a transform. For every output pixel the source position is found with the INVERSE
 * map (shift, rotation by -angle, division by the zoom, mirror), so that no output pixel is left empty.
 */
export function warp(image: ArrayLike<number>, t: Transform): Float64Array {
  const out = new Float64Array(PIXELS);
  const radians = (t.angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  for (let row = 0; row < SIDE; row++) {
    for (let col = 0; col < SIDE; col++) {
      const px = col - CENTER - t.dx;
      const py = row - CENTER - t.dy;
      let x = (px * cos + py * sin) / t.zoom;
      const y = (-px * sin + py * cos) / t.zoom;
      if (t.flipped) x = -x;
      out[row * SIDE + col] = bilinear(image, x + CENTER, y + CENTER);
    }
  }
  return out;
}

/** The Gaussian noise of copy `index`: standard normal draws (the same ones for every noise level). */
function noiseField(seed: number, index: number): Float64Array {
  const random = mulberry32(hashSeed(seed, index, 2));
  const field = new Float64Array(PIXELS);
  for (let i = 0; i < PIXELS; i++) field[i] = gaussian(random);
  return field;
}


/**
 * The fraction of the ink of `image` that stays inside the frame once the transform moves it. Exact: every source pixel
 * is sent to its new position with the FORWARD map (mirror, zoom, rotation, shift) and counted when it lands in the frame.
 */
export function inkInFrame(image: ArrayLike<number>, t: Transform): number {
  const radians = (t.angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  let total = 0;
  let inside = 0;
  for (let row = 0; row < SIDE; row++) {
    for (let col = 0; col < SIDE; col++) {
      const value = image[row * SIDE + col];
      if (value <= 0) continue;
      total += value;
      const sx = (t.flipped ? -(col - CENTER) : col - CENTER) * t.zoom;
      const sy = (row - CENTER) * t.zoom;
      const x = sx * cos - sy * sin + t.dx + CENTER;
      const y = sx * sin + sy * cos + t.dy + CENTER;
      if (x >= -0.5 && x <= SIDE - 0.5 && y >= -0.5 && y <= SIDE - 0.5) inside += value;
    }
  }
  return total > 0 ? inside / total : 1;
}

export interface Copy {
  image: Float64Array;
  transform: Transform;
  /** Fraction of the original ink that is still visible: not pushed out of the frame, not erased by the cutout. */
  inkKept: number;
}

/** Copy `index` of draw `seed` of one picture: warp, then noise (clipped to [0, 1]), then cutout (the erased square stays black). */
export function makeCopy(image: ArrayLike<number>, settings: AugmentSettings, seed: number, index: number): Copy {
  const transform = sampleTransform(settings, seed, index);
  const out = warp(image, transform);
  const inFrame = inkInFrame(image, transform);
  let warpedInk = 0;
  for (let i = 0; i < PIXELS; i++) warpedInk += out[i];
  let erased = 0;
  const square = transform.cutoutAt ? cutoutSquare(transform.cutoutAt, settings.cutout) : null;
  if (square) {
    for (let row = square.top; row < square.bottom; row++) {
      for (let col = square.left; col < square.right; col++) erased += out[row * SIDE + col];
    }
  }
  if (settings.noise > 0) {
    const field = noiseField(seed, index);
    for (let i = 0; i < PIXELS; i++) out[i] = Math.min(1, Math.max(0, out[i] + settings.noise * field[i]));
  }
  if (square) {
    for (let row = square.top; row < square.bottom; row++) {
      for (let col = square.left; col < square.right; col++) out[row * SIDE + col] = 0;
    }
  }
  const inkKept = inFrame * (warpedInk > 0 ? 1 - erased / warpedInk : 1);
  return { image: out, transform, inkKept };
}

/** The pixels of the erased square, clipped to the frame (half-open ranges). */
function cutoutSquare(at: readonly [number, number], cutout: number) {
  const side = Math.round(cutout);
  const left = Math.round(at[0] - side / 2);
  const top = Math.round(at[1] - side / 2);
  return { left: Math.max(0, left), right: Math.min(SIDE, left + side), top: Math.max(0, top), bottom: Math.min(SIDE, top + side) };
}

/** Same as `makeCopy`, keeping only the picture. */
export function augmentImage(image: ArrayLike<number>, settings: AugmentSettings, seed: number, index: number): Float64Array {
  return makeCopy(image, settings, seed, index).image;
}
