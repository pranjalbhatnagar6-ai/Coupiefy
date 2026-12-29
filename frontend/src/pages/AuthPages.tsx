import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { describeApiError } from '../lib/api';
import { useSession } from '../lib/session';

/** Inline form-level error banner shared by the auth flows. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-DEFAULT border border-accent/30 bg-accent-tint px-gutter-sm py-2 font-body text-body-sm text-accent-text"
    >
      {message}
    </p>
  );
}

/** Standalone primary (black pill) CTA, exactly per the stitch auth references. */
export function PrimaryPill({
  children,
  type = 'button',
  onClick,
  disabled,
}: {
  children: ReactNode;
  type?: 'button' | 'submit';
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="w-full rounded-full bg-primary py-3 font-label text-label-lg text-on-primary transition-opacity duration-state-change hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** Coupiefy brand lockup (stitch: red shield + wordmark), links to the homepage. */
function BrandMark() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M21.41 11.58 12.41 2.58C12.05 2.22 11.55 2 11 2H4C2.9 2 2 2.9 2 4V11C2 11.55 2.22 12.05 2.59 12.42L11.59 21.42C11.95 21.78 12.45 22 13 22C13.55 22 14.05 21.78 14.41 21.41L21.41 14.41C21.78 14.05 22 13.55 22 13C22 12.45 21.77 11.94 21.41 11.58Z"
          fill="#F21F2B"
        />
        <circle cx="7" cy="7" r="1.5" fill="#FFFFFF" />
      </svg>
      <span className="font-headline text-title-lg text-on-surface">Coupiefy</span>
    </Link>
  );
}

/**
 * Standalone auth page shell (all four stitch `PHASE 2` references): a
 * centered white card on a full grey page, brand lockup on top, copyright
 * line under the card. No app shell (header/footer) around it.
 */
export function AuthShell({
  headerRight,
  children,
}: {
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-surface-secondary p-gutter-xl">
      <div className="flex w-full max-w-md flex-col items-center gap-gutter-lg">
        <div className="flex w-full flex-col gap-gutter-lg rounded-xl border border-border bg-surface p-gutter-xl shadow-sm">
          <div className="flex items-center justify-between">
            <BrandMark />
            {headerRight}
          </div>
          {children}
        </div>
        <p className="font-body text-body-sm text-on-surface-muted">© 2026 Coupiefy · Save More. Shop Better.</p>
      </div>
    </div>
  );
}

/**
 * "Continue with Google" — stitch design. Renders the multicolour G mark and,
 * when wired via `onGoogleLogin`, starts the Google OAuth flow by navigating
 * to the backend's /api/auth/google endpoint (which redirects to Google's
 * consent screen).
 */
export function GoogleButton({ onGoogleLogin }: { onGoogleLogin?: () => void }) {
  return (
    <button
      type="button"
      aria-label="Continue with Google"
      onClick={onGoogleLogin}
      disabled={!onGoogleLogin}
      className="inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-border bg-surface py-2.5 font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
      </svg>
      <span>Continue with Google</span>
    </button>
  );
}

/** "or" divider between the form and the social button. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-gutter-sm">
      <span className="h-px flex-1 bg-border" aria-hidden="true"></span>
      <span className="font-label text-label-sm text-on-surface-muted uppercase">or</span>
      <span className="h-px flex-1 bg-border" aria-hidden="true"></span>
    </div>
  );
}

/** Stitch `sign_up` reference: the eye / eye-off glyphs for password toggles. */
function EyeIcon({ off }: { off?: boolean }) {
  if (off) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path
          d="M3.98 8.22A10.48 10.48 0 0 0 1.93 12c-.21.55-.27 1.12-.27 1.7 0 5.33 4.47 9.8 9.8 9.8.58 0 1.15-.06 1.7-.17a10.48 10.48 0 0 0 3.58-2.16M20.74 15.59A10.48 10.48 0 0 0 22 12c0-5.33-4.47-9.8-9.8-9.8-.58 0-1.15.06-1.7.17a10.48 10.48 0 0 0-3.58 2.16m7.09 6.75a3.1 3.1 0 0 1-4.4 4.4M4.44 4.44a3.1 3.1 0 0 1 4.4 4.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.185.075.207.075.435 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.185Z" />
      <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
    </svg>
  );
}

/** Password input exactly per the stitch auth references, with a show/hide toggle. */
export function PasswordInput({
  id,
  label,
  placeholder,
  value,
  autoComplete,
  onChange,
  show,
  onToggle,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  autoComplete: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  show: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-on-surface">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          className="w-full rounded-DEFAULT bg-surface border border-border px-3.5 py-2.5 pr-11 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-0"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-3 flex items-center justify-center text-on-surface-muted hover:text-on-surface"
        >
          <EyeIcon off={show} />
        </button>
      </div>
    </div>
  );
}

