import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import FilterBar from '../components/FilterBar';
import SearchBar from '../components/SearchBar';
import CouponCard from '../components/CouponCard';
import { publicCoupons, describeApiError } from '../lib/api';
import type { CouponPublic } from '../lib/api';
import { merchantName } from '../lib/merchants';

const TRENDING_MERCHANTS = ['Amazon', 'Myntra', 'Flipkart', 'Nykaa', 'Ajio'];

/** Brand strip styles mirror the stitch desktop reference (per-brand typography). */
const TRUSTED_BRANDS = [
  { name: 'amazon', className: 'tracking-tight' },
  { name: 'Flipkart', className: 'italic tracking-tight' },
  { name: 'Myntra', className: 'tracking-tight' },
  { name: 'AJIO', className: 'tracking-widest' },
  { name: 'NYKAA', className: 'italic tracking-wider' },
  { name: 'zepto', className: 'tracking-tight' },
];

const VALUE_PROPS = [
  {
    title: 'Verified Coupons',
    body: '100% working codes, no expired deals.',
    icon: (
      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  {
    title: 'Exclusive Deals',
    body: 'Special offers you won’t find anywhere else.',
    icon: (
      <>
        <path d="M6 6h4v4H6zM14 14h4v4h-4z" />
        <path d="m19 5-14 14" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: 'Safe & Secure',
    body: 'Shop with confidence, always.',
    icon: (
      <path
        d="M12 2 4 5v6c0 5 3.5 9.5 8 11 4.5-1.5 8-6 8-11V5l-8-3Zm4.5 7.5-6 6-3.5-3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  {
    title: 'Save Effortlessly',
    body: 'Find the best deals in seconds.',
    icon: (
      <path
        d="M4.5 16.5c-1.5 1.5-2 5-2 5s3.5-.5 5-2m1.8-1.9L16 5.4a2.8 2.8 0 0 1 4 4L8.3 18.6M4.8 18.5l-1.3-1.3M7 5l5.7 1.7L16.3 7 18 5.7 12.2 4 11 4.3 7 5ZM19.7 12.2 17.8 13.8 12 8l1.8-1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
];

const HOW_IT_WORKS = [
  {
    n: '1',
    title: 'Search',
    body: 'Find your favourite store or deal',
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.3-4.3" strokeLinecap="round" />
      </>
    ),
  },
  {
    n: '2',
    title: 'Copy',
    body: 'Get the verified coupon code',
    icon: (
      <>
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M5 15V5a2 2 0 0 1 2-2h10" strokeLinecap="round" />
      </>
    ),
  },
  {
    n: '3',
    title: 'Shop & Save',
    body: 'Apply the code and save instantly',
    icon: (
      <>
        <path d="M6 8h12l1.2 12H4.8L6 8Z" strokeLinejoin="round" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" />
      </>
    ),
  },
];

const TRUST_STATS = [
  {
    value: '10M+',
    label: 'Happy Shoppers',
    icon: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M3 19c.5-3 3-5 6-5s5.5 2 6 5" strokeLinecap="round" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M15.5 14.5c2.5.2 4.5 1.7 5 4" strokeLinecap="round" />
      </>
    ),
  },
  {
    value: '50K+',
    label: 'Active Coupons',
    icon: (
      <>
        <path d="M3 12 12 3h6a3 3 0 0 1 3 3v6L12 21 3 12Z" strokeLinejoin="round" />
        <circle cx="16.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
      </>
    ),
  },
  {
    value: '4.8/5',
    label: 'User Rating',
    icon: (
      <path
        d="m12 3 2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.3l-5.2 2.7 1-5.8L3.5 9.1l5.9-.8L12 3Z"
        strokeLinejoin="round"
      />
    ),
  },
];

function StepIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export default function HomePage() {
  const [query, setQuery] = useState('');
  const [merchants, setMerchants] = useState<string[]>([]);
  const [coupons, setCoupons] = useState<CouponPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const listed = await publicCoupons();
        // Only admin-listed deals are buyable and belong on the home grid.
        if (!cancelled) setCoupons(listed.filter((c) => c.status === 'listed'));
      } catch (err) {
        if (!cancelled) setError(describeApiError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const availableMerchants = useMemo(() => {
    const names = new Set<string>();
    for (const c of coupons) {
      const name = c.merchant?.name ?? merchantName(c.merchant?.id);
      if (name) names.add(name);
    }
    return Array.from(names).sort();
  }, [coupons]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return coupons.filter((c) => {
      const name = c.merchant?.name ?? merchantName(c.merchant?.id) ?? '';
      const matchesQuery =
        q === '' ||
        name.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q) ||
        (c.applicableTo ?? '').toLowerCase().includes(q);
      const matchesMerchant = merchants.length === 0 || merchants.includes(name);
      return matchesQuery && matchesMerchant;
    });
  }, [coupons, query, merchants]);

  const toggleMerchant = (merchant: string) => {
    setMerchants((prev) =>
      prev.includes(merchant) ? prev.filter((m) => m !== merchant) : [...prev, merchant],
    );
  };

  return (
    <>
      {/* Hero */}
      <section className="pt-gutter-xl lg:py-section">
        <div className="grid grid-cols-1 items-center gap-gutter-xl lg:grid-cols-12">
          <div className="flex flex-col items-start gap-gutter-lg lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent-tint px-3.5 py-1.5 font-label text-label-sm text-accent-text">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
              </svg>
              Save More. Shop Better.
            </span>

            <h1 className="text-balance font-display text-display-xl-mobile md:text-display-xl">
              Smart Coupons.<br />
              Big <span className="text-accent">Savings.</span>
            </h1>

            <p className="max-w-xl text-pretty font-body text-body-lg text-on-surface-muted">
              Discover verified coupon codes and exclusive deals from your favourite brands — all
              in one place.
            </p>

            <SearchBar
              inputId="hero-search-input"
              value={query}
              onChange={setQuery}
              onSearch={setQuery}
              submitLabel="Search"
              className="w-full max-w-xl"
            />

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="mr-1 inline-flex items-center gap-1 font-label text-label-md text-on-surface">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="text-accent"
                  aria-hidden="true"
                >
                  <path d="M12 2s4 4.5 4 9a4 4 0 0 1-8 0c0-1.5.5-3 1.4-4.4C10.3 5 12 2 12 2Z" />
                </svg>
                Trending:
              </span>
              {TRENDING_MERCHANTS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setQuery(m)}
                  className="inline-flex items-center rounded-full border border-border bg-surface-secondary px-3.5 py-1 font-label text-label-sm text-on-surface transition duration-state-change ease-state-change hover:bg-surface"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <div className="w-full max-w-md rounded-xl border border-border bg-surface-secondary p-gutter-lg shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-label text-label-sm text-on-surface-muted">Up to</p>
                  <p className="font-headline text-headline-lg-mobile text-accent lg:text-headline-lg">
                    80% Off
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted">across 200+ stores</p>
                </div>
                <div className="flex h-16 w-16 items-center justify-center rounded-md bg-accent-tint text-accent">
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5V8Z"
                      strokeLinejoin="round"
                    />
                    <path d="M9 8v8" strokeDasharray="2 3" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
              <div className="mt-gutter-lg border-t border-dashed border-border pt-gutter-md text-center font-label text-label-sm text-on-surface-muted">
                Verified deals update daily
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trusted brands strip */}
      <section id="brands" className="scroll-mt-gutter-xl pb-gutter-xl">
        <div className="flex flex-col items-center gap-gutter-lg rounded-md border border-border bg-surface-secondary px-gutter-lg py-gutter-md lg:flex-row lg:justify-between">
          <div className="flex shrink-0 items-center gap-gutter-lg">
            <p className="leading-tight font-title text-title-md text-on-surface">
              Trusted by<br className="hidden lg:inline" /> Millions
            </p>
            <span className="hidden h-8 w-px bg-border lg:block" aria-hidden="true" />
          </div>
          <div className="grid w-full grid-cols-3 items-center justify-items-center gap-gutter-lg text-on-surface-muted sm:grid-cols-6">
            {TRUSTED_BRANDS.map((brand) => (
              <span key={brand.name} className={`font-headline text-title-lg ${brand.className}`}>
                {brand.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Value propositions */}
      <section id="features" className="scroll-mt-gutter-xl pb-section">
        <div className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 lg:grid-cols-4">
          {VALUE_PROPS.map((v) => (
            <article
              key={v.title}
              className="flex h-full flex-col gap-gutter-sm rounded-md border border-border bg-surface p-gutter-lg shadow-card"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded bg-accent-tint text-accent">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    {v.icon}
                  </svg>
                </div>
                <h3 className="font-title text-title-md text-on-surface">{v.title}</h3>
              </div>
              <p className="text-balance font-body text-body-sm text-on-surface-muted">{v.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Trending deals: intro column + coupon cards */}
      <section id="deals" className="scroll-mt-gutter-xl pb-section">
        <div className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12">
          <div className="flex flex-col items-start gap-gutter-md lg:col-span-3">
            <div className="flex items-center gap-gutter-sm">
              <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
              <span className="font-label text-label-sm uppercase text-accent-text">Trending Deals</span>
            </div>
            <h2 className="text-balance font-headline text-headline-lg-mobile lg:text-headline-lg">
              Top Deals Right Now
            </h2>
            <p className="text-pretty font-body text-body-md text-on-surface-muted">
              Don’t miss out on these amazing offers from top brands.
            </p>
            <Link
              to="/coupons"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-label text-label-lg text-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
            >
              View All Deals
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>

          <div id="deals-grid" className="lg:col-span-9">
            <FilterBar
              categories={[]}
              activeCategory="All"
              onCategoryChange={() => {}}
              merchants={availableMerchants}
              activeMerchants={merchants}
              onToggleMerchant={toggleMerchant}
              className="mb-gutter-xl"
            />

            {loading ? (
              <div className="rounded-md border border-border bg-surface-secondary p-section text-center">
                <p className="font-title text-title-md text-on-surface">Loading deals…</p>
              </div>
            ) : error ? (
              <div className="rounded-md border border-border bg-surface-secondary p-section text-center">
                <p className="font-title text-title-md text-on-surface">Couldn't load deals</p>
                <p className="mt-gutter-xs font-body text-body-sm text-on-surface-muted">{error}</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-md border border-border bg-surface-secondary p-section text-center">
                <p className="font-title text-title-md text-on-surface">No deals match your filters</p>
                <p className="mt-gutter-xs font-body text-body-sm text-on-surface-muted">
                  Try clearing the search or picking a different merchant.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((coupon) => (
                  <CouponCard key={coupon.id} coupon={coupon} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="pb-section">
        <div className="relative overflow-hidden rounded-xl bg-surface-dark px-gutter-lg py-gutter-xl sm:px-gutter-xl">
          <div className="relative z-10 grid grid-cols-1 items-center gap-gutter-xl lg:grid-cols-12">
            <div className="flex flex-col gap-gutter-sm lg:col-span-4">
              <div className="flex items-center gap-gutter-sm">
                <span className="h-0.5 w-6 bg-accent" aria-hidden="true" />
                <span className="font-label text-label-sm uppercase text-accent">How It Works</span>
              </div>
              <h2 className="text-balance font-headline text-headline-md text-on-surface-dark">
                Get Your Savings in 3 Simple Steps
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-gutter-lg md:grid-cols-3 lg:col-span-8">
              {HOW_IT_WORKS.map((step) => (
                <div key={step.n} className="flex flex-col items-center gap-gutter-sm text-center">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface font-label text-label-sm text-on-surface tabular-nums">
                    {step.n}
                  </span>
                  <StepIcon>
                    {step.icon}
                  </StepIcon>
                  <h3 className="font-title text-title-md text-on-surface-dark">{step.title}</h3>
                  <p className="max-w-[200px] font-body text-body-sm text-on-surface-dark-muted">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Trust */}
      <section id="trust" className="scroll-mt-gutter-xl pb-section">
        <div className="grid grid-cols-1 items-center gap-gutter-xl lg:grid-cols-12">
          <div className="flex flex-col items-start gap-gutter-md lg:col-span-4">
            <h2 className="text-balance font-headline text-headline-lg-mobile lg:text-headline-lg">
              A Smarter Way to Shop Online
            </h2>
            <p className="text-pretty font-body text-body-md text-on-surface-muted">
              Join millions of smart shoppers who trust Coupiefy for the best deals.
            </p>
            <Link
              to="/coupons"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-label text-label-lg text-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
            >
              Start Saving Today
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>

          <div className="grid grid-cols-3 items-center gap-gutter-sm text-center lg:col-span-4">
            {TRUST_STATS.map((stat, i) => (
              <div
                key={stat.label}
                className={`flex flex-col items-center gap-1 px-gutter-xs ${
                  i === 1 ? 'border-x border-border' : ''
                }`}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="text-on-surface"
                  aria-hidden="true"
                >
                  {stat.icon}
                </svg>
                <span className="font-headline text-headline-sm tabular-nums text-on-surface">
                  {stat.value}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">{stat.label}</span>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="flex h-full min-h-56 items-center justify-center rounded-xl border border-border bg-surface-secondary p-gutter-xl shadow-card">
              <div className="flex flex-col items-center gap-gutter-md text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-tint text-accent">
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M6 8h12l1.2 12H4.8L6 8Z" strokeLinejoin="round" />
                    <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full bg-accent-tint px-3.5 py-1.5 font-label text-label-sm text-accent-text">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2l2.5 6.5L21 9l-5 4.5L17.5 20 12 16.5 6.5 20 8 13.5 3 9l6.5-.5L12 2Z" />
                  </svg>
                  Loved by Shoppers
                </span>
                <p className="max-w-xs font-title text-title-lg text-on-surface">
                  Real savings from real deals, updated every day.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
