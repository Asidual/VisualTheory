/**
 * Styles specific to this lab (rendered once per lab instance in a <style> element). Only the shared CSS tokens are used,
 * except for the viridis legend swatches. Blue = attention, orange = MLP, green = LayerNorm in the diagram and in the parameter
 * bars, so the same colour always means the same sublayer; the selected stage is shown by inverting its colours.
 */
export const css = `
.tb-tokens { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.tb-token { display: grid; justify-items: center; gap: 0.125rem; }
.tb-chip {
  min-height: 2.25rem; padding: 0.25rem 0.75rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem);
  background: var(--surface-2); color: var(--text); font: inherit; font-family: var(--font-mono); font-size: 0.9375rem; cursor: pointer;
}
.tb-chip:hover { border-color: var(--accent); }
.tb-chip:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.tb-chip[aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); font-weight: 600; }
.tb-delta { font-family: var(--font-mono); font-size: 0.75rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.tb-delta-zero { color: var(--good); }
.tb-delta-moved { color: var(--text); font-weight: 600; }
.tb-edit { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.tb-edit .tb-chip { min-height: 2.5rem; }
.tb-fieldset { margin: 0; padding: 0; border: 0; min-width: 0; display: grid; gap: 0.375rem; }
.tb-legend-text { margin: 0; font-size: 0.9375rem; }
.lab-toolbar { flex-wrap: wrap; }
.tb-controls-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.tb-segment { display: flex; flex-wrap: wrap; align-items: center; }
.tb-segment-label { margin-right: 0.5rem; color: var(--muted); font-size: 0.875rem; }
.tb-stage-count { margin: 0; color: var(--muted); font-family: var(--font-mono); font-size: 0.875rem; }

.tb-diagram, .tb-bars, .tb-matrix { display: block; width: 100%; height: auto; max-height: none; }
.tb-box { fill: var(--surface-2); stroke-width: 2; }
.tb-box-norm { stroke: var(--good); }
.tb-box-attn { stroke: var(--start); }
.tb-box-mlp { stroke: var(--path); }
.tb-box-io { stroke: var(--muted); }
.tb-node { cursor: pointer; }
.tb-node:focus { outline: none; }
.tb-node:focus-visible { outline: 3px solid var(--kicker); outline-offset: 3px; }
.tb-node-selected .tb-box, .tb-node-selected .tb-add { fill: var(--text); }
.tb-node-selected .tb-label { fill: var(--bg); }
.tb-node-selected .tb-plus { stroke: var(--bg); }
.tb-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; pointer-events: none; }
.tb-note { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.tb-note-strong { fill: var(--text); font-family: var(--font-mono); font-size: 11px; }
.tb-block-frame { fill: none; stroke: var(--border); stroke-width: 1.5; stroke-dasharray: 5 4; }
.tb-stream { stroke: var(--text); stroke-width: 3.5; stroke-linecap: round; }
.tb-wire { fill: none; stroke: var(--muted); stroke-width: 2; }
.tb-arrow { fill: var(--muted); }
.tb-tap { fill: var(--text); }
.tb-add { fill: var(--surface-2); stroke: var(--text); stroke-width: 2; }
.tb-plus { stroke: var(--text); stroke-width: 2; stroke-linecap: round; }

.tb-axis { stroke: var(--muted); stroke-width: 1; }
.tb-grid { stroke: var(--border); stroke-width: 1; stroke-dasharray: 3 3; }
.tb-bar { fill: var(--start); }
.tb-bar-prob { fill: var(--path); }
.tb-ghost { fill: none; stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 4 3; }
.tb-tick { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.tb-value { fill: var(--text); font-family: var(--font-mono); font-size: 11px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.tb-caption { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }

.tb-cell-text { fill: var(--text); font-family: var(--font-mono); font-size: 12px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.tb-cell-masked { fill: var(--surface-2); stroke: var(--border); stroke-dasharray: 3 3; }
.tb-cell-masked-text { fill: var(--muted); font-family: var(--font-mono); font-size: 12px; }
.tb-row-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.tb-row-selected { font-weight: 700; }
.tb-row-outline { fill: none; stroke: var(--path); stroke-width: 3; }
.tb-row-hit { fill: transparent; cursor: pointer; }

.tb-split { display: flex; height: 1.5rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); overflow: hidden; background: var(--bg); }
.tb-split > span { display: block; height: 100%; min-width: 0; }
.tb-split-attn { background: var(--start); }
.tb-split-mlp { background: var(--path); }
.tb-split-norm { background: var(--good); }
.tb-split-blocks { background: var(--text); }
.tb-split-outside { background: repeating-linear-gradient(45deg, var(--muted) 0 4px, var(--surface-2) 4px 8px); }
.tb-parts { display: grid; gap: 0.25rem; margin: 0.375rem 0 0; padding: 0; list-style: none; font-size: 0.9375rem; }
.tb-parts li { display: flex; align-items: center; gap: 0.5rem; }
.tb-parts .tb-part-label { min-width: 0; }
.tb-parts .tb-part-value { flex: none; white-space: nowrap; margin-left: auto; font-family: var(--font-mono); font-variant-numeric: tabular-nums; text-align: right; }
.tb-dot { flex: none; display: inline-block; width: 0.875rem; height: 0.875rem; border-radius: 3px; }
.tb-dot-attn { background: var(--start); }
.tb-dot-mlp { background: var(--path); }
.tb-dot-norm { background: var(--good); }
.tb-dot-blocks { background: var(--text); }
.tb-dot-outside { background: repeating-linear-gradient(45deg, var(--muted) 0 3px, var(--surface-2) 3px 6px); border: 1px solid var(--muted); }
.tb-note-text { margin: 0; color: var(--muted); font-size: 0.875rem; }

.tb-swatch-stream { width: 0.25rem; height: 1.25rem; margin-inline: 0.5rem; border-radius: 999px; background: var(--text); }
.tb-swatch-norm { border: 2px solid var(--good); background: var(--surface-2); }
.tb-swatch-attn { border: 2px solid var(--start); background: var(--surface-2); }
.tb-swatch-mlp { border: 2px solid var(--path); background: var(--surface-2); }
.tb-swatch-sum { width: 1rem; height: 1rem; margin-inline: 0.125rem; border: 2px solid var(--text); border-radius: 50%; background: var(--surface-2); }
.tb-swatch-selected { background: var(--text); }
.tb-swatch-bar { height: 0.625rem; background: var(--start); }
.tb-swatch-ghost { height: 0.625rem; border: 1.5px dashed var(--muted); background: transparent; }
.tb-swatch-low { background: #440154; }
.tb-swatch-high { background: #fde725; }
.tb-swatch-masked { border: 1px dashed var(--muted); background: var(--surface-2); }
.tb-swatch-attn-part { background: var(--start); }
.tb-swatch-mlp-part { background: var(--path); }
.tb-swatch-norm-part { background: var(--good); }
.tb-swatch-blocks-part { background: var(--text); }
.tb-swatch-outside-part { background: repeating-linear-gradient(45deg, var(--muted) 0 3px, var(--surface-2) 3px 6px); }
`;
