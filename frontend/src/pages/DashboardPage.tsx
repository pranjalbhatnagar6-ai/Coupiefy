import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import AccountSidebar from '../components/AccountSidebar';
import { useSession } from '../lib/session';
import {
  dashboardSummary,
  describeApiError,
  listActivity,
  listSavedCoupons,
  type ActivityEvent,
  type DashboardSummary,
  type SavedCoupon,
} from '../lib/api';
import { discountLabel, formatExpiry, relativeDay } from '../lib/format';
import { getInitials } from '../lib/initials';

/**
 * User Dashboard (Phase 3, stitch: user_dashboard), wired to the real backend:
 * GET /api/buyer/dashboard/summary for the stat cards,
 * GET /api/buyer/activity?limit=3 for the feed and GET /api/buyer/saved for
 * the "Recently Saved" grid. The recommendation card stays static
 * (no personalisation API yet).
 */

function icon(paths: ReactNode) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths}
    </svg>
  );
}

const STAT_ICONS: Record<'saved' | 'used' | 'viewed', ReactNode> = {
  saved: icon(
    <path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.5L6 20V5.5a1 1 0 0 1 1-1Z" />,
  ),
  used: icon(
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12 2.5 2.5 4.5-4.5" />
    </>,
  ),
  viewed: icon(
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>,
  ),
};

const STAT_TINT: Record<'saved' | 'used' | 'viewed', string> = {
  saved: 'bg-accent-tint text-accent-text',
  used: 'bg-verified-bg text-verified-text',
  viewed: 'bg-surface-secondary text-on-surface',
};

const ACTIVITY_BADGE: Record<string, { label: string; tint: string }> = {
  copied: { label: 'Copied', tint: 'bg-surface-secondary text-on-surface' },
  redeemed: { label: 'Redeemed', tint: 'bg-verified-bg text-verified-text' },
  saved: { label: 'Saved', tint: 'bg-accent-tint text-accent-text' },
  viewed: { label: 'Viewed', tint: 'bg-surface-secondary text-on-surface' },
  purchased: { label: 'Purchased', tint: 'bg-verified-bg text-verified-text' },
};

/** "Copied code WINTER25" / "Saved 50% OFF Electronics" style feed line. */
function activityLine(event: ActivityEvent): string {
  const verb = event.kind.charAt(0).toUpperCase() + event.kind.slice(1);
  const discount = event.coupon ? discountLabel(event.coupon) : '';
  const title = event.coupon?.title ? ` ${event.coupon.title}` : '';
  if (event.kind === 'copied') {
    const code = event.metadata?.code != null ? String(event.metadata.code) : 'code';
    return `Copied code ${code}`;
  }
  if (event.kind === 'redeemed' || event.kind === 'purchased') {
    return `${verb} ${discount}${title}`.trim() || `${verb} coupon`;
  }
  return `${verb} ${discount}${title}`.trim() || `${verb} coupon`;
}

/** "Nike · Today, 10:24 AM" style meta line. */
function activityMeta(event: ActivityEvent): string {
  const brand = event.merchant?.name ?? event.coupon?.merchant?.name ?? 'Coupiefy';
  return `${brand} · ${relativeDay(event.createdAt)}`;
}

const ARROW_ICON = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 12h16" />
    <path d="m14 6 6 6-6 6" />
  </svg>
);

const RECOMMENDATION_BG = (
  <svg
    width="120"
    height="84"
    viewBox="0 0 120 84"
    fill="none"
    aria-hidden="true"
    className="pointer-events-none absolute -right-6 -top-6 opacity-10"
  >
    <path
      d="M21.41 11.58L12.41 2.58C12.05 2.22 11.55 2 11 2H4C2.9 2 2 2.9 2 4V11C2 11.55 2.22 12.05 2.59 12.42L11.59 21.42C11.95 21.78 12.45 22 13 22C13.55 22 14.05 21.78 14.41 21.41L21.41 14.41C21.78 14.05 22 13.55 22 13C22 12.45 21.77 11.94 21.41 11.58Z"
      fill="#F21F2B"
      transform="translate(18, 12) scale(3.4)"
    />
  </svg>
);

