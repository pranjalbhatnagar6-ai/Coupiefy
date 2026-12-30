import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountSidebar from '../components/AccountSidebar';
import {
  dashboardSummary,
  describeApiError,
  listActivity,
  type ActivityEvent,
  type DashboardSummary,
} from '../lib/api';
import { activityTimestamp } from '../lib/format';
import { getInitials } from '../lib/initials';

/**
 * My Activity — recreation of the stitch reference
 * (PHASE 3 - User Account Experience / my_activity_coupon_history), wired to
 * the real backend: GET /api/buyer/activity (table + filters) and
 * GET /api/buyer/dashboard/summary (the three summary counters).
 * Kind / date-range / search filters run client-side over the fetched rows.
 */

const ACTIVITY_KINDS = ['viewed', 'copied', 'redeemed', 'saved', 'purchased'] as const;
type ActivityKind = (typeof ACTIVITY_KINDS)[number];
type FilterTab = 'all' | ActivityKind;
type DateRange = '30' | '7' | 'all';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All Activity' },
  { key: 'viewed', label: 'Viewed' },
  { key: 'copied', label: 'Copied' },
  { key: 'redeemed', label: 'Redeemed' },
  { key: 'saved', label: 'Saved' },
  { key: 'purchased', label: 'Purchased' },
];

const ACTIVITY_KIND_LABEL: Record<ActivityKind, string> = {
  viewed: 'Viewed',
  copied: 'Copied',
  redeemed: 'Redeemed',
  saved: 'Saved',
  purchased: 'Purchased',
};

const STATUS_PILL_CLASS: Record<ActivityKind, string> = {
  copied: 'bg-surface-secondary border border-border text-on-surface',
  redeemed: 'bg-verified-bg text-verified-text',
  purchased: 'bg-verified-bg text-verified-text',
  viewed: 'bg-accent-tint text-accent-text',
  saved: 'bg-accent-tint text-accent-text',
};

/** The public coupon shape masks the code, so the only source is metadata. */
function rowCode(event: ActivityEvent): { text: string; isCode: boolean } {
  const meta = event.metadata?.code;
  if (typeof meta === 'string' && meta.trim()) return { text: meta, isCode: true };
  const type = event.coupon?.discountType;
  if (type === 'percent') return { text: 'Percent Off', isCode: false };
  if (type === 'fixed') return { text: 'Fixed Amount', isCode: false };
  return { text: 'Automatic Deal', isCode: false };
}

const HISTORY_ICON = (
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
    <path d="M12 8v4l2.5 2.5" />
  </svg>
);

