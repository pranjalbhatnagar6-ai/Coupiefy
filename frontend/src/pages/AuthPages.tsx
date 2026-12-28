import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/Button';
import Input from '../components/Input';
import Card from '../components/Card';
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

/**
 * Sign-in (roadmap §2 / mockup `login`). Submits to POST /api/auth/login
 * via the session provider; on success redirects to the originating route
 * (or /dashboard). Errors are RFC-7807 problem+json, surfaced safely.
 */
export function LoginPage() {
  const { login, isAuthenticated } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(
    typeof (location.state as { email?: unknown } | null)?.email === 'string'
      ? ((location.state as { email?: string }).email as string)
      : '',
  );
  const [password, setPassword] = useState('');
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
    <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-lg py-section">
      <Card merchant="Sign in" title="Welcome back" className="rounded-xl bg-surface p-gutter-xl shadow-sm">
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <Input
            id="login-email"
            label="Email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="login-password"
            label="Password"
            type="password"
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <label className="inline-flex items-center gap-2 font-body text-body-sm text-on-surface-muted">
              <input type="checkbox" className="h-4 w-4 accent-accent" /> Remember me
            </label>
            <Link
              to="/forgot-password"
              className="font-label text-label-sm text-accent-text transition duration-state-change ease-state-change hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <FormError message={error} />
          <Button
            type="submit"
            variant="dark"
            className="w-full"
            disabled={busy || !email.trim() || !password}
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Card>
      <p className="font-body text-body-sm text-on-surface-muted">
        New to Coupiefy?{' '}
        <Link to="/signup" className="font-label text-label-sm text-accent-text transition duration-state-change ease-state-change hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

/**
 * Account creation (mockup `sign_up`). Submits to POST /api/auth/signup,
 * then hands the email (and the dev-only OTP, when the backend runs on the
 * memory adapter) to /verify-otp as router state — the code never lives in
 * the URL.
 */
export function SignupPage() {
  const { signup, isAuthenticated } = useSession();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-lg py-section">
      <Card merchant="Create account" title="Join Coupiefy" className="rounded-xl bg-surface p-gutter-xl shadow-sm">
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <Input
            id="signup-name"
            label="Full name"
            type="text"
            placeholder="Your name"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            id="signup-email"
            label="Email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="signup-password"
            label="Password"
            type="password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="font-body text-body-sm text-on-surface-muted">
            By continuing you agree to Coupiefy's terms of service and privacy policy.
          </p>
          <FormError message={error} />
          <Button type="submit" variant="dark" className="w-full" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
      </Card>
      <p className="font-body text-body-sm text-on-surface-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-label text-label-sm text-accent-text transition duration-state-change ease-state-change hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}