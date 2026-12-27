import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'dark';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-label text-label-lg transition duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 disabled:cursor-not-allowed';

const variants: Record<ButtonVariant, string> = {
  // Accent red CTA
  primary: 'bg-accent text-on-primary px-5 py-2.5 hover:opacity-90',
  // Neutral outline/secondary pill
  secondary: 'bg-surface text-on-surface border border-border px-5 py-2.5 hover:bg-surface-secondary',
  // Dark ink pill (matches mockup "primary" ink buttons)
  dark: 'bg-primary text-on-primary px-5 py-2.5 hover:opacity-90',
};

export default function Button({ variant = 'primary', className = '', children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}
