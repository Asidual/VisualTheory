import { gradientCss } from '../cnn-interpretability/MapPanel';

/**
 * Styles of the adversarial-examples lab (lab.css is shared and not ours to edit). Colours are site tokens; the
 * literals are the data scales themselves (the black background of an image and the gray and blue-white-red ramps).
 * The curves differ by colour AND by dash pattern, and the two classes of the 2D toy by colour AND by shape, so that
 * no meaning rests on hue alone.
 */
export const css = `
.lab-adv .adv-col { display: grid; gap: 0.5rem; min-width: 0; align-content: start; }
.lab-adv .adv-group { display: grid; gap: 0.25rem; }
.lab-adv .adv-subhead { margin: 0; font-size: 0.875rem; font-weight: 600; color: var(--text-2); }
.lab-adv .adv-buttons { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.lab-adv .adv-buttons .lk-btn-small { justify-content: center; min-width: 2.25rem; }
.lab-adv .adv-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; align-items: start; max-width: 30rem; }
.lab-adv .adv-row-2 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); max-width: none; }
.lab-adv .adv-panel { margin: 0; display: grid; gap: 0.25rem; min-width: 0; align-content: start; }
@supports (grid-template-rows: subgrid) {
  /* Title, image, colour bar, labels and note of the three panels share the same rows: a title that wraps on two lines (phone width) pushes down all three images, not just its own. */
  .lab-adv .adv-row:not(.adv-row-2) { column-gap: 0.5rem; row-gap: 0; }
  .lab-adv .adv-row:not(.adv-row-2) > .adv-panel { grid-row: span 5; grid-template-rows: subgrid; }
}
.lab-adv .adv-panel-title { margin: 0; font-size: 0.8125rem; font-weight: 600; color: var(--text-2); line-height: 1.2; }
.lab-adv .adv-canvas { display: block; width: 100%; height: auto; aspect-ratio: 1; image-rendering: pixelated; background: #000; border: 1px solid var(--border); }
.lab-adv .adv-bar { height: 0.5rem; border: 1px solid var(--border); }
.lab-adv .adv-bar-labels { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 0.6875rem; color: var(--muted); line-height: 1; }
.lab-adv .adv-bar-note { margin: 0; font-size: 0.75rem; color: var(--muted); line-height: 1.25; }
.lab-adv .adv-caption { margin: 0; font-size: 0.875rem; color: var(--text-2); }
.lab-adv .adv-check { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.9375rem; }
.lab-adv .adv-check input { margin-top: 0.25rem; accent-color: var(--accent); }
.lab-adv .adv-state { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--muted); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-adv .adv-state-error { border-inline-start-color: var(--bad); }
.lab-adv .adv-state p { margin: 0; }
.lab-adv .adv-note { margin: 0; padding: 0.375rem 0.625rem; font-size: 0.875rem; color: var(--text-2); border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--muted); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-adv .adv-chart { max-width: 30rem; }
.lab-adv .adv-s-random { color: var(--muted); }
.lab-adv .adv-s-random .lk-line { stroke-dasharray: 2 4; stroke-linecap: round; }
.lab-adv .adv-s-fgsm { color: var(--start); }
.lab-adv .adv-s-fgsm .lk-line { stroke-dasharray: 7 4; }
.lab-adv .adv-s-pgd { color: var(--path); }
.lab-adv .adv-s-pgd .lk-line { stroke-width: 2.5; }
.lab-adv .adv-s-ref { color: var(--muted); }
.lab-adv .adv-s-ref .lk-line { stroke-dasharray: 7 4; }
.lab-adv .adv-sw-dotted { height: 0; background: none; border-top: 3px dotted currentColor; }
.lab-adv .adv-sw-dashed { height: 0; background: none; border-top: 3px dashed currentColor; }
.lab-adv .adv-sw-thick { height: 0.25rem; border-radius: 999px; }
.lab-adv .adv-plot { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); touch-action: manipulation; }
.lab-adv .adv-tint0 { fill: var(--start); fill-opacity: 0.16; }
.lab-adv .adv-tint1 { fill: var(--path); fill-opacity: 0.16; }
.lab-adv .adv-edge { fill: none; stroke: var(--text); stroke-width: 1.5; stroke-linejoin: round; }
.lab-adv .adv-pt0 { fill: var(--start); stroke: var(--bg); stroke-width: 1; }
.lab-adv .adv-pt1 { fill: var(--path); stroke: var(--bg); stroke-width: 1; }
.lab-adv .adv-sq { fill: none; stroke: var(--text-2); stroke-width: 1; }
.lab-adv .adv-sq-flip { stroke-dasharray: 3 2; stroke-width: 1.75; }
.lab-adv .adv-plot-label { fill: var(--text-2); font-family: var(--font-body); font-size: 11px; }
.lab-adv .lk-swatch.adv-sw-c0 { width: 0.8125rem; height: 0.8125rem; margin-inline: 0.1875rem; border-radius: 50%; color: var(--start); }
.lab-adv .lk-swatch.adv-sw-c1 { width: 0.75rem; height: 0.75rem; margin-inline: 0.1875rem; transform: rotate(45deg); color: var(--path); }
.lab-adv .lk-swatch.adv-sw-t0 { color: var(--start); opacity: 0.35; }
.lab-adv .lk-swatch.adv-sw-t1 { color: var(--path); opacity: 0.35; }
.lab-adv .lk-swatch.adv-sw-sq { background: none; border: 1px solid var(--text-2); }
.lab-adv .lk-swatch.adv-sw-sqflip { background: none; border: 2px dashed var(--text-2); }
.lab-adv .lk-swatch.adv-sw-edge { height: 0.1875rem; border-radius: 999px; color: var(--text); }
.lab-adv .lk-swatch.adv-sw-gray { background: ${gradientCss('gray')}; border: 1px solid var(--border); }
.lab-adv .lk-swatch.adv-sw-div { background: ${gradientCss('diverging')}; }
.lab-adv .lk-swatch.adv-sw-ref { height: 0.875rem; background: none; border: 1.5px dashed var(--muted); }
`;
