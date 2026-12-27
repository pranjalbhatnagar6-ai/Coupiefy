import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

/**
 * Six single-digit boxes for a 6-character OTP (signup / reset flows).
 * Handles auto-advance, backspace-to-previous, arrow keys and paste.
 * The parent owns the value as one string and renders/handles errors.
 */
interface OtpBoxesProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

const LENGTH = 6;

export default function OtpBoxes({ value, onChange, disabled, autoFocus }: OtpBoxesProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  const focusBox = (index: number) => {
    inputs.current[Math.max(0, Math.min(LENGTH - 1, index))]?.focus();
  };

  const handleChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return;
    const next = (value.slice(0, index) + digits + value.slice(index + digits.length)).slice(0, LENGTH);
    onChange(next);
    focusBox(index + digits.length);
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (value[index]) {
        onChange(value.slice(0, index) + value.slice(index + 1));
        focusBox(index - 1);
      } else if (index > 0) {
        onChange(value.slice(0, index - 1) + value.slice(index));
        focusBox(index - 1);
      }
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH);
    if (!digits) return;
    event.preventDefault();
    const start = Math.max(0, Math.min(index, LENGTH - digits.length));
    const next = (value.slice(0, start) + digits + value.slice(start + digits.length)).slice(
      0,
      LENGTH,
    );
    onChange(next);
    focusBox(start + digits.length);
  };

  return (
    <div className="flex items-center justify-between gap-2 sm:justify-start sm:gap-2.5">
      {Array.from({ length: LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            inputs.current[i] = el;
          }}
          value={value[i] ?? ''}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1} of ${LENGTH}`}
          maxLength={2}
          className="h-12 w-10 rounded border border-border bg-surface text-center font-title text-title-lg text-on-surface transition duration-state-change focus:ring-2 focus:ring-accent/30 focus:outline-none disabled:opacity-50"
        />
      ))}
    </div>
  );
}
