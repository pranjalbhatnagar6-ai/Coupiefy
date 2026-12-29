import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import OtpBoxes from '../components/OtpBoxes';
import { AuthShell, FormError, PasswordInput, PrimaryPill } from './AuthPages';
import { describeApiError } from '../lib/api';
import { useSession } from '../lib/session';

const RESEND_COOLDOWN_SECONDS = 60;

/** Mask a longer email for display, stitch style: `a***v@gmail.com`. */
function maskEmail(email: string) {
  const at = email.indexOf('@');
  if (at <= 2) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at);
  return `${local[0]}***${local.at(-1)}${domain}`;
}

/**
 * Email OTP verification — 1:1 recreation of the stitch
 * `email_otp_verification` reference: standalone grey page, white card with
 * brand lockup, masked-recipient line, six h-14 code boxes, "Verify
 * Account" pill, resend timer ("Resend OTP in 00:42") with a "Change
 * email" link, and the green "Email Verified" success state. The email
 * comes from the signup navigation (router state, falling back to
 * `?email=` so a refresh still lands somewhere sensible); the 6-digit
 * code is POSTed to /api/auth/verify-otp. When the backend runs on the
 * memory adapter, the dev-only OTP is surfaced locally in a demo note so
 * the flow is testable end-to-end without SMTP.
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
  const [verified, setVerified] = useState(false);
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
      <AuthShell>
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-md text-on-surface">No email in context</h1>
          <p className="font-body text-body-md text-on-surface-muted">
            This page follows account creation. Sign up to receive a verification code.
          </p>
        </div>
        <Link to="/signup" className="w-full rounded-full bg-primary py-3 font-label text-label-lg text-on-primary transition-opacity duration-state-change hover:opacity-90">
          Create an account
        </Link>
        <div className="border-t border-border pt-gutter-sm">
          <Link to="/login" className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface hover:underline">
            <ArrowIcon direction="back" />
            <span>Back to Login</span>
          </Link>
        </div>
      </AuthShell>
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
      await verifyOtp(email, code);
      setVerified(true);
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

  const cooldownLabel = `00:${String(cooldown).padStart(2, '0')}`;

  return (
    <AuthShell>
      {verified ? (
        /* Successful Verification State */
        <div className="flex flex-col items-center gap-gutter-md py-gutter-sm text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-verified-bg text-verified-text">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1.54 15.07-4.9-4.9 1.41-1.41 3.49 3.49 7.07-7.07 1.41 1.41-8.48 8.48z" />
            </svg>
          </div>
          <h2 className="font-headline text-headline-sm text-on-surface">Email Verified</h2>
          <p className="font-body text-body-md text-on-surface-muted">
            Your Coupiefy account is now active. Start discovering verified coupons and exclusive
            deals.
          </p>
          <button
            type="button"
            onClick={() =>
              navigate('/login', { state: { email, from: '/dashboard' } })
            }
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 font-label text-label-lg text-on-primary transition-opacity duration-state-change hover:opacity-90"
          >
            <span>Continue to Coupiefy</span>
            <ArrowIcon direction="forward" />
          </button>
        </div>
      ) : (
        <>
          {/* OTP Entry State */}
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-headline-md text-on-surface">Verify your email</h1>
              <p className="font-body text-body-md text-on-surface-muted">
                Enter the 6-digit verification code sent to{' '}
                <span className="font-label text-label-md text-on-surface">{maskEmail(email)}</span>.
              </p>
            </div>

            <form id="otp-form" onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg" noValidate>
              <OtpBoxes value={code} onChange={setCode} disabled={busy} autoFocus />

              {devOtp && (
                <p className="rounded-DEFAULT border border-dashed border-border bg-surface-secondary px-gutter-sm py-2 font-body text-body-sm text-on-surface-muted">
                  Local demo — no mail server configured, your code is{' '}
                  <span className="font-code text-code-md text-on-surface">{devOtp}</span>
                </p>
              )}

              {error && <FormError message={error} />}

              <PrimaryPill type="submit" disabled={busy}>
                {busy ? 'Verifying…' : 'Verify Account'}
              </PrimaryPill>
            </form>

            {/* Resend Timer & Change Email */}
            <div className="flex items-center justify-between border-t border-border pt-gutter-sm">
              {cooldown > 0 ? (
                <div className="flex items-center gap-1.5 font-body text-body-sm text-on-surface-muted">
                  <span>Resend OTP in</span>
                  <span className="font-code text-label-md tabular-nums text-on-surface">{cooldownLabel}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="font-body text-body-sm text-on-surface-muted hover:text-on-surface disabled:opacity-50"
                >
                  {resending ? 'Resending…' : 'Resend OTP'}
                </button>
              )}
              <Link
                to="/signup"
                className="font-label text-label-sm text-accent-text hover:underline"
              >
                Change email
              </Link>
            </div>
          </div>
        </>
      )}

      {/* Back to Login */}
      <div className="border-t border-border pt-gutter-sm">
        <Link to="/login" className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface hover:underline">
          <ArrowIcon direction="back" />
          <span>Back to Login</span>
        </Link>
      </div>
    </AuthShell>
  );
}

