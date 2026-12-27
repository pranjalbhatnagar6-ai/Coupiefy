import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../lib/session';

const NAV = [
  { label: 'Coupons', to: '/' },
  { label: 'My Orders', to: '/my-orders' },
  { label: 'Create Coupon', to: '/coupons/create' },
  { label: 'Dashboard', to: '/dashboard' },
];

const linkClass =
  'font-label text-label-lg text-on-surface-dark-muted transition-colors duration-state-change hover:text-on-surface-dark';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { status, user, isAdmin, logout } = useSession();

  // Only offer sign-in / get-started while the session is settled and empty
  // (while restoring, stay quiet to avoid a flicker).
  const showGuestLinks = status === 'unauthenticated';

  const handleSignOut = async () => {
    setMenuOpen(false);
    await logout();
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="mx-auto w-full max-w-container px-gutter-md pt-gutter-md sm:px-gutter-lg sm:pt-gutter-lg">
      <header className="relative z-30 flex items-center justify-between gap-gutter-md rounded-full bg-surface-dark px-gutter-lg py-3 text-on-surface-dark">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-on-surface-dark"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21.41 11.58 12.41 2.58C12.05 2.22 11.55 2 11 2H4C2.9 2 2 2.9 2 4V11C2 11.55 2.22 12.05 2.59 12.42L11.59 21.42C11.95 21.78 12.45 22 13 22C13.55 22 14.05 21.78 14.41 21.41L21.41 14.41C21.78 14.05 22 13.55 22 13C22 12.45 21.77 11.94 21.41 11.58Z"
              fill="#F21F2B"
            />
            <circle cx="7" cy="7" r="1.5" fill="#FFFFFF" />
          </svg>
          <span className="font-headline text-title-lg">Coupiefy</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-gutter-xl lg:flex">
          {NAV.map((item) => (
            <Link key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </Link>
          ))}
          {isAdmin && (
            <Link to="/admin" className={linkClass}>
              Admin
            </Link>
          )}
          {showGuestLinks && (
            <Link to="/login" className={linkClass}>
              Sign in
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-gutter-md">
          {status === 'authenticated' && user && (
            <div className="hidden items-center gap-gutter-md sm:flex">
              <Link to="/dashboard" className={linkClass}>
                {user.fullName || user.email}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="font-label text-label-md text-on-surface-dark-muted transition duration-state-change hover:text-on-surface-dark"
              >
                Sign out
              </button>
            </div>
          )}
          {showGuestLinks && (
            <Link
              to="/signup"
              className="hidden items-center rounded-full bg-surface px-4 py-2 font-label text-label-md text-on-surface transition duration-state-change ease-state-change hover:opacity-90 sm:inline-flex"
            >
              Get started
            </Link>
          )}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-dark hover:bg-border-dark lg:hidden"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {menuOpen ? (
                <path d="M6 6 18 18M18 6 6 18" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="mt-gutter-sm rounded-md border border-border-dark bg-surface-dark p-gutter-lg lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-gutter-md">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} onClick={closeMenu} className="font-label text-label-lg text-on-surface-dark">
                {item.label}
              </Link>
            ))}
            {isAdmin && (
              <Link to="/admin" onClick={closeMenu} className="font-label text-label-lg text-on-surface-dark">
                Admin
              </Link>
            )}
            {status === 'authenticated' && user && (
              <div className="flex items-center justify-between gap-gutter-md border-t border-border-dark pt-gutter-md">
                <span className="truncate font-label text-label-md text-on-surface-dark-muted">
                  {user.fullName || user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="font-label text-label-md text-on-surface-dark"
                >
                  Sign out
                </button>
              </div>
            )}
            {showGuestLinks && (
              <>
                <Link to="/login" onClick={closeMenu} className="font-label text-label-lg text-on-surface-dark">
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  onClick={closeMenu}
                  className="inline-flex items-center justify-center rounded-full bg-surface px-4 py-2.5 font-label text-label-md text-on-surface"
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
