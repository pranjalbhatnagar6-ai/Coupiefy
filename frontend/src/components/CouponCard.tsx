import { Link } from 'react-router-dom';
import Card from './Card';
import CountdownTimer from './CountdownTimer';
import type { CouponPublic } from '../lib/api';
import { formatRupees } from '../lib/money';
import { discountLabel } from '../lib/discount';
import { merchantName } from '../lib/merchants';

interface CouponCardProps {
  coupon: CouponPublic;
}

/**
 * Public, pre-purchase coupon card. Shows merchant, discount, applicability
 * and expiry only. It intentionally renders NO coupon code — the "View Deal"
 * action links to the detail page, where the code stays hidden until the
 * buyer has paid (PRD §4.5, gate G5).
 */
export default function CouponCard({ coupon }: CouponCardProps) {
  // The public projection carries the merchant name as null, so fall back to
  // the known seed catalogue by id (presentation only).
  const merchant = coupon.merchant?.name ?? merchantName(coupon.merchant?.id) ?? undefined;

  return (
    <Card
      merchant={merchant}
      title={coupon.title}
      discount={discountLabel(coupon)}
      subtitle={coupon.applicableTo ?? undefined}
      verified={coupon.verificationStatus != null}
      price={formatRupees(coupon.sellPrice)}
    >
      <div className="flex flex-col gap-gutter-sm">
        <CountdownTimer
          expiresAt={new Date(coupon.expiryAt).getTime()}
          className="font-label text-label-sm"
        />
        <Link
          to={`/coupons/${coupon.id}`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
        >
          View Deal
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
    </Card>
  );
}
