import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountSidebar from '../components/AccountSidebar';
import {
  sellerEarningsSummary,
  describeApiError,
} from '../lib/api';
import { activityTimestamp, formatSignedRupees, formatRupees } from '../lib/format';

/**
 * My Earnings — seller account page wired to the real backend:
 * GET /api/seller/earnings/summary. Shows the lifetime totals and the
 * append-only ledger (sale credit / commission / refund rows).
 * Money arrives as integer paise.
 */

type EarningsType = 'sale_credit' | 'commission_debit' | 'refund';

const TYPE_LABEL: Record<EarningsType, string> = {
  sale_credit: 'Sale Credit',
  commission_debit: 'Commission',
  refund: 'Refund',
};

const TYPE_PILL: Record<EarningsType, string> = {
  sale_credit: 'bg-verified-bg text-verified-text',
  commission_debit: 'bg-surface-secondary border border-border text-on-surface-muted',
  refund: 'bg-accent-tint text-accent-text',
};

function typeOf(t: string): EarningsType {
  if (t === 'commission_debit') return 'commission_debit';
  if (t === 'refund' || t === 'refund_reversal') return 'refund';
  return 'sale_credit';
}

const LEDGER_ICON = (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8" />
    <path d="M12 7.5v9" />
    <path d="M9.5 9.8c.5-1 1.4-1.3 2.5-1.3 1.4 0 2.3.6 2.3 1.6 0 2.3-4.6 1.3-4.6 3.6 0 1 .9 1.6 2.3 1.6 1.1 0 2-.4 2.5-1.4" />
  </svg>
);

export default function MyEarningsPage() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof sellerEarningsSummary>> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = (retry = false) => {
    setSummary(null);
    setLoadError(retry ? null : loadError);
    sellerEarningsSummary()
      .then((sum) => {
        setSummary(sum);
        setLoadError(null);
      })
      .catch((err: unknown) => setLoadError(describeApiError(err)));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cards: [string, string][] = [
    ['Total Earned', summary ? formatRupees(summary.totalEarned) : '—'],
    ['Pending Payout', summary ? formatRupees(summary.pendingEarnings) : '—'],
    ['Coupons Sold', summary ? String(summary.completedSales) : '—'],
  ];

  const rows = summary?.transactionHistory ?? [];

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-xl py-gutter-xl pb-section lg:grid-cols-12">
      <div className="lg:col-span-3">
        <AccountSidebar active="earnings" />
      </div>

      <div className="flex flex-col gap-gutter-lg lg:col-span-9">
        {/* Heading */}
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">My Earnings</h1>
          <p className="mt-1 font-body text-body-md text-on-surface-muted">
            Track what you earn from selling coupons on Coupiefy, after the platform fee.
          </p>
        </div>

        {loadError && (
          <div className="flex flex-col gap-gutter-sm rounded-md border border-border bg-surface-secondary p-gutter-lg">
            <p className="font-body text-body-sm text-on-surface-muted">
              Could not load earnings: {loadError}
            </p>
            <button
              type="button"
              onClick={() => load(true)}
              className="w-fit rounded-full bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              Try again
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          {cards.map(([label, value]) => (
            <div
              key={label}
              className="rounded-md border border-border bg-surface p-gutter-lg shadow-sm"
            >
              <p className="font-body text-body-sm text-on-surface-muted">{label}</p>
              <p className="mt-1 font-display text-headline-md tabular-nums text-on-surface">
                {value}
              </p>
            </div>
          ))}
        </div>

        {/* Ledger */}
        {loadError ? null : summary === null ? (
          <p className="py-section font-body text-body-md text-on-surface-muted">Loading your earnings...</p>
        ) : rows.length === 0 ? (
          /* Empty Earnings State */
          <div className="flex flex-col items-center gap-gutter-md rounded-xl border border-border bg-surface-secondary p-section text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface text-on-surface-muted">
              {LEDGER_ICON}
            </div>
            <h2 className="font-headline text-headline-sm">No earnings yet</h2>
            <p className="max-w-md font-body text-body-md text-on-surface-muted">
              When a buyer purchases one of your coupons, your payout (after the platform fee) is
              added to your earnings ledger here.
            </p>
            <Link
              to="/upload-coupon"
              className="rounded-full bg-primary px-6 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              List a Coupon
            </Link>
          </div>
        ) : (
          /* Structured Earnings Table */
          <div className="overflow-hidden rounded-md border border-border bg-surface shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-border bg-surface-secondary font-label text-label-sm uppercase text-on-surface-muted">
                  <tr>
                    <th className="px-gutter-lg py-3 font-label text-label-sm">Description</th>
                    <th className="px-gutter-md py-3 font-label text-label-sm">Type</th>
                    <th className="px-gutter-md py-3 font-label text-label-sm">Timestamp</th>
                    <th className="px-gutter-lg py-3 text-right font-label text-label-sm">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-body text-body-sm">
                  {rows.map((row) => {
                    const t = typeOf(row.type);
                    return (
                      <tr key={row.id}>
                        <td className="px-gutter-lg py-4 text-on-surface">
                          {row.description || TYPE_LABEL[t]}
                        </td>
                        <td className="px-gutter-md py-4">
                          <span className={`rounded-full px-3 py-1 font-label text-label-sm ${TYPE_PILL[t]}`}>
                            {TYPE_LABEL[t]}
                          </span>
                        </td>
                        <td className="px-gutter-md py-4 tabular-nums text-on-surface-muted">
                          {row.createdAt ? activityTimestamp(row.createdAt) : '—'}
                        </td>
                        <td className="px-gutter-lg py-4 text-right tabular-nums text-on-surface">
                          {formatSignedRupees(row.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
