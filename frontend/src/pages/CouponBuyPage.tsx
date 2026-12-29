import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import CodeDisplay from '../components/CodeDisplay';
import { findDemoOffer, demoPricePaise } from '../data/demoOffers';
import { RAZORPAY_KEY_ID } from '../lib/api';
import { shortRef } from '../lib/payment';
import { formatRupees } from '../lib/money';

type BuyState = 'idle' | 'processing' | 'paid';

/**
 * Buy page for demo Explore offers (/coupons/:id/buy).
 *
 * Demo offers are presentation-only — they are NOT backend coupons, so this
 * page opens the Razorpay test-mode Standard Checkout in key-only mode (no
 * order_id) with the public key, matching the real-coupon flow's gateway
 * behavior. The code stays masked (CodeDisplay `authorized={false}`) until
 * the gateway's success handler fires; a cancel or failed payment returns the
 * page to idle with the code still hidden and a retry available.
 */
export default function CouponBuyPage() {
  const { id } = useParams<{ id: string }>();
  const offer = id ? findDemoOffer(Number(id)) : undefined;

  const [state, setState] = useState<BuyState>('idle');
  const [note, setNote] = useState<string | null>(null);
  const [paymentRef, setPaymentRef] = useState<string | null>(null);
  // Guards against a stale ondismiss/failed callback from a previous attempt.
  const rzpRef = useRef<RazorpayInstance | null>(null);

  if (!offer) {
    return (
      <div className="flex flex-col items-center gap-gutter-lg py-section text-center">
        <h1 className="font-headline text-headline-md lg:text-headline-lg">Offer not found</h1>
        <p className="font-body text-body-md text-on-surface-muted">
          This offer doesn't exist or has been taken down.
        </p>
        <Link to="/coupons" className="rounded-full bg-primary px-5 py-2.5 font-label text-label-md text-on-primary">
          Back to Explore Coupons
        </Link>
      </div>
    );
  }

  const price = demoPricePaise(offer);
  const paid = state === 'paid';

  const openGateway = () => {
    if (state !== 'idle') return;
    setNote(null);

    if (!RAZORPAY_KEY_ID) {
      setNote('Payments are not set up yet. Please try again later.');
      return;
    }
    if (typeof window.Razorpay === 'undefined') {
      setNote('Payment gateway could not be loaded. Check your connection and try again.');
      return;
    }

    setState('processing');
    const rzp = new window.Razorpay({
      key: RAZORPAY_KEY_ID,
      amount: price,
      currency: 'INR',
      name: 'Coupiefy',
      description: offer.title,
      modal: {
        ondismiss: () => {
          if (rzpRef.current !== rzp) return;
          rzpRef.current = null;
          setState('idle');
          setNote('Payment cancelled — your code stays hidden. You can try again.');
        },
      },
      handler: (resp) => {
        if (rzpRef.current !== rzp) return;
        rzpRef.current = null;
        setState('paid');
        setPaymentRef(resp.razorpay_payment_id || null);
      },
    });
    rzp.on('payment.failed', () => {
      if (rzpRef.current !== rzp) return;
      rzpRef.current = null;
      setState('idle');
      setNote('Payment failed — please try again.');
    });
    rzpRef.current = rzp;
    rzp.open();
  };

  return (
    <div className="flex flex-col gap-gutter-xl py-section">
      <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-12">
        {/* Left: what the deal is */}
        <div className="flex flex-col gap-gutter-lg lg:col-span-7">
          <div className="flex items-center gap-gutter-sm">
            <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
            <span className="font-label text-label-sm uppercase text-accent-text">{offer.brand}</span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">{offer.title}</h1>
          <p className="font-body text-body-md text-on-surface-muted">{offer.description}</p>

          <Card merchant={offer.brand} title={`${offer.discountLabel} — ${offer.category}`}>
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center gap-gutter-md">
                <span className="rounded-full bg-surface-secondary px-3 py-1 font-label text-label-sm">
                  {offer.type}
                </span>
                {offer.verified && (
                  <span className="rounded-full bg-verified-bg px-3 py-1 font-label text-label-sm text-verified-text">
                    Verified listing
                  </span>
                )}
              </div>
              <span className="font-label text-label-md text-on-surface-muted">{offer.expiry}</span>
            </div>
          </Card>

          <section className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md">What you'll get</h2>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-on-surface-muted">
              <li>• A {offer.discountLabel} offer on {offer.category}.</li>
              <li>• The code is revealed to you only after payment clears.</li>
              <li>• Honest status: we verify before listing, and say when we can't.</li>
            </ul>
          </section>
        </div>

        {/* Right: buy box */}
        <div className="lg:col-span-5">
          <Card
            merchant="Buy this code"
            title={formatRupees(price)}
            price={formatRupees(price)}
            verified={offer.verified}
            className="lg:sticky lg:top-gutter-xl"
          >
            <div className="flex flex-col gap-gutter-md">
              <p className="font-body text-body-sm text-on-surface-muted">
                Your coupon code stays hidden until your order is paid — then it's yours to copy.
              </p>

              {paid ? (
                <CodeDisplay authorized value={offer.code} />
              ) : (
                <CodeDisplay authorized={false} note="Your coupon code is revealed after payment." />
              )}

              <Button variant="primary" className="w-full" disabled={state !== 'idle'} onClick={openGateway}>
                {paid
                  ? 'Payment complete'
                  : state === 'processing'
                    ? 'Payment in progress…'
                    : `Buy for ${formatRupees(price)}`}
              </Button>

              {paid && (
                <p className="font-body text-body-sm text-verified-text" role="status">
                  Payment complete{paymentRef ? ` — reference ${shortRef(paymentRef)}` : ''}. Your code
                  is ready to copy.
                </p>
              )}
              {note && !paid && (
                <p className="font-body text-body-sm text-accent-text" role="alert">
                  {note}
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
