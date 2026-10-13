/**
 * Compact number formatting for readouts: 3 significant digits by default,
 * scientific notation for very large/small magnitudes, `∞`/`NaN` for the rest.
 */
export function formatNumber(v: number, digits = 3): string {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return '∞';
  if (v === -Infinity) return '−∞';
  if (v === 0) return '0';
  // Decide on the rounded magnitude so 9999.9 becomes 1.00e4, not "10000".
  const rounded = Number(v.toPrecision(digits));
  const magnitude = Math.abs(rounded);
  if (magnitude >= 1e4 || magnitude < 1e-3) return v.toExponential(digits - 1).replace('e+', 'e');
  return String(rounded);
}

export function formatVec(v: readonly number[], digits = 3): string {
  return `(${v.map((x) => formatNumber(x, digits)).join(', ')})`;
}
