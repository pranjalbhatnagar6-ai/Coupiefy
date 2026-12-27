/**
 * Merchant display names.
 *
 * The public coupon projection carries only `merchant: { id, name: null }` —
 * the name is intentionally omitted on the wire for this MVP, so the frontend
 * resolves a display label from the known seed catalogue. Presentation-only
 * data: it never affects pricing, status, or the coupon code.
 */
export const MERCHANT_NAMES: Record<number, string> = {
  1: 'GPay',
  2: 'Paytm',
  3: 'Zomato',
  4: 'Swiggy',
  5: 'Ola',
  6: 'Uber',
  7: 'Amazon',
  8: 'Flipkart',
  9: 'BookMyShow',
  10: 'Cleartrip',
};

/** Resolve a merchant id to a display name; unknown/absent ids → null. */
export function merchantName(id: number | null | undefined): string | null {
  if (id == null) return null;
  return MERCHANT_NAMES[id] ?? null;
}
