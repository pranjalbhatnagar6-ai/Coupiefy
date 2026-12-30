import { useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  changePassword,
  deleteAccount,
  describeApiError,
  patchProfile,
} from '../lib/api';
import { getInitials } from '../lib/initials';
import { useSession } from '../lib/session';
import AccountSidebar from '../components/AccountSidebar';

/**
 * My Profile — 1:1 recreation of the stitch reference
 * (PHASE 3 - User Account Experience / my_profile), now wired to the real
 * backend: save goes to PATCH /api/auth/me, Update Password to
 * POST /api/auth/change-password, and Delete Account to DELETE /api/auth/me.
 * "Change Photo" is a real <input type="file"> that previews a local
 * image (PNG/JPG ≤ 2MB) without uploading anywhere.
 */

const INPUT_CLASS =
  'rounded-DEFAULT border border-border bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-0';

const FIELD_CLASS = 'flex flex-col gap-1.5';

const LABEL_CLASS = 'font-label text-label-md text-on-surface';

const SECTION_CLASS =
  'flex flex-col gap-gutter-lg rounded-md border border-border bg-surface p-gutter-xl shadow-sm';

export default function MyProfilePage() {
  const { user, refreshUser } = useSession();
  const email = user?.email ?? '';
  const nameFromSession = user?.fullName?.trim() || '';
  const phoneFromSession = user?.phone?.trim() || '';

  const [name, setName] = useState(nameFromSession);
  const [phone, setPhone] = useState(phoneFromSession);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const initials = useMemo(() => getInitials(name.trim() || email), [name, email]);

  const handlePhotoFile = (file: File | undefined) => {
    setPhotoError(null);
    if (!file) return;
    if (!/image\/(png|jpe?g)/.test(file.type)) {
      setPhotoError('Only PNG or JPG files are supported.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError('Image must be up to 2MB.');
      return;
    }
    setPhotoUrl(URL.createObjectURL(file));
  };

  const resetProfile = () => {
    setName(nameFromSession);
    setPhone(phoneFromSession);
    setSaved(false);
    setSaveError(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setSaved(false);
    setSaveError(null);
    try {
      // PATCH /me only accepts fields that actually changed — an empty patch
      // would 400 — so compare against the session user and skip equals.
      const patch: Parameters<typeof patchProfile>[0] = {};
      const trimmedPhone = phone.trim();
      if (name.trim() !== (user?.fullName?.trim() ?? '')) patch.fullName = name.trim();
      if (trimmedPhone !== (user?.phone?.trim() ?? '')) patch.phone = trimmedPhone || null;
      if (Object.keys(patch).length > 0) {
        await patchProfile(patch);
        await refreshUser();
        setSaved(true);
      }
    } catch (err) {
      setSaveError(describeApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-xl py-gutter-xl pb-section lg:grid-cols-12">
      <div className="lg:col-span-3">
        <AccountSidebar active="profile" />
      </div>

      <div className="flex flex-col gap-gutter-xl lg:col-span-9">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">My Profile</h1>
          <p className="mt-1 font-body text-body-md text-on-surface-muted">
            Manage your personal details, password, and account security settings.
          </p>
        </div>

        {/* Personal Information Card */}
        <section className={SECTION_CLASS}>
          <div className="flex flex-col gap-gutter-md border-b border-border pb-gutter-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-gutter-md">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Profile"
                  className="h-16 w-16 rounded-full border border-border object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary font-headline text-headline-sm text-on-primary">
                  {initials}
                </span>
              )}
              <div>
                <h2 className="font-title text-title-lg text-on-surface">Profile Photo</h2>
                <p className="font-body text-body-sm text-on-surface-muted">PNG or JPG up to 2MB</p>
              </div>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <input
                ref={fileRef}
                type="file"
                accept="image/png, image/jpeg"
                className="hidden"
                onChange={(e) => handlePhotoFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary"
              >
                Change Photo
              </button>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl(null);
                    if (fileRef.current) fileRef.current.value = '';
                  }}
                  className="font-label text-label-sm text-on-surface-muted underline hover:text-on-surface"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          {photoError && <p className="font-body text-body-sm text-accent-text">{photoError}</p>}

          <form onSubmit={handleSave} className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
            <div className={FIELD_CLASS}>
              <label htmlFor="prof-name" className={LABEL_CLASS}>
                Full name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div className={FIELD_CLASS}>
              <label htmlFor="prof-email" className={LABEL_CLASS}>
                Email address
              </label>
              <input
                id="prof-email"
                type="email"
                value={email}
                disabled
                aria-disabled="true"
                className={`${INPUT_CLASS} cursor-not-allowed bg-surface-secondary text-on-surface-muted`}
              />
            </div>
            <div className={`${FIELD_CLASS} sm:col-span-2`}>
              <label htmlFor="prof-phone" className={LABEL_CLASS}>
                Phone number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                placeholder="+91 98765 43210"
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSaved(false);
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm sm:col-span-2">
              <button
                type="button"
                onClick={resetProfile}
                disabled={saving}
                className="rounded-full border border-border bg-surface px-5 py-2.5 font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-primary px-6 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90 disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
          {saveError && <p className="font-body text-body-sm text-accent-text">{saveError}</p>}
          {saved && (
            <p className="font-body text-body-sm text-verified-text">
              Profile updated.
            </p>
          )}
        </section>

        {/* Change Password & Security — one 12-col row, matching the reference */}
        <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-12 sm:items-start">
          <ChangePasswordSection />
          <AccountSecuritySection email={email} />
        </div>
        <DangerZone />
      </div>
    </div>
  );
}

function ChangePasswordSection() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setDone(false);
    if (!current.trim()) {
      setError('Enter your current password.');
      return;
    }
    if (next.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (next !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await changePassword(current, next);
      setDone(true);
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`sm:col-span-7 ${SECTION_CLASS} !gap-gutter-md`}>
      <h2 className="font-title text-title-lg text-on-surface">Change Password</h2>
        <form onSubmit={handleUpdate} className="flex flex-col gap-gutter-md">
          <div className={FIELD_CLASS}>
            <label htmlFor="curr-pw" className={LABEL_CLASS}>
              Current password
            </label>
            <input
              id="curr-pw"
              type="password"
              placeholder="••••••••"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div className={FIELD_CLASS}>
            <label htmlFor="new-pw" className={LABEL_CLASS}>
              New password
            </label>
            <input
              id="new-pw"
              type="password"
              placeholder="Minimum 8 characters"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div className={FIELD_CLASS}>
            <label htmlFor="conf-pw" className={LABEL_CLASS}>
              Confirm new password
            </label>
            <input
              id="conf-pw"
              type="password"
              placeholder="Re-enter new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          {error && <p className="font-body text-body-sm text-accent-text">{error}</p>}
          {done && (
            <p className="font-body text-body-sm text-verified-text">
              Password updated. Sign in with the new password on your next session.
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="self-start rounded-full bg-primary px-6 py-2.5 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </section>
  );
}

function AccountSecuritySection({ email }: { email: string }) {
  return (
    <section className="flex flex-col gap-gutter-md rounded-md border border-border bg-surface-secondary p-gutter-xl sm:col-span-5">
        <h2 className="font-title text-title-lg text-on-surface">Account Security</h2>
        <div className="flex items-center justify-between border-b border-border py-2">
          <div>
            <p className="font-label text-label-md text-on-surface">Email Verification</p>
            <p className="font-body text-body-sm text-on-surface-muted">
              {email ? `Verified · ${email}` : 'Verified on Nov 12, 2026'}
            </p>
          </div>
          <span className="rounded-full bg-verified-bg px-2.5 py-0.5 font-label text-label-sm text-verified-text">
            Active
          </span>
        </div>
        <div className="flex items-center justify-between py-2">
          <div>
            <p className="font-label text-label-md text-on-surface">Last Sign In</p>
            <p className="font-body text-body-sm text-on-surface-muted">This device · Today</p>
          </div>
        </div>
      </section>
  );
}

function DangerZone() {
  const navigate = useNavigate();
  const { logout } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      // The server dropped the session; clear local state and go to the
      // public homepage.
      await logout();
      navigate('/');
    } catch (err) {
      setError(describeApiError(err));
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-gutter-md rounded-md border border-border bg-surface p-gutter-lg sm:flex-row sm:items-center sm:justify-between sm:gap-gutter-lg">
      <div>
        <h2 className="font-title text-title-md text-on-surface">Delete Account</h2>
        <p className="font-body text-body-sm text-on-surface-muted">
          Permanently remove your Coupiefy account and all saved coupons. This action cannot be
          undone.
        </p>
        {error && <p className="mt-1 font-body text-body-sm text-accent-text">{error}</p>}
      </div>
      {confirming ? (
        <div className="flex shrink-0 items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              setError(null);
            }}
            disabled={busy}
            className="rounded-full border border-border bg-surface px-4 py-2 font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy}
            className="rounded-full bg-accent-text px-4 py-2 font-label text-label-md text-on-primary transition-opacity duration-state-change hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Deleting…' : 'Confirm'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="shrink-0 rounded-full border border-border bg-surface px-5 py-2 font-label text-label-md text-accent-text transition-colors duration-state-change hover:bg-accent-tint"
        >
          Delete Account
        </button>
      )}
    </section>
  );
}
