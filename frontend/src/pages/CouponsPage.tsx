import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SearchBar from '../components/SearchBar';
import { DEMO_OFFERS } from '../data/demoOffers';
import type { DemoOffer } from '../data/demoOffers';

/**
 * Explore Coupons — exact recreation of the stitch reference
 * (PHASE 1 - Discovery Experience / 2_explore_coupons/code.html):
 * same intro + search + chips, same filter sidebar, same card anatomy,
 * same "Showing 9 of 48 offers" count, same pagination.
 * "Get Code / Get Deal" opens the buy page — the code itself is only
 * revealed there after purchase.
 */

type OfferType = 'Promo Code' | 'Automatic Discount' | 'Deal';

const CATEGORIES = ['Fashion', 'Electronics', 'Food & Dining', 'Travel', 'Beauty', 'Home & Living'];

const COUPON_TYPES: OfferType[] = ['Promo Code', 'Automatic Discount', 'Deal'];

const POPULAR_BRANDS = ['Nike', 'Adidas', 'Amazon', 'Myntra', 'Samsung'];

const DISCOUNT_TIERS = [
  { value: 0, label: 'Any discount' },
  { value: 20, label: '20% off & above' },
  { value: 40, label: '40% off & above' },
  { value: 60, label: '60% off & above' },
];

type SortKey = 'recommended' | 'newest' | 'highest' | 'popular';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'newest', label: 'Newest' },
  { value: 'highest', label: 'Highest Discount' },
  { value: 'popular', label: 'Most Popular' },
];

/** Reference pagination shows 9 cards per page (6 pages for 48 offers). */
const PAGE_SIZE = 9;


/** Reference hardcodes the total as "of 48 offers" regardless of filters. */
const TOTAL_OFFERS = DEMO_OFFERS.length; // 48

function searchTextOf(o: DemoOffer): string {
  return [o.brand, o.discountLabel, o.title, o.description, o.type, o.expiry].join(' ').toLowerCase();
}

function toggleList(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Reference pagination window: page 1 of 6 renders "1 2 3 … 6". */
function pageWindow(current: number, total: number): (number | '…')[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  const items: (number | '…')[] = [];
  if (current <= 4) {
    items.push(1, 2, 3, '…', total);
  } else if (current >= total - 3) {
    items.push(1, '…', total - 2, total - 1, total);
  } else {
    items.push(1, '…', current - 1, current, current + 1, '…', total);
  }
  return items;
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 font-body text-body-sm text-on-surface-muted">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 cursor-pointer accent-primary" />
      {label}
    </label>
  );
}