/**
 * Sign-in — 1:1 recreation of the stitch `login` reference: standalone grey
 * page, white card with brand + "Welcome back", email + password (eye
 * toggle), remember-me / forgot-password row, "Log In" pill, or-divider,
 * Google button and the sign-up footer line. Submits to POST
 * /api/auth/login via the session provider; on success redirects to the
 * originating route (or /dashboard).
 */
export function LoginPage() {
  const { login, loginWithGoogle, isAuthenticated } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(
    typeof (location.state as { email?: unknown } | null)?.email === 'string'
      ? ((location.state as { email?: string }).email as string)
      : '',
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(typeof from === 'string' && from !== '' ? from : '/dashboard', { replace: true });
    } catch (err) {
      setError(describeApiError(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="flex flex-col items-start gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-md text-on-surface">Welcome back</h1>
          <p className="font-body text-body-md text-on-surface-muted">
            Log in to access your saved coupons and favourite stores.
          </p>
        </div>
      </div>

      <form id="login-form" onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="font-label text-label-md text-on-surface">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-DEFAULT bg-surface border border-border px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-0"
          />
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          show={showPassword}
          onToggle={() => setShowPassword((s) => !s)}
        />

        <div className="flex items-center justify-between gap-gutter-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 font-body text-body-sm text-on-surface-muted">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded-sm border-border text-primary focus:ring-primary"
            />
            <span>Remember me</span>
          </label>
          <Link
            to="/forgot-password"
            className="font-label text-label-sm text-accent-text transition duration-state-change ease-state-change hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        {error && <FormError message={error} />}

        <PrimaryPill type="submit" disabled={busy}>
          {busy ? 'Logging in…' : 'Log In'}
        </PrimaryPill>
      </form>

      <OrDivider />

      <GoogleButton onGoogleLogin={loginWithGoogle} />

      <p className="text-center font-body text-body-sm text-on-surface-muted">
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="font-label text-label-sm text-on-surface hover:underline">
          Sign up
        </Link>
      </p>
    </AuthShell>
  );
}

/**
 * Account creation — 1:1 recreation of the stitch `sign_up` reference:
 * brand lockup + "Create your account", name/email/password/confirm fields
 * with show-hide toggles, required terms checkbox, dark pill "Create
 * Account" CTA, "or" divider, Google button and the log-in footer line.
 * Submitting goes through the session provider (POST /api/auth/signup) and
 * lands on /login with the email pre-filled.
 */
export function SignupPage() {
  const { signup, loginWithGoogle, isAuthenticated } = useSession();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords don’t match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signup({
        fullName: fullName.trim() || undefined,
        email: email.trim(),
        password,
      });
      // OTP email delivery is not wired yet (no mail provider), so skip
      // /verify-otp and go straight to sign-in — the Supabase identity is
      // created at signup and password login is already enabled.
      navigate('/login', { state: { email: email.trim(), from: '/dashboard' } });
    } catch (err) {
      setError(describeApiError(err));
      setBusy(false);
    }
  };

  const fieldClass =
    'w-full rounded-DEFAULT bg-surface border border-border px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-0';

  return (
    <AuthShell>
      <div className="flex flex-col items-start gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-md text-on-surface">Create your account</h1>
          <p className="font-body text-body-md text-on-surface-muted">
            Join millions of smart shoppers saving on top brands.
          </p>
        </div>
      </div>

      <form id="signup-form" onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="signup-name" className="font-label text-label-md text-on-surface">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            required
            placeholder="Aarav Mehta"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={fieldClass}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="signup-email" className="font-label text-label-md text-on-surface">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            required
            placeholder="aarav@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldClass}
          />
        </div>

        <PasswordInput
          id="signup-password"
          label="Password"
          placeholder="Minimum 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          show={showPassword}
          onToggle={() => setShowPassword((s) => !s)}
        />

        <PasswordInput
          id="signup-confirm"
          label="Confirm password"
          placeholder="Re-enter your password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          show={showConfirm}
          onToggle={() => setShowConfirm((s) => !s)}
        />

        <label className="inline-flex cursor-pointer items-start gap-2.5 font-body text-body-sm text-on-surface-muted">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded-sm border-border text-primary focus:ring-primary" />
          <span>
            I agree to Coupiefy&#39;s{' '}
            <a className="cursor-pointer font-label text-label-sm text-on-surface underline">
              Terms &amp; Conditions
            </a>{' '}
            and Privacy Policy.
          </span>
        </label>

        {error && <FormError message={error} />}

        <PrimaryPill type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create Account'}
        </PrimaryPill>
      </form>

      <OrDivider />

      <GoogleButton onGoogleLogin={loginWithGoogle} />

      <p className="text-center font-body text-body-sm text-on-surface-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-label text-label-sm text-on-surface hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
