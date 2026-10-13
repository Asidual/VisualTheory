/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.wi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); gap: 0.5rem; }
.wi-panel { margin: 0; display: grid; gap: 0.125rem; min-width: 0; padding: 0.375rem; border: 1px solid var(--border); border-radius: var(--radius, 2px); background: var(--bg); }
.wi-cap { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 0.5rem; font-size: 0.8125rem; line-height: 1.3; }
.wi-layer { color: var(--text-2); font-weight: 600; }
.wi-std { color: var(--text); font-family: var(--font-mono); font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.wi-svg { display: block; width: 100%; height: auto; }
.wi-baseline { stroke: var(--rule-2); stroke-width: 1; }
.wi-center { stroke: var(--rule-2); stroke-width: 0.75; stroke-dasharray: 2 2; }
.wi-bar { fill: var(--accent); }
.wi-bar-edge { fill: var(--warn); }
.wi-bar-over { fill: var(--bad); }
.wi-axis { position: relative; height: 1rem; color: var(--muted); font-family: var(--font-mono); font-size: 0.6875rem; line-height: 1rem; }
.wi-axis span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; }
.wi-flag { margin: 0; color: var(--muted); font-size: 0.75rem; line-height: 1.3; }

.wi-seg { flex-wrap: wrap; }
.wi-seg .lk-btn-small { flex: 1 1 auto; justify-content: center; }
.wi-field { display: grid; gap: 0.375rem; }
.wi-field-label { margin: 0; color: var(--text-2); font-size: 0.875rem; font-weight: 600; }
.wi-setup { margin: 0; color: var(--muted); font-size: 0.875rem; }

.wi-swatch-bar { width: 1.25rem; height: 0.625rem; color: var(--accent); }
.wi-swatch-edge { width: 0.5rem; height: 1rem; margin-inline: 0.375rem; color: var(--warn); }
.wi-swatch-over { width: 0.5rem; height: 1rem; margin-inline: 0.375rem; color: var(--bad); }

.lab-preview .wi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
@container lab (max-width: 22rem) {
  .lab-preview .wi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;
