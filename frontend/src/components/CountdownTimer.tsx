import { useEffect, useMemo, useState } from 'react';

interface CountdownTimerProps {
  /** Unix timestamp in milliseconds the coupon expires at. */
  expiresAt: number;
  className?: string;
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${String(seconds).padStart(2, '0')}s`;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export default function CountdownTimer({ expiresAt, className = '' }: CountdownTimerProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = useMemo(() => expiresAt - now, [expiresAt, now]);
  const expired = remainingMs <= 0;

  return (
    <span
      className={`inline-flex items-center gap-2 font-label text-label-md tabular-nums transition duration-state-change ease-state-change ${
        expired ? 'text-accent' : 'text-on-surface-muted'
      } ${className}`}
      aria-live="polite"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {expired ? (
        <span>Expired</span>
      ) : (
        <span>Expires in {formatRemaining(remainingMs)}</span>
      )}
    </span>
  );
}
