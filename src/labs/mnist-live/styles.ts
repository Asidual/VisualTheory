/**
 * Styles specific to the mnist-live lab (the shared lab.css has no image or bar classes and is not ours to edit).
 * Colours come from the site tokens. The only literals are the black of the drawing square and of the feature maps
 * (they are the data scale itself: white ink on black, as in MNIST) and the viridis ramp drawn in JS.
 */
export const css = `
.lab-mnist .mn-top { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: 0.75rem 1rem; align-items: start; }
.lab-mnist .mn-col { display: grid; gap: 0.5rem; min-width: 0; align-content: start; }
.lab-mnist .mn-pad { position: relative; width: 100%; max-width: 17.5rem; aspect-ratio: 1; }
.lab-mnist .mn-pad-canvas { display: block; width: 100%; height: 100%; background: #000; border: 1px solid var(--border); border-radius: var(--radius, 2px); touch-action: none; cursor: crosshair; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.lab-mnist .mn-pad-overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.lab-mnist .mn-box { fill: none; stroke: var(--path); stroke-width: 2; vector-effect: non-scaling-stroke; }
.lab-mnist .mn-input { position: relative; width: 100%; max-width: 8.75rem; aspect-ratio: 1; }
.lab-mnist .mn-input-canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; background: #000; border: 1px solid var(--border); }
.lab-mnist .mn-input-overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.lab-mnist .mn-frame { fill: none; stroke: var(--path); stroke-width: 1; stroke-dasharray: 3 3; opacity: 0.75; vector-effect: non-scaling-stroke; }
.lab-mnist .mn-mass line { stroke: var(--path); stroke-width: 2; vector-effect: non-scaling-stroke; }
.lab-mnist .mn-caption { margin: 0; font-size: 0.8125rem; color: var(--muted); }
.lab-mnist .mn-toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; }

.lab-mnist .mn-bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; }
.lab-mnist .mn-bar { display: grid; grid-template-columns: 1.25rem minmax(0, 1fr) 4.25rem; align-items: center; gap: 0.5rem; font-family: var(--font-mono); font-size: 0.875rem; }
.lab-mnist .mn-bar-digit { text-align: center; color: var(--muted); }
.lab-mnist .mn-bar-track { display: block; height: 0.875rem; background: var(--surface-2); border: 1px solid var(--border); }
.lab-mnist .mn-bar-fill { display: block; height: 100%; background: var(--muted); }
.lab-mnist .mn-bar-top .mn-bar-fill { background: var(--accent); }
.lab-mnist .mn-bar-top .mn-bar-digit, .lab-mnist .mn-bar-top .mn-bar-value { color: var(--text); font-weight: 600; }
.lab-mnist .mn-bar-value { text-align: right; font-variant-numeric: tabular-nums; }

.lab-mnist .mn-stage { display: grid; gap: 0.25rem; }
.lab-mnist .mn-stage-title { margin: 0; font-size: 0.875rem; font-weight: 600; color: var(--text-2); }
.lab-mnist .mn-maps { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 0.25rem; max-width: 30rem; }
.lab-mnist .mn-map { display: block; margin: 0; padding: 0; min-width: 0; background: #000; border: 1px solid var(--border); aspect-ratio: 1; }
.lab-mnist .mn-heat { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
.lab-mnist .mn-map-button { display: grid; grid-template-rows: auto auto; gap: 0.125rem; justify-items: stretch; aspect-ratio: auto; padding: 2px; background: transparent; border: 1px solid var(--border); border-radius: var(--radius, 2px); color: var(--muted); cursor: pointer; font: inherit; }
.lab-mnist .mn-map-button .mn-heat { aspect-ratio: 1; height: auto; background: #000; }
.lab-mnist .mn-map-button[aria-pressed='true'] { border-color: var(--path); outline: 2px solid var(--path); outline-offset: 0; color: var(--text); }
.lab-mnist .mn-map-button:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.lab-mnist .mn-map-index { font-family: var(--font-mono); font-size: 0.6875rem; line-height: 1; text-align: center; }

.lab-mnist .mn-kernel { border-collapse: separate; border-spacing: 2px; font-family: var(--font-mono); font-size: 0.8125rem; font-variant-numeric: tabular-nums; max-width: 100%; }
.lab-mnist .mn-kernel td { min-width: 2.75rem; padding: 0.3125rem 0.125rem; text-align: center; color: var(--text); border: 1px solid var(--border); }

.lab-mnist .mn-samples { display: flex; flex-wrap: wrap; }
.lab-mnist .mn-samples .lk-btn-small { min-width: 2.5rem; padding: 0 0.5rem; justify-content: center; font-family: var(--font-mono); }
.lab-mnist .mn-sample-group { display: grid; gap: 0.25rem; }
.lab-mnist .mn-sample-label { margin: 0; font-size: 0.8125rem; color: var(--muted); }
.lab-mnist .mn-check { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.9375rem; }
.lab-mnist .mn-check input { margin-top: 0.25rem; accent-color: var(--accent); }
.lab-mnist .mn-note { margin: 0; padding: 0.375rem 0.625rem; font-size: 0.875rem; color: var(--text-2); border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--warn); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-mnist .mn-state { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--warn); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-mnist .mn-state-error { border-inline-start-color: var(--bad); }
.lab-mnist .mn-state p { margin: 0; }
.lab-mnist .mn-train { margin: 0; font-size: 0.9375rem; }

.lab-mnist .mn-curve { margin: 0; max-width: 24rem; display: grid; gap: 0.25rem; }
.lab-mnist .mn-curve svg { display: block; width: 100%; height: auto; background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius, 2px); }
.lab-mnist .mn-line-test { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; }
.lab-mnist .mn-line-train { fill: none; stroke: var(--path); stroke-width: 2; stroke-dasharray: 5 3; stroke-linejoin: round; }
.lab-mnist .mn-dot-test { fill: var(--accent); stroke: var(--bg); stroke-width: 1; }
.lab-mnist .mn-curve-legend { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; font-size: 0.8125rem; color: var(--muted); }
.lab-mnist .mn-curve-legend span { display: inline-flex; align-items: center; gap: 0.375rem; }
.lab-mnist .mn-key { display: inline-block; width: 1.5rem; height: 0.1875rem; }
.lab-mnist .mn-key-test { background: var(--accent); }
.lab-mnist .mn-key-train { background: repeating-linear-gradient(90deg, var(--path) 0 5px, transparent 5px 8px); }

.lab-mnist .lk-swatch.mn-swatch-viridis { background: linear-gradient(90deg, #440154, #3b528b, #21918c, #5ec962, #fde725); }
.lab-mnist .lk-swatch.mn-swatch-pos { background: var(--path); }
.lab-mnist .lk-swatch.mn-swatch-neg { background: var(--start); }
.lab-mnist .lk-swatch.mn-swatch-bar { background: var(--accent); }
`;
