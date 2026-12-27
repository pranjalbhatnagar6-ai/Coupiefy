import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button';
import CodeDisplay from '../components/CodeDisplay';
import { buyerOrders, orderCode, describeApiError } from '../lib/api';
import type { Order } from '../lib/api';
import { formatRupees } from '../lib/money';
import { useSession } from '../lib/session';
import { orderDateTime, orderStatusLabel, orderStatusPillClass, shortRef } from '../lib/payment';

export default function MyOrdersPage() {
  const { user } = useSession();
  const sessionUserId = user?.id ?? null;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!sessionUserId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const data = await buyerOrders();
        if (!cancelled) setOrders(data);
      } catch (err) {
        if (!cancelled) setError(describeApiError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionUserId]);

  const canReveal = (order: Order) =>
    sessionUserId != null && order.buyerId === sessionUserId && order.status === 'paid';

  const reveal = async (orderId: string | number) => {
    try {
      const res = await orderCode(orderId);
      setRevealed((prev) => ({ ...prev, [String(orderId)]: res.code }));
    } catch (err) {
      setError(describeApiError(err));
    }
  };

  if (loading) {
    return <p className="font-body text-body-sm text-on-surface-muted py-section">Loading…</p>;
  }

  return (
    <div className="flex flex-col gap-gutter-xl py-section">
      <div>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">My orders</h1>
        <p className="mt-gutter-xs font-body text-body-md text-on-surface-muted">
          Codes are revealed after payment, for orders in your own account.
        </p>
      </div>

      {error && (
        <p className="font-body text-body-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      {orders.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface-secondary p-section text-center">
          <p className="font-title text-title-md">No orders yet</p>
          <p className="mt-gutter-xs font-body text-body-sm text-on-surface-muted">
            Deals you buy will show up here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {orders.map((order) => {
            const revealedCode = revealed[String(order.id)];
            const revealable = canReveal(order);

            return (
              <article key={order.id} className="flex h-full flex-col justify-between gap-gutter-md rounded-lg border border-border bg-surface p-gutter-lg shadow-card sm:flex-row sm:items-center">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <Link
                      to={`/orders/${order.id}`}
                      className="font-title text-title-md text-on-surface hover:underline"
                    >
                      {String(order.id).toUpperCase()}
                    </Link>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${orderStatusPillClass(order.status)}`}
                    >
                      {orderStatusLabel(order.status)}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Coupon {order.couponId} · {formatRupees(order.amount)}
                    {order.razorpayOrderId ? ` · ${shortRef(order.razorpayOrderId)}` : ''}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Placed {orderDateTime(order.createdAt) || '—'}
                  </p>
                </div>

                <div className="flex flex-col gap-gutter-sm sm:items-end">
                  {order.status === 'paid' && revealable ? (
                    revealedCode ? (
                      <CodeDisplay value={revealedCode} authorized note="Copy it before it expires." />
                    ) : (
                      <div className="flex items-center gap-gutter-sm">
                        <CodeDisplay authorized={false} note="Code hidden until you reveal it." />
                        <Button variant="secondary" onClick={() => reveal(order.id)}>
                          Reveal code
                        </Button>
                      </div>
                    )
                  ) : order.status === 'pending_payment' ? (
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Awaiting payment — the code unlocks when it clears.
                    </p>
                  ) : order.status === 'refunded' ? (
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Refunded — this code is no longer redeemable.
                    </p>
                  ) : order.status === 'payment_failed' ? (
                    <p className="font-body text-body-sm text-accent-text">
                      Payment failed — you can retry from the order page.
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}