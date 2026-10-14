/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.df-chart { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); touch-action: manipulation; }
.df-box { min-width: 0; }
.df-axis { stroke: var(--border); stroke-width: 1; }
.df-axis-strong { stroke: var(--muted); stroke-width: 1; stroke-opacity: 0.5; }
.df-tick { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.df-ring { fill: none; stroke: var(--good); stroke-width: 1.25; stroke-dasharray: 3 2; }
.df-cloud { fill: none; stroke: var(--start); stroke-width: 4.5; stroke-linecap: round; }
.df-trail { fill: none; stroke: var(--path); stroke-width: 1.5; stroke-linejoin: round; stroke-linecap: round; }
.df-head { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }
.df-head-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; font-weight: 700; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; }
.df-arrows { fill: none; stroke: var(--muted); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.df-sched-selected { fill: none; stroke: var(--accent); stroke-width: 2.5; }
.df-sched-other { fill: none; stroke: var(--muted); stroke-width: 1.75; stroke-dasharray: 5 4; }
.df-cursor { stroke: var(--muted); stroke-dasharray: 3 3; }
.df-cursor-dot { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }

.df-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; }
.df-group-label { margin: 0; font-size: 0.9375rem; }
.df-seg { display: flex; flex-wrap: wrap; }
.df-check { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; min-height: 2.25rem; cursor: pointer; }
.df-check input { width: 1.125rem; height: 1.125rem; accent-color: var(--accent); }
.df-check input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.df-status-signal { border-inline-start-color: var(--good); }
.df-status-mixed { border-inline-start-color: var(--muted); }
.df-status-noise { border-inline-start-color: var(--path); }

.df-swatch-cloud { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--start); }
.df-swatch-ring { width: 1rem; height: 1rem; margin-inline: 0.125rem; border-radius: 50%; background: transparent; border: 1.5px dashed var(--good); }
.df-swatch-path { height: 0.1875rem; border-radius: 999px; color: var(--path); }
.df-swatch-arrow { height: 0.125rem; border-radius: 999px; color: var(--muted); }
.df-swatch-selected { height: 0.25rem; border-radius: 999px; color: var(--accent); }
.df-swatch-other { height: 0.125rem; background: transparent; border-top: 2px dashed var(--muted); }
`;
