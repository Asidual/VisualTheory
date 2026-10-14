/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.pe-frame { min-width: 0; }
.pe-formula { text-align: center; }
.pe-formula .katex { font-size: 1.05em; }
.pe-svg { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }
.pe-tick { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.pe-axis-label { fill: var(--muted); font-family: var(--font-body); font-size: 12px; }
.pe-grid { stroke: var(--border); stroke-width: 1; }
.pe-axis { stroke: var(--muted); stroke-opacity: 0.6; stroke-width: 1; }
.pe-cursor { stroke: var(--muted); stroke-dasharray: 3 3; }
.pe-line-sin { fill: none; stroke: var(--path); stroke-width: 2; stroke-linejoin: round; }
.pe-line-cos { fill: none; stroke: var(--start); stroke-width: 2; stroke-linejoin: round; }
.pe-line-main { fill: none; stroke: var(--text); stroke-width: 2; stroke-linejoin: round; }
.pe-dot-sin { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }
.pe-dot-cos { fill: var(--start); stroke: var(--bg); stroke-width: 1.5; }
.pe-dot-check { fill: none; stroke: var(--path); stroke-width: 2; }
.pe-dot-cursor { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }
.pe-outline { fill: none; stroke: var(--path); stroke-width: 2.5; }
.pe-outline-col { fill: none; stroke: var(--start); stroke-width: 2.5; }
.pe-hit { fill: transparent; cursor: pointer; }
.pe-cell-text { fill: var(--text); font-family: var(--font-mono); font-size: 12px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.pe-word-text { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.pe-word-selected { font-weight: 700; }
.pe-clock-ring { fill: var(--surface); stroke: var(--border); stroke-width: 1.5; }
.pe-clock-ring-selected { fill: var(--surface); stroke: var(--path); stroke-width: 2.5; }
.pe-clock-hand { stroke: var(--text); stroke-width: 2; stroke-linecap: round; }
.pe-clock-tip { fill: var(--path); stroke: var(--bg); stroke-width: 1; }
.pe-arrow-q { stroke: var(--path); stroke-width: 3; stroke-linecap: round; }
.pe-arrow-k { stroke: var(--start); stroke-width: 3; stroke-linecap: round; }
.pe-arrow-q-ghost { stroke: var(--path); stroke-width: 1.5; stroke-dasharray: 4 3; opacity: 0.55; }
.pe-arrow-k-ghost { stroke: var(--start); stroke-width: 1.5; stroke-dasharray: 4 3; opacity: 0.55; }
.pe-arrow-head-q { fill: var(--path); }
.pe-arrow-head-k { fill: var(--start); }
.pe-plane-ring { fill: none; stroke: var(--border); stroke-width: 1; }
.pe-plane-title { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.pe-plane-sub { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }

.pe-chips { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.pe-chip {
  min-height: 2.5rem; padding: 0.25rem 0.75rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem);
  background: var(--surface-2); color: var(--text); font-family: var(--font-mono); font-size: 0.9375rem; cursor: pointer;
}
.pe-chip:hover { border-color: var(--accent); }
.pe-chip:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.pe-chip small { color: var(--muted); font-size: 0.75rem; margin-right: 0.25rem; }

.pe-seg { display: flex; flex-wrap: wrap; align-items: center; }
.pe-seg-label { margin: 0 0 0.25rem; color: var(--muted); font-size: 0.875rem; }
.pe-group { display: grid; gap: 0.25rem; }

.pe-table-wrap { min-width: 0; }
.pe-table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
.pe-table caption { text-align: left; color: var(--muted); padding-bottom: 0.25rem; font-size: 0.875rem; }
.pe-table th, .pe-table td { padding: 0.25rem 0.375rem; border-bottom: 1px solid var(--border); text-align: left; }
.pe-table td.pe-num { font-family: var(--font-mono); white-space: nowrap; }
.pe-table thead th { color: var(--muted); font-weight: 600; }
.pe-table tr.pe-changed td { font-weight: 700; }
.pe-table .pe-mark { font-family: var(--font-mono); color: var(--muted); }
.pe-table tr.pe-changed .pe-mark { color: var(--text); }

.pe-planes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
.pe-plane-wrap { min-width: 0; }

.pe-swatch-sine { width: 1.25rem; height: 0.25rem; border-radius: 999px; color: var(--path); }
.pe-swatch-cosine { width: 1.25rem; height: 0.25rem; border-radius: 999px; color: var(--start); }
.pe-swatch-curve { width: 1.25rem; height: 0.25rem; border-radius: 999px; color: var(--text); }
.pe-swatch-dots { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; background: transparent; border: 2px solid var(--path); }
.pe-swatch-cursor { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--path); }
.pe-swatch-low { background: #440154; }
.pe-swatch-high { background: #fde725; }
.pe-swatch-word { width: 1.25rem; height: 0.75rem; background: transparent; border: 1px solid var(--border); }
.pe-swatch-mark { width: 1.25rem; height: auto; background: transparent; color: var(--text); font-family: var(--font-mono); text-align: center; }
`;
