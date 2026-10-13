/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.pi-chart { max-width: 28rem; }
.pi-label { fill: var(--text); font-family: var(--font-body); font-size: 13px; }
.pi-letter { fill: var(--muted); font-family: var(--font-mono); font-size: 12px; font-weight: 700; }
.pi-value { fill: var(--text); font-family: var(--font-mono); font-size: 12px; font-variant-numeric: tabular-nums; }
.pi-value-bad { fill: var(--bad); font-weight: 700; }
.pi-axis-text { fill: var(--muted); font-family: var(--font-body); font-size: 12px; }
.pi-annot { fill: var(--text); font-family: var(--font-mono); font-size: 13px; }
.pi-grid { stroke: var(--border); stroke-width: 1; }
.pi-axis { stroke: var(--muted); stroke-width: 1; }
.pi-bar-p { fill: var(--accent); }
.pi-bar-q { fill: var(--path); }
.pi-curve-h { fill: none; stroke: var(--accent); stroke-width: 2.5; stroke-linejoin: round; }
.pi-curve-ce { fill: none; stroke: var(--path); stroke-width: 2.5; stroke-linejoin: round; }
.pi-clip-arrow { fill: var(--path); }
.pi-dot-p { fill: var(--accent); stroke: var(--bg); stroke-width: 1.5; }
.pi-dot-q { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }
.pi-guide { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 3; }

.pi-choice { display: grid; gap: 0.25rem; }
.pi-choice-label { margin: 0; font-size: 0.875rem; color: var(--muted); }
.pi-choice-buttons { display: flex; flex-wrap: wrap; gap: 0.375rem; }

.pi-table-wrap { max-width: 100%; }
.pi-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.pi-table caption { text-align: left; color: var(--muted); padding: 0.25rem 0.5rem 0.5rem; }
.pi-table th, .pi-table td { padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); text-align: right; white-space: nowrap; }
.pi-table th:first-child, .pi-table td:first-child { text-align: left; }
.pi-table thead th { color: var(--muted); font-weight: 600; }
.pi-table tfoot th, .pi-table tfoot td { font-weight: 700; border-bottom: 0; border-top: 2px solid var(--border); }
.pi-table .pi-bad { color: var(--bad); font-weight: 700; }

.pi-swatch-p { width: 1.25rem; height: 0.75rem; color: var(--accent); }
.pi-swatch-q { width: 1.25rem; height: 0.75rem; color: var(--path); }
.pi-swatch-warn { width: auto; height: auto; background: transparent; color: var(--bad); }
.pi-swatch-warn::before { content: "⚠"; }
.pi-swatch-h { height: 0.1875rem; border-radius: 999px; color: var(--accent); }
.pi-swatch-ce { height: 0.1875rem; border-radius: 999px; color: var(--path); }
`;
