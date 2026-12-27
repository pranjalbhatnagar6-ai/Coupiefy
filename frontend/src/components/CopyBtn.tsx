import { useState } from 'react';

interface CopyBtnProps {
  value: string;
  className?: string;
}

export default function CopyBtn({ value, className = '' }: CopyBtnProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-full bg-surface border border-border px-4 py-1.5 font-label text-label-md text-on-surface transition duration-state-change ease-state-change hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 ${className}`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        {copied ? (
          <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <>
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h10" strokeLinecap="round" />
          </>
        )}
      </svg>
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