function CouponCard({ offer }: { offer: DemoOffer }) {
  const navigate = useNavigate();
  return (
    <article
      data-brand={offer.brand}
      data-category={offer.category}
      data-discount={offer.discount}
      data-type={offer.type}
      data-verified={String(offer.verified)}
      className="coupon-card flex h-full flex-col justify-between gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg shadow-sm"
    >
      <div className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-border bg-surface-secondary font-headline text-label-md text-on-surface">
              {offer.initials}
            </span>
            <span className="truncate font-title text-title-md text-on-surface">{offer.brand}</span>
          </div>
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-verified-bg px-2.5 py-0.5 font-label text-label-sm text-verified-text">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.58L19 8l-9 9z" />
            </svg>
            Verified
          </span>
        </header>

        <div className="pt-1">
          <span className="inline-block rounded-full bg-accent-tint px-3 py-0.5 font-label text-label-sm tabular-nums text-accent-text">
            {offer.discountLabel}
          </span>
        </div>

        <h3 className="text-balance font-title text-title-md text-on-surface">{offer.title}</h3>
        <p className="text-pretty font-body text-body-sm text-on-surface-muted">{offer.description}</p>
      </div>

      <div className="flex flex-col gap-gutter-sm border-t border-border pt-gutter-sm">
        <div className="flex items-center justify-between font-body text-body-sm text-on-surface-muted">
          <span className="font-label text-label-sm text-on-surface">{offer.type}</span>
          <span className="tabular-nums">{offer.expiry}</span>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/coupons/${offer.id}/buy`)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90"
        >
          {offer.type === 'Promo Code' ? 'Get Code' : 'Get Deal'}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </article>
  );
}

export default function CouponsPage() {
  const [query, setQuery] = useState('');
  const [activeChip, setActiveChip] = useState('All');
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [minDiscount, setMinDiscount] = useState(0);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>('recommended');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = DEMO_OFFERS.filter((o) => {
      const matchQuery = !q || searchTextOf(o).includes(q);
      const matchChip = activeChip === 'All' || o.category === activeChip;
      const matchCatSidebar = selectedCategories.length === 0 || selectedCategories.includes(o.category);
      const matchType = selectedTypes.length === 0 || selectedTypes.includes(o.type);
      const matchBrand = selectedBrands.length === 0 || selectedBrands.includes(o.brand);
      const matchDiscount = o.discount >= minDiscount;
      const matchVerified = !verifiedOnly || o.verified;
      return matchQuery && matchChip && matchCatSidebar && matchType && matchBrand && matchDiscount && matchVerified;
    });
    switch (sort) {
      case 'newest':
        list.sort((a, b) => a.addedDaysAgo - b.addedDaysAgo);
        break;
      case 'highest':
        list.sort((a, b) => b.discount - a.discount);
        break;
      case 'popular':
        list.sort((a, b) => b.popularity - a.popularity);
        break;
      case 'recommended':
        break;
    }
    return list;
  }, [query, activeChip, verifiedOnly, selectedCategories, minDiscount, selectedTypes, selectedBrands, sort]);

  // Any filter change goes back to page one.
  useEffect(() => {
    setPage(1);
  }, [query, activeChip, verifiedOnly, selectedCategories, minDiscount, selectedTypes, selectedBrands, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const clearAll = () => {
    setQuery('');
    setActiveChip('All');
    setSelectedCategories([]);
    setSelectedTypes([]);
    setSelectedBrands([]);
    setMinDiscount(0);
  };

  const chipClass = (value: string) =>
    value === activeChip
      ? 'inline-flex items-center rounded-full bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-colors duration-state-change'
      : 'inline-flex items-center rounded-full border border-border bg-surface-secondary px-4 py-2 font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface';

  const prevPill =
    'inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface-muted transition-colors hover:border-primary hover:text-on-surface disabled:pointer-events-none disabled:opacity-40';

  return (
    <>
      {/* Page introduction & search section */}
      <section className="flex flex-col gap-gutter-lg border-b border-border pb-gutter-lg pt-gutter-xl">
        <div className="flex flex-col items-end justify-between gap-gutter-xl lg:flex-row">
          <div className="flex max-w-2xl flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
              <span className="font-label text-label-sm uppercase text-accent-text">Curated Savings Directory</span>
            </div>
            <h1 className="text-balance font-display text-headline-lg text-on-surface">Explore the Best Deals</h1>
            <p className="text-pretty font-body text-body-lg text-on-surface-muted">
              Discover verified coupons and exclusive offers from your favourite brands.
            </p>
          </div>

          <SearchBar
            inputId="explore-search-input"
            value={query}
            onChange={setQuery}
            onSearch={(q) => setQuery(q)}
            submitLabel="Search"
            placeholder="Search brands, stores or coupons..."
            className="w-full max-w-lg"
          />
        </div>

        <nav id="categories" aria-label="Coupon categories" className="flex flex-wrap items-center gap-gutter-sm">
          {['All', ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={cat === activeChip}
              onClick={() => setActiveChip(cat)}
              className={chipClass(cat)}
            >
              {cat}
            </button>
          ))}
        </nav>
      </section>

      {/* Main two-column content area */}
      <section id="coupons" className="py-gutter-xl">
        <div className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
          {/* Left sidebar: filters */}
          <aside
            aria-label="Filter coupons"
            className="flex flex-col gap-gutter-lg rounded-md border border-border bg-surface p-gutter-lg shadow-sm lg:col-span-3"
          >
            <div className="flex items-center justify-between border-b border-border pb-gutter-sm">
              <h2 className="font-title text-title-md text-on-surface">Filters</h2>
              <button
                id="clear-filters-btn"
                type="button"
                onClick={clearAll}
                className="font-label text-label-sm text-accent-text hover:underline"
              >
                Clear all filters
              </button>
            </div>

            <div className="flex items-center justify-between gap-gutter-sm border-b border-border pb-gutter-md">
              <label htmlFor="verified-only-toggle" className="cursor-pointer font-label text-label-md text-on-surface">
                Verified coupons only
              </label>
              <input
                id="verified-only-toggle"
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">Categories</h3>
              {CATEGORIES.map((cat) => (
                <CheckRow
                  key={cat}
                  label={cat}
                  checked={selectedCategories.includes(cat)}
                  onChange={() => setSelectedCategories((prev) => toggleList(prev, cat))}
                />
              ))}
            </div>

            <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">Discount Percentage</h3>
              {DISCOUNT_TIERS.map((tier) => (
                <label
                  key={tier.value}
                  className="flex cursor-pointer items-center gap-2.5 font-body text-body-sm text-on-surface-muted"
                >
                  <input
                    type="radio"
                    name="discount-tier"
                    value={tier.value}
                    checked={minDiscount === tier.value}
                    onChange={() => setMinDiscount(tier.value)}
                    className="h-4 w-4 cursor-pointer accent-primary"
                  />
                  {tier.label}
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-gutter-sm border-b border-border pb-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">Coupon Type</h3>
              {COUPON_TYPES.map((type) => (
                <CheckRow
                  key={type}
                  label={type}
                  checked={selectedTypes.includes(type)}
                  onChange={() => setSelectedTypes((prev) => toggleList(prev, type))}
                />
              ))}
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-label text-label-md text-on-surface">Popular Brands</h3>
              {POPULAR_BRANDS.map((brand) => (
                <CheckRow
                  key={brand}
                  label={brand}
                  checked={selectedBrands.includes(brand)}
                  onChange={() => setSelectedBrands((prev) => toggleList(prev, brand))}
                />
              ))}
            </div>
          </aside>

          {/* Right main content: coupon grid */}
          <div className="flex flex-col gap-gutter-lg lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-baseline gap-gutter-md">
                <h2 className="font-headline text-headline-sm text-on-surface">All Coupons &amp; Deals</h2>
                <span id="results-count" className="font-body text-body-sm tabular-nums text-on-surface-muted">
                  Showing {visible.length} of {TOTAL_OFFERS} offers
                </span>
              </div>

              <div className="flex items-center gap-gutter-sm">
                <label htmlFor="sort-select" className="font-label text-label-sm text-on-surface-muted">
                  Sort by:
                </label>
                <select
                  id="sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="rounded-full border border-border bg-surface px-4 py-1.5 pr-8 font-label text-label-md text-on-surface focus:border-primary focus:ring-0"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="rounded-md border border-border bg-surface-secondary p-section text-center">
                <p className="font-title text-title-md text-on-surface">No deals match your filters</p>
                <p className="mt-gutter-xs font-body text-body-sm text-on-surface-muted">
                  Try clearing the search or removing some filters.
                </p>
              </div>
            ) : (
              <div id="coupon-grid" className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((offer) => (
                  <CouponCard key={offer.id} offer={offer} />
                ))}
              </div>
            )}

            <nav aria-label="Pagination" className="flex items-center justify-between border-t border-border pt-gutter-md">
              <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className={prevPill}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Previous
              </button>

              <div className="flex items-center gap-gutter-xs">
                {pageWindow(current, totalPages).map((item, i) =>
                  item === '…' ? (
                    <span key={`gap-${i}`} className="px-2 font-body text-body-sm text-on-surface-muted">
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      aria-current={item === current ? 'page' : undefined}
                      onClick={() => setPage(item)}
                      className={
                        item === current
                          ? 'h-9 w-9 rounded-full bg-primary font-label text-label-md tabular-nums text-on-primary'
                          : 'h-9 w-9 rounded-full border border-border bg-surface font-label text-label-md tabular-nums text-on-surface transition-colors hover:bg-surface-secondary'
                      }
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>

              <button
                type="button"
                disabled={current === totalPages}
                onClick={() => setPage(current + 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface transition-colors hover:border-primary disabled:pointer-events-none disabled:opacity-40"
              >
                Next
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </nav>
          </div>
        </div>
      </section>
    </>
  );
}