export default function MyActivityPage() {
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<DateRange>('30');
  const [showEmpty, setShowEmpty] = useState(false);

  const load = (retry = false) => {
    setEvents(null);
    setSummary(null);
    setLoadError(retry ? null : loadError);
    Promise.all([listActivity({ limit: 100 }), dashboardSummary()])
      .then(([evts, sum]) => {
        setEvents(evts);
        setSummary(sum);
        setLoadError(null);
      })
      .catch((err: unknown) => setLoadError(describeApiError(err)));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    if (!events) return [];
    const now = Date.now();
    const cutoffMs = range === 'all' ? 0 : now - (range === '30' ? 30 : 7) * 24 * 60 * 60 * 1000;
    const q = query.trim().toLowerCase();

    return events.filter((event) => {
      if (tab !== 'all' && event.kind !== tab) return false;
      if (cutoffMs > 0 && new Date(event.createdAt).getTime() < cutoffMs) return false;
      if (q) {
        const brand = event.merchant?.name ?? event.coupon?.merchant?.name ?? '';
        const code = rowCode(event).text;
        const haystack = `${brand} ${event.coupon?.title ?? ''} ${code}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [events, tab, query, range]);

  const isShowingEmpty = showEmpty || filtered.length === 0;

  const summaryCards: [string, number | '–'][] = [
    ['Coupons Viewed', summary ? summary.activityByKind.viewed : '–'],
    ['Codes Copied', summary ? summary.activityByKind.copied : '–'],
    ['Deals Redeemed', summary ? summary.activityByKind.redeemed : '–'],
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-xl py-gutter-xl pb-section lg:grid-cols-12">
      <div className="lg:col-span-3">
        <AccountSidebar active="activity" />
      </div>

      <div className="flex flex-col gap-gutter-lg lg:col-span-9">
        {/* Heading + empty-state preview toggle */}
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">My Activity</h1>
            <p className="mt-1 font-body text-body-md text-on-surface-muted">
              Track coupons you have viewed, copied, and redeemed across stores.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowEmpty((s) => !s)}
            className="self-start font-label text-label-sm text-on-surface-muted underline transition-colors duration-state-change hover:text-on-surface sm:self-auto"
          >
            {showEmpty ? 'Show Activity' : 'Preview Empty State'}
          </button>
        </div>

        {loadError && (
          <div className="flex flex-col gap-gutter-sm rounded-md border border-border bg-surface-secondary p-gutter-lg">
            <p className="font-body text-body-sm text-on-surface-muted">
              Could not load activity: {loadError}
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
          {summaryCards.map(([label, value]) => (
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

        {/* Tabs & Search / Date Filter */}
        <div className="flex flex-col gap-gutter-md border-b border-border pb-gutter-sm lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Activity filters" className="flex flex-wrap items-center gap-gutter-xs">
            {FILTER_TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={
                  tab === item.key
                    ? 'rounded-full bg-primary px-4 py-1.5 font-label text-label-sm text-on-primary'
                    : 'rounded-full border border-border bg-surface-secondary px-4 py-1.5 font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-surface'
                }
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <input
              type="search"
              aria-label="Search activity"
              placeholder="Search brand or coupon..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-full border border-border bg-surface px-4 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-0 sm:w-56"
            />
            <select
              aria-label="Date range"
              value={range}
              onChange={(e) => setRange(e.target.value as DateRange)}
              className="rounded-full border border-border bg-surface px-4 py-1.5 pr-8 font-label text-label-sm text-on-surface focus:border-primary focus:outline-none focus:ring-0"
            >
              <option value="30">Last 30 days</option>
              <option value="7">Last 7 days</option>
              <option value="all">All time</option>
            </select>
          </div>
        </div>

        {loadError ? (
          null
        ) : isShowingEmpty ? (
          /* Empty Activity State */
          <div className="flex flex-col items-center gap-gutter-md rounded-xl border border-border bg-surface-secondary p-section text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface text-on-surface-muted">
              {HISTORY_ICON}
            </div>
            <h2 className="font-headline text-headline-sm">No coupon activity yet</h2>
            <p className="max-w-md font-body text-body-md text-on-surface-muted">
              Once you view, copy, or redeem coupons on Coupiefy, your history will appear here.
            </p>
            <Link
              to="/coupons"
              className="rounded-full bg-primary px-6 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              Browse Deals
            </Link>
          </div>
        ) : events === null ? (
          <p className="py-section font-body text-body-md text-on-surface-muted">
            Loading your activity...
          </p>
        ) : (
          /* Structured Activity Table */
          <div className="overflow-hidden rounded-md border border-border bg-surface shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-border bg-surface-secondary font-label text-label-sm uppercase text-on-surface-muted">
                  <tr>
                    <th className="px-gutter-lg py-3 font-label text-label-sm">Brand &amp; Offer</th>
                    <th className="px-gutter-md py-3 font-label text-label-sm">Code / Type</th>
                    <th className="px-gutter-md py-3 font-label text-label-sm">Timestamp</th>
                    <th className="px-gutter-lg py-3 text-right font-label text-label-sm">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-body text-body-sm">
                  {filtered.map((event) => {
                    const brand =
                      event.merchant?.name ?? event.coupon?.merchant?.name ?? 'Coupiefy';
                    const code = rowCode(event);
                    const kind = (ACTIVITY_KINDS.includes(event.kind as ActivityKind)
                      ? event.kind
                      : 'viewed') as ActivityKind;
                    return (
                      <tr key={event.id}>
                        <td className="px-gutter-lg py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-border bg-surface-secondary font-headline text-label-sm">
                              {getInitials(brand)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-title text-title-md text-on-surface">{brand}</p>
                              <p className="text-on-surface-muted">
                                {event.coupon?.title ?? 'Coupon no longer available'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td
                          className={`px-gutter-md py-4 ${
                            code.isCode ? 'font-code text-on-surface' : 'text-on-surface-muted'
                          }`}
                        >
                          {code.text}
                        </td>
                        <td className="px-gutter-md py-4 tabular-nums text-on-surface-muted">
                          {activityTimestamp(event.createdAt)}
                        </td>
                        <td className="px-gutter-lg py-4 text-right">
                          <span
                            className={`rounded-full px-3 py-1 font-label text-label-sm ${STATUS_PILL_CLASS[kind]}`}
                          >
                            {ACTIVITY_KIND_LABEL[kind]}
                          </span>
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
