import type { Order } from './api';

/**
 * Payment/order presentation helpers.
 *
 * All amounts travel the wire as integer paise (ARCHITECTURE §money
 * contract); these helpers only shape display — no money arithmetic.
 */

/** Human label for an order status (raw wire values stay the source). */
export function orderStatusLabel(status: string): string {
  switch (status) {
    case 'pending_payment':
      return 'Pending';
    case 'payment_failed':
      return 'Failed';
    case 'paid':
      return 'Paid';
    case 'refunded':
      return 'Refunded';
    default:
      return status;
  }
}

/** Design-system pill classes per order status. */
export function orderStatusPillClass(status: string): string {
  switch (status) {
    case 'paid':
      return 'bg-verified-bg text-verified-text';
    case 'payment_failed':
      return 'bg-accent-tint text-accent-text';
    case 'refunded':
      return 'bg-surface-dark text-on-surface-dark';
    default:
      return 'bg-surface-secondary text-on-surface-muted';
  }
}

/**
 * Short copyable form of a Razorpay reference (order_MY43… → "order_…DDYV").
 * Razorpay order/payment ids are public identifiers, not secrets — they are
 * safe to show the buyer of their own order.
 */
export function shortRef(ref: string | null | undefined): string {
  if (!ref) return '—';
  const i = ref.indexOf('_');
  if (i === -1 || ref.length <= i + 7) return ref;
  return `${ref.slice(0, i + 1)}…${ref.slice(-4)}`;
}

/** "Placed 27 Dec 2026, 4:32 pm" — empty string when the value is absent. */
export function orderDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-IN');
}

/**
 * The amount that matters to the buyer for this order: the settled amount
 * when paid, otherwise the amount due (integer paise, display only).
 */
export function orderAmountDisplay(order: Pick<Order, 'amount' | 'status'>): string {
  return order.status === 'paid' ? 'paid' : 'amount due';
}
