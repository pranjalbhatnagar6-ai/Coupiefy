import { useEffect, useRef, useState } from 'react';

interface SearchBarProps {
  placeholder?: string;
  /** Controlled value. When provided the input reflects it on every keystroke. */
  value?: string;
  /** Fired on every keystroke (for controlled inputs). */
  onChange?: (query: string) => void;
  /** Debounced (ms) callback fired with the trimmed query. Default 300ms. */
  onSearch?: (query: string) => void;
  debounceMs?: number;
  className?: string;
}

export default function SearchBar({
  placeholder = 'Search for stores like Amazon, Flipkart, Myntra...',
  value,
  onChange,
  onSearch,
  debounceMs = 300,
  className = '',
}: SearchBarProps) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState('');
  const query = isControlled ? value : internal;
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      onSearch?.(query.trim());
    }, debounceMs);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [query, debounceMs, onSearch]);

  const handleChange = (next: string) => {
    if (!isControlled) setInternal(next);
    onChange?.(next);
  };

  return (
    <div
      role="search"
      className={`flex items-center rounded-full border border-border bg-surface p-1.5 shadow-card transition duration-state-change ease-state-change focus-within:border-primary ${className}`}
    >
      <span className="pl-3 pr-2 text-title-lg text-on-surface-muted" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" strokeLinecap="round" />
        </svg>
      </span>
      <input
        type="search"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent px-1 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:outline-none"
      />
    </div>
  );
}
