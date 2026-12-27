import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/Button';
import Card from '../components/Card';
import { adminQueue, verifyCoupon, rejectCoupon, describeApiError } from '../lib/api';
import type { AdminQueueItem } from '../lib/api';
import { formatRupees } from '../lib/money';

/** Honest review labels only: "Verified" / "Under review" / "Rejected". */
function reviewPill(status: string): { label: string; className: string } {
  const s = status.toLowerCase();
  if (s === 'listed' || s === 'verified' || s === 'approved') {
    return { label: 'Verified', className: 'bg-verified-bg text-verified-text' };
  }
  if (s === 'rejected') {
    return { label: 'Rejected', className: 'bg-surface-secondary text-on-surface-muted' };
  }
  return { label: 'Under review', className: 'bg-accent-tint text-accent-text' };
}

export default function AdminVerifyPage() {
  const { id } = useParams<{ id: string }>();
  const [item, setItem] = useState<AdminQueueItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const queue = await adminQueue();
        const found = queue.find((q) => String(q.id) === String(id));
        if (!cancelled) setItem(found ?? null);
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

  const handleApprove = async () => {
    if (!item) return;
    setActing(true);
    setError(null);
    try {
      await verifyCoupon(item.id, 'approved via admin UI');
      setItem({ ...item, status: 'listed' });
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    if (!item) return;
    setActing(true);
    setError(null);
    try {
      await rejectCoupon(item.id, 'rejected via admin UI');
      setItem({ ...item, status: 'rejected' });
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setActing(false);
    }
  };

  const checklist = [
    'Coupon code exists and is not already listed by another active seller',
    'Face value and minimum purchase match the merchant offer',
    'Expiry date is in the future and matches the source',
    'Evidence (if provided) is consistent with the claim',
  ];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-gutter-xl py-section">
      <div>
        <div className="flex items-center gap-gutter-sm">
          <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
          <span className="font-label text-label-sm uppercase text-accent-text">
            Verify coupon
          </span>
        </div>
        <h1 className="mt-gutter-sm font-headline text-headline-lg-mobile lg:text-headline-lg">
          {item ? `${item.title}` : 'Verification review'}
        </h1>
      </div>

      {loading && (
        <p className="font-body text-body-sm text-on-surface-muted" role="status">
          Loading…
        </p>
      )}
      {error && (
        <p
          className="rounded-DEFAULT border border-accent/30 bg-accent-tint px-gutter-md py-2 font-body text-body-sm text-accent-text"
          role="alert"
        >
          {error}
        </p>
      )}

      {item && (
        <Card title={item.title} price={formatRupees(item.sellPrice)}>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="rounded-full bg-accent-tint px-2.5 py-0.5 font-label text-label-sm text-accent-text">
              {reviewPill(item.status).label}
            </span>
            <p className="font-body text-body-sm text-on-surface-muted">
              Status: {item.status} · Expires {new Date(item.expiryAt).toLocaleString('en-IN')}
            </p>
          </div>
        </Card>
      )}

      <Card title="Review checklist">
        <ul className="flex flex-col gap-gutter-sm">
          {checklist.map((c) => (
            <li
              key={c}
              className="flex items-start gap-gutter-sm font-body text-body-sm text-on-surface"
            >
              <span
                className="mt-0.5 h-4 w-4 shrink-0 rounded-DEFAULT border border-border bg-surface-secondary"
                aria-hidden="true"
              />
              {c}
            </li>
          ))}
        </ul>
        <div className="mt-gutter-lg flex flex-col items-stretch gap-gutter-sm sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={handleReject} disabled={acting || !item}>
            Reject
          </Button>
          <Button variant="dark" onClick={handleApprove} disabled={acting || !item}>
            {acting ? 'Working…' : 'Approve'}
          </Button>
        </div>
      </Card>

      <div className="flex items-center justify-end">
        <Link
          to="/admin"
          className="font-label text-label-md text-on-surface-muted underline-offset-2 hover:text-on-surface hover:underline"
        >
          Back to admin
        </Link>
      </div>
    </div>
  );
}