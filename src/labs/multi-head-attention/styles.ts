import { interpolateViridis } from 'd3';

/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.mha-seg { display: flex; flex-wrap: wrap; row-gap: 0.375rem; }
.mha-seg .lk-btn-small { min-height: 2.5rem; }
.mha-field { display: grid; gap: 0.375rem; }
.mha-field-label { margin: 0; color: var(--muted); font-size: 0.875rem; }
.mha-sentences { display: grid; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.mha-sentence {
  width: 100%; min-height: 2.5rem; padding: 0.375rem 0.75rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem);
  background: var(--surface-2); color: var(--text); font: inherit; font-family: var(--font-mono); font-size: 0.875rem; text-align: left; cursor: pointer;
}
.mha-sentence:hover { border-color: var(--accent); }
.mha-sentence:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.mha-sentence[aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); font-weight: 600; }

.mha-tokens { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.mha-token {
  min-height: 2.25rem; padding: 0.25rem 0.625rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem);
  background: var(--surface-2); color: var(--text); font: inherit; font-family: var(--font-mono); font-size: 0.9375rem; cursor: pointer;
}
.mha-token:hover { border-color: var(--accent); }
.mha-token:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.mha-token[aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); font-weight: 600; }
.mha-token-index { margin-right: 0.25rem; color: var(--muted); font-size: 0.75rem; }
.mha-token[aria-pressed='true'] .mha-token-index { color: var(--accent-contrast); }

.mha-maps { display: grid; gap: 0.5rem; min-width: 0; }
.mha-grid { display: grid; gap: 8px; min-width: 0; }
.mha-figure { margin: 0; min-width: 0; }
.mha-caption { margin: 0 0 0.25rem; color: var(--text); font-size: 0.875rem; font-weight: 600; line-height: 1.25; }
.mha-svg { display: block; max-width: 100%; height: auto; }
.mha-map-bg { fill: var(--bg); stroke: var(--border); }
.mha-cell { opacity: 0.6; }
.mha-cell-small { opacity: 0.9; }
.mha-cell-text { fill: var(--text); font-family: var(--font-mono); font-size: 11px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.mha-label-text { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.mha-label-selected { font-weight: 700; }
.mha-idx-text { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.mha-idx-selected { fill: var(--text); font-weight: 700; }
.mha-row-outline { fill: none; stroke: var(--path); stroke-width: 2.5; }
.mha-row-hit { fill: transparent; cursor: pointer; }
.mha-note { margin: 0; color: var(--muted); font-size: 0.875rem; }

.mha-brings { display: grid; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.mha-brings li { display: grid; gap: 0.0625rem; padding: 0.375rem 0.625rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); }
.mha-brings-head { color: var(--muted); font-size: 0.8125rem; }
.mha-brings-reads { font-family: var(--font-mono); font-size: 0.875rem; overflow-wrap: anywhere; }

.mha-shapes { display: grid; gap: 0.375rem; margin: 0; padding: 0; list-style: none; counter-reset: shape; }
.mha-shape {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: baseline; column-gap: 0.75rem; row-gap: 0.0625rem;
  padding: 0.375rem 0.625rem; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg);
}
.mha-shape-name { min-width: 0; overflow-wrap: anywhere; }
.mha-shape-num { font-family: var(--font-mono); font-size: 0.9375rem; font-weight: 700; text-align: right; white-space: nowrap; }
.mha-shape-sym { grid-column: 1 / -1; color: var(--muted); font-size: 0.8125rem; }
.mha-shape-times { color: var(--muted); font-weight: 400; }
.mha-split { display: flex; gap: 0; margin-top: 0.25rem; }
.mha-split-block {
  flex: 1 1 0; min-width: 0; padding: 0.125rem 0; border: 1px solid var(--text-2); margin-left: -1px; background: var(--surface-2);
  color: var(--text); font-family: var(--font-mono); font-size: 11px; text-align: center;
}
.mha-split-block:nth-child(even) { background: var(--bg); }
.mha-split-block:first-child { margin-left: 0; }
.mha-params { margin: 0; font-size: 0.9375rem; }

:root[data-theme='dark'] .mha-cell, :root[data-theme='dark'] .mha-cell-small, :root[data-theme='dark'] .mha-swatch-low, :root[data-theme='dark'] .mha-swatch-high { opacity: 1; }
.lk-readout-row { flex-wrap: wrap; }
.lk-readout dd[data-testid='readout-max'] { flex: 1 1 auto; white-space: nowrap; overflow-wrap: normal; }
.mha-swatch-low, .mha-swatch-high, .mha-swatch-row, .mha-swatch-split { display: inline-block; }
.mha-swatch-row { width: 1.25rem; height: 0.75rem; background: transparent; border: 3px solid var(--path); }
.mha-swatch-split { width: 1.25rem; height: 0.75rem; background: var(--surface-2); border: 1px solid var(--text-2); }
.mha-swatch-low { width: 1.25rem; height: 0.75rem; opacity: 0.6; background: ${interpolateViridis(0)}; }
.mha-swatch-high { width: 1.25rem; height: 0.75rem; opacity: 0.6; background: ${interpolateViridis(1)}; }
`;
