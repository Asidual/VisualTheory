/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.vg-chart { aspect-ratio: auto; }
.vg-grid { stroke: var(--border); stroke-width: 1; }
.vg-axis { stroke: var(--muted); stroke-width: 1.25; }
.vg-bar { fill: var(--accent); }
.vg-bar-clipped { fill: var(--path); stroke: var(--bg); stroke-width: 0.75; }
.vg-threshold { stroke: var(--bad); stroke-width: 1.5; stroke-dasharray: 5 3; }
.vg-threshold-label { fill: var(--bad); font-family: var(--font-mono); font-size: 12px; font-weight: 700; }
.vg-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.vg-axis-label { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }
.vg-value { fill: var(--text); font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; }
.vg-value-inside { fill: var(--accent-contrast); }

.vg-segment-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.vg-field { display: grid; gap: 0.375rem; }
.vg-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.vg-clip-line { margin: 0; font-size: 0.875rem; color: var(--text-2); }

.vg-swatch-raw { width: 1.25rem; height: 0.75rem; color: var(--accent); }
.vg-swatch-clipped { width: 0.625rem; height: 0.75rem; margin-inline: 0.3125rem; color: var(--path); }
.vg-swatch-tau { width: 1.25rem; height: 0; background: transparent; border-top: 2px dashed var(--bad); }
`;
