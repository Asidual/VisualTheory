import { interpolateRdBu, interpolateViridis } from 'd3';

/**
 * Styles specific to the vision-transformer lab (the shared lab.css has no image or patch classes and is not ours to edit).
 * Colors come from the site tokens. The only literals are the black of the digit canvases and the viridis ramp drawn in
 * JS (they are the data scale itself: white ink on black as in MNIST, and one fixed attention scale in both themes).
 */
export const css = `
.lab-vit .vt-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: 0.75rem 1rem; align-items: start; }
.lab-vit .vt-col { display: grid; gap: 0.5rem; min-width: 0; align-content: start; }
.lab-vit .vt-digit { position: relative; width: 100%; max-width: 15rem; aspect-ratio: 1; }
.lab-vit .vt-digit-small { max-width: 9rem; }
.lab-vit .vt-digit-canvas { display: block; width: 100%; height: 100%; background: #000; border: 1px solid var(--border); border-radius: var(--radius, 2px); }
.lab-vit .vt-digit-pick .vt-digit-canvas { cursor: pointer; }
.lab-vit .vt-digit-overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.lab-vit .vt-outline { fill: none; stroke: var(--path); stroke-width: 3; vector-effect: non-scaling-stroke; }
.lab-vit .vt-caption { margin: 0; font-size: 0.8125rem; color: var(--muted); overflow-wrap: anywhere; }
.lab-vit .vt-note { margin: 0; padding: 0.375rem 0.625rem; font-size: 0.875rem; color: var(--text-2); border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--warn); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-vit .vt-state { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--warn); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-vit .vt-state-error { border-inline-start-color: var(--bad); }
.lab-vit .vt-state p { margin: 0; }
.lab-vit .vt-samples { display: flex; flex-wrap: wrap; }
.lab-vit .vt-samples .lk-btn-small { min-width: 2.5rem; padding: 0 0.5rem; justify-content: center; font-family: var(--font-mono); }
.lab-vit .vt-field { display: grid; gap: 0.375rem; }
.lab-vit .vt-field-label { margin: 0; color: var(--muted); font-size: 0.875rem; }
.lab-vit .vt-seg { display: flex; flex-wrap: wrap; row-gap: 0.375rem; }
.lab-vit .vt-seg .lk-btn-small { min-height: 2.5rem; }
.lab-vit .vt-check { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.9375rem; }
.lab-vit .vt-check input { margin-top: 0.25rem; accent-color: var(--accent); width: 1.125rem; height: 1.125rem; }

.lab-vit .vt-tokens { position: relative; width: 100%; }
.lab-vit .vt-tokens-canvas { display: block; width: 100%; image-rendering: pixelated; background: #000; border: 1px solid var(--border); border-radius: var(--radius, 2px); }
.lab-vit .vt-tokens-pick .vt-tokens-canvas { cursor: pointer; }
.lab-vit .vt-tokens-overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.lab-vit .vt-patch-box { width: 100%; max-width: 14rem; }

.lab-vit .vt-heads { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
.lab-vit .vt-head { display: grid; gap: 0.25rem; padding: 0.25rem; margin: 0; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; min-width: 0; }
.lab-vit .vt-head:hover { border-color: var(--accent); }
.lab-vit .vt-head:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.lab-vit .vt-head[aria-pressed='true'] { border-color: var(--path); outline: 2px solid var(--path); outline-offset: 0; }
.lab-vit .vt-head-title { font-size: 0.8125rem; font-weight: 600; }
.lab-vit .vt-head .vt-digit { max-width: none; }

.lab-vit .vt-sims { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.375rem; }
.lab-vit .vt-sim { display: grid; gap: 0.125rem; padding: 0.1875rem; margin: 0; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: transparent; color: var(--muted); font: inherit; cursor: pointer; min-width: 0; }
.lab-vit .vt-sim:hover { border-color: var(--accent); }
.lab-vit .vt-sim:focus-visible { outline: 2px solid var(--kicker); outline-offset: 2px; }
.lab-vit .vt-sim[aria-pressed='true'] { border-color: var(--path); outline: 2px solid var(--path); outline-offset: 0; color: var(--text); }
.lab-vit .vt-sim svg { display: block; width: 100%; height: auto; }
.lab-vit .vt-sim-index { font-family: var(--font-mono); font-size: 0.6875rem; line-height: 1; text-align: center; }
.lab-vit .vt-bar-scale { display: block; height: 0.625rem; border-radius: 2px; border: 1px solid var(--border); }

.lab-vit .vt-list { display: grid; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
.lab-vit .vt-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: baseline; column-gap: 0.75rem; padding: 0.375rem 0.625rem; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-vit .vt-list-name { min-width: 0; overflow-wrap: anywhere; }
.lab-vit .vt-list-num { font-family: var(--font-mono); font-size: 0.9375rem; font-weight: 700; text-align: right; white-space: nowrap; }
.lab-vit .vt-list-sub { grid-column: 1 / -1; color: var(--muted); font-size: 0.8125rem; }

.lab-vit .vt-series-vit { color: var(--path); }
.lab-vit .vt-series-cnn { color: var(--start); }
.lab-vit .vt-series-cnn .lk-line { stroke-dasharray: 6 4; }

.lab-vit .lk-swatch.vt-swatch-scale { background: linear-gradient(90deg, ${interpolateViridis(0)}, ${interpolateViridis(0.5)}, ${interpolateViridis(1)}); }
.lab-vit .lk-swatch.vt-swatch-diverging { background: linear-gradient(90deg, ${interpolateRdBu(1)}, ${interpolateRdBu(0.5)}, ${interpolateRdBu(0)}); }
.lab-vit .lk-swatch.vt-swatch-cls { background: ${interpolateViridis(0.28)}; }
.lab-vit .lk-swatch.vt-swatch-ink { background: #000; border: 1px solid var(--text); }
.lab-vit .lk-swatch.vt-swatch-outline { height: 0.75rem; background: transparent; border: 3px solid var(--path); }
.lab-vit .lk-swatch.vt-swatch-bar { background: var(--accent); }
`;
