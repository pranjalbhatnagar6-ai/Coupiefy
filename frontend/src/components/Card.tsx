import type { ReactNode } from 'react';

interface CardProps {
  merchant?: string;
  title: string;
  discount?: string;
  subtitle?: string;
  verified?: boolean;
  price?: string;
  className?: string;
  children?: ReactNode;
}

export default function Card({
  merchant,
  title,
  discount,
  subtitle,
  verified,
  price,
  className = '',
  children,
}: CardProps) {
  return (
    <article
      className={`flex h-full flex-col justify-between gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg shadow-card ${className}`}
    >
      {(merchant || verified) && (
        <header className="flex items-center justify-between gap-gutter-sm">
          {merchant && <h3 className="font-title text-title-md text-on-surface">{merchant}</h3>}
          {verified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-verified-bg px-2.5 py-0.5 font-label text-label-sm text-verified-text">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2 4 5v6c0 5 3.5 9.5 8 11 4.5-1.5 8-6 8-11V5l-8-3Zm4.5 7.5-6 6-3.5-3.5L8.5 11.5 10.5 13.5l4-4 2 2Z" />
            </svg>
            Verified
          </span>
          )}
        </header>
      )}

      <div className="flex flex-col gap-gutter-xs">
        <p className="font-title text-title-md text-on-surface text-balance">{title}</p>
        {(discount || subtitle || price) && (
          <div className="flex items-baseline gap-2">
            {discount && (
              <p className="inline-flex items-center gap-1 rounded-full bg-accent-tint text-accent-text px-3 py-0.5 font-label text-label-sm tabular-nums">
                {discount}
              </p>
            )}
            {subtitle && <p className="font-body text-body-sm text-on-surface-muted">{subtitle}</p>}
          </div>
        )}
        {/* Seller price display */}
        {price && (
          <p className="font-body text-body-sm text-on-surface-muted">
            Sell for <span className="font-title text-title-md text-accent">{price}</span>
          </p>
        )}
      </div>

      {children}
    </article>
  );
}
