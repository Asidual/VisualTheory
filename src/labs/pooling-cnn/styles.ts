/**
 * Styles specific to the pooling / CNN lab (the shared lab.css has no image-grid classes and is not ours to edit).
 * Colors come from the site tokens; the only literals are the gray ramp of the input image and the viridis
 * ramp of the feature maps, which are the data scales themselves (same approach as the convolution lab).
 */
export const css = `
.lab-pool .lp-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr)); gap: 0.75rem; align-items: start; }
.lab-pool .lp-strip.lp-strip-full { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.lab-pool .lp-fig { display: grid; gap: 0.25rem; align-content: start; min-width: 0; margin: 0; padding: 0.375rem; border: 1px solid transparent; border-radius: var(--radius, 0.5rem); }
.lab-pool .lp-fig.lp-current { border-color: var(--accent); background: var(--bg); }
.lab-pool .lp-fig figcaption { display: grid; gap: 0.125rem; font-size: 0.8125rem; color: var(--muted); }
.lab-pool .lp-fig-title { font-weight: 600; color: var(--text); }
.lab-pool .lp-svg { display: block; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }
.lab-pool .lp-pickable { cursor: crosshair; }
.lab-pool .lp-empty { fill: var(--surface-2); }
.lab-pool .lp-window { fill: none; stroke: var(--path); stroke-width: 0.2; pointer-events: none; }
.lab-pool .lp-halo { fill: none; stroke: var(--bg); stroke-width: 0.3; stroke-linecap: round; pointer-events: none; }
.lab-pool .lp-ring { fill: none; stroke: var(--good); stroke-width: 0.14; pointer-events: none; }
.lab-pool .lp-cross { fill: none; stroke: var(--bad); stroke-width: 0.14; stroke-linecap: round; pointer-events: none; }
.lab-pool .lp-flat { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }
.lab-pool .lp-panels { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.75rem; }
.lab-pool .lp-panel { display: grid; gap: 0.375rem; align-content: start; min-width: 0; padding: 0.625rem 0.75rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); font-size: 0.9375rem; }
.lab-pool .lp-panel p { margin: 0; }
.lab-pool .lp-note { color: var(--muted); font-size: 0.8125rem; }
.lab-pool .lp-win { border-collapse: separate; border-spacing: 2px; font-family: var(--font-mono); font-size: 0.9375rem; font-variant-numeric: tabular-nums; }
.lab-pool .lp-win td { min-width: 3rem; padding: 0.25rem 0.5rem; text-align: right; background: var(--surface); border: 1px solid var(--border); border-radius: 0.25rem; }
.lab-pool .lp-result { font-family: var(--font-mono); font-weight: 600; }
.lab-pool .lp-bars { display: grid; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.lab-pool .lp-bar-row { display: grid; grid-template-columns: minmax(0, 7.5rem) minmax(0, 1fr) 3.25rem; align-items: center; gap: 0.5rem; font-size: 0.875rem; }
.lab-pool .lp-bar-row.lp-best { font-weight: 600; }
.lab-pool .lp-bar-track { height: 0.875rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.25rem; overflow: hidden; }
.lab-pool .lp-bar-fill { display: block; height: 100%; background: var(--accent); }
.lab-pool .lp-bar-fill.lp-fill-fc { background: var(--kicker); }
.lab-pool .lp-bar-value { text-align: right; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.lab-pool .lp-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
.lab-pool .lp-table th, .lab-pool .lp-table td { padding: 0.25rem 0.375rem; border-bottom: 1px solid var(--border); text-align: left; }
.lab-pool .lp-table td:last-child, .lab-pool .lp-table th:last-child { text-align: right; font-variant-numeric: tabular-nums; }
.lab-pool .lp-table td.lp-shape { font-family: var(--font-mono); white-space: nowrap; }
.lab-pool .lp-table tr[aria-current='true'] td { background: var(--surface-2); font-weight: 600; }
.lab-pool .lp-table tfoot td { font-weight: 600; border-bottom: 0; }
.lab-pool .lp-seg { display: flex; flex-wrap: wrap; }
.lab-pool .lp-group { display: grid; gap: 0.25rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.lab-pool .lp-group-label { font-size: 0.875rem; color: var(--muted); }
.lab-pool .lp-select { display: grid; gap: 0.25rem; font-size: 0.9375rem; }
.lab-pool .lp-select select { min-height: 2.25rem; padding: 0.25rem 0.5rem; font: inherit; color: var(--text); background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); }
.lab-pool .lp-select select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.lab-pool .lp-honest { margin: 0; padding: 0.5rem 0.75rem; border-inline-start: 0.375rem solid var(--warn); background: var(--bg); font-size: 0.875rem; color: var(--muted); }
.lab-pool .lk-swatch.lp-swatch-gray { background: linear-gradient(90deg, #000, #fff); border: 1px solid var(--border); }
.lab-pool .lk-swatch.lp-swatch-viridis { background: linear-gradient(90deg, #440154, #3b528b, #21918c, #5ec962, #fde725); }
.lab-pool .lk-swatch.lp-swatch-pending { background: var(--surface-2); border: 1px solid var(--border); }
.lab-pool .lk-swatch.lp-swatch-same { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; background: transparent; border: 2px solid var(--good); }
.lab-pool .lk-swatch.lp-swatch-changed { position: relative; width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; background: transparent; }
.lab-pool .lk-swatch.lp-swatch-changed::before, .lab-pool .lk-swatch.lp-swatch-changed::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 2px; background: var(--bad); transform: rotate(45deg); }
.lab-pool .lk-swatch.lp-swatch-changed::after { transform: rotate(-45deg); }
`;
