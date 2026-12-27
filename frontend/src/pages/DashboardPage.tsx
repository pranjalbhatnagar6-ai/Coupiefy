import { Link } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';

/**
 * Dashboard placeholder (Phase 1): structure only.
 * Real saved-coupon / activity / profile data arrives with the backend phase.
 */
export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-gutter-xl py-section">
      <div>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">Dashboard</h1>
        <p className="mt-gutter-xs font-body text-body-md text-on-surface-muted">
          Your account at a glance. This view is a Phase 1 placeholder — data lands in a later
          phase.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-gutter-lg md:grid-cols-3">
        <Card merchant="Saved coupons" title="3 saved deals" className="rounded-xl border border-border">
          <p className="font-body text-body-sm text-on-surface-muted">
            Coupons you have bookmarked appear here once sign-in is wired up.
          </p>
          <Link
            to="/"
            className="mt-gutter-sm inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md transition duration-state-change ease-state-change hover:bg-surface-secondary"
          >
            Browse coupons
          </Link>
        </Card>

        <Card merchant="My activity" title="Recent orders" className="rounded-xl border border-border">
          <p className="font-body text-body-sm text-on-surface-muted">
            Paid and pending orders show up here with their coupon codes.
          </p>
          <Link
            to="/my-orders"
            className="mt-gutter-sm inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md transition duration-state-change ease-state-change hover:bg-surface-secondary"
          >
            View my orders
          </Link>
        </Card>

        <Card merchant="Profile" title="Account settings" className="rounded-xl border border-border">
          <p className="font-body text-body-sm text-on-surface-muted">
            Email, password and payout details will be managed here.
          </p>
          <Button variant="secondary">Coming soon</Button>
        </Card>
      </div>
    </div>
  );
}
