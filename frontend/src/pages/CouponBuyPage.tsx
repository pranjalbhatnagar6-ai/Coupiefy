import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import CodeDisplay from '../components/CodeDisplay';
import { findDemoOffer, demoPricePaise } from '../data/demoOffers';
import { formatRupees } from '../lib/money';

type BuyState = 'idle' | 'processing' | 'paid';

/**
 * Buy page for demo Explore offers (/coupons/:id/buy).
 *
 * These offers are presentation-only and are NOT wired to the payment API, so
 * the "purchase" is simulated: click Buy → a short processing beat → paid.
 * The code stays masked (CodeDisplay `authorized={false}`) until the simulated
 * purchase completes, then it is revealed and can be copied.
 */
export default function CouponBuyPage() {
  const { id } = useParams<{ id: string }>();
  const offer = id ? findDemoOffer(Number(id)) : undefined;

  const [state, setState] = useState<BuyState>('idle');
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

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

  const handleBuy = () => {
    if (state !== 'idle') return;
    setState('processing');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('paid'), 1200);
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

              <Button variant="primary" className="w-full" disabled={state !== 'idle'} onClick={handleBuy}>
                {state === 'processing' ? 'Processing payment…' : `Buy for ${formatRupees(price)}`}
              </Button>

              {paid && (
                <p className="font-body text-body-sm text-verified-text" role="status">
                  Payment complete — your code is ready to copy.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
