/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.nm-block { display: grid; gap: 0.5rem; min-width: 0; }
.nm-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.nm-info { margin: 0; color: var(--text-2); font-family: var(--font-mono); font-size: 0.8125rem; }
.nm-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.nm-field { display: grid; gap: 0.375rem; }
.nm-field-label { margin: 0; color: var(--text-2); font-size: 0.875rem; font-weight: 600; }
.nm-seg { flex-wrap: wrap; }
.nm-seg .lk-btn-small { flex: 1 1 auto; justify-content: center; padding-inline: 0.5rem; }

.nm-mat { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 2px; font-family: var(--font-mono); font-size: 0.75rem; }
.nm-mat caption { caption-side: top; padding-bottom: 0.25rem; text-align: left; color: var(--text-2); font-family: var(--font-body); font-size: 0.875rem; font-weight: 600; }
.nm-mat th, .nm-mat td { padding: 0; text-align: center; }
.nm-mat th:first-child { width: 2.25rem; }
.nm-corner { color: var(--muted); font-weight: 400; font-size: 0.75rem; white-space: nowrap; }
.nm-rowhead { color: var(--muted); font-weight: 400; }
.nm-head { display: block; width: 100%; min-height: 1.75rem; padding: 0; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--surface-2); color: var(--text); font: inherit; cursor: pointer; }
.nm-head:hover { border-color: var(--accent); }
.nm-head[aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); font-weight: 700; }
.nm-head:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.nm-cell { height: 1.75rem; border-radius: 2px; color: var(--text); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; }
.nm-hl { box-shadow: inset 0 0 0 2px var(--text); font-weight: 700; }

.nm-svg { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--bg); }
.nm-panel-title { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; font-weight: 600; }
.nm-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; }
.nm-strip-label { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.nm-strip-label-hl { fill: var(--text); font-weight: 700; }
.nm-strip-bg { fill: var(--surface-2); opacity: 0.55; }
.nm-axis { stroke: var(--rule-2); stroke-width: 1; }
.nm-zero { stroke: var(--rule-2); stroke-width: 1; stroke-dasharray: 3 3; }
.nm-dot { fill: var(--accent); fill-opacity: 0.7; }
.nm-dot-hl { fill: var(--path); fill-opacity: 0.95; stroke: var(--bg); stroke-width: 1; }
.nm-whisker { stroke: var(--muted); stroke-width: 1.5; }
.nm-whisker-hl { stroke: var(--path); stroke-width: 2; }
.nm-meantick { stroke: var(--text); stroke-width: 2; }
.nm-run-dot { fill: var(--accent); }
.nm-run { fill: none; stroke: var(--accent); stroke-width: 2; }
.nm-batchdot { fill: var(--muted); fill-opacity: 0.85; }
.nm-true { stroke: var(--good); stroke-width: 1.5; stroke-dasharray: 5 4; }
.nm-grid { stroke: var(--border); stroke-width: 1; }

.nm-sw-pos { color: color-mix(in srgb, var(--start) 45%, var(--surface)); outline: 1px solid var(--border); }
.nm-sw-neg { color: color-mix(in srgb, var(--path) 45%, var(--surface)); outline: 1px solid var(--border); }
.nm-sw-outline { background: transparent; box-shadow: inset 0 0 0 2px var(--text); }
.nm-sw-hl { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--path); }
.nm-sw-dot { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--accent); }
.nm-sw-mean { width: 0.1875rem; margin-inline: 0.5rem; color: var(--text); }
.nm-sw-run { height: 0.1875rem; border-radius: 999px; color: var(--accent); }
.nm-sw-batch { width: 0.5rem; height: 0.5rem; margin-inline: 0.375rem; border-radius: 50%; color: var(--muted); }
.nm-sw-true { height: 0; background: none; border-top: 2px dashed var(--good); }
`;
