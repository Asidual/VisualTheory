/**
 * Styles specific to this lab. They live here (not in lab.css, which belongs to the kit) and use only the shared tokens.
 * Rendered once per lab instance in a <style> element.
 *
 * Token chips are tinted with four mixes of tokens into --surface-2. The tint is decoration: the meaning is always in the
 * text of the chip, and the outlines (dashed, solid, dotted) carry the state, never the colour alone.
 */
export const css = `
.bpe-tint-0 { --bpe-tint: color-mix(in srgb, var(--start) 26%, var(--surface-2)); }
.bpe-tint-1 { --bpe-tint: color-mix(in srgb, var(--path) 26%, var(--surface-2)); }
.bpe-tint-2 { --bpe-tint: color-mix(in srgb, var(--good) 26%, var(--surface-2)); }
.bpe-tint-3 { --bpe-tint: var(--surface-2); }

.bpe-chips { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0.5rem 0.375rem; margin: 0; padding: 0; list-style: none; }
.bpe-chip {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  min-width: 1.5rem;
  padding: 0.125rem 0.375rem;
  border: 1px solid var(--rule-2);
  border-radius: var(--radius, 2px);
  background: var(--bpe-tint, var(--surface-2));
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  line-height: 1.35;
  white-space: nowrap;
}
.bpe-chip-id { color: var(--text-2); font-size: 0.6875rem; line-height: 1.2; font-variant-numeric: tabular-nums; }
.bpe-next { outline: 2px dashed var(--kicker); outline-offset: 2px; }
.bpe-new { box-shadow: 0 0 0 2px var(--kicker); }
.bpe-byte { border: 2px dotted var(--text-2); --bpe-tint: var(--bg); }

.bpe-words { display: grid; gap: 0.625rem; margin: 0; padding: 0; list-style: none; }
.bpe-word { display: grid; gap: 0.25rem; }
.bpe-word-label { color: var(--text-2); font-family: var(--font-mono); font-size: 0.8125rem; overflow-wrap: anywhere; }
.bpe-group-list { display: flex; flex-wrap: wrap; gap: 0.75rem 1rem; margin: 0; padding: 0; list-style: none; }
.bpe-group { display: block; }

.bpe-status { margin: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--border); border-inline-start: 0.375rem solid var(--kicker); border-radius: var(--radius, 2px); background: var(--bg); font-size: 0.9375rem; overflow-wrap: anywhere; }
.bpe-note { margin: 0; color: var(--muted); font-size: 0.875rem; }
.bpe-warn { margin: 0; color: var(--bad); font-size: 0.875rem; }
.bpe-field { display: grid; gap: 0.375rem; }
.bpe-field-label { margin: 0; color: var(--muted); font-size: 0.8125rem; }
.bpe-textarea, .bpe-input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: 2px solid var(--stamp);
  border-radius: var(--radius, 2px);
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 0.9375rem;
}
.bpe-textarea { min-height: 7rem; resize: vertical; line-height: 1.4; }
.bpe-input { min-height: 44px; }
.bpe-textarea:focus-visible, .bpe-input:focus-visible { outline: 2px solid var(--kicker); outline-offset: 3px; }
.bpe-presets { flex-wrap: wrap; }

.bpe-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
.bpe-table caption { text-align: left; color: var(--muted); font-size: 0.8125rem; padding-bottom: 0.25rem; }
.bpe-table th { color: var(--muted); font-weight: 600; text-align: left; padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); }
.bpe-table td { padding: 0.3125rem 0.5rem; border-bottom: 1px solid var(--border); font-family: var(--font-mono); vertical-align: baseline; overflow-wrap: anywhere; }
.bpe-table td:nth-child(2) { font-variant-numeric: tabular-nums; }
.bpe-table td:last-child { font-family: var(--font-body); color: var(--text-2); }
.bpe-table tr.bpe-row-best td { background: color-mix(in srgb, var(--kicker) 14%, var(--surface)); font-weight: 700; }
.bpe-table tr.bpe-row-best td:first-child { box-shadow: inset 0.375rem 0 0 var(--kicker); }
.bpe-table tr.bpe-row-tie td { background: color-mix(in srgb, var(--kicker) 6%, var(--surface)); }
.bpe-sym { padding: 0 0.25rem; border: 1px solid var(--rule-2); border-radius: var(--radius, 2px); background: var(--surface-2); }

.bpe-vocab { display: grid; gap: 0.5rem; }
.bpe-merge-list { display: flex; flex-wrap: wrap; gap: 0.375rem 0.75rem; margin: 0; padding: 0; list-style: none; font-family: var(--font-mono); font-size: 0.8125rem; }
.bpe-merge-list li { white-space: nowrap; }
.bpe-rank { color: var(--muted); }

.bpe-chart-box { min-width: 0; }
.bpe-chart { aspect-ratio: auto; max-height: none; }
.bpe-preview-svg { max-width: 22rem; margin-inline: auto; }
.bpe-grid { stroke: var(--border); stroke-width: 1; }
.bpe-axis { stroke: var(--muted); stroke-width: 1.25; }
.bpe-tick { fill: var(--muted); font-family: var(--font-mono); font-size: 11px; }
.bpe-axis-label { fill: var(--text-2); font-family: var(--font-body); font-size: 12px; }
.bpe-line-corpus { fill: none; stroke: var(--start); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
.bpe-line-phrase { fill: none; stroke: var(--path); stroke-width: 2.25; stroke-dasharray: 6 3; stroke-linejoin: round; }
.bpe-cursor { stroke: var(--muted); stroke-dasharray: 3 3; }
.bpe-dot-corpus { fill: var(--start); stroke: var(--bg); stroke-width: 1.5; }
.bpe-dot-phrase { fill: var(--path); stroke: var(--bg); stroke-width: 1.5; }

.bpe-svg-chip { fill: var(--bpe-tint, var(--surface-2)); stroke: var(--rule-2); stroke-width: 1; }
.bpe-svg-chip-new { stroke: var(--kicker); stroke-width: 2.5; }
.bpe-svg-chip-next { stroke: var(--kicker); stroke-width: 2; stroke-dasharray: 4 2; }
.bpe-svg-text { fill: var(--text); font-family: var(--font-mono); font-size: 12px; text-anchor: middle; }
.bpe-svg-label { fill: var(--text-2); font-family: var(--font-mono); font-size: 12px; }

.bpe-sw { display: inline-block; width: 1.25rem; height: 0.875rem; background: var(--surface-2); border: 1px solid var(--rule-2); }
.bpe-sw-next { border: 2px dashed var(--kicker); }
.bpe-sw-new { border: 1px solid var(--rule-2); box-shadow: 0 0 0 2px var(--kicker); margin: 2px; }
.bpe-sw-byte { border: 2px dotted var(--text-2); background: var(--bg); }
.bpe-sw-token { background: color-mix(in srgb, var(--start) 26%, var(--surface-2)); }
.bpe-sw-corpus { height: 0; background: transparent; border: 0; border-top: 3px solid var(--start); }
.bpe-sw-phrase { height: 0; background: transparent; border: 0; border-top: 3px dashed var(--path); }
`;
