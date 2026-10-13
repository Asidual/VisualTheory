/**
 * Styles that only this lab needs (kit styles live in src/styles/lab.css, which labs do not edit).
 * Colors come from the site tokens only. Curves differ by dash pattern and marker shape as well as by color.
 */
export const labCss = `
.lf-curve { fill: none; stroke-width: 2.4; stroke-linejoin: round; stroke-linecap: round; }
.lf-c-mse { stroke: var(--accent); }
.lf-c-mae { stroke: var(--warn); stroke-dasharray: 7 4; }
.lf-c-bce { stroke: var(--path); stroke-width: 3; }
.lf-dot-mse { fill: var(--accent); }
.lf-dot-mae { fill: var(--warn); }
.lf-dot-bce { fill: var(--path); }
.lf-dot { stroke: var(--bg); stroke-width: 1.5; }
.lf-handle-line { stroke: var(--muted); stroke-dasharray: 3 3; }
.lf-handle { fill: var(--accent-contrast); stroke: var(--text); stroke-width: 2; }
.lf-pick { cursor: ew-resize; touch-action: none; fill: transparent; }
.lf-zero { stroke: var(--muted); stroke-opacity: 0.7; stroke-width: 1; }
.lf-bar { fill: var(--muted); fill-opacity: 0.55; }
.lf-bar-true { fill: var(--good); fill-opacity: 0.85; stroke: var(--text); stroke-width: 2; }
.lf-bar-pos { fill: var(--bad); fill-opacity: 0.8; }
.lf-bar-neg { fill: var(--accent); fill-opacity: 0.85; }
.lf-bar-label { fill: var(--text); font-family: var(--font-mono); font-size: 11px; text-anchor: middle; }
.lf-panel-title { fill: var(--muted); font-family: var(--font-body); font-size: 11px; font-weight: 600; }
.lf-sw-mse, .lf-sw-mae, .lf-sw-bce { height: 0.1875rem; border-radius: 999px; }
.lf-sw-mse { color: var(--accent); }
.lf-sw-mae { color: var(--warn); background: repeating-linear-gradient(90deg, currentColor 0 7px, transparent 7px 11px); }
.lf-sw-bce { color: var(--path); height: 0.25rem; }
.lf-sw-handle { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; border-radius: 50%; background: var(--accent-contrast); border: 2px solid var(--text); }
.lf-sw-prob { color: var(--muted); opacity: 0.7; }
.lf-sw-true { color: var(--good); outline: 2px solid var(--text); outline-offset: -2px; }
.lf-sw-pos { color: var(--bad); }
.lf-sw-neg { color: var(--accent); }
.lf-options { display: flex; flex-wrap: wrap; gap: 0.375rem; align-items: center; }
.lf-options-label { color: var(--muted); font-size: 0.875rem; margin-inline-end: 0.25rem; }
.lf-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
`;
