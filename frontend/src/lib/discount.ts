import type { CouponPublic } from './api';

/**
 * Discount display label for a public coupon.
 *
 * Units follow the backend contract (rules.js):
 *   - percent: `discountValue` is in basis points (100 = 1%), so 5000 → "50% OFF"
 *   - fixed:   `discountValue` is a rupee face-off amount, so 20 → "₹20 OFF"
 *
 * Presentation only — it never feeds back into pricing or status.
 */
export function discountLabel(coupon: Pick<CouponPublic, 'discountType' | 'discountValue'>): string {
  const v = coupon.discountValue;
  if (coupon.discountType === 'percent') {
    const pct = Math.round(v / 100);
    return `${pct}% OFF`;
  }
  return `₹${v} OFF`;
}
