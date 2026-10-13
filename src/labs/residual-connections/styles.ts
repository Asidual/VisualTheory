/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
import { interpolateViridis } from 'd3';

/** The legend swatch of the contour bands uses the same viridis scale as the plots (the one allowed non-token color scale). */
const bands = `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((v) => interpolateViridis(v)).join(', ')})`;

export const css = `
.lk-plot.rc-chart { aspect-ratio: auto; width: 100%; max-height: none; }
.rc-chart-box { min-width: 0; }
.rc-grid { stroke: var(--border); stroke-width: 1; }
.rc-axis { stroke: var(--muted); stroke-width: 1.25; }
.rc-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.rc-axis-label { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }
.rc-line-plain { color: var(--path); }
.rc-line-res { color: var(--accent); }
.rc-line { fill: none; stroke: currentColor; stroke-width: 2.25; stroke-linejoin: round; stroke-linecap: round; }
.rc-line-plain .rc-line { stroke-dasharray: 7 4; }
.rc-mark { fill: currentColor; stroke: var(--bg); stroke-width: 1; }

.rc-field { display: grid; gap: 0.375rem; }
.rc-segment-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.rc-field .lab-toolbar { min-width: 0; }
.rc-field .lk-btn-small { flex: 1 1 0; min-width: 0; padding-inline: 8px; line-height: 1.2; text-align: center; justify-content: center; }
.rc-note { margin: 0; color: var(--muted); font-size: 0.875rem; }

.rc-plots { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: 0.75rem; }
.rc-plot { display: grid; gap: 0.375rem; align-content: start; min-width: 0; width: 100%; max-width: 26rem; margin-inline: auto; }
.rc-plot-title { margin: 0; font-size: 0.9375rem; font-weight: 600; color: var(--text); }
.rc-plot-caption { margin: 0; font-size: 0.8125rem; color: var(--muted); }
.rc-tick-text { fill: var(--text); font-family: var(--font-mono); font-size: 14px; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }

.rc-swatch-plain { width: 1.5rem; height: 0; background: transparent; border-top: 3px dashed var(--path); }
.rc-swatch-res { width: 1.5rem; height: 0.1875rem; border-radius: 999px; color: var(--accent); }
.rc-swatch-bands { width: 1.5rem; height: 0.875rem; border: 1px solid var(--border); background: ${bands}; }
`;
