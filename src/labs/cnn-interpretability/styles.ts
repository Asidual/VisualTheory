import { gradientCss } from './MapPanel';

/**
 * Styles of the cnn-interpretability lab (lab.css is shared and not ours to edit; the drawing pad reuses the `mn-pad`
 * classes of mnist-live, which Lab.tsx includes next to this sheet). Colours are site tokens; the literals are the
 * data scales themselves (black background of an image, the white outline drawn over any map, the viridis and
 * blue-white-red ramps, built with d3 in MapPanel).
 */
export const css = `
.lab-cnni .ci-pick { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: 0.75rem 1rem; align-items: start; }
.lab-cnni .ci-col { display: grid; gap: 0.5rem; min-width: 0; align-content: start; }
.lab-cnni .ci-methods { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.lab-cnni .ci-methods .lk-btn-small { justify-content: center; }
.lab-cnni .ci-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.5rem), 12rem)); gap: 0.5rem; align-items: start; }
.lab-cnni .ci-panel { margin: 0; display: grid; gap: 0.25rem; min-width: 0; align-content: start; }
.lab-cnni .ci-panel-title { margin: 0; font-size: 0.8125rem; font-weight: 600; color: var(--text-2); line-height: 1.2; }
.lab-cnni .ci-view { position: relative; width: 100%; aspect-ratio: 1; }
.lab-cnni .ci-canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; background: #000; border: 1px solid var(--border); }
.lab-cnni .ci-overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.lab-cnni .ci-outline-casing { fill: none; stroke: #000; stroke-width: 3; vector-effect: non-scaling-stroke; stroke-linecap: square; }
.lab-cnni .ci-outline { fill: none; stroke: #fff; stroke-width: 1.25; vector-effect: non-scaling-stroke; stroke-linecap: square; }
.lab-cnni .ci-patch-casing { fill: none; stroke: #000; stroke-width: 3.5; vector-effect: non-scaling-stroke; }
.lab-cnni .ci-patch { fill: none; stroke: #fff; stroke-width: 1.5; stroke-dasharray: 4 3; vector-effect: non-scaling-stroke; }
.lab-cnni .ci-bar { height: 0.5rem; border: 1px solid var(--border); }
.lab-cnni .ci-bar-labels { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 0.6875rem; color: var(--muted); line-height: 1; }
.lab-cnni .ci-bar-note { margin: 0; font-size: 0.75rem; color: var(--muted); line-height: 1.25; }
.lab-cnni .ci-caption { margin: 0; font-size: 0.875rem; color: var(--text-2); }
.lab-cnni .ci-note { margin: 0; padding: 0.375rem 0.625rem; font-size: 0.875rem; color: var(--text-2); border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--muted); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-cnni .ci-toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.lab-cnni .ci-subhead { margin: 0; font-size: 0.875rem; font-weight: 600; color: var(--text-2); }
.lab-cnni .ci-check { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.9375rem; }
.lab-cnni .ci-check input { margin-top: 0.25rem; accent-color: var(--accent); }
.lab-cnni .ci-group { display: grid; gap: 0.25rem; }
.lab-cnni .ci-state { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--warn); border-radius: var(--radius, 2px); background: var(--bg); }
.lab-cnni .ci-state-error { border-inline-start-color: var(--bad); }
.lab-cnni .ci-state p { margin: 0; }
.lab-cnni .ci-chart { max-width: 30rem; }
.lab-cnni .lk-swatch.ci-swatch-seq { background: ${gradientCss('sequential')}; }
.lab-cnni .lk-swatch.ci-swatch-div { background: ${gradientCss('diverging')}; }
.lab-cnni .lk-swatch.ci-swatch-gray { background: ${gradientCss('gray')}; border: 1px solid var(--border); }
.lab-cnni .lk-swatch.ci-swatch-outline { height: 0.1875rem; border-radius: 999px; background: #fff; border: 1px solid var(--muted); box-shadow: 0 0 0 1px #000; }
.lab-cnni .lk-swatch.ci-swatch-patch { background: #000; border: 2px dashed #fff; box-shadow: 0 0 0 1px var(--muted); }
.lab-cnni .ci-hidden .lk-line { stroke: none; }
`;
