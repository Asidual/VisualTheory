/**
 * Styles specific to this lab: only the tokens of global.css, rendered once per lab instance in a <style> element.
 *
 * Colors of the dots: models are --start, the chosen one --path (with a ring in --text), the frontier --good.
 * Colors of the boxes: convolution --start, pooling --path, activation/normalization neutral, join --good, each one
 * mixed into --surface-2 so the text on top stays readable in both themes. Nothing here relies on the --warn / --accent
 * pair (the same yellow in the dark theme).
 */
export const css = `
.lab { --ca-cap: 34%; }
:root[data-theme='dark'] .lab { --ca-cap: 24%; }

.ca-chart-box { width: 100%; min-width: 0; }
.ca-chart, .ca-diagram { max-height: none; }

.ca-strip-line { stroke: var(--border); stroke-width: 1; stroke-dasharray: 3 3; }
.ca-strip-text { fill: var(--muted); font-family: var(--font-body); font-size: 11px; font-style: italic; }

.ca-hit { fill: transparent; cursor: pointer; }
.ca-point { cursor: pointer; }
.ca-dot { fill: var(--start); stroke: var(--bg); stroke-width: 1.5; }
.ca-dot-hollow { fill: var(--bg); stroke: var(--start); stroke-width: 2; }
.ca-dot-frontier { stroke: var(--good); stroke-width: 2.5; }
.ca-dot-selected { fill: var(--path); stroke: var(--text); stroke-width: 2.5; }
.ca-label { fill: var(--text-2); font-family: var(--font-body); font-size: 11px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.ca-label-selected { fill: var(--text); font-weight: 700; }
.ca-leader { stroke: var(--muted); stroke-width: 1; }
.ca-frontier { stroke: var(--good); stroke-width: 2; stroke-linejoin: round; }

.ca-box { stroke-width: 1.25; }
.ca-box-conv { fill: color-mix(in srgb, var(--start) var(--ca-cap), var(--surface-2)); stroke: var(--start); }
.ca-box-pool { fill: color-mix(in srgb, var(--path) var(--ca-cap), var(--surface-2)); stroke: var(--path); }
.ca-box-plain { fill: var(--surface-2); stroke: var(--border); }
.ca-box-join { fill: color-mix(in srgb, var(--good) var(--ca-cap), var(--surface-2)); stroke: var(--good); }
.ca-box-text { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.ca-join-plus { fill: var(--text); font-family: var(--font-mono); font-size: 15px; font-weight: 700; }
.ca-wire { stroke: var(--text-2); stroke-width: 1.5; }
.ca-skip { stroke: var(--text-2); stroke-width: 1.5; stroke-dasharray: 5 3; }
.ca-arrow { fill: var(--text-2); stroke: none; }
.ca-arrow-skip { fill: var(--text-2); }
.ca-io { fill: var(--text-2); }
.ca-io-text { fill: var(--text-2); font-family: var(--font-mono); font-size: 12px; }

.ca-caption { margin: 0; color: var(--text-2); font-size: 0.9375rem; }
.ca-block-title { margin: 0; font-weight: 600; font-size: 0.9375rem; }
.ca-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.ca-source { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.ca-group { display: grid; gap: 0.375rem; }
.ca-group-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.ca-toolbar { flex-wrap: wrap; }
.ca-bar-base { color: var(--accent); }
.ca-bar-alt { color: var(--path); }
.ca-formula { margin: 0; font-size: 0.9375rem; overflow-wrap: anywhere; }

.ca-sw-dot { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; background: var(--start); border: 1px solid var(--bg); }
.ca-sw-selected { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; border-radius: 50%; background: var(--path); border: 2px solid var(--text); }
.ca-sw-hollow { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; background: var(--bg); border: 2px solid var(--start); }
.ca-sw-frontier { width: 1.25rem; height: 0; background: transparent; border-top: 3px solid var(--good); }
.ca-sw-conv { width: 1.25rem; height: 0.875rem; background: color-mix(in srgb, var(--start) var(--ca-cap), var(--surface-2)); border: 1.5px solid var(--start); }
.ca-sw-pool { width: 1.25rem; height: 0.875rem; background: color-mix(in srgb, var(--path) var(--ca-cap), var(--surface-2)); border: 1.5px solid var(--path); }
.ca-sw-plain { width: 1.25rem; height: 0.875rem; background: var(--surface-2); border: 1.5px solid var(--border); }
.ca-sw-join { width: 1.25rem; height: 0.875rem; background: color-mix(in srgb, var(--good) var(--ca-cap), var(--surface-2)); border: 1.5px solid var(--good); }
.ca-sw-skip { width: 1.25rem; height: 0; background: transparent; border-top: 2px dashed var(--text-2); }
`;
