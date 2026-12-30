import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountSidebar from '../components/AccountSidebar';
import {
  describeApiError,
  listSavedCoupons,
  unsaveCoupon,
  type SavedCoupon,
} from '../lib/api';
import { discountLabel, formatExpiry, discountMagnitude } from '../lib/format';
import { getInitials } from '../lib/initials';

/**
 * My Saved Coupons — recreation of the stitch reference
 * (PHASE 3 - User Account Experience / saved_coupons), wired to the real
 * backend: GET/DELETE /api/buyer/saved (api.ts: listSavedCoupons /
 * unsaveCoupon). Cards render enriched rows — `merchant.name` for the
 * brand tile, coupon discountType/discountValue for the badge, savedAt +
 * expiryAt for the meta line.
 */

const PAGE_SIZE = 6;

/** Real coupon types (wire contract) vs the demo's promo/deal split. */
type TypeFilter = 'All' | 'percent' | 'fixed';
type SortKey = 'recent' | 'discount' | 'expiring';

const TYPES: { value: TypeFilter; label: string }[] = [
  { value: 'All', label: 'All Types' },
  { value: 'percent', label: 'Percent Off' },
  { value: 'fixed', label: 'Fixed Amount' },
];

const TYPE_LABEL: Record<string, string> = {
  percent: 'Percent',
  fixed: 'Fixed',
};

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'recent', label: 'Recently Saved' },
  { value: 'discount', label: 'Highest Discount' },
  { value: 'expiring', label: 'Expiring Soon' },
];

/** "Percent · Exp. Jan 5" — mirrors the demo's "Type · Exp. N" meta line. */
function savedMetaLine(row: SavedCoupon): string {
  const typeLabel = row.coupon ? TYPE_LABEL[row.coupon.discountType] ?? 'Offer' : 'Offer';
  const expiry = row.coupon ? formatExpiry(row.coupon.expiryAt) : '';
  return expiry ? `${typeLabel} · Exp. ${expiry}` : typeLabel;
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

const ARROW_ICON_ROTATED = (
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
    className="rotate-180"
  >
    <path d="M4 12h16" />
    <path d="m14 6 6 6-6 6" />
  </svg>
);

const REMOVE_ICON = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.5L6 20V5.5a1 1 0 0 1 1-1Z" />
    <path d="m10 9 4 4" />
    <path d="m14 9-4 4" />
  </svg>
);

const EMPTY_ICON = (
  <svg
    width="30"
    height="30"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.5L6 20V5.5a1 1 0 0 1 1-1Z" />
  </svg>
);

