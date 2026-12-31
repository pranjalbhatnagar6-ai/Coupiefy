/**
 * Display helpers shared by the account pages that render real coupon data
 * (GET /api/buyer/saved, /api/buyer/activity, /api/buyer/dashboard/summary).
 *
 * Wire conventions (backend): money is integer paise, percent discount values
 * are basis points (100 = 1%), timestamps are ISO-8601.
 */

interface DiscountLike {
  discountType: string;
  discountValue: number;
}

function trimNumber(n: number): string {
  return String(Number(n.toFixed(2)));
}

/** "₹1,234.56" — integer paise → rupee display. Negative stays signed. */
export function formatRupees(paise: number | null | undefined): string {
  if (paise == null) return '—';
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise) / 100;
  return `${sign}₹${abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** "₹50% OFF" style signed ledger amount: credits "+₹…", debits "−₹…". */
export function formatSignedRupees(paise: number | null | undefined): string {
  if (paise == null) return '—';
  if (paise > 0) return `+${formatRupees(paise)}`;
  if (paise < 0) return `−${formatRupees(Math.abs(paise))}`;
  return formatRupees(0);
}

/** "50% OFF" (percent, basis points ÷ 100) or "₹5 OFF" (fixed, paise ÷ 100). */
export function discountLabel(coupon: DiscountLike | null | undefined): string {
  if (!coupon) return '—';
  if (coupon.discountType === 'percent') {
    return `${trimNumber(coupon.discountValue / 100)}% OFF`;
  }
  if (coupon.discountType === 'fixed') {
    return `₹${trimNumber(coupon.discountValue / 100)} OFF`;
  }
  return '—';
}

/** "Dec 31" style expiry for card meta lines. */
export function formatExpiry(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
}

/** "Dec 03, 2026 · 10:24 AM" — matches the reference table formatting. */
export function activityTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

/** "Today, 10:24 AM" / "Yesterday" / "Dec 1" — dashboard activity meta line. */
export function relativeDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
  if (diffDays === 0) {
    return `Today, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  }
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** The numeric discount magnitude used for "Highest Discount" sorting.
 * Percent values (basis points) are scaled to percents; fixed values are
 * already rupees off, so both come out as a plain "bigger is better" number. */
export function discountMagnitude(coupon: DiscountLike | null | undefined): number {
  if (!coupon) return 0;
  if (coupon.discountType === 'percent') return coupon.discountValue / 100;
  return coupon.discountValue;
}
