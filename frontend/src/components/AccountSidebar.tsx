import { Link, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useSession } from '../lib/session';
import { getInitials } from '../lib/initials';

/**
 * Consistent account sidebar shared by the Phase-3 account pages (stitch
 * reference: PHASE 3 - User Account Experience). The same card renders on
 * each account page with a different `active` item.
 */

export type AccountNavKey = 'dashboard' | 'profile' | 'saved' | 'activity' | 'upload' | 'earnings';

function icon(paths: ReactNode) {
  return (
    <svg
      width="16"
      height="16"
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

const NAV_ITEMS: {
  key: AccountNavKey;
  label: string;
  to: string;
  svg: ReactNode;
}[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    to: '/dashboard',
    svg: icon(
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </>,
    ),
  },
  {
    key: 'profile',
    label: 'My Profile',
    to: '/profile',
    svg: icon(
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5.5 19.5c1.4-3 3.9-4.5 6.5-4.5s5.1 1.5 6.5 4.5" />
      </>,
    ),
  },
  {
    key: 'saved',
    label: 'Saved Coupons',
    to: '/saved-coupons',
    svg: icon(
      <path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.5L6 20V5.5a1 1 0 0 1 1-1Z" />,
    ),
  },
  {
    key: 'activity',
    label: 'My Activity',
    to: '/activity',
    svg: icon(
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l2.5 2.5" />
      </>,
    ),
  },
  {
    key: 'upload',
    label: 'Upload Coupon',
    to: '/upload-coupon',
    svg: icon(
      <>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" y1="3" x2="12" y2="15" />
      </>,
    ),
  },
  {
    key: 'earnings',
    label: 'My Earnings',
    to: '/earnings',
    svg: icon(
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7.5v9" />
        <path d="M9.5 9.8c.5-1 1.4-1.3 2.5-1.3 1.4 0 2.3.6 2.3 1.6 0 2.3-4.6 1.3-4.6 3.6 0 1 .9 1.6 2.3 1.6 1.1 0 2-.4 2.5-1.4" />
      </>,
    ),
  },
];

const SIGN_OUT_SVG = icon(
  <>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M3 12h12" />
    <path d="m7 8-4 4 4 4" />
  </>,
);

export default function AccountSidebar({ active }: { active: AccountNavKey }) {
  const { user, logout } = useSession();
  const navigate = useNavigate();
  const name = user?.fullName || user?.email || 'Coupiefy User';
  const email = user?.email ?? '';

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <aside
      aria-label="Account navigation"
      className="flex flex-col gap-gutter-lg rounded-md border border-border bg-surface p-gutter-lg shadow-sm"
    >
      <div className="flex items-center gap-gutter-sm border-b border-border pb-gutter-md">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary font-headline text-title-md text-on-primary">
          {getInitials(name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-title text-title-md text-on-surface">{name}</p>
          <p className="truncate font-body text-body-sm text-on-surface-muted">{email}</p>
        </div>
      </div>

      <nav className="flex flex-col gap-1.5">
        {NAV_ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <Link
              key={item.key}
              to={item.to}
              className={
                isActive
                  ? 'inline-flex items-center gap-3 rounded-full bg-primary px-4 py-2.5 font-label text-label-md text-on-primary'
                  : 'inline-flex items-center gap-3 rounded-full px-4 py-2.5 font-label text-label-md text-on-surface-muted transition-colors duration-state-change hover:bg-surface-secondary hover:text-on-surface'
              }
            >
              {item.svg}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border pt-gutter-md">
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex w-full items-center gap-3 rounded-full px-4 py-2 font-label text-label-md text-accent-text transition-colors duration-state-change hover:bg-accent-tint"
        >
          {SIGN_OUT_SVG}
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
