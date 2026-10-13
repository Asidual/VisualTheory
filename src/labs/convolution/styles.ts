/**
 * Styles specific to the convolution lab (the shared lab.css has no image-grid classes and is not ours to edit).
 * Colors come from the site tokens; the only literals are the gray ramp of the input image and the viridis
 * ramp of the feature map, which are the data scales themselves.
 */
export const css = `
.lab-conv .lc-maps { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem; }
.lab-conv .lc-map { display: grid; gap: 0.25rem; align-content: start; min-width: 0; margin: 0; }
.lab-conv .lc-map figcaption { display: grid; gap: 0.125rem; font-size: 0.8125rem; color: var(--muted); }
.lab-conv .lc-map-title { font-weight: 600; color: var(--text); }
.lab-conv .lc-svg { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }
.lab-conv .lc-pickable { cursor: crosshair; }
.lab-conv .lc-empty { fill: var(--surface-2); }
.lab-conv .lc-window { fill: none; stroke: var(--path); stroke-width: 0.2; pointer-events: none; }
.lab-conv .lc-calc { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.lab-conv .lc-calc figure { margin: 0; display: grid; gap: 0.25rem; justify-items: center; }
.lab-conv .lc-calc figcaption { font-size: 0.8125rem; color: var(--muted); text-align: center; }
.lab-conv .lc-op { font-size: 1.25rem; color: var(--muted); }
.lab-conv .lc-table { border-collapse: separate; border-spacing: 2px; font-family: var(--font-mono); font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
.lab-conv .lc-table td { min-width: 2.5rem; padding: 0.1875rem 0.3125rem; text-align: right; background: var(--bg); border: 1px solid var(--border); border-radius: 0.25rem; }
.lab-conv .lc-sum { margin: 0; flex-basis: 100%; font-family: var(--font-mono); font-size: 0.9375rem; overflow-wrap: anywhere; }
.lab-conv .lc-presets { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.lab-conv .lc-kernel { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.375rem; max-width: 15rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.lab-conv .lc-kernel-input { width: 100%; min-width: 0; min-height: 2.25rem; padding: 0.25rem 0.375rem; font: inherit; font-family: var(--font-mono); font-size: 0.9375rem; text-align: right; color: var(--text); background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); }
.lab-conv .lc-kernel-input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.lab-conv .lc-check { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.9375rem; }
.lab-conv .lc-check input { margin-top: 0.25rem; accent-color: var(--accent); }
.lab-conv .lc-select { display: grid; gap: 0.25rem; font-size: 0.9375rem; }
.lab-conv .lc-select select { min-height: 2.25rem; padding: 0.25rem 0.5rem; font: inherit; color: var(--text); background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); }
.lab-conv .lc-select select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.lab-conv .lk-swatch.lc-swatch-gray { background: linear-gradient(90deg, #000, #fff); border: 1px solid var(--border); }
.lab-conv .lk-swatch.lc-swatch-viridis { background: linear-gradient(90deg, #440154, #3b528b, #21918c, #5ec962, #fde725); }
.lab-conv .lk-swatch.lc-swatch-empty { background: var(--surface-2); border: 1px solid var(--border); }
`;
