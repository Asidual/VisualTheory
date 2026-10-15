/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
import { heatColor } from '../../components/lab-kit/Heatmap';
import { HEAT_MAX } from './coupling';

/** The legend swatches of the heat map use the very colors of the map (never a hard-coded value). */
const expandColor = heatColor(HEAT_MAX, [-HEAT_MAX, HEAT_MAX], 'diverging');
const contractColor = heatColor(-HEAT_MAX, [-HEAT_MAX, HEAT_MAX], 'diverging');

export const css = `
.fl-chart { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: var(--radius, 0.5rem); background: var(--bg); touch-action: manipulation; }
.fl-box { min-width: 0; }
.fl-axis { stroke: var(--border); stroke-width: 1; }
.fl-axis-strong { stroke: var(--muted); stroke-width: 1; stroke-opacity: 0.5; }
.fl-tick { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.fl-scale-title { fill: var(--muted); font-family: var(--font-body); font-size: 11px; font-style: italic; }

.fl-grid { fill: none; stroke: var(--muted); stroke-width: 0.75; stroke-linejoin: round; }
.fl-grid-major { fill: none; stroke: var(--text); stroke-width: 1.25; stroke-linejoin: round; }
.fl-sample { fill: var(--start); stroke: var(--bg); stroke-width: 1; }
.fl-point1 { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }
.fl-label { fill: var(--text); font-family: var(--font-body); font-size: 12px; font-weight: 700; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; }

.fl-ring { fill: none; stroke: var(--good); stroke-width: 1.25; stroke-dasharray: 3 2; }
.fl-cloud { fill: none; stroke: var(--start); stroke-width: 4.5; stroke-linecap: round; }
.fl-trail { fill: none; stroke: var(--path); stroke-width: 1.75; stroke-linejoin: round; stroke-linecap: round; }
.fl-arrows { fill: none; stroke: var(--muted); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.fl-cond { fill: none; stroke: var(--text); stroke-width: 1.25; stroke-dasharray: 5 4; }
.fl-cond-marker { fill: var(--bg); stroke: var(--text); stroke-width: 1.75; }

.fl-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; }
.fl-group-label { margin: 0; font-size: 0.9375rem; }
.fl-seg { display: flex; flex-wrap: wrap; }
.fl-check { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; min-height: 2.25rem; cursor: pointer; }
.fl-check input { width: 1.125rem; height: 1.125rem; accent-color: var(--accent); }
.fl-check input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.fl-status-stretch { border-inline-start-color: var(--path); }
.fl-status-squeeze { border-inline-start-color: var(--start); }
.fl-status-neutral { border-inline-start-color: var(--muted); }
.fl-status-base { border-inline-start-color: var(--muted); }
.fl-status-preserving { border-inline-start-color: var(--muted); }
.fl-status-expanding { border-inline-start-color: var(--path); }
.fl-status-contracting { border-inline-start-color: var(--start); }

.fl-swatch-grid { height: 0.125rem; border-radius: 999px; color: var(--muted); }
.fl-swatch-major { height: 0.1875rem; border-radius: 999px; color: var(--text); }
.fl-swatch-sample { width: 0.75rem; height: 0.75rem; margin-inline: 0.25rem; border-radius: 50%; color: var(--start); }
.fl-swatch-point1 { width: 0.875rem; height: 0.875rem; margin-inline: 0.1875rem; border-radius: 50%; color: var(--path); }
.fl-swatch-expand { width: 1rem; height: 1rem; margin-inline: 0.125rem; background: ${expandColor}; border: 1px solid var(--border); }
.fl-swatch-contract { width: 1rem; height: 1rem; margin-inline: 0.125rem; background: ${contractColor}; border: 1px solid var(--border); }
.fl-swatch-ring { width: 1rem; height: 1rem; margin-inline: 0.125rem; border-radius: 50%; background: transparent; border: 1.5px dashed var(--good); }
.fl-swatch-path { height: 0.1875rem; border-radius: 999px; color: var(--path); }
.fl-swatch-arrow { height: 0.125rem; border-radius: 999px; color: var(--muted); }
.fl-swatch-cond { height: 0; background: none; border-top: 2px dashed var(--text); }
.fl-swatch-marker { width: 0.625rem; height: 0.625rem; margin-inline: 0.3125rem; background: var(--bg); border: 2px solid var(--text); }
.fl-swatch-cursor { height: 0; background: none; border-top: 2px dashed var(--muted); }
`;
