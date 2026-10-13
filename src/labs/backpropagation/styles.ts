/**
 * Styles that only this lab needs (kit styles live in src/styles/lab.css, which labs do not edit).
 * Colors come from the site tokens only. Node kinds differ by shape and glyph as well as by color.
 */
export const labCss = `
.lab.lab-preview.bp-preview { max-width: 100%; }
.bp-scroll { max-width: 100%; overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }
.bp-scroll:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.bp-graph { display: block; height: auto; }
.bp-node { fill: var(--surface); stroke: var(--muted); stroke-width: 1.5; }
.bp-node-op { fill: var(--surface-2); }
.bp-node-param { stroke: var(--accent); stroke-width: 2.5; }
.bp-node-pending { stroke-dasharray: 4 3; opacity: 0.7; }
.bp-node-forward { stroke: var(--accent); stroke-width: 3.5; }
.bp-node-backward { stroke: var(--path); stroke-width: 3.5; }
.bp-name { fill: var(--text); font-family: var(--font-body); font-size: 14px; font-weight: 700; }
.bp-glyph { fill: var(--muted); font-family: var(--font-body); font-size: 13px; text-anchor: end; }
.bp-val { fill: var(--text); font-family: var(--font-mono); font-size: 14px; text-anchor: end; }
.bp-val-pending { fill: var(--muted); }
.bp-g-label { fill: var(--muted); font-family: var(--font-body); font-size: 11.5px; }
.bp-g-val { fill: var(--accent); font-family: var(--font-mono); font-size: 13px; font-weight: 600; text-anchor: end; }
.bp-edge { fill: none; stroke: var(--muted); stroke-width: 1.5; }
.bp-edge-done { stroke: var(--path); }
.bp-edge-active { stroke: var(--path); stroke-width: 3; }
.bp-edge-label { fill: var(--text); font-family: var(--font-mono); font-size: 12px; text-anchor: middle; paint-order: stroke; stroke: var(--bg); stroke-width: 3.5px; stroke-linejoin: round; }
.bp-arrow { fill: var(--muted); }
.bp-arrow-done { fill: var(--path); }
.bp-explain { display: grid; gap: 0.375rem; padding: 0.625rem 0.75rem; border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--accent); border-radius: var(--radius, 0.5rem); background: var(--bg); font-size: 0.9375rem; overflow-x: auto; }
.bp-explain p { margin: 0; }
.bp-explain-title { font-weight: 600; }
.bp-explain-math { overflow-x: auto; }
.bp-note { color: var(--muted); font-size: 0.875rem; }
.bp-actions { display: flex; flex-wrap: wrap; gap: 0.375rem; align-items: center; }
.bp-group-title { margin: 0.5rem 0 0; color: var(--muted); font-size: 0.8125rem; font-weight: 600; }
.bp-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
.bp-table th, .bp-table td { padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); text-align: left; }
.bp-table td.num, .bp-table th.num { text-align: right; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.bp-table-wrap { overflow-x: auto; }
.bp-details summary { cursor: pointer; font-weight: 600; font-size: 0.9375rem; }
.bp-details summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.bp-sw-box { width: 1.25rem; height: 1rem; border: 2px solid var(--muted); background: var(--surface); }
.bp-sw-data { border-radius: 3px; }
.bp-sw-param { border-radius: 3px; border-color: var(--accent); border-width: 3px; }
.bp-sw-op { border-radius: 8px; background: var(--surface-2); }
.bp-sw-forward { border-radius: 8px; border-color: var(--accent); border-width: 4px; }
.bp-sw-backward { border-radius: 8px; border-color: var(--path); border-width: 4px; }
.bp-sw-edge { height: 0.1875rem; border-radius: 999px; background: var(--path); }
`;
