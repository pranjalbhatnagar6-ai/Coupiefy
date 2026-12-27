import type { ReactNode } from 'react';
import CopyBtn from './CopyBtn';

interface CodeDisplayProps {
  /**
   * The coupon code string. MUST only be populated from the authorized
   * post-purchase fetch (`GET /orders/:id/code`) — the buyer-owned,
   * `paid` order path. Never pass a code here for any pre-purchase
   * surface.
   */
  value?: string;
  /** True only after the authorized code fetch has resolved for this buyer. */
  authorized?: boolean;
  /** Optional note shown when the code is unavailable (e.g. refunded). */
  note?: string;
  children?: ReactNode;
}

/**
 * Renders a coupon code in `code-md` Red Hat Mono with a copy button.
 *
 * SECURITY: This component is the ONLY place a code value is rendered.
 * It intentionally shows a neutral placeholder until an `authorized`
 * fetch supplies a real value, so a code can never appear in any
 * pre-purchase UI.
 */
export default function CodeDisplay({ value, authorized = false, note, children }: CodeDisplayProps) {
  const shown = authorized && value ? value : null;

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-gutter-md rounded-md border border-border bg-surface-secondary p-gutter-md">
        <span className="font-code text-code-md text-on-surface tracking-wide tabular-nums">
          {shown ?? '••••••••'}
        </span>
        <div className="flex items-center gap-gutter-sm">
          <CopyBtn value={shown ?? ''} className={shown ? '' : 'pointer-events-none opacity-40'} />
          {children}
        </div>
      </div>
      {!authorized && note && (
        <p className="font-body text-body-sm text-on-surface-muted">{note}</p>
      )}
      {!authorized && !note && (
        <p className="font-body text-body-sm text-on-surface-muted">
          Your coupon code is revealed here after your order is paid.
        </p>
      )}
    </div>
  );
}
