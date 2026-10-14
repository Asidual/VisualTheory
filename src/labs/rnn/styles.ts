/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 *
 * Diverging colour of a state: positive values mix --path (orange) into --surface-2, negative ones --start (blue).
 * `--m` (0..1) is the strength of the value and `--rnn-cap` the largest share of hue, kept low enough that the text
 * drawn on top stays readable (AA) in both themes.
 */
export const css = `
.lab { --rnn-cap: 55%; }
:root[data-theme='dark'] .lab { --rnn-cap: 38%; }

.rnn-chart { aspect-ratio: auto; max-height: none; }
.rnn-box { min-width: 0; }

.rnn-pos { fill: color-mix(in srgb, var(--path) calc(var(--m, 0) * var(--rnn-cap)), var(--surface-2)); }
.rnn-neg { fill: color-mix(in srgb, var(--start) calc(var(--m, 0) * var(--rnn-cap)), var(--surface-2)); }
.rnn-cell { stroke: var(--bg); stroke-width: 1; }
.rnn-cell-empty { fill: none; stroke: var(--border); stroke-width: 1; stroke-dasharray: 2 2; }
.rnn-bit-1 { fill: var(--accent); }
.rnn-bit-0 { fill: var(--surface-2); }
.rnn-num { fill: var(--text); font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; text-anchor: middle; }
.rnn-num-bit-1 { fill: var(--accent-contrast); }
.rnn-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.rnn-tick-current { fill: var(--text); font-weight: 700; }
.rnn-row-label { fill: var(--text-2); font-family: var(--font-mono); font-size: 12px; }
.rnn-axis-label { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }

.rnn-arrow { stroke: var(--accent); stroke-width: 1.5; fill: none; }
.rnn-arrow-head { fill: var(--accent); }
.rnn-arrow-faint { opacity: 0.35; }
.rnn-w-label { fill: var(--accent); font-family: var(--font-mono); font-size: 11px; font-weight: 700; text-anchor: middle; }
.rnn-current { fill: none; stroke: var(--kicker); stroke-width: 2; }

.rnn-grid { stroke: var(--border); stroke-width: 1; }
.rnn-axis { stroke: var(--muted); stroke-width: 1.25; }
.rnn-line-influence { fill: none; stroke: var(--accent); stroke-width: 2.25; stroke-linejoin: round; stroke-linecap: round; }
.rnn-line-flip { fill: none; stroke: var(--path); stroke-width: 2; stroke-dasharray: 6 3; stroke-linejoin: round; }
.rnn-line-bound { fill: none; stroke: var(--muted); stroke-width: 1.75; stroke-dasharray: 1 4; stroke-linecap: round; }
.rnn-cursor { stroke: var(--muted); stroke-dasharray: 3 3; }
.rnn-dot-influence { fill: var(--accent); stroke: var(--bg); stroke-width: 1.5; }
.rnn-dot-flip { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }

.rnn-weights { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0.5rem 1.25rem; }
.rnn-weights figure { margin: 0; display: grid; gap: 0.25rem; justify-items: start; }
.rnn-weights figcaption { color: var(--text-2); font-family: var(--font-mono); font-size: 0.8125rem; }
.rnn-weights svg { display: block; }
.rnn-weights-note { margin: 0; color: var(--muted); font-size: 0.875rem; }

.rnn-segment-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.rnn-field { display: grid; gap: 0.375rem; }
.rnn-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.rnn-clip-line { margin: 0; font-size: 0.875rem; color: var(--text-2); }
.rnn-text-input {
  width: 100%;
  min-height: 44px;
  padding: 0 0.75rem;
  border: 2px solid var(--stamp);
  border-radius: var(--radius, 2px);
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 0.9375rem;
  letter-spacing: 0.08em;
}
.rnn-text-input:focus-visible { outline: 2px solid var(--kicker); outline-offset: 3px; }
.rnn-text-input[aria-invalid='true'] { border-color: var(--bad); }
.rnn-text-error { margin: 0; color: var(--bad); font-size: 0.875rem; }
.rnn-presets { flex-wrap: wrap; }

.rnn-swatch-pos { width: 1rem; height: 0.875rem; background: color-mix(in srgb, var(--path) var(--rnn-cap), var(--surface-2)); border: 1px solid var(--border); }
.rnn-swatch-neg { width: 1rem; height: 0.875rem; background: color-mix(in srgb, var(--start) var(--rnn-cap), var(--surface-2)); border: 1px solid var(--border); }
.rnn-swatch-zero { width: 1rem; height: 0.875rem; background: var(--surface-2); border: 1px solid var(--border); }
.rnn-swatch-bit { width: 1rem; height: 0.875rem; background: var(--accent); }
.rnn-swatch-arrow { width: 1.25rem; height: 0; background: transparent; border-top: 2px solid var(--accent); }
.rnn-swatch-influence { width: 1.25rem; height: 0; background: transparent; border-top: 3px solid var(--accent); }
.rnn-swatch-flip { width: 1.25rem; height: 0; background: transparent; border-top: 2px dashed var(--path); }
.rnn-swatch-bound { width: 1.25rem; height: 0; background: transparent; border-top: 3px dotted var(--muted); }
`;
