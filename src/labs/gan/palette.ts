import { interpolateRgb, rgb } from 'd3';

/**
 * Colors of the discriminator heat map. They are the lab tokens resolved at run time (so the map follows the theme):
 * the "real" side uses --start, the "generated" side --path, and the neutral middle (D = 1/2) is --surface.
 * Every cell is an opaque color mixed in JS (never an opacity over the dark background), and the legend ramp is
 * built from the very same function, so the swatches always match the picture.
 */
export interface Palette {
  /** Neutral color at D = 1/2. */
  surface: string;
  /** Color of regions where D says "real". */
  real: string;
  /** Color of regions where D says "generated". */
  fake: string;
}

/** Light-theme values of the tokens: used on the server and until the real ones are read. */
export const FALLBACK_PALETTE: Palette = { surface: '#fbf8f1', real: '#24408e', fake: '#b8431b' };

/** At D = 0 or D = 1 the cell is this fraction of the way from the neutral color to the full color. */
export const HEAT_STRENGTH = 0.55;

/** Reads the tokens from the computed style of an element; a missing token keeps the fallback. */
export function readPalette(el: Element): Palette {
  const style = getComputedStyle(el);
  const pick = (token: string, fallback: string) => {
    const value = style.getPropertyValue(token).trim();
    return value !== '' && !Number.isNaN(rgb(value).r) ? value : fallback;
  };
  return {
    surface: pick('--surface', FALLBACK_PALETTE.surface),
    real: pick('--start', FALLBACK_PALETTE.real),
    fake: pick('--path', FALLBACK_PALETTE.fake),
  };
}

/** The opaque color of a cell where the discriminator outputs `d` ∈ [0, 1]. */
export function heatColor(d: number, palette: Palette): { r: number; g: number; b: number } {
  const t = Number.isFinite(d) ? Math.max(-1, Math.min(1, 2 * d - 1)) : 0;
  const target = t >= 0 ? palette.real : palette.fake;
  const c = rgb(interpolateRgb(palette.surface, target)(Math.abs(t) * HEAT_STRENGTH));
  return { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) };
}

export function heatCss(d: number, palette: Palette): string {
  const { r, g, b } = heatColor(d, palette);
  return `rgb(${r}, ${g}, ${b})`;
}

/** CSS gradient of the legend ramp, from "generated" (D = 0, left) to "real" (D = 1, right). */
export function rampGradient(palette: Palette, stops = 9): string {
  const parts = Array.from({ length: stops }, (_, i) => {
    const f = i / (stops - 1);
    return `${heatCss(f, palette)} ${(f * 100).toFixed(1)}%`;
  });
  return `linear-gradient(to right, ${parts.join(', ')})`;
}
