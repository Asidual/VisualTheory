/**
 * Styles specific to this lab (rendered once per lab instance in a <style> element). Only the shared CSS tokens are used.
 * Colours: orange (--path) is "no cache" and blue (--start) "with cache" in the K/V grids and in the cumulative plot.
 * The four experts differ by shape as well as by colour: circle, square, triangle, diamond.
 */
export const css = `
.ef-formula { margin: 0; overflow-x: auto; }
.ef-choice { display: flex; flex-wrap: wrap; align-items: center; gap: 0.375rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.ef-choice-label { color: var(--muted); font-size: 0.875rem; margin-right: 0.25rem; }
.ef-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.ef-grids { display: grid; gap: 0.75rem; }
.ef-grid-title { margin: 0 0 0.25rem; font-size: 0.9375rem; font-weight: 600; }

.ef-grid-svg { display: block; width: 100%; height: auto; max-height: none; }
.ef-cell-nocache { fill: var(--path); stroke: var(--path); }
.ef-cell-cache { fill: var(--start); stroke: var(--start); }
.ef-cell-cached { fill: none; stroke: var(--muted); stroke-dasharray: 3 2; }
.ef-cell-future { fill: none; stroke: var(--border); }
.ef-cell-now { fill: none; stroke: var(--text); stroke-width: 2; }
.ef-word { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.ef-col { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.ef-dot { fill: var(--muted); }

.ef-line-nocache { color: var(--path); }
.ef-line-cache { color: var(--start); }
.ef-dim { color: var(--muted); }
.ef-weights { color: var(--text-2); }

.ef-maps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
.ef-map { margin: 0; display: grid; gap: 0.25rem; min-width: 0; }
.ef-map figcaption { color: var(--muted); font-size: 0.8125rem; }
.ef-canvas { display: block; width: 100%; height: auto; aspect-ratio: 1; image-rendering: pixelated; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }

.ef-hist-bar { fill: var(--accent); fill-opacity: 0.55; }
.ef-hist-quant { fill: none; stroke: var(--path); stroke-width: 1.75; stroke-linejoin: round; }
.ef-tick-a { stroke: var(--text-2); stroke-width: 1; }
.ef-tick-b { stroke: var(--bad); stroke-width: 1; }
.ef-axis { stroke: var(--muted); stroke-width: 1; }
.ef-grid-line { stroke: var(--border); stroke-width: 1; }
.ef-axis-text { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.ef-spike { fill: var(--text); font-family: var(--font-mono); font-size: 11px; }

.ef-e0 { color: var(--accent); }
.ef-e1 { color: var(--path); }
.ef-e2 { color: var(--good); }
.ef-e3 { color: var(--text); }
.ef-scatter { display: block; width: 100%; height: auto; max-height: none; }
.ef-frame { fill: none; stroke: var(--border); }
.ef-axis-line { stroke: var(--border); stroke-dasharray: 3 3; }
.ef-region { fill: currentColor; }
.ef-mark { fill: currentColor; stroke: var(--bg); stroke-width: 1; }
.ef-mark-dropped { fill: var(--bg); stroke: currentColor; stroke-width: 1.5; stroke-dasharray: 2 2; }
.ef-ring { fill: none; stroke: currentColor; stroke-width: 1.75; }
.ef-ring-dropped { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-dasharray: 2 2; }

.ef-shape { width: 1rem; margin-inline: 0.125rem; }
.ef-sw-circle { border-radius: 50%; }
.ef-sw-triangle { clip-path: polygon(50% 0, 100% 100%, 0 100%); }
.ef-sw-diamond { clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); }
.ef-sw-dashed { background: none; border: 2px dashed currentColor; color: var(--text-2); }
.ef-sw-ring { background: none; border: 2px solid currentColor; border-radius: 50%; color: var(--text-2); }
.ef-sw-experts { background: linear-gradient(90deg, var(--accent) 25%, var(--path) 25% 50%, var(--good) 50% 75%, var(--text) 75%); }
.ef-sw-region { background: radial-gradient(circle, var(--muted) 1.2px, transparent 1.7px) 0 0 / 6px 6px; }
.ef-sw-diverging { background: linear-gradient(90deg, #2166ac, #f7f7f7, #b2182b); border: 1px solid var(--border); }
.ef-sw-nocache { color: var(--path); }
.ef-sw-cache { color: var(--start); }
.ef-sw-cached { background: none; border: 1.5px dashed var(--muted); }
.ef-sw-hist { color: var(--accent); opacity: 0.55; }
.ef-sw-quant { height: 0.1875rem; border-radius: 999px; color: var(--path); }
.ef-sw-tick-a { width: 0.125rem; height: 0.875rem; margin-inline: 0.4375rem; color: var(--text-2); }
.ef-sw-tick-b { width: 0.125rem; height: 0.875rem; margin-inline: 0.4375rem; color: var(--bad); }
.ef-sw-kept { color: var(--accent); }
.ef-sw-dim { color: var(--muted); }

.ef-status-detail { font-size: 0.875rem; color: var(--muted); }
`;
