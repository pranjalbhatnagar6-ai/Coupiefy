import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Card from '../components/Card';
import { adminQueue, describeApiError, type AdminQueueItem } from '../lib/api';
import { formatRupees } from '../lib/money';

/**
 * Admin console entry: moderation queue landing wired to GET /api/admin/queue,
 * with the earnings ledger and audit log as placeholder sections. Each queue
 * row links to the /admin/coupons/:id/verify detail review.
 */

/** Honest-status labels only: "Verified" / "Under review" / "Rejected". */
function statusPill(status: string): { label: string; className: string } {
  const s = status.toLowerCase();
  if (s === 'listed' || s === 'verified' || s === 'approved') {
    return { label: 'Verified', className: 'bg-verified-bg text-verified-text' };
  }
  if (s === 'rejected') {
    return { label: 'Rejected', className: 'bg-surface-secondary text-on-surface-muted' };
  }
  return { label: 'Under review', className: 'bg-accent-tint text-accent-text' };
}

export default function AdminPage() {
  const [queue, setQueue] = useState<AdminQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminQueue()
      .then((items) => {
        if (!cancelled) setQueue(items);
      })
      .catch((err) => {
        if (!cancelled) setError(describeApiError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const placeholders = [
    {
      title: 'Earnings ledger',
      body: 'Append-only view of the 5% commission on every paid order. Entries are never edited.',
    },
    {
      title: 'Audit log',
      body: 'Every verification decision, takedown, and refund is recorded here for traceability.',
    },
  ];

  return (
    <div className="flex flex-col gap-gutter-xl py-section">
      {/* Dark anchor band */}
      <section className="flex flex-col gap-gutter-xs rounded-xl border border-border-dark bg-surface-dark p-gutter-lg text-on-surface-dark sm:p-gutter-xl">
        <div className="flex items-center gap-gutter-sm">
          <span className="rounded-full bg-accent-text px-2.5 py-0.5 font-label text-label-sm text-on-primary">
            Admin
          </span>
          <span className="font-label text-label-sm text-on-surface-dark-muted">
            Coupiefy console
          </span>
        </div>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">
          Admin Console
        </h1>
        <p className="font-body text-body-md text-on-surface-dark-muted">
          Moderation queue, earnings ledger and audit log for Coupiefy.
        </p>
      </section>

      {/* Moderation queue */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-title text-title-lg text-on-surface">Moderation queue</h2>
          <span
            className="rounded-full bg-accent-tint px-2.5 py-0.5 font-label text-label-sm text-accent-text tabular-nums"
            role="status"
          >
            {loading ? 'Loading…' : `${queue.length} awaiting review`}
          </span>
        </div>
        <div className="overflow-hidden rounded-md border border-border bg-surface shadow-card">
          {loading ? (
            <p className="px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-muted">
              Loading the moderation queue…
            </p>
          ) : error ? (
            <p
              role="alert"
              className="px-gutter-lg py-gutter-md font-body text-body-sm text-accent-text"
            >
              {error}
            </p>
          ) : queue.length === 0 ? (
            <p className="px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-muted">
              No coupons are awaiting review right now.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {queue.map((item) => {
                const pill = statusPill(item.status);
                return (
                  <li
                    key={String(item.id)}
                    className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-3.5 transition-colors duration-state-change ease-state-change hover:bg-surface-secondary"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-label text-label-md text-on-surface">{item.title}</p>
                      <p className="font-code text-body-sm text-on-surface-muted tabular-nums">
                        #{String(item.id)} · Expires{' '}
                        {new Date(item.expiryAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-gutter-md">
                      <span className="font-title text-title-md text-accent tabular-nums">
                        {formatRupees(item.sellPrice)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${pill.className}`}
                      >
                        {pill.label}
                      </span>
                      <Link
                        to={`/admin/coupons/${item.id}/verify`}
                        className="rounded-full bg-primary px-3.5 py-1.5 font-label text-label-sm text-on-primary transition duration-state-change ease-state-change hover:opacity-90"
                      >
                        Review
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Placeholder tooling */}
      <div className="grid grid-cols-1 gap-gutter-lg md:grid-cols-2">
        {placeholders.map((section) => (
          <Card key={section.title} title={section.title}>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-body text-body-sm text-on-surface-muted">{section.body}</p>
              <p className="font-label text-label-sm text-on-surface-muted">
                Placeholder — arrives with backend tooling
              </p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
