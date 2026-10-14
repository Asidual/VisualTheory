/**
 * Styles specific to the vae lab (the shared lab.css has no image-grid or latent-plane classes and is not ours to edit).
 * Colours come from the site tokens, except two literals that are the data scale itself: the black of the digit
 * images (white ink on black, as in MNIST) and the ten class colours of the scatter plots. The class colours are a
 * categorical palette with one variant per theme (darker on the paper, lighter on the chalkboard); the legend and the
 * "highlight a class" buttons repeat them, so colour is never the only way to tell the classes apart.
 */
export const css = `
.lab-vae {
  --vae-c0: #1f5fbf; --vae-c1: #d9730d; --vae-c2: #2a8a3e; --vae-c3: #c62828; --vae-c4: #7b3fb5;
  --vae-c5: #8d5a2b; --vae-c6: #d6409f; --vae-c7: #5f6b73; --vae-c8: #8a8a10; --vae-c9: #0e8fa5;
}
:root[data-theme='dark'] .lab-vae {
  --vae-c0: #5aa0ff; --vae-c1: #ff9f43; --vae-c2: #5fd07a; --vae-c3: #ff6b6b; --vae-c4: #b98cf0;
  --vae-c5: #c8905a; --vae-c6: #ff7ac6; --vae-c7: #aab4bb; --vae-c8: #d4d44a; --vae-c9: #3fd0e6;
}
.lab-vae .vae-c0 { fill: var(--vae-c0); background: var(--vae-c0); } .lab-vae .vae-c1 { fill: var(--vae-c1); background: var(--vae-c1); }
.lab-vae .vae-c2 { fill: var(--vae-c2); background: var(--vae-c2); } .lab-vae .vae-c3 { fill: var(--vae-c3); background: var(--vae-c3); }
.lab-vae .vae-c4 { fill: var(--vae-c4); background: var(--vae-c4); } .lab-vae .vae-c5 { fill: var(--vae-c5); background: var(--vae-c5); }
.lab-vae .vae-c6 { fill: var(--vae-c6); background: var(--vae-c6); } .lab-vae .vae-c7 { fill: var(--vae-c7); background: var(--vae-c7); }
.lab-vae .vae-c8 { fill: var(--vae-c8); background: var(--vae-c8); } .lab-vae .vae-c9 { fill: var(--vae-c9); background: var(--vae-c9); }

.lab-vae .vae-col { display: grid; gap: 0.5rem; min-width: 0; align-content: start; }
.lab-vae .vae-box { width: 100%; min-width: 0; }
.lab-vae .vae-plane { display: block; width: 100%; height: auto; background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius, 2px); touch-action: none; cursor: crosshair; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.lab-vae .vae-plane:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.lab-vae .vae-plane-static { cursor: default; touch-action: auto; }
.lab-vae .vae-zero { stroke: var(--muted); stroke-opacity: 0.6; stroke-width: 1; stroke-dasharray: 3 3; }
.lab-vae .vae-frame { fill: none; stroke: var(--border); stroke-width: 1; }
.lab-vae .vae-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.lab-vae .vae-axis { fill: var(--text-2); font-family: var(--font-body); font-size: 13px; font-style: italic; }
.lab-vae .vae-dot { stroke: var(--bg); stroke-width: 0.75; }
.lab-vae .vae-dot-dim { opacity: 0.12; }
.lab-vae .vae-prior { fill: none; stroke: var(--text); stroke-width: 1.5; stroke-dasharray: 5 4; }
.lab-vae .vae-seg { stroke: var(--text); stroke-width: 2; }
.lab-vae .vae-seg-halo { stroke: var(--bg); stroke-width: 5; }
.lab-vae .vae-ring { fill: none; stroke: var(--text); stroke-width: 1.5; }
.lab-vae .vae-ring-halo { fill: none; stroke: var(--bg); stroke-width: 4; }
.lab-vae .vae-cursor-ring { fill: none; stroke: var(--text); stroke-width: 2; }
.lab-vae .vae-cursor-halo { fill: none; stroke: var(--bg); stroke-width: 5; }
.lab-vae .vae-mark { fill: var(--bg); stroke: var(--text); stroke-width: 2; }
.lab-vae .vae-mark-text { fill: var(--text); font-family: var(--font-mono); font-size: 12px; font-weight: 700; text-anchor: middle; dominant-baseline: central; }
.lab-vae .vae-mean { stroke: var(--text); stroke-width: 2; }
.lab-vae .vae-ellipse { fill: none; stroke: var(--text); stroke-width: 2; }
.lab-vae .vae-ellipse-2 { stroke-dasharray: 5 4; stroke-width: 1.5; }
.lab-vae .vae-arrow { stroke: var(--text-2); stroke-width: 1.5; stroke-dasharray: 3 3; }
.lab-vae .vae-sample { fill: var(--accent); stroke: var(--bg); stroke-width: 1.5; }
.lab-vae .vae-sample-text { fill: var(--text); font-family: var(--font-body); font-size: 12px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }

.lab-vae .vae-imgs { position: relative; width: 100%; line-height: 0; }
.lab-vae .vae-canvas { display: block; background: #000; outline: 1px solid var(--border); max-width: 100%; }
.lab-vae .vae-canvas-pick { cursor: pointer; }
.lab-vae .vae-sel { position: absolute; border: 2px solid var(--path); pointer-events: none; box-sizing: border-box; }
.lab-vae .vae-big { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-start; }
.lab-vae .vae-figure { display: grid; gap: 0.25rem; margin: 0; justify-items: start; min-width: 0; }
.lab-vae .vae-figcap { font-size: 0.8125rem; color: var(--muted); line-height: 1.3; }
.lab-vae .vae-caption { margin: 0; font-size: 0.8125rem; color: var(--muted); }
.lab-vae .vae-note { margin: 0; font-size: 0.9375rem; color: var(--text-2); }

.lab-vae .vae-toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.lab-vae .vae-toolbar-label { font-size: 0.8125rem; color: var(--muted); margin-inline-end: 0.25rem; }
.lab-vae .vae-keys { display: flex; flex-wrap: wrap; }
.lab-vae .vae-keys .lk-btn-small { min-width: 2.25rem; padding: 0 0.375rem; justify-content: center; font-family: var(--font-mono); }
.lab-vae .vae-keys .vae-key-all { min-width: 2.75rem; }
.lab-vae .vae-dotchip { display: inline-block; width: 0.75rem; height: 0.75rem; margin-inline-end: 0.25rem; border-radius: 50%; vertical-align: -0.0625rem; }
.lab-vae .lk-swatch.vae-sw-dots { background: linear-gradient(90deg, var(--vae-c0), var(--vae-c1), var(--vae-c2), var(--vae-c3), var(--vae-c4), var(--vae-c5), var(--vae-c6), var(--vae-c7), var(--vae-c8), var(--vae-c9)); height: 0.5rem; border-radius: 999px; }
.lab-vae .lk-swatch.vae-sw-line { height: 0.1875rem; background: var(--text); border-radius: 999px; }
.lab-vae .vae-beta .lk-btn-small { justify-content: center; font-family: var(--font-mono); }

.lab-vae .vae-state { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--warn); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-vae .vae-state-error { border-inline-start-color: var(--bad); }
.lab-vae .vae-state p { margin: 0; }

.lab-vae .lk-swatch.vae-sw-prior { background: transparent; border: 2px dashed var(--text); }
.lab-vae .lk-swatch.vae-sw-cursor { background: transparent; border: 2px solid var(--text); border-radius: 50%; }
.lab-vae .lk-swatch.vae-sw-ring { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; background: transparent; border: 2px solid var(--text); border-radius: 50%; }
.lab-vae .lk-swatch.vae-sw-ellipse { background: transparent; border: 2px solid var(--text); border-radius: 50%; }
.lab-vae .lk-swatch.vae-sw-sample { background: var(--accent); border-radius: 50%; }
.lab-vae .lk-swatch.vae-sw-ink { background: #000; border: 1px solid var(--border); }

.lab-vae .vae-curves { display: grid; gap: 0.5rem; }
.lab-vae .vae-curve { margin: 0; display: grid; gap: 0.25rem; }
.lab-vae .vae-curve svg { display: block; width: 100%; height: auto; background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius, 2px); }
.lab-vae .vae-line-test { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; }
.lab-vae .vae-line-train { fill: none; stroke: var(--path); stroke-width: 2; stroke-dasharray: 5 3; stroke-linejoin: round; }
.lab-vae .vae-curve-legend { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; font-size: 0.8125rem; color: var(--muted); }
.lab-vae .vae-curve-legend span { display: inline-flex; align-items: center; gap: 0.375rem; }
.lab-vae .vae-key { display: inline-block; width: 1.5rem; height: 0.1875rem; }
.lab-vae .vae-key-test { background: var(--accent); }
.lab-vae .vae-key-train { background: repeating-linear-gradient(90deg, var(--path) 0 5px, transparent 5px 8px); }

.lab-vae .vae-panel { display: grid; gap: 0.5rem; padding: 0.75rem; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--bg); min-width: 0; }
.lab-vae .vae-panel h5 { margin: 0; font-size: 0.9375rem; font-weight: 600; color: var(--text-2); }
.lab-vae .vae-values { display: grid; margin: 0; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--surface); }
.lab-vae .vae-values > div { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; padding: 0.25rem 0.625rem; }
.lab-vae .vae-values > div + div { border-top: 1px solid var(--border); }
.lab-vae .vae-values dt { margin: 0; color: var(--muted); }
.lab-vae .vae-values dd { margin: 0; font-family: var(--font-mono); font-size: 0.9375rem; font-variant-numeric: tabular-nums; text-align: right; overflow-wrap: anywhere; }
`;
