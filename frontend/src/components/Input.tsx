import { forwardRef, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, id, className = '', ...rest }, ref) => {
    return (
      <div className="flex flex-col gap-gutter-xs">
        {label && (
          <label htmlFor={id} className="font-label text-label-md text-on-surface">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={id}
          className={`rounded border bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface transition duration-state-change ease-state-change placeholder:text-on-surface-muted focus:ring-2 focus:ring-accent/30 focus:outline-none ${
            error ? 'border-accent' : 'border-border focus:border-primary'
          } ${className}`}
          {...rest}
        />
        {error && <span className="font-body text-body-sm text-accent">{error}</span>}
      </div>
    );
  },
);

Input.displayName = 'Input';

export default Input;
