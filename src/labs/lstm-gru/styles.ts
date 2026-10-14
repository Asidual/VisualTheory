/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.lk-plot.lg-svg { aspect-ratio: auto; width: 100%; max-height: none; }
.lg-box { min-width: 0; }

.lg-field { display: grid; gap: 0.375rem; }
.lg-segment-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.lg-field .lab-toolbar { min-width: 0; }
.lg-field .lk-btn-small { flex: 1 1 0; min-width: 0; padding-inline: 8px; line-height: 1.2; text-align: center; justify-content: center; }
.lg-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.lg-caption { margin: 0; color: var(--text-2); font-size: 0.875rem; }

/* ---- Cell diagram ---- */
.lg-pipe { fill: none; stroke: var(--accent); stroke-linecap: butt; stroke-linejoin: round; }
.lg-pipe-reset { stroke: var(--warn); }
.lg-pipe-out { stroke: var(--path); }
.lg-ring { fill: var(--surface); stroke: var(--text-2); stroke-width: 2; }
.lg-open-forget, .lg-open-keep { fill: var(--bad); }
.lg-open-input, .lg-open-write { fill: var(--good); }
.lg-open-output { fill: var(--path); }
.lg-open-reset { fill: var(--warn); }
.lg-node { fill: var(--surface-2); stroke: var(--border); stroke-width: 1.5; }
.lg-op-bg { fill: var(--surface); stroke: var(--text-2); stroke-width: 2; }
.lg-op { fill: var(--text); font-family: var(--font-mono); font-size: 14px; font-weight: 700; }
.lg-name { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }
.lg-value { fill: var(--text); font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; }
.lg-sym { font-family: var(--font-body); font-size: 12px; }
.lg-end { fill: var(--text); font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; }
.lg-arrow { fill: var(--accent); }
.lg-arrow-out { fill: var(--path); }

/* ---- Sequence strip ---- */
.lg-strip { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.5rem, 1fr)); gap: 0.25rem; }
.lg-step {
  display: grid; gap: 0.0625rem; justify-items: center; align-content: center;
  min-height: 2.75rem; padding: 0.125rem; border: 2px solid var(--border); border-radius: var(--radius, 2px);
  background: var(--surface-2); color: var(--text); font-family: var(--font-mono); font-size: 11px; line-height: 1.2; cursor: pointer;
}
.lg-step:hover:not(:disabled) { background: var(--surface); }
.lg-step:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; position: relative; z-index: 1; }
.lg-step-glyph { font-size: 14px; }
.lg-step[data-mark='1'] { border-color: var(--good); }
.lg-step[data-mark='-1'] { border-color: var(--bad); border-style: dashed; }
.lg-step[aria-current='step'] { background: var(--accent); border-color: var(--accent); color: var(--accent-contrast); }
.lg-step:disabled { cursor: default; border-style: dotted; color: var(--muted); }
.lg-step[aria-current='step']:disabled { color: var(--accent-contrast); }

/* ---- Sensitivity chart ---- */
.lg-grid { stroke: var(--border); stroke-width: 1; }
.lg-axis { stroke: var(--muted); stroke-width: 1.25; }
.lg-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.lg-axis-label { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }
.lg-key-text { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }
.lg-line { fill: none; stroke: currentColor; stroke-linejoin: round; stroke-linecap: round; }
.lg-series-rnn { color: var(--bad); }
.lg-series-rnn .lg-line { stroke-width: 2.25; stroke-dasharray: 7 4; }
.lg-series-lstm { color: var(--accent); }
.lg-series-lstm .lg-line { stroke-width: 4; }
.lg-series-gru { color: var(--good); }
.lg-series-gru .lg-line { stroke-width: 1.75; stroke-dasharray: 1 4; }
.lg-cursor { stroke: var(--muted); stroke-dasharray: 3 3; }
.lg-dot { fill: currentColor; stroke: var(--bg); stroke-width: 1.5; }

/* ---- Legend swatches ---- */
.lk-swatch.lg-sw-valve { width: 1rem; height: 1rem; margin-inline: 0.125rem; border: 2px solid var(--text-2); border-radius: 50%; background: radial-gradient(circle, var(--good) 0 42%, var(--surface) 46%); }
.lk-swatch.lg-sw-pipe { height: 0.5rem; background: var(--accent); }
.lk-swatch.lg-sw-rnn { height: 0; background: transparent; border-top: 3px dashed var(--bad); }
.lk-swatch.lg-sw-lstm { height: 0.25rem; border-radius: 999px; background: var(--accent); }
.lk-swatch.lg-sw-gru { height: 0; background: transparent; border-top: 3px dotted var(--good); }
`;
