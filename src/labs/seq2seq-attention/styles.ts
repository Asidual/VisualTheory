/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 *
 * Colors, the same in both themes: blue (--start) is what the encoder keeps (states h, keys, attention memory), orange
 * (--path) is what the decoder asks (state s, the single-vector memory), green (--good) is the context c and a right
 * answer. Heat maps and bar lists use the kit's own colors.
 */
export const css = `
.s2s-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.s2s-field { display: grid; gap: 0.375rem; }
.s2s-segment-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.s2s-pair-buttons { flex-direction: column; align-items: stretch; }
.s2s-pair-buttons .lk-btn { text-align: left; }
.s2s-formula { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.25rem 1.5rem; margin: 0.5rem 0 0.75rem; max-width: 100%; overflow-x: auto; }
.s2s-formula-part { max-width: 100%; }
@media (max-width: 480px) {
  .s2s-formula .katex { font-size: 1.05em; }
}

.s2s-bar-score { color: var(--text-2); }

.s2s-plane-box { width: 100%; min-width: 0; }
.s2s-plane { display: block; width: 100%; height: auto; }
.s2s-grid { stroke: var(--border); stroke-width: 1; }
.s2s-axis { stroke: var(--muted); stroke-width: 1.25; }
.s2s-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.s2s-point { fill: var(--start); fill-opacity: 0.6; stroke: var(--bg); stroke-width: 1.5; }
.s2s-point-best { stroke: var(--text); stroke-width: 2; }
.s2s-arrow-halo { stroke: var(--bg); stroke-width: 5.5; fill: none; stroke-linecap: round; }
.s2s-arrow { stroke: var(--path); stroke-width: 2.5; fill: none; stroke-linecap: round; }
.s2s-arrow-head { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; stroke-linejoin: round; paint-order: stroke; }
.s2s-context { fill: var(--good); stroke: var(--bg); stroke-width: 2; stroke-linejoin: round; }
.s2s-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; font-weight: 600; }
.s2s-label-s { fill: var(--path); }
.s2s-label-c { fill: var(--good); }

.s2s-single { color: var(--path); }
.s2s-attn { color: var(--start); }
.s2s-chance { color: var(--muted); }
.s2s-chance .lk-line { stroke-dasharray: 4 3; stroke-width: 1.5; }

.s2s-strip-box { width: 100%; min-width: 0; }
.s2s-strip { display: block; width: 100%; height: auto; }
.s2s-strip-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; }
.s2s-cell-ok { fill: var(--good); }
.s2s-cell-no { fill: none; stroke: var(--bad); stroke-width: 1.5; }

.s2s-sw-viridis { width: 1.5rem; height: 0.875rem; background: linear-gradient(90deg, #440154, #21908d, #fde725); border: 1px solid var(--border); }
.s2s-sw-row { width: 1.5rem; height: 0.875rem; background: transparent; border: 2px solid var(--text); }
.s2s-sw-point { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; border-radius: 50%; color: var(--start); }
.s2s-sw-arrow { height: 0.1875rem; border-radius: 999px; color: var(--path); }
.s2s-sw-diamond { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; transform: rotate(45deg); color: var(--good); }
.s2s-sw-ok { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; background: var(--good); }
.s2s-sw-no { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; background: transparent; border: 2px solid var(--bad); box-sizing: border-box; }
`;