export default function SavedCouponsPage() {
  const [rows, setRows] = useState<SavedCoupon[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
  const [showEmpty, setShowEmpty] = useState(false);
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('All');
  const [sort, setSort] = useState<SortKey>('recent');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setLoadError(null);
    listSavedCoupons()
      .then((list) => {
        if (!cancelled) setRows(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(describeApiError(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const remaining = useMemo(
    () => (rows ?? []).filter((row) => !removedIds.has(String(row.couponId))),
    [rows, removedIds],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = remaining.filter((row) => {
      if (type !== 'All' && row.coupon?.discountType !== type) return false;
      if (q) {
        const brand = row.merchant?.name ?? row.coupon?.merchant?.name ?? '';
        const hay = `${brand} ${row.coupon?.title ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    switch (sort) {
      case 'discount':
        return list.slice().sort(
          (a, b) => discountMagnitude(b.coupon) - discountMagnitude(a.coupon),
        );
      case 'expiring':
        return list.slice().sort((a, b) => {
          const ta = a.coupon?.expiryAt ? new Date(a.coupon.expiryAt).getTime() : Number.MAX_SAFE_INTEGER;
          const tb = b.coupon?.expiryAt ? new Date(b.coupon.expiryAt).getTime() : Number.MAX_SAFE_INTEGER;
          return ta - tb;
        });
      default:
        return list.slice().sort(
          (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime(),
        );
    }
  }, [remaining, query, type, sort]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const isShowingEmpty = showEmpty || visible.length === 0;

  /** Optimistic remove — rollback the row (and surface the error) on failure. */
  const remove = async (row: SavedCoupon) => {
    const key = String(row.couponId);
    setRemovedIds((prev) => new Set(prev).add(key));
    setShowEmpty(false);
    setRemoveError(null);
    try {
      await unsaveCoupon(row.couponId);
    } catch (err: unknown) {
      setRemovedIds((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      setRemoveError(describeApiError(err));
    }
  };

  const selectClass =
    'rounded-full border border-border bg-surface px-4 py-2 pr-8 font-label text-label-sm text-on-surface focus:border-primary focus:outline-none focus:ring-0';

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-xl py-gutter-xl pb-section lg:grid-cols-12">
      <div className="lg:col-span-3">
        <AccountSidebar active="saved" />
      </div>

      <div className="flex flex-col gap-gutter-lg lg:col-span-9">
        {/* Heading + count + empty-state preview toggle */}
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">
              My Saved Coupons
            </h1>
            <p className="mt-1 font-body text-body-md tabular-nums text-on-surface-muted">
              {remaining.length} saved coupons ready to redeem
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowEmpty((s) => !s)}
            className="self-start font-label text-label-sm text-on-surface-muted underline transition-colors duration-state-change hover:text-on-surface sm:self-auto"
          >
            {showEmpty ? 'Show Saved Coupons' : 'Preview Empty State'}
          </button>
        </div>

        {removeError && (
          <p className="rounded-md border border-border bg-surface-secondary p-gutter-sm font-body text-body-sm text-on-surface-muted">
            Could not remove coupon: {removeError}
          </p>
        )}

        {/* Search & Filter Bar */}
        <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex w-full max-w-sm items-center gap-gutter-sm rounded-full border border-border bg-surface px-3.5 py-1.5">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
              className="shrink-0 text-on-surface-muted"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m16.5 16.5 3.5 3.5" />
            </svg>
            <input
              type="search"
              aria-label="Search saved coupons"
              placeholder="Search saved coupons..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              className="w-full bg-transparent py-1 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-0"
            />
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Filter by type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as TypeFilter);
                setPage(1);
              }}
              className={selectClass}
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort saved coupons"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortKey);
                setPage(1);
              }}
              className={selectClass}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadError ? (
          /* Load error state */
          <div className="flex flex-col items-center gap-gutter-md rounded-xl border border-border bg-surface-secondary p-section text-center">
            <h2 className="font-headline text-headline-sm">Could not load saved coupons</h2>
            <p className="max-w-md font-body text-body-md text-on-surface-muted">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setRows(null);
                setLoadError(null);
                listSavedCoupons()
                  .then(setRows)
                  .catch((err: unknown) => setLoadError(describeApiError(err)));
              }}
              className="rounded-full bg-primary px-6 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              Try again
            </button>
          </div>
        ) : isShowingEmpty ? (
          /* Empty Wishlist State */
          <div className="flex flex-col items-center gap-gutter-md rounded-xl border border-border bg-surface-secondary p-section text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface text-on-surface-muted">
              {EMPTY_ICON}
            </div>
            <h2 className="font-headline text-headline-sm">No saved coupons yet</h2>
            <p className="max-w-md font-body text-body-md text-on-surface-muted">
              Bookmark your favourite promo codes and deals while browsing to keep them handy at
              checkout.
            </p>
            <Link
              to="/coupons"
              className="rounded-full bg-primary px-6 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
            >
              Explore Coupons
            </Link>
          </div>
        ) : rows === null ? (
          /* Loading state */
          <p className="py-section font-body text-body-md text-on-surface-muted">
            Loading your saved coupons...
          </p>
        ) : (
          <>
            {/* Coupon Grid */}
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
              {pageItems.map((row) => {
                const brand = row.merchant?.name ?? row.coupon?.merchant?.name ?? 'Coupiefy';
                const coupon = row.coupon;
                return (
                  <article
                    key={String(row.couponId)}
                    className="flex h-full flex-col justify-between gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg shadow-sm"
                  >
                    <div className="flex flex-col gap-gutter-sm">
                      <header className="flex items-center justify-between">
                        <div className="flex items-center gap-gutter-sm">
                          <span className="flex h-8 w-8 items-center justify-center rounded border border-border bg-surface-secondary font-headline text-label-sm">
                            {getInitials(brand)}
                          </span>
                          <span className="font-title text-title-md text-on-surface">{brand}</span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${brand} coupon`}
                          onClick={() => remove(row)}
                          className="text-on-surface-muted transition-colors duration-state-change hover:text-accent-text"
                        >
                          {REMOVE_ICON}
                        </button>
                      </header>
                      <span className="inline-block w-fit rounded-full bg-accent-tint px-3 py-0.5 font-label text-label-sm tabular-nums text-accent-text">
                        {discountLabel(coupon)}
                      </span>
                      <h3 className="font-title text-title-md text-on-surface">
                        {coupon?.title ?? 'Coupon no longer available'}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {savedMetaLine(row)}
                      </p>
                    </div>
                    <Link
                      to="/coupons"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
                    >
                      {coupon?.discountType === 'fixed' ? 'Get Deal' : 'Get Code'} {ARROW_ICON}
                    </Link>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            {pageCount > 1 && (
              <nav
                aria-label="Pagination"
                className="flex items-center justify-between border-t border-border pt-gutter-md"
              >
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {ARROW_ICON_ROTATED} Previous
                </button>
                <div className="flex items-center gap-gutter-xs">
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-current={n === currentPage ? 'page' : undefined}
                      onClick={() => setPage(n)}
                      className={`h-9 w-9 rounded-full font-label text-label-md ${
                        n === currentPage
                          ? 'bg-primary text-on-primary'
                          : 'border border-border bg-surface text-on-surface'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={currentPage === pageCount}
                  onClick={() => setPage(currentPage + 1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next {ARROW_ICON}
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
