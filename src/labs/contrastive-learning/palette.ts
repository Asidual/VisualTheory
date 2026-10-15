/**
 * Colors of the classes (and of the six items of the first scenario). They are not fixed: each theme has its own list
 * of six hues in the order purple, blue, teal, green, lime/olive, yellow/gold, tuned so that every one has a contrast
 * of at least 3:1 against the page and the card backgrounds of that theme (the old fixed viridis samples vanished on
 * the dark green and, for the yellow, on the cream paper).
 *
 * The lists are written once, in contrastive.css, as the custom properties --cl-c0 … --cl-c5 (light on `.cl-lab`,
 * dark under `:root[data-theme='dark'] .cl-lab`); the chart reads them through `var()`, and the legend swatches and the
 * bars use them through `color`. The two hex lists below mirror the stylesheet and a unit test checks that they agree.
 */
export const CLASS_COLORS_LIGHT = ['#482475', '#3a548c', '#287d8e', '#1b7f5c', '#4f8a1e', '#8a7400'] as const;
export const CLASS_COLORS_DARK = ['#b08cf0', '#7aa7ff', '#4fd1d9', '#4fdc9a', '#b4e04f', '#ffe14d'] as const;

/** What the SVG markers use: references to the custom properties, so the colour follows the theme. */
export const CLASS_COLORS = ['var(--cl-c0)', 'var(--cl-c1)', 'var(--cl-c2)', 'var(--cl-c3)', 'var(--cl-c4)', 'var(--cl-c5)'] as const;

/** The four classes of the SimCLR scenario use well-separated samples of the six. */
export const SIMCLR_PICK = [0, 2, 4, 5] as const;

export const classColor = (index: number): string => CLASS_COLORS[index % CLASS_COLORS.length];
export const simclrColor = (cls: number): string => CLASS_COLORS[SIMCLR_PICK[cls % SIMCLR_PICK.length]];

/** Marker shapes for the four classes of the SimCLR scenario (so that color is not the only cue). */
export const SHAPES = ['circle', 'square', 'triangle', 'diamond'] as const;
export type Shape = (typeof SHAPES)[number];