function ArrowIcon({ direction }: { direction: 'back' | 'forward' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {direction === 'back' ? (
        <path d="M19 12H5m0 0 7 7m-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M5 12h14m0 0-7 7m7-7-7-7" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

/**
 * Password reset — 1:1 recreation of the stitch `forgot_password`
 * reference: standalone grey page, white card with brand lockup. Request
 * state: "Forgot your password?" + email + "Send Reset Link" pill. Sent
 * state: green mark_email_read circle, "Check your inbox", the sent email,
 * the "Didn't receive it?" box with "send another link", and the "Back to
 * Login" row. The backend issues a 6-digit reset code instead of a link
 * (POST /api/auth/forgot-password → /api/auth/reset-password), so after
 * sending we move to a code + new-password step; when the backend runs on
 * the memory adapter the dev-only code is surfaced in a demo note.
 */
export function ForgotPasswordPage() {
  const { forgotPassword, resetPassword, isAuthenticated } = useSession();
  const navigate = useNavigate();
  const [stage, setStage] = useState<'request' | 'sent' | 'code' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const requestCode = async () => {
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const otp = await forgotPassword(email.trim());
      setDevOtp(typeof otp === 'string' && otp !== '' ? otp : null);
      setStage('sent');
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      const otp = await forgotPassword(email.trim());
      setDevOtp(typeof otp === 'string' && otp !== '' ? otp : null);
      setCode('');
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setResending(false);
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
      setStage('done');
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      {stage === 'request' && (
        <>
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-headline-md text-on-surface">Forgot your password?</h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Enter the email address associated with your account and we&#39;ll send you a code to
              reset your password.
            </p>
          </div>

          <form
            id="forgot-form"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void requestCode();
            }}
            className="flex flex-col gap-gutter-md"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reset-email" className="font-label text-label-md text-on-surface">
                Email address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-DEFAULT bg-surface border border-border px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-0"
              />
            </div>

            {error && <FormError message={error} />}

            <PrimaryPill type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Send Reset Link'}
            </PrimaryPill>
          </form>
        </>
      )}

      {stage === 'sent' && (
        <>
          <div className="flex flex-col gap-gutter-md">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-verified-bg text-verified-text">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
                <path d="M2 20h20v2H2z" />
              </svg>
            </div>
            <h2 className="font-headline text-headline-sm text-on-surface">Check your inbox</h2>
            <p className="font-body text-body-md text-on-surface-muted">
              We sent a password reset code to{' '}
              <span className="font-label text-label-md text-on-surface">{email.trim()}</span>.
              Enter the code below to choose a new password.
            </p>
            <div className="rounded-DEFAULT border border-border bg-surface-secondary p-gutter-md text-left font-body text-body-sm text-on-surface-muted">
              Didn&apos;t receive it? Check your spam folder or{' '}
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="font-label text-label-sm text-accent-text underline disabled:opacity-50"
              >
                {resending ? 'reissuing…' : 'send another link'}
              </button>
              .
            </div>
            <PrimaryPill onClick={() => setStage('code')}>Enter your code</PrimaryPill>
          </div>
        </>
      )}

      {stage === 'code' && (
        <>
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-headline-md text-on-surface">Reset your password</h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Enter the 6-digit code sent to{' '}
              <span className="font-label text-label-md text-on-surface">{maskEmail(email.trim())}</span>{' '}
              and a new password.
            </p>
          </div>

          {devOtp && (
            <p className="rounded-DEFAULT border border-dashed border-border bg-surface-secondary px-gutter-sm py-2 font-body text-body-sm text-on-surface-muted">
              Local demo — no mail server configured, your reset code is{' '}
              <span className="font-code text-code-md text-on-surface">{devOtp}</span>
            </p>
          )}

          <form id="reset-form" onSubmit={handleReset} className="flex flex-col gap-gutter-md" noValidate>
            <OtpBoxes value={code} onChange={setCode} disabled={busy} autoFocus />
            <PasswordInput
              id="reset-password"
              label="New password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              show={showNewPassword}
              onToggle={() => setShowNewPassword((s) => !s)}
            />
            {error && <FormError message={error} />}
            <PrimaryPill type="submit" disabled={busy}>
              {busy ? 'Updating…' : 'Update Password'}
            </PrimaryPill>
          </form>
        </>
      )}

      {stage === 'done' && (
        <div className="flex flex-col items-center gap-gutter-md py-gutter-sm text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-verified-bg text-verified-text">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1.54 15.07-4.9-4.9 1.41-1.41 3.49 3.49 7.07-7.07 1.41 1.41-8.48 8.48z" />
            </svg>
          </div>
          <h2 className="font-headline text-headline-sm text-on-surface">Password updated</h2>
          <p className="font-body text-body-md text-on-surface-muted">
            Sign in with your new password to continue.
          </p>
          <PrimaryPill onClick={() => navigate('/login', { state: { email: email.trim(), from: '/dashboard' } })}>
            Sign in
          </PrimaryPill>
        </div>
      )}

      {/* Back to Login */}
      <div className="flex justify-center border-t border-border pt-gutter-sm">
        <Link to="/login" className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface hover:underline">
          <ArrowIcon direction="back" />
          <span>Back to Login</span>
        </Link>
      </div>
    </AuthShell>
  );
}
