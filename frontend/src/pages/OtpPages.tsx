import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../components/Button';
import Input from '../components/Input';
import Card from '../components/Card';
import OtpBoxes from '../components/OtpBoxes';
import { FormError } from './AuthPages';
import { describeApiError } from '../lib/api';
import { useSession } from '../lib/session';

const RESEND_COOLDOWN_SECONDS = 60;

/**
 * Email OTP verification (mockup `email_otp_verification`).
 * The email comes from the signup navigation (router state, falling back to
 * `?email=` so a refresh still lands somewhere sensible); the 6-digit code
 * is POSTed to /api/auth/verify-otp. When the backend runs on the memory
 * adapter, the dev-only OTP is surfaced locally in a demo note so the flow
 * is testable end-to-end without SMTP.
 */
export function VerifyOtpPage() {
  const location = useLocation();
  const [params] = useSearchParams();
  const email = (() => {
    const stateEmail = (location.state as { email?: unknown } | null)?.email;
    if (typeof stateEmail === 'string' && stateEmail !== '') return stateEmail;
    const queryEmail = params.get('email');
    return typeof queryEmail === 'string' ? queryEmail : '';
  })();

  const stateOtp = (location.state as { devOtp?: unknown } | null)?.devOtp;
  const [devOtp, setDevOtp] = useState<string | null>(
    typeof stateOtp === 'string' && stateOtp !== '' ? stateOtp : null,
  );
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const { verifyOtp, resendOtp, isAuthenticated } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  if (!email) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-lg py-section text-center">
        <Card
          merchant="Verify email"
          title="No email in context"
          className="rounded-xl bg-surface p-gutter-xl shadow-sm"
        >
          <p className="font-body text-body-sm text-on-surface-muted">
            This page follows account creation. Go back and sign up to receive a
            verification code.
          </p>
        </Card>
        <Link
          to="/signup"
          className="rounded-full bg-primary px-5 py-2.5 font-label text-label-md text-on-primary transition duration-state-change ease-state-change hover:opacity-90"
        >
          Create an account
        </Link>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== 6) {
      setError('Enter the full 6-digit code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const user = await verifyOtp(email, code);
      navigate('/login', { state: { email: user.email, from: '/dashboard' } });
    } catch (err) {
      setError(describeApiError(err));
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      const otp = await resendOtp(email);
      if (typeof otp === 'string' && otp !== '') {
        setDevOtp(otp);
        setCode('');
      }
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-lg py-section">
      <Card merchant="Verify email" title="Verify your email" className="rounded-xl bg-surface p-gutter-xl shadow-sm">
        <p className="font-body text-body-sm text-on-surface-muted">
          Enter the 6-digit verification code sent to{' '}
          <span className="font-label text-label-md text-on-surface">{email}</span>
        </p>
        <div className="flex items-center justify-between gap-gutter-md">
          <span className="font-label text-label-sm uppercase text-on-surface-muted">
            Email verification
          </span>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <OtpBoxes value={code} onChange={setCode} disabled={busy} autoFocus />
          {devOtp && (
            <p className="rounded-DEFAULT border border-dashed border-border bg-surface-secondary px-gutter-sm py-2 font-body text-body-sm text-on-surface-muted">
              Local demo — no mail server configured, your code is{' '}
              <span className="font-title text-title-sm text-on-surface">{devOtp}</span>
            </p>
          )}
          <FormError message={error} />
          <Button
            type="submit"
            variant="dark"
            className="w-full"
            disabled={busy || code.length !== 6}
          >
            {busy ? 'Verifying…' : 'Continue to Coupiefy'}
          </Button>
        </form>
      </Card>
      <Button variant="secondary" onClick={handleResend} disabled={resending || cooldown > 0}>
        {cooldown > 0 ? `Resend OTP in ${cooldown}s` : resending ? 'Resending…' : 'Resend OTP'}
      </Button>
    </div>
  );
}

/**
 * Password reset (mockup `forgot_password`). Step 1 asks for the email
 * (the API deliberately never reveals whether it exists); step 2 takes the
 * reset code and a new password. The dev-only reset code is surfaced
 * locally, as on the verify page.
 */
export function ForgotPasswordPage() {
  const { forgotPassword, resetPassword, isAuthenticated } = useSession();
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const handleEmail = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const otp = await forgotPassword(email.trim());
      setDevOtp(typeof otp === 'string' && otp !== '' ? otp : null);
      setStep('code');
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== 6) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await resetPassword(email.trim(), code, newPassword);
      setDone(true);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-lg py-section">
        <Card
          merchant="Password reset"
          title="Password updated"
          className="rounded-xl bg-surface p-gutter-xl shadow-sm"
        >
          <p className="font-body text-body-sm text-on-surface-muted">
            Your password was changed. Sign in with it to continue.
          </p>
          <Button
            variant="dark"
            className="w-full"
            onClick={() => navigate('/login', { state: { email: email.trim(), from: '/dashboard' } })}
          >
            Sign in
          </Button>
        </Card>
      </div>
    );
  }

  if (step === 'email') {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-lg py-section">
        <Card
          merchant="Forgot password"
          title="Forgot your password?"
          className="rounded-xl bg-surface p-gutter-xl shadow-sm"
        >
          <p className="font-body text-body-sm text-on-surface-muted">
            We'll send a reset code to your email address.
          </p>
          <form onSubmit={handleEmail} className="flex flex-col gap-gutter-md" noValidate>
            <Input
              id="forgot-email"
              label="Email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <FormError message={error} />
            <Button type="submit" variant="dark" className="w-full" disabled={busy}>
              {busy ? 'Sending…' : 'Check your inbox'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-lg py-section">
      <Card
        merchant="Forgot password"
        title="Reset your password"
        className="rounded-xl bg-surface p-gutter-xl shadow-sm"
      >
        <p className="font-body text-body-sm text-on-surface-muted">
          Enter the 6-digit code sent to{' '}
          <span className="font-label text-label-md text-on-surface">{email}</span> and a new
          password.
        </p>
        {devOtp && (
          <p className="rounded-DEFAULT border border-dashed border-border bg-surface-secondary px-gutter-sm py-2 font-body text-body-sm text-on-surface-muted">
            Local demo — no mail server configured, your reset code is{' '}
            <span className="font-title text-title-sm text-on-surface">{devOtp}</span>
          </p>
        )}
        <form onSubmit={handleReset} className="flex flex-col gap-gutter-md" noValidate>
          <OtpBoxes value={code} onChange={setCode} disabled={busy} autoFocus />
          <Input
            id="reset-password"
            label="New password"
            type="password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <FormError message={error} />
          <Button
            type="submit"
            variant="dark"
            className="w-full"
            disabled={busy || code.length !== 6 || newPassword.length < 8}
          >
            {busy ? 'Updating…' : 'Update password'}
          </Button>
        </form>
      </Card>
    </div>
  );
}