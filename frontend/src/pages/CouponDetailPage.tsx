import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import CodeDisplay from '../components/CodeDisplay';
import CountdownTimer from '../components/CountdownTimer';
import { publicCoupon, checkout, verifyPayment, describeApiError } from '../lib/api';
import type { CouponPublic } from '../lib/api';
import { formatRupees } from '../lib/money';
import { useEffect } from 'react';

export default function CouponDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [coupon, setCoupon] = useState<CouponPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const c = await publicCoupon(id);
        if (!cancelled) setCoupon(c);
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

  if (error || !coupon) {
    return (
      <div className="flex flex-col items-center gap-gutter-lg py-section text-center">
        <h1 className="font-headline text-headline-md lg:text-headline-lg">
          Coupon not found
        </h1>
        <p className="font-body text-body-md text-on-surface-muted">
          This coupon doesn't exist or has been taken down.
        </p>
        <Link to="/" className="rounded-full bg-primary px-5 py-2.5 font-label text-label-md text-on-primary">
          Back to deals
        </Link>
      </div>
    );
  }

  const handleBuy = async () => {
    setPaying(true);
    setCheckoutError(null);
    try {
      const res = await checkout(coupon.id);
      if (typeof window.Razorpay === 'undefined') {
        setPaying(false);
        setCheckoutError('The payment window could not load. Check your connection and try again.');
        return;
      }
      // Standard Checkout modal: the backend already created a Razorpay test
      // order; only the public KEY_ID reaches the browser (never the secret).
      const rzp = new window.Razorpay({
        key: res.keyId,
        amount: res.amount,
        currency: 'INR',
        name: 'Coupiefy',
        description: coupon.title,
        order_id: res.razorpayOrderId,
        modal: {
          ondismiss: () => {
            setPaying(false);
            setCheckoutError('Payment cancelled — you can complete it later from My Orders.');
          },
        },
        handler: async (response) => {
          try {
            const v = await verifyPayment({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            });
            setPaying(false);
            window.location.href = `/orders/${v.orderId}`;
          } catch (err) {
            // Payment captured but server-side verification failed — the order
            // is NOT paid; keep the buyer on this page with the reason.
            setPaying(false);
            setCheckoutError(describeApiError(err));
          }
        },
      });
      rzp.on('payment.failed', (failed) => {
        setPaying(false);
        setCheckoutError(failed?.error?.description ?? 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      setPaying(false);
      setCheckoutError(describeApiError(err));
    }
  };

  const active = coupon.status === 'listed' || coupon.status === 'verified';

  return (
    <div className="flex flex-col gap-gutter-xl py-section">
      <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-12">
        {/* Left: what the deal is */}
        <div className="flex flex-col gap-gutter-lg lg:col-span-7">
          <div className="flex items-center gap-gutter-sm">
            <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
            <span className="font-label text-label-sm uppercase text-accent-text">
              {coupon.merchant?.name ?? 'Coupon'}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">
            {coupon.title}
          </h1>
          <p className="font-body text-body-md text-on-surface-muted">{coupon.description}</p>

          <Card merchant={coupon.merchant?.name ?? ''} title={`${coupon.discountValue}${coupon.discountType === 'percent' ? '% OFF' : ''} — ${coupon.applicableTo ?? ''}`}>
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center gap-gutter-md">
                <span className="rounded-full bg-surface-secondary px-3 py-1 font-label text-label-sm">
                  Min purchase: applies to {coupon.applicableTo ?? 'all'}
                </span>
                {coupon.verificationStatus != null ? (
                  <span className="rounded-full bg-verified-bg px-3 py-1 font-label text-label-sm text-verified-text">
                    Verified listing
                  </span>
                ) : (
                  <span className="rounded-full bg-surface-secondary px-3 py-1 font-label text-label-sm text-on-surface-muted">
                    Pending verification
                  </span>
                )}
              </div>
              {coupon.expiryAt && (
                <CountdownTimer
                  expiresAt={new Date(coupon.expiryAt).getTime()}
                  className="font-label text-label-md"
                />
              )}
            </div>
          </Card>

          <section className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md">What you'll get</h2>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-on-surface-muted">
              <li>• A {coupon.discountValue}{coupon.discountType === 'percent' ? '% off' : ''} coupon usable on {coupon.applicableTo ?? 'all'}.</li>
              <li>• The code is revealed to you only after payment clears.</li>
              <li>• Honest status: we verify before listing, and say when we can't.</li>
            </ul>
          </section>
        </div>

        {/* Right: buy box */}
        <div className="lg:col-span-5">
          <Card
            merchant="Buy this code"
            title={formatRupees(coupon.sellPrice)}
            price={formatRupees(coupon.sellPrice)}
            verified={coupon.verificationStatus != null}
            className="lg:sticky lg:top-gutter-xl"
          >
            <div className="flex flex-col gap-gutter-md">
              <p className="font-body text-body-sm text-on-surface-muted">
                Your coupon code stays hidden until your order is paid — then it's yours to copy.
              </p>

              {/* Pre-purchase surface: masked placeholder only (gate G5) */}
              <CodeDisplay authorized={false} note="Your coupon code is revealed after payment." />

              <Button
                variant="primary"
                className="w-full"
                disabled={paying || !active}
                onClick={handleBuy}
              >
                {paying ? 'Opening payment…' : `Buy for ${formatRupees(coupon.sellPrice)}`}
              </Button>
              {checkoutError && (
                <p className="font-body text-body-sm text-red-600" role="alert">
                  {checkoutError}
                </p>
              )}
              {!active && (
                <p className="font-body text-body-sm text-on-surface-muted">
                  This listing is currently unavailable.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}