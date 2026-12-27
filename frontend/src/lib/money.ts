/**
 * Money display helpers.
 *
 * All money amounts travel the wire as integer paise (ARCHITECTURE §money
 * contract); rupee display is a purely presentational concern. These helpers
 * convert integer paise to rupee strings for the UI only — they never do
 * arithmetic on amounts.
 */

/**
 * Convert integer paise to a rupee display string.
 * e.g. 4900 → "49", 4950 → "49.50", 1 → "0.01".
 * Input is expected to be non-negative (every display amount is).
 */
export function paiseToRupeeString(paise: number): string {
  const p = Math.round(Number(paise) || 0);
  const sign = p < 0 ? '-' : '';
  const abs = Math.abs(p);
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  if (rem === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${String(rem).padStart(2, '0')}`;
}

/** Format integer paise as a "₹…" display string, e.g. 4900 → "₹49". */
export function formatRupees(paise: number | null | undefined): string {
  if (paise == null || !Number.isFinite(paise)) return '₹—';
  return `₹${paiseToRupeeString(paise)}`;
}
