import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-surface-dark pb-gutter-lg pt-section text-on-surface-dark">
      <div className="mx-auto w-full max-w-container px-gutter-md sm:px-gutter-lg">
        <div className="grid grid-cols-1 gap-gutter-xl border-b border-border-dark pb-gutter-xl sm:grid-cols-2 lg:grid-cols-12">
          <div className="flex flex-col gap-gutter-sm lg:col-span-3">
            <Link to="/" className="flex items-center gap-2.5">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M21.41 11.58 12.41 2.58C12.05 2.22 11.55 2 11 2H4C2.9 2 2 2.9 2 4V11C2 11.55 2.22 12.05 2.59 12.42L11.59 21.42C11.95 21.78 12.45 22 13 22C13.55 22 14.05 21.78 14.41 21.41L21.41 14.41C21.78 14.05 22 13.55 22 13C22 12.45 21.77 11.94 21.41 11.58Z"
                  fill="#F21F2B"
                />
                <circle cx="7" cy="7" r="1.5" fill="#FFFFFF" />
              </svg>
              <span className="font-headline text-title-lg">Coupiefy</span>
            </Link>
            <p className="font-body text-body-sm text-on-surface-dark-muted">
              Save More. Shop Better.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-sm lg:col-span-2">
            <h3 className="font-title text-title-md">Products</h3>
            <ul className="flex flex-col gap-2 font-body text-body-sm text-on-surface-dark-muted">
              <li>
                <Link to="/" className="transition-colors hover:text-on-surface-dark">Browse Coupons</Link>
              </li>
              <li>
                <Link to="/coupons/create" className="transition-colors hover:text-on-surface-dark">List a Coupon</Link>
              </li>
              <li>
                <Link to="/my-orders" className="transition-colors hover:text-on-surface-dark">My Orders</Link>
              </li>
              <li>
                <Link to="/dashboard" className="transition-colors hover:text-on-surface-dark">Dashboard</Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-gutter-sm lg:col-span-2">
            <h3 className="font-title text-title-md">Account</h3>
            <ul className="flex flex-col gap-2 font-body text-body-sm text-on-surface-dark-muted">
              <li>
                <Link to="/login" className="transition-colors hover:text-on-surface-dark">Sign in</Link>
              </li>
              <li>
                <Link to="/signup" className="transition-colors hover:text-on-surface-dark">Create account</Link>
              </li>
              <li>
                <Link to="/admin" className="transition-colors hover:text-on-surface-dark">Admin</Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-gutter-sm lg:col-span-3">
            <h3 className="font-title text-title-md">Stay Updated</h3>
            <p className="font-body text-body-sm text-on-surface-dark-muted">
              Get the latest deals and coupons straight to your inbox.
            </p>
            <form
              className="mt-1 flex items-center rounded-full bg-surface p-1"
              onSubmit={(e) => e.preventDefault()}
            >
              <input
                type="email"
                required
                aria-label="Enter your email"
                placeholder="Enter your email"
                className="min-w-0 flex-1 bg-transparent px-3 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Subscribe"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition duration-state-change ease-state-change hover:opacity-90"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </form>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-gutter-sm pt-gutter-lg font-body text-body-sm text-on-surface-dark-muted sm:flex-row">
          <p>© 2026 Coupiefy. All rights reserved.</p>
          <p>
            Made with <span className="text-accent">♥</span> in India
          </p>
        </div>
      </div>
    </footer>
  );
}
