import { heatColor } from '../../components/lab-kit/Heatmap';

/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Faction A (Mr. Hi) is --start (blue), faction B (Officer) is --path (orange): both differ in the two themes. --accent and
 * --warn are never used to tell two things apart (they are the same yellow in the dark theme). Heat colours (viridis
 * and the blue-white-red scale) come from the kit's functions and are identical in both themes.
 */
const stops = (scheme: 'sequential' | 'diverging') =>
  [0, 0.25, 0.5, 0.75, 1].map((t) => heatColor(t, [0, 1], scheme)).join(', ');

export const css = `
.gnn-box { min-width: 0; width: 100%; }
.gnn-graph { max-height: none; }

.gnn-edge { stroke: var(--muted); stroke-width: 1; stroke-opacity: 0.5; }
.gnn-node { stroke: var(--border); stroke-width: 1.25; }
.gnn-node-thick { stroke: var(--text); stroke-width: 3; }
.gnn-fill-a { fill: var(--start); }
.gnn-fill-b { fill: var(--path); }
.gnn-fill-n { fill: var(--surface-2); }
.gnn-obs-ring { fill: none; stroke: var(--text); stroke-width: 2; stroke-dasharray: 3 3; }
.gnn-pick { cursor: pointer; }
.gnn-num { font-family: var(--font-mono); font-size: 11px; text-anchor: middle; pointer-events: none; font-variant-numeric: tabular-nums; }
.gnn-t-dark { fill: #14110d; }
.gnn-t-light { fill: #ffffff; }
.gnn-t-inv { fill: var(--bg); }
.gnn-t-text { fill: var(--text); }

.gnn-grid { stroke: var(--border); stroke-width: 1; }
.gnn-axis { stroke: var(--muted); stroke-width: 1.25; }
.gnn-tick { fill: var(--muted); font-family: var(--font-body); font-size: 11px; }
.gnn-axis-label { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }
.gnn-caption { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }

.gnn-series-loss { color: var(--start); }
.gnn-series-acc { color: var(--good); }
.gnn-series-acc .lk-line { stroke-dasharray: 6 3; }
.gnn-series-energy { color: var(--start); }

.gnn-field { display: grid; gap: 0.375rem; }
.gnn-segment-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.gnn-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.gnn-line { margin: 0; font-size: 0.9375rem; color: var(--text-2); }
.gnn-group { flex-wrap: wrap; }
.gnn-panel { display: grid; gap: 0.5rem; padding: 0.75rem; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--bg); min-width: 0; }
.gnn-panel > h5 { margin: 0; font-size: 0.9375rem; }
.gnn-mono { font-family: var(--font-mono); font-size: 0.8125rem; overflow-wrap: anywhere; }

.gnn-sw { flex: none; display: inline-block; width: 1rem; height: 0.875rem; border: 1px solid var(--border); }
.gnn-sw-a { background: var(--start); }
.gnn-sw-b { background: var(--path); }
.gnn-sw-n { background: var(--surface-2); }
.gnn-sw-ring { background: var(--surface-2); border: 3px solid var(--text); border-radius: 50%; width: 1rem; height: 1rem; }
.gnn-sw-square { background: var(--surface-2); border: 2px solid var(--text); border-radius: 3px; width: 0.9rem; height: 0.9rem; }
.gnn-sw-obs { background: transparent; border: 2px dashed var(--text); border-radius: 50%; width: 1.1rem; height: 1.1rem; }
.gnn-sw-edge { width: 1.25rem; height: 0; background: transparent; border: 0; border-top: 2px solid var(--muted); }
.gnn-sw-heat { width: 2rem; background: linear-gradient(90deg, ${stops('sequential')}); }
.gnn-sw-div { width: 2rem; background: linear-gradient(90deg, ${stops('diverging')}); }
.gnn-sw-neg { background: ${heatColor(0.1, [0, 1], 'diverging')}; }
.gnn-sw-pos { background: ${heatColor(0.9, [0, 1], 'diverging')}; }
.gnn-sw-point { background: var(--text); border-radius: 50%; width: 0.6rem; height: 0.6rem; margin-inline: 0.2rem; border: 0; }
`;
