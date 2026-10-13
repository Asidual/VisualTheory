/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.sm-context { margin: 0.5rem 0 0.25rem; padding: 0.5rem 0.75rem; border-inline-start: 0.25rem solid var(--accent); background: var(--bg); font-family: var(--font-mono); }
.sm-context strong { font-weight: 700; }
.sm-hist { aspect-ratio: auto; }
.sm-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.sm-label-junk { fill: var(--bad); }
.sm-value { fill: var(--text); font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; }
.sm-value-removed { fill: var(--muted); }
.sm-axis-text { fill: var(--muted); font-family: var(--font-body); font-size: 10px; }
.sm-grid { stroke: var(--border); stroke-width: 1; }
.sm-bar-kept { fill: var(--accent); }
.sm-bar-removed { fill: var(--muted); fill-opacity: 0.25; stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 2; }
.sm-ghost { fill: none; stroke: var(--text); stroke-opacity: 0.55; stroke-width: 1.25; stroke-dasharray: 4 3; }
.sm-draw { fill: var(--path); stroke: var(--bg); stroke-width: 1; }

.sm-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.sm-draws { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 0.25rem; min-height: 2rem; }
.sm-draws li { padding: 0.125rem 0.5rem; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); font-family: var(--font-mono); font-size: 0.875rem; }
.sm-draws li:last-child { border-color: var(--path); font-weight: 700; }
.sm-summary { margin: 0; color: var(--muted); font-size: 0.875rem; }

.sm-table-wrap { overflow-x: auto; }
.sm-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.sm-table caption { text-align: left; color: var(--muted); padding-bottom: 0.25rem; }
.sm-table th, .sm-table td { padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); text-align: right; }
.sm-table th:first-child, .sm-table td:first-child { text-align: left; }
.sm-table thead th { color: var(--muted); font-weight: 600; }
.sm-table tr.sm-removed td, .sm-table tr.sm-removed th { color: var(--muted); }
.sm-table tr.sm-removed td:nth-child(5) { text-decoration: line-through; }

.sm-swatch-kept { width: 1.25rem; height: 0.625rem; color: var(--accent); }
.sm-swatch-removed { width: 1.25rem; height: 0.625rem; background: transparent; border: 1px dashed var(--muted); }
.sm-swatch-ghost { width: 1.25rem; height: 0.625rem; background: transparent; border: 1.5px dashed var(--text); }
.sm-swatch-junk { width: 1.25rem; height: auto; background: transparent; color: var(--bad); }
.sm-swatch-junk::before { content: "⚠"; }
.sm-swatch-draw { width: 0.25rem; height: 1rem; margin-inline: 0.5rem; color: var(--path); }
`;