const RECOMMENDATION = {
  eyebrow: 'Recommended For You',
  title: 'Flat 50% OFF On Top Deals',
  subtitle: 'Based on your recent searches and saved coupons.',
};

export default function DashboardPage() {
  const { user } = useSession();
  const firstName = useMemo(() => {
    const raw = user?.fullName || user?.email || 'Coupiefy User';
    const first = raw.trim().split(/\s+/)[0] || raw;
    return first.charAt(0).toUpperCase() + first.slice(1);
  }, [user?.fullName, user?.email]);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activity, setActivity] = useState<ActivityEvent[] | null>(null);
  const [recentSaved, setRecentSaved] = useState<SavedCoupon[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    Promise.all([dashboardSummary(), listActivity({ limit: 3 }), listSavedCoupons()])
      .then(([sum, events, saved]) => {
        if (cancelled) return;
        setSummary(sum);
        setActivity(events);
        setRecentSaved(saved.slice(0, 3));
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(describeApiError(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = summary
    ? [
        { key: 'saved' as const, label: 'Saved Coupons', value: summary.savedCoupons },
        { key: 'used' as const, label: 'Coupons Used', value: summary.activityByKind.redeemed },
        { key: 'viewed' as const, label: 'Recently Viewed', value: summary.activityByKind.viewed },
      ]
    : [
        { key: 'saved' as const, label: 'Saved Coupons', value: '–' },
        { key: 'used' as const, label: 'Coupons Used', value: '–' },
        { key: 'viewed' as const, label: 'Recently Viewed', value: '–' },
      ];

  const retry = () => {
    setLoadError(null);
    setSummary(null);
    setActivity(null);
    setRecentSaved(null);
    Promise.all([dashboardSummary(), listActivity({ limit: 3 }), listSavedCoupons()])
      .then(([sum, events, saved]) => {
        setSummary(sum);
        setActivity(events);
        setRecentSaved(saved.slice(0, 3));
      })
      .catch((err: unknown) => setLoadError(describeApiError(err)));
  };

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-xl py-gutter-xl pb-section lg:grid-cols-12">
      <div className="lg:col-span-3">
        <AccountSidebar active="dashboard" />
      </div>

      <div className="flex flex-col gap-gutter-xl lg:col-span-9">
        {/* Welcome header + quick actions */}
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1 font-body text-body-md text-on-surface-muted">
              Here is a summary of your saved offers and recent coupon activity.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-gutter-sm">
            <Link
              to="/profile"
              className="rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary"
            >
              Edit Profile
            </Link>
            <Link
              to="/saved-coupons"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              Saved Coupons {ARROW_ICON}
            </Link>
          </div>
        </div>

        {loadError && (
          <div className="flex flex-col gap-gutter-sm rounded-md border border-border bg-surface-secondary p-gutter-lg">
            <p className="font-body text-body-sm text-on-surface-muted">
              Could not load dashboard: {loadError}
            </p>
            <button
              type="button"
              onClick={retry}
              className="w-fit rounded-full bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              Try again
            </button>
          </div>
        )}

        {/* Overview stat cards */}
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          {stats.map((stat) => (
            <div
              key={stat.key}
              className="flex items-center justify-between rounded-md border border-border bg-surface p-gutter-lg shadow-sm"
            >
              <div>
                <p className="font-body text-body-sm text-on-surface-muted">{stat.label}</p>
                <p className="mt-1 font-headline text-headline-md tabular-nums text-on-surface">
                  {stat.value}
                </p>
              </div>
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-DEFAULT ${STAT_TINT[stat.key]}`}
              >
                {STAT_ICONS[stat.key]}
              </span>
            </div>
          ))}
        </div>

        {/* Recently saved coupons */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">Recently Saved Coupons</h2>
            <Link to="/saved-coupons" className="font-label text-label-md text-accent-text hover:underline">
              View all {recentSaved !== null ? (summary?.savedCoupons ?? recentSaved.length) : ''}
            </Link>
          </div>
          {recentSaved === null ? (
            <p className="font-body text-body-md text-on-surface-muted">Loading saved coupons...</p>
          ) : recentSaved.length === 0 ? (
            <div className="flex flex-col items-start gap-gutter-sm rounded-md border border-border bg-surface-secondary p-gutter-lg">
              <p className="font-body text-body-md text-on-surface-muted">
                You haven't saved any coupons yet.
              </p>
              <Link to="/coupons" className="font-label text-label-md text-accent-text hover:underline">
                Explore Coupons
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
              {recentSaved.map((row) => {
                const brand = row.merchant?.name ?? row.coupon?.merchant?.name ?? 'Coupiefy';
                const coupon = row.coupon;
                return (
                  <article
                    key={String(row.couponId)}
                    className="flex h-full flex-col justify-between gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg shadow-sm"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="flex items-center gap-2 font-title text-title-md text-on-surface">
                          <span className="flex h-7 w-7 items-center justify-center rounded border border-border bg-surface-secondary font-headline text-label-sm">
                            {getInitials(brand)}
                          </span>
                          {brand}
                        </span>
                        <span className="rounded-full bg-verified-bg px-2.5 py-0.5 font-label text-label-sm text-verified-text">
                          Verified
                        </span>
                      </div>
                      <span className="inline-block rounded-full bg-accent-tint px-3 py-0.5 font-label text-label-sm tabular-nums text-accent-text">
                        {discountLabel(coupon)}
                      </span>
                      <h3 className="mt-2 font-title text-title-md text-on-surface">
                        {coupon?.title ?? 'Coupon no longer available'}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {coupon?.expiryAt ? `Exp. ${formatExpiry(coupon.expiryAt)}` : ''}
                      </p>
                    </div>
                    <Link
                      to="/coupons"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
                    >
                      {coupon?.discountType === 'fixed' ? 'Get Deal' : 'Get Code'} {ARROW_ICON}
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent activity + recommended deal */}
        <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-12 sm:items-start">
          <section className="flex flex-col gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg shadow-sm sm:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-on-surface">Recent Account Activity</h2>
              <Link to="/activity" className="font-label text-label-sm text-accent-text hover:underline">
                Full history
              </Link>
            </div>
            {activity === null ? (
              <p className="font-body text-body-sm text-on-surface-muted">Loading activity...</p>
            ) : activity.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                No account activity yet — save a coupon or browse offers to get started.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-border">
                {activity.map((event) => {
                  const badge = ACTIVITY_BADGE[event.kind] ?? {
                    label: event.kind,
                    tint: 'bg-surface-secondary text-on-surface',
                  };
                  return (
                    <div key={event.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="font-label text-label-md text-on-surface">
                          {activityLine(event)}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          {activityMeta(event)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${badge.tint}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="relative overflow-hidden rounded-md bg-surface-dark p-gutter-lg text-on-surface-dark sm:col-span-5">
            {RECOMMENDATION_BG}
            <div className="relative flex flex-col gap-gutter-md">
              <span className="font-label text-label-sm uppercase text-accent">
                {RECOMMENDATION.eyebrow}
              </span>
              <h2 className="font-title text-title-lg text-on-surface-dark">
                {RECOMMENDATION.title}
              </h2>
              <p className="font-body text-body-sm text-on-surface-dark-muted">
                {RECOMMENDATION.subtitle}
              </p>
              <Link
                to="/coupons"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-surface px-4 py-2.5 font-label text-label-md text-on-surface transition-opacity duration-state-change hover:opacity-90"
              >
                Get Code {ARROW_ICON}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
