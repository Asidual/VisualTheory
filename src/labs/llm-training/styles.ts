/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 *
 * Color roles (the dark theme turns --accent and --warn into the same yellow, so they never separate two things):
 *   --start  the model the learner chose (curve, point on the line of constant compute)
 *   --path   the compute-optimal envelope / line and the diamond of N*, D*
 *   --muted  the other model sizes, the 20 tokens-per-parameter rule, the range of the fitted runs
 *   --text   the real training runs
 */
export const css = `
.lt-chart { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }
.lt-box { width: 100%; min-width: 0; }
.lt-grid { stroke: var(--border); stroke-width: 1; }
.lt-axis { stroke: var(--muted); stroke-opacity: 0.7; stroke-width: 1; }
.lt-tick { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.lt-axis-title { fill: var(--muted); font-family: var(--font-body); font-size: 12px; }
.lt-note { fill: var(--muted); font-family: var(--font-body); font-size: 11px; font-style: italic; }
.lt-label { fill: var(--text); font-family: var(--font-body); font-size: 11px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.lt-label-muted { fill: var(--muted); }
.lt-label-start { fill: var(--start); font-weight: 700; }
.lt-label-path { fill: var(--path); font-weight: 700; }
.lt-curve { fill: none; stroke: var(--muted); stroke-width: 1.5; stroke-opacity: 0.85; stroke-linejoin: round; }
.lt-chosen-curve { fill: none; stroke: var(--start); stroke-width: 2.75; stroke-linejoin: round; }
.lt-envelope { fill: none; stroke: var(--path); stroke-width: 2.5; stroke-dasharray: 7 4; stroke-linejoin: round; }
.lt-floor { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 2 3; }
.lt-cursor { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 3; }
.lt-dot-start { fill: var(--start); stroke: var(--bg); stroke-width: 1.5; }
.lt-dot-muted { fill: var(--muted); stroke: var(--bg); stroke-width: 1; }
.lt-dot-path { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }
.lt-iso { fill: none; stroke: var(--start); stroke-width: 2; }
.lt-opt-line { fill: none; stroke: var(--path); stroke-width: 2.5; }
.lt-rule-line { fill: none; stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 6 4; }
.lt-fit-box { fill: var(--muted); fill-opacity: 0.1; stroke: var(--muted); stroke-width: 1; stroke-dasharray: 2 3; }
.lt-run { fill: var(--text); stroke: var(--bg); stroke-width: 1.5; }
.lt-leader { stroke: var(--muted); stroke-width: 1; }
.lt-label-bg { fill: var(--bg); fill-opacity: 0.88; }

.lt-swatch-curve { color: var(--muted); }
.lt-swatch-chosen { color: var(--start); }
.lt-swatch-opt { color: var(--path); }
.lt-swatch-run { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--text); }
.lt-swatch-diamond { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; transform: rotate(45deg); color: var(--path); }
.lt-swatch-dot { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--start); }
.lt-swatch-fit { width: 1.25rem; height: 0.75rem; background: transparent; border: 1px dotted var(--muted); }
.lt-swatch-dotted { height: 0; background: none; border-top: 2px dotted var(--muted); }
.lt-swatch-bar { width: 1.25rem; height: 0.75rem; border-radius: 2px; }
.lt-swatch-star { width: 1.25rem; height: 0.75rem; background: transparent; border: 1.25px dashed var(--muted); }
.lt-swatch-masked { width: 1.25rem; height: 0.75rem; background: transparent; border: 1px dashed var(--muted); opacity: 0.6; }
.lt-swatch-counted { width: 1.25rem; height: 0.75rem; background: var(--surface-2); border: 1.5px solid var(--text); }

.lt-note-text { margin: 0; color: var(--muted); font-size: 0.875rem; }

.lt-bars { display: grid; gap: 0.5rem; }
.lt-bars h5 { margin: 0; font-size: 0.8125rem; font-weight: 600; color: var(--text-2); }
.lt-bar-ref { color: var(--muted); }
.lt-bar-reward { color: var(--path); }
.lt-radio { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.lt-radio .lk-btn { text-align: left; flex: 1 1 10rem; min-width: 0; max-width: 100%; }

.lt-table-wrap { overflow-x: auto; }
.lt-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.lt-table caption { text-align: left; color: var(--muted); padding-bottom: 0.25rem; }
.lt-table th, .lt-table td { padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); text-align: right; }
.lt-table th:first-child, .lt-table td:first-child { text-align: left; }
.lt-table thead th { color: var(--muted); font-weight: 600; }

.lt-pipeline { display: grid; gap: 0.75rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px dashed var(--border); }
.lt-stages { display: grid; gap: 0.5rem; grid-template-columns: minmax(0, 1fr); list-style: none; margin: 0; padding: 0; }
@container lab (min-width: 40rem) {
  .lt-stages { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
.lt-stage { display: grid; gap: 0.25rem; width: 100%; padding: 0.625rem 0.75rem; text-align: left; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); color: var(--text); font: inherit; cursor: pointer; }
.lt-stage:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.lt-stage[aria-pressed='true'] { border: 2px solid var(--text); background: var(--surface-2); }
.lt-stage-name { font-weight: 700; }
.lt-stage-meta { color: var(--muted); font-size: 0.875rem; }
.lt-stage-arrow { display: none; }
.lt-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.lt-strip { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.lt-token { display: grid; justify-items: center; gap: 0.125rem; min-width: 2.5rem; padding: 0.25rem 0.5rem; border: 1.5px solid var(--text); border-radius: var(--radius, 0.5rem); background: var(--surface-2); font-family: var(--font-mono); font-size: 0.875rem; }
.lt-token small { font-size: 0.75rem; color: var(--text-2); }
.lt-token-masked { border: 1px dashed var(--muted); background: transparent; color: var(--muted); opacity: 0.7; }
.lt-token-masked small { color: var(--muted); }
.lt-token-context { border-style: dotted; }
.lt-pair { display: grid; gap: 0.5rem; }
.lt-pair p { margin: 0; padding: 0.375rem 0.625rem; border-radius: var(--radius, 0.5rem); }
.lt-pair-win { border: 1.5px solid var(--text); background: var(--surface-2); }
.lt-pair-lose { border: 1px dashed var(--muted); color: var(--muted); }
.lt-formula { overflow-x: auto; margin: 0; }
.lt-facts { display: grid; gap: 0.25rem; margin: 0; padding: 0; list-style: none; font-size: 0.9375rem; }
.lt-facts strong { font-variant-numeric: tabular-nums; }
`;
