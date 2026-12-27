import { Link } from 'react-router-dom';

/**
 * 404 catch-all route.
 */
export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-gutter-lg py-section text-center">
      <span className="rounded-full bg-accent-tint px-3.5 py-1.5 font-label text-label-sm text-accent-text">
        404
      </span>
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">
        Page not found
      </h1>
      <p className="max-w-md font-body text-body-md text-on-surface-muted">
        We couldn't find that page. It may have moved, or the link is broken.
      </p>
      <div className="flex items-center gap-gutter-sm">
        <Link
          to="/"
          className="rounded-full bg-primary px-5 py-2.5 font-label text-label-md text-on-primary transition duration-state-change ease-state-change hover:opacity-90"
        >
          Back to deals
        </Link>
        <Link
          to="/my-orders"
          className="rounded-full border border-border bg-surface px-5 py-2.5 font-label text-label-md text-on-surface transition duration-state-change ease-state-change hover:bg-surface-secondary"
        >
          My orders
        </Link>
      </div>
    </div>
  );
}
