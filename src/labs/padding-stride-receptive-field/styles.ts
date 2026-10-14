/**
 * Styles specific to the padding / stride / receptive-field lab (class prefix `lp-`; the shared lab.css is not ours to edit).
 * Every color is a site token, so both themes work.
 */
export const css = `
.lab-psrf .lp-measure { width: 100%; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; }
.lab-psrf .lp-grids { display: flex; gap: 1rem; align-items: flex-start; min-width: 0; }
.lab-psrf .lp-grids-col { flex-direction: column; }
.lab-psrf .lp-fig { margin: 0; display: grid; gap: 0.25rem; min-width: 0; max-width: 100%; }
.lab-psrf .lp-fig figcaption { font-size: 0.8125rem; color: var(--muted); overflow-wrap: anywhere; }
.lab-psrf .lp-svg { display: block; max-width: 100%; height: auto; background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); }
.lab-psrf .lp-pickable { cursor: pointer; }
.lab-psrf .lp-real { fill: var(--surface-2); stroke: var(--border); stroke-width: 1; }
.lab-psrf .lp-pad { fill: var(--bg); stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 2; }
.lab-psrf .lp-tap { fill: var(--path); fill-opacity: 0.8; stroke: var(--bg); stroke-width: 1; pointer-events: none; }
.lab-psrf .lp-left { fill: var(--warn); fill-opacity: 0.35; pointer-events: none; }
.lab-psrf .lp-extent { fill: none; stroke: var(--path); stroke-width: 2; pointer-events: none; }
.lab-psrf .lp-zero { fill: var(--muted); font-family: var(--font-mono); text-anchor: middle; dominant-baseline: central; pointer-events: none; }
.lab-psrf .lp-out-empty { fill: var(--surface-2); stroke: var(--border); stroke-width: 1; }
.lab-psrf .lp-out-done { fill: var(--good); fill-opacity: 0.35; stroke: var(--border); stroke-width: 1; }
.lab-psrf .lp-out-now { fill: var(--path); stroke: var(--text); stroke-width: 1.5; }
.lab-psrf .lp-note { margin: 0; font-size: 0.875rem; color: var(--muted); }
.lab-psrf .lp-formula { font-size: 0.9375rem; max-width: 100%; overflow-x: auto; padding: 0.25rem 0; }
.lab-psrf .lp-formula .katex-display { margin: 0.25rem 0; text-align: left; }
.lab-psrf .lp-formula .katex-display > .katex { text-align: left; }
.lab-psrf .lp-seg { display: flex; flex-wrap: wrap; align-items: center; gap: 0.375rem; }
.lab-psrf .lp-rows { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.5rem; min-width: 0; }
.lab-psrf .lp-row { margin: 0; display: grid; gap: 0.125rem; min-width: 0; }
.lab-psrf .lp-row figcaption { display: flex; flex-wrap: wrap; gap: 0 0.75rem; font-size: 0.8125rem; color: var(--muted); }
.lab-psrf .lp-row figcaption strong { color: var(--text); font-weight: 600; }
.lab-psrf .lp-row-edit figcaption strong { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
.lab-psrf .lp-cell { fill: var(--surface-2); stroke: var(--border); stroke-width: 1; }
.lab-psrf .lp-cell-field { fill: var(--path); fill-opacity: 0.9; stroke: var(--bg); stroke-width: 1; }
.lab-psrf .lp-cell-pick { fill: var(--accent); stroke: var(--text); stroke-width: 2; }
.lab-psrf .lk-swatch.lp-sw-pad { background: var(--bg); border: 1px dashed var(--muted); }
.lab-psrf .lk-swatch.lp-sw-real { background: var(--surface-2); border: 1px solid var(--border); }
.lab-psrf .lk-swatch.lp-sw-tap { background: var(--path); opacity: 0.8; }
.lab-psrf .lk-swatch.lp-sw-left { background: var(--warn); opacity: 0.35; }
.lab-psrf .lk-swatch.lp-sw-done { background: var(--good); opacity: 0.35; }
.lab-psrf .lk-swatch.lp-sw-now { background: var(--path); border: 1px solid var(--text); }
.lab-psrf .lk-swatch.lp-sw-empty { background: var(--surface-2); border: 1px solid var(--border); }
.lab-psrf .lk-swatch.lp-sw-field { background: var(--path); }
.lab-psrf .lk-swatch.lp-sw-pick { background: var(--accent); border: 2px solid var(--text); }
.lab-psrf .lk-swatch.lp-sw-other { background: var(--surface-2); border: 1px solid var(--border); }
`;
