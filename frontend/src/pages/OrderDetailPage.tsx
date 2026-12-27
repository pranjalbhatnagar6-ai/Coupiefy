import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import CodeDisplay from '../components/CodeDisplay';
import CountdownTimer from '../components/CountdownTimer';
import { orderById, orderCode, describeApiError, publicCoupon } from '../lib/api';
import type { Order, OrderCodeResponse, CouponPublic } from '../lib/api';
import { formatRupees } from '../lib/money';
import { useSession } from '../lib/session';
import { discountLabel } from '../lib/discount';
import {
  orderAmountDisplay,
  orderDateTime,
  orderStatusLabel,
  orderStatusPillClass,
  shortRef,
} from '../lib/payment';

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const sessionUserId = user?.id ?? null;
  const [order, setOrder] = useState<Order | null>(null);
  const [coupon, setCoupon] = useState<CouponPublic | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const o = await orderById(id);
        if (cancelled) return;
        setOrder(o);
        if (o.couponId != null) {
          try {
            const c = await publicCoupon(o.couponId);
            if (!cancelled) setCoupon(c);
          } catch {
            // coupon may be gone; ignore
          }
        }
      } catch (err) {
        if (!cancelled) setError(describeApiError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return <p className="font-body text-body-sm text-on-surface-muted py-section">Loading…</p>;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-gutter-lg py-section text-center">
        <h1 className="font-headline text-headline-md lg:text-headline-lg">Order not found</h1>
        <p className="max-w-md font-body text-body-md text-on-surface-muted">{error}</p>
        <Link to="/my-orders" className="rounded-full bg-primary px-5 py-2.5 font-label text-label-md text-on-primary">
          Back to my orders
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex flex-col items-center gap-gutter-lg py-section text-center">
        <h1 className="font-headline text-headline-md lg:text-headline-lg">Order not found</h1>
        <p className="max-w-md font-body text-body-md text-on-surface-muted">
          That order doesn't exist in your account, or the link is broken.
        </p>
        <Link to="/my-orders" className="rounded-full bg-primary px-5 py-2.5 font-label text-label-md text-on-primary">
          Back to my orders
        </Link>
      </div>
    );
  }

  const ownsOrder = sessionUserId != null && order.buyerId === sessionUserId;
  const canReveal = ownsOrder && order.status === 'paid';

  const handleReveal = async () => {
    if (!canReveal) return;
    setRevealing(true);
    setError(null);
    try {
      const res: OrderCodeResponse = await orderCode(order.id);
      setCode(res.code);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setRevealing(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-gutter-xl py-section">
      <div>
        <div className="flex items-center gap-gutter-sm">
          <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
          <span className="font-label text-label-sm uppercase text-accent-text">
            Order {String(order.id).toUpperCase()}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${orderStatusPillClass(order.status)}`}>
            {orderStatusLabel(order.status)}
          </span>
        </div>
        <h1 className="mt-1 font-headline text-headline-lg-mobile lg:text-headline-lg">
          {canReveal ? 'Your coupon code' : 'Order details'}
        </h1>
        <p className="mt-1 font-body text-body-md text-on-surface-muted">
          {orderDateTime(order.createdAt) ? `Placed ${orderDateTime(order.createdAt)}` : ''}
        </p>
      </div>

      {coupon && (
        <Card
          merchant={coupon.merchant?.name ?? undefined}
          title={coupon.title}
          discount={discountLabel(coupon)}
          subtitle={coupon.applicableTo ?? undefined}
          verified={coupon.verificationStatus != null}
          className="rounded-md border border-border bg-surface p-gutter-lg shadow-card"
        >
          {coupon.expiryAt && (
            <CountdownTimer
              expiresAt={new Date(coupon.expiryAt).getTime()}
              className="font-label text-label-md"
            />
          )}
        </Card>
      )}

      <Card title="Payment" className="rounded-md border border-border bg-surface p-gutter-lg shadow-card">
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-md">
            <span className="font-body text-body-md text-on-surface-muted">
              {orderAmountDisplay(order)}
            </span>
            <span className="font-title text-title-lg text-accent tabular-nums">
              {formatRupees(order.amount)}
            </span>
          </div>
          <dl className="grid gap-gutter-sm sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <dt className="font-label text-label-sm text-on-surface-muted">Razorpay order</dt>
              <dd className="font-code text-code-md text-on-surface break-all">{shortRef(order.razorpayOrderId)}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-label text-label-sm text-on-surface-muted">Razorpay payment</dt>
              <dd className="font-code text-code-md text-on-surface break-all">
                {order.razorpayPaymentId ? shortRef(order.razorpayPaymentId) : '—'}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-label text-label-sm text-on-surface-muted">Placed</dt>
              <dd className="font-body text-body-sm text-on-surface">{orderDateTime(order.createdAt) || '—'}</dd>
            </div>
            {order.status === 'paid' && (
              <div className="flex flex-col gap-1">
                <dt className="font-label text-label-sm text-on-surface-muted">Paid</dt>
                <dd className="font-body text-body-sm text-on-surface">
                  {orderDateTime(order.updatedAt) || '—'}
                </dd>
              </div>
            )}
          </dl>
          <p className="font-body text-body-sm text-on-surface-muted">
            Payments are processed by Razorpay. Coupiefy never sees your card number — only the
            order and payment references above.
          </p>
        </div>
      </Card>

      {canReveal ? (
        <Card title="Coupon code" className="justify-center">
          <div className="flex flex-col gap-gutter-md">
            {code ? (
              <CodeDisplay value={code} authorized note="Only visible on your paid order." />
            ) : (
              <Button variant="secondary" onClick={handleReveal} disabled={revealing}>
                {revealing ? 'Revealing…' : 'Reveal code'}
              </Button>
            )}
            <p className="font-body text-body-sm text-on-surface-muted">
              Copy the code before it expires, then apply it at checkout with{' '}
              {coupon ? coupon.merchant?.name ?? 'the merchant' : 'the merchant'}.
            </p>
          </div>
        </Card>
      ) : (
        <Card title={ownsOrder ? 'Code locked' : 'Not your order'} className="justify-center">
          <div className="flex flex-col gap-gutter-md">
            <CodeDisplay authorized={false} />
            {!ownsOrder ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                This order belongs to a different account. Access is restricted to the order's
                buyer (403).
              </p>
            ) : order.status === 'paid' ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                Paid orders reveal their code automatically above.
              </p>
            ) : order.status === 'pending_payment' ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                Your payment is still processing. The code will unlock here the moment it clears.
              </p>
            ) : order.status === 'payment_failed' ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                Your payment didn't go through, so there's no code to reveal yet.
              </p>
            ) : order.status === 'refunded' ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                This order was refunded, so its code can no longer be retrieved.
              </p>
            ) : null}
          </div>
        </Card>
      )}

      {canReveal && code && (
        <div className="flex items-center justify-between">
          <Link to="/my-orders" className="font-label text-label-md text-on-surface-muted hover:underline">
            All my orders
          </Link>
          <Button variant="dark">Use code</Button>
        </div>
      )}
    </div>
  );
}