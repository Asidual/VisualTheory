/**
 * Styles private to this lab (CSS tokens only, no fixed colors). They are rendered inside the lab root as a
 * <style> element so that no shared stylesheet has to change; every selector is scoped by `.lab-sgd`.
 *
 * The three paths differ by color AND by line style (thick solid, solid, thin dashed), so they stay readable
 * without relying on hue alone. A background-colored halo keeps them visible over every contour band.
 */
export const labCss = `
.lab-sgd [class*='lab-sgd-p-'] { filter: drop-shadow(0 0 1.5px var(--bg)); }
.lab-sgd .lab-sgd-p-full, .lab-sgd .lab-sgd-s-full, .lab-sgd .lab-sgd-l-full { color: var(--start); }
.lab-sgd .lab-sgd-p-mini, .lab-sgd .lab-sgd-s-mini, .lab-sgd .lab-sgd-l-mini { color: var(--path); }
.lab-sgd .lab-sgd-p-one, .lab-sgd .lab-sgd-s-one, .lab-sgd .lab-sgd-l-one { color: var(--text); }
.lab-sgd .lab-sgd-p-full .lk-path-line { stroke-width: 3.5; }
.lab-sgd .lab-sgd-p-one .lk-path-line { stroke-width: 1.6; stroke-dasharray: 5 3; }
.lab-sgd .lab-sgd-p-one .lk-dot { display: none; }
.lab-sgd .lab-sgd-s-full .lk-line { stroke-width: 3; }
.lab-sgd .lab-sgd-s-one .lk-line, .lab-sgd .lab-sgd-l-one .lk-line { stroke-width: 1.6; stroke-dasharray: 5 3; }
.lab-sgd .lab-sgd-s-floor { color: var(--muted); }
.lab-sgd .lab-sgd-s-floor .lk-line { stroke-width: 1.25; stroke-dasharray: 2 4; }
.lab-sgd .lab-sgd-l-opt { color: var(--good); }
.lab-sgd .lab-sgd-l-opt .lk-line { stroke-width: 1.5; stroke-dasharray: 2 3; }
.lab-sgd .lab-sgd-point { fill: var(--muted); fill-opacity: 0.55; }
.lab-sgd .lab-sgd-sw-full, .lab-sgd .lab-sgd-sw-mini, .lab-sgd .lab-sgd-sw-one, .lab-sgd .lab-sgd-sw-opt {
  height: 0.1875rem;
  border-radius: 999px;
}
.lab-sgd .lab-sgd-sw-full { height: 0.3125rem; color: var(--start); }
.lab-sgd .lab-sgd-sw-mini { color: var(--path); }
.lab-sgd .lab-sgd-sw-one {
  color: var(--text);
  background: repeating-linear-gradient(90deg, currentColor 0 5px, transparent 5px 8px);
  border-radius: 0;
}
.lab-sgd .lab-sgd-sw-opt {
  color: var(--good);
  background: repeating-linear-gradient(90deg, currentColor 0 3px, transparent 3px 6px);
  border-radius: 0;
}
.lab-sgd .lab-sgd-sw-point {
  width: 0.5rem;
  height: 0.5rem;
  margin-inline: 0.375rem;
  border-radius: 50%;
  color: var(--muted);
  opacity: 0.7;
}
.lab-sgd .lab-sgd-axis-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; }
.lab-sgd .lab-sgd-axis-row .lab-subtitle { margin: 0; }
.lab-sgd .lab-sgd-shuffle { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.lab-sgd .lab-sgd-shuffle .lab-hint { margin: 0; }
`;
