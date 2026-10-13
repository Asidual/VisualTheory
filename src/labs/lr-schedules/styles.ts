/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 */
export const css = `
.lr-field { display: grid; gap: 0.25rem; }
.lr-field-label { color: var(--muted); font-size: 0.875rem; }
.lr-toolbar { flex-wrap: wrap; row-gap: 0.375rem; }
.lr-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.lr-note { margin: 0; color: var(--muted); font-size: 0.875rem; }

.lr-series-main { color: var(--accent); }
.lr-series-compare { color: var(--path); }
.lr-series-compare .lk-line { stroke-dasharray: 7 4; }
.lr-series-zero .lk-line { stroke: transparent; }

.lr-swatch-main { height: 0.1875rem; border-radius: 999px; color: var(--accent); }
.lr-swatch-compare { height: 0; background: transparent; border-top: 3px dashed var(--path); }
.lr-swatch-cursor { width: 0; height: 1rem; margin-inline: 0.5rem; background: transparent; border-left: 2px dashed var(--muted); }
`;
