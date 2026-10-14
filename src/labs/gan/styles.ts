/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.gan-chart { max-width: 100%; }
.gan-svg { display: block; max-width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--bg); }
.gan-plane { position: relative; margin-inline: auto; border: 1px solid var(--border); border-radius: var(--radius, 2px); overflow: hidden; background: var(--bg); }
.gan-plane .gan-svg { position: absolute; inset: 0; border: 0; border-radius: 0; background: transparent; }
.gan-canvas { position: absolute; inset: 0; display: block; }

.gan-bg { fill: none; stroke: var(--border); stroke-width: 1; }
.gan-grid { stroke: var(--border); stroke-width: 1; }
.gan-half { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 2 3; }
.gan-tickline { stroke: var(--muted); stroke-width: 1; }
.gan-tick { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.gan-tick-halo { fill: var(--text); paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.gan-axis { fill: var(--muted); font-family: var(--font-body); font-size: 12px; }
.gan-panel-title { fill: var(--text); font-family: var(--font-body); font-size: 12px; font-weight: 600; paint-order: stroke; stroke: var(--bg); stroke-width: 4px; stroke-linejoin: round; }

.gan-bar { fill: var(--path); stroke: var(--bg); stroke-width: 1; }
.gan-real-halo { fill: none; stroke: var(--bg); stroke-width: 5.5; stroke-linejoin: round; }
.gan-real { fill: none; stroke: var(--start); stroke-width: 2.5; stroke-linejoin: round; }
.gan-dcurve { fill: none; stroke: var(--text); stroke-width: 2.25; stroke-linejoin: round; }
.gan-dstar { fill: none; stroke: var(--muted); stroke-width: 2; stroke-dasharray: 6 4; stroke-linejoin: round; }
.gan-arrow-halo { fill: none; stroke: var(--bg); stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round; }
.gan-arrow { fill: none; stroke: var(--text); stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }

.gan-dot-halo { fill: none; stroke: var(--bg); stroke-width: 8; stroke-linecap: round; }
.gan-dot { fill: none; stroke: var(--start); stroke-width: 5; stroke-linecap: round; }
.gan-cross-halo { fill: none; stroke: var(--bg); stroke-width: 4.6; stroke-linecap: round; }
.gan-cross { fill: none; stroke: var(--path); stroke-width: 1.8; stroke-linecap: round; }
.gan-mode { fill: none; stroke: var(--text); stroke-width: 1; stroke-dasharray: 3 3; }

.gan-loss-d { fill: none; stroke: var(--text); stroke-width: 2.25; stroke-linejoin: round; }
.gan-loss-g { fill: none; stroke: var(--good); stroke-width: 2.25; stroke-dasharray: 6 4; stroke-linejoin: round; }
.gan-line-label { fill: var(--text); font-family: var(--font-body); font-size: 11px; }
.gan-line-label-g { fill: var(--good); }

.gan-seg { display: flex; flex-wrap: wrap; align-items: center; }
.gan-field { display: grid; gap: 0.375rem; }
.gan-field-title { margin: 0; font-size: 0.9375rem; }
.gan-check { display: flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; font-size: 0.9375rem; cursor: pointer; }
.gan-check input { width: 1.25rem; height: 1.25rem; margin: 0; accent-color: var(--accent); cursor: pointer; }
.gan-check input:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.gan-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.gan-transport { display: grid; gap: 0.5rem; }
.gan-transport-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.gan-counter { margin: 0; font-family: var(--font-mono); font-size: 0.875rem; color: var(--muted); font-variant-numeric: tabular-nums; }

.gan-sw-line { height: 0.1875rem; border-radius: 999px; }
.gan-sw-real { height: 0.1875rem; border-radius: 999px; color: var(--start); }
.gan-sw-gen { height: 0.75rem; color: var(--path); }
.gan-sw-d { height: 0.1875rem; border-radius: 999px; color: var(--text); }
.gan-sw-dstar { height: 0; background: transparent; border-top: 3px dashed var(--muted); }
.gan-sw-arrow { background: transparent; color: var(--text); text-align: center; line-height: 1; }
.gan-sw-arrow::before { content: "→"; }
.gan-sw-ramp { width: 3.5rem; height: 0.75rem; background: var(--gan-ramp); border: 1px solid var(--border); }
.gan-sw-dot { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--start); }
.gan-sw-cross { background: transparent; color: var(--path); text-align: center; font-weight: 700; line-height: 1; }
.gan-sw-cross::before { content: "×"; }
.gan-sw-mode { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; border-radius: 50%; background: transparent; border: 1.5px dashed var(--text); }
.gan-sw-lossd { height: 0.1875rem; border-radius: 999px; color: var(--text); }
.gan-sw-lossg { height: 0; background: transparent; border-top: 3px dashed var(--good); }
`;
