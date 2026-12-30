import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { getInitials } from '../lib/initials';

/**
 * "Coupons" routes to the Explore Coupons page (/coupons); the remaining
 * section links mirror the stitch reference (Deals → #deals, Stores →
 * #brands, Categories → #features, About → #trust).
 */
type SectionLink = { label: string; id?: string; to?: string };

const SECTION_LINKS: SectionLink[] = [
  { label: 'Coupons', to: '/coupons' },
  { label: 'Deals', id: 'deals' },
  { label: 'Stores', id: 'brands' },
  { label: 'Categories', id: 'features' },
  { label: 'About', id: 'trust' },
];

const MUTUAL_LINKS = [
  { label: 'My Orders', to: '/my-orders' },
  { label: 'My Activity', to: '/activity' },
  { label: 'Create Coupon', to: '/coupons/create' },
  { label: 'Dashboard', to: '/dashboard' },
];

const inactiveClass =
  'font-label text-label-lg text-on-surface-dark-muted transition-colors duration-state-change hover:text-on-surface-dark';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { status, user, isAdmin, logout } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  // Scroll to the section when the hash changes (SPA doesn't scroll on its own).
  useEffect(() => {
    const id = location.hash.replace('#', '');
    if (!id) return;
    let cancelled = false;
    const tryScroll = (attempt: number) => {
      if (cancelled) return;
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (attempt < 20) requestAnimationFrame(() => tryScroll(attempt + 1));
    };
    requestAnimationFrame(() => tryScroll(0));
    return () => {
      cancelled = true;
    };
  }, [location]);

  // Home is a clean route: the logo and the Home link both point to "/", and
  // if we're already on the homepage we just scroll back to the top.
  const onHome = location.pathname === '/';
  const handleHomeClick = () => {
    if (location.pathname === '/') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    await logout();
  };

  const closeMenu = () => setMenuOpen(false);

  const sectionLinkClass = (item: SectionLink) =>
    item.to
      ? location.pathname === item.to
        ? 'border-b-2 border-accent pb-0.5 font-label text-label-lg text-on-surface-dark'
        : inactiveClass
      : location.pathname === '/' && location.hash === `#${item.id}`
        ? 'border-b-2 border-accent pb-0.5 font-label text-label-lg text-on-surface-dark'
        : inactiveClass;

  const sectionLinkTarget = (item: SectionLink) => item.to ?? `/#${item.id ?? ''}`;

  return (
    <div className="mx-auto w-full max-w-container px-gutter-md pt-gutter-md sm:px-gutter-lg sm:pt-gutter-lg">
      <header className="relative z-30 flex items-center justify-between gap-gutter-md rounded-full bg-surface-dark px-gutter-lg py-3 text-on-surface-dark">
        <Link
          to="/"
          onClick={handleHomeClick}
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

        {/* Desktop nav — stitch layout: Home + section links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-gutter-xl lg:flex">
          <Link
            to="/"
            onClick={handleHomeClick}
            className={
              onHome
                ? 'border-b-2 border-accent pb-0.5 font-label text-label-lg text-on-surface-dark'
                : inactiveClass
            }
          >
            Home
          </Link>
          {SECTION_LINKS.map((item) => (
            <Link key={item.label} to={sectionLinkTarget(item)} className={sectionLinkClass(item)}>
              {item.label}
            </Link>
          ))}
          {isAdmin && (
            <Link to="/admin" className={location.pathname === '/admin' ? undefined : inactiveClass}>
              Admin
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-gutter-md">
          {/* Focuses the hero search on home, or the explore search on /coupons. */}
          <button
            type="button"
            aria-label="Focus search bar"
            onClick={() => {
              const onHomePage = location.pathname === '/';
              const onCouponsPage = location.pathname === '/coupons';
              if (!onHomePage && !onCouponsPage) navigate('/');
              requestAnimationFrame(() => {
                const inputId = onCouponsPage ? 'explore-search-input' : 'hero-search-input';
                document.getElementById(inputId)?.focus({ preventScroll: false });
              });
            }}
            className="hidden h-9 w-9 items-center justify-center rounded-full text-on-surface-dark transition duration-state-change hover:bg-border-dark sm:inline-flex"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" strokeLinecap="round" />
            </svg>
          </button>

          {status === 'authenticated' && user && (
            <div className="hidden items-center gap-gutter-md sm:flex">
              {/* Stitch reference pill: 28px initials disc + full name. */}
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-full bg-surface pl-1.5 pr-3.5 py-1 font-label text-label-md text-on-surface transition duration-state-change hover:opacity-90"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary font-label text-label-sm text-on-primary">
                  {getInitials(user.fullName || user.email)}
                </span>
                <span>{user.fullName || user.email}</span>
              </Link>
            </div>
          )}

          {status === 'unauthenticated' && (
            <Link
              to="/signup"
              className="hidden items-center gap-2 rounded-full bg-surface px-4 py-2 font-label text-label-md text-on-surface transition duration-state-change ease-state-change hover:opacity-90 sm:inline-flex"
            >
              Get started
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M4 12h15m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          )}

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-dark hover:bg-border-dark lg:hidden"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              {menuOpen ? (
                <path d="M6 6 18 18M18 6 6 18" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </header>

      {/* Mobile drawer — stitch link order, then app-specific actions */}
      {menuOpen && (
        <div className="mt-gutter-sm rounded-md border border-border-dark bg-surface-dark p-gutter-lg lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-gutter-md">
            <Link
              to="/"
              onClick={() => {
                handleHomeClick();
                closeMenu();
              }}
              className="font-label text-label-lg text-on-surface-dark"
            >
              Home
            </Link>
            {SECTION_LINKS.map((item) => (
              <Link
                key={item.label}
                to={sectionLinkTarget(item)}
                onClick={closeMenu}
                className="font-label text-label-lg text-on-surface-dark-muted"
              >
                {item.label}
              </Link>
            ))}
            {isAdmin && (
              <Link to="/admin" onClick={closeMenu} className="font-label text-label-lg text-on-surface-dark">
                Admin
              </Link>
            )}
            {status === 'authenticated' && (
              <>
                {MUTUAL_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={closeMenu}
                    className="font-label text-label-lg text-on-surface-dark-muted"
                  >
                    {item.label}
                  </Link>
                ))}
                <div className="flex items-center justify-between gap-gutter-md border-t border-border-dark pt-gutter-md">
                  <span className="truncate font-label text-label-md text-on-surface-dark-muted">
                    {user ? user.fullName || user.email : ''}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="font-label text-label-md text-on-surface-dark"
                  >
                    Sign out
                  </button>
                </div>
              </>
            )}
            {status === 'unauthenticated' && (
              <>
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="font-label text-label-lg text-on-surface-dark"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  onClick={closeMenu}
                  className="mt-gutter-xs inline-flex w-full items-center justify-center gap-2 rounded-full bg-surface px-4 py-2.5 font-label text-label-md text-on-surface"
                >
                  Get started
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M4 12h15m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
