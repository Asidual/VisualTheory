/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.sa-tokens { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.sa-token {
  min-height: 2.25rem; padding: 0.25rem 0.75rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem);
  background: var(--surface-2); color: var(--text); font: inherit; font-family: var(--font-mono); font-size: 0.9375rem; cursor: pointer;
}
.sa-token:hover { border-color: var(--accent); }
.sa-token:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.sa-token[aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); font-weight: 600; }
.sa-toggle { justify-self: start; }

.sa-heatmap { aspect-ratio: auto; }
.sa-cell-text { fill: var(--text); font-family: var(--font-mono); font-size: 12px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.sa-label-text { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.sa-label-selected { font-weight: 700; }
.sa-caption-text { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.sa-row-outline { fill: none; stroke: var(--path); stroke-width: 3; }
.sa-row-hit { fill: transparent; cursor: pointer; }
.sa-cell-fill { opacity: 0.6; }

.sa-table-wrap { overflow-x: auto; }
.sa-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.sa-table caption { text-align: left; color: var(--muted); padding-bottom: 0.25rem; }
.sa-table th, .sa-table td { padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); text-align: right; }
.sa-table th:first-child, .sa-table td:first-child { text-align: left; }
.sa-table thead th { color: var(--muted); font-weight: 600; }
.sa-table tr.sa-top td { font-weight: 700; }
.sa-bar-cell { width: 40%; }
.sa-bar { display: flex; align-items: center; gap: 0.5rem; }
.sa-bar-track { flex: 1; height: 0.625rem; background: var(--surface-2); border-radius: 999px; overflow: hidden; }
.sa-bar-fill { display: block; height: 100%; background: var(--accent); border-radius: 999px; }
.sa-bar-number { min-width: 2.75rem; text-align: right; }

.sa-plane-axis { stroke: var(--muted); stroke-opacity: 0.6; stroke-dasharray: 3 3; }
.sa-arrow-k { stroke: var(--accent); fill: var(--accent); }
.sa-arrow-k-line { stroke: var(--accent); stroke-width: 2; }
.sa-arrow-q-line { stroke: var(--path); stroke-width: 3.5; }
.sa-arrow-q { fill: var(--path); }
.sa-plane-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }

.sa-swatch-q { width: 1.25rem; height: 0.25rem; border-radius: 999px; color: var(--path); }
.sa-swatch-k { width: 1.25rem; height: 0.1875rem; border-radius: 999px; color: var(--accent); }
.sa-swatch-row { width: 1.25rem; height: 0.75rem; background: transparent; border: 3px solid var(--path); }
.sa-swatch-low { background: #440154; }
.sa-swatch-high { background: #fde725; }
`;
