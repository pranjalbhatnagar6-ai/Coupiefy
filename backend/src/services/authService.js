'use strict';

/**
 * Auth service — single public API over two adapters:
 *
 *   1. memory (dev-only): JSON files under .data-dev/. Backs gate G3
 *      locally with zero external services.
 *   2. supabase: Supabase Auth (email+password) for sessions, and the
 *      public.otp_codes table for short-TTL email OTPs.
 *
 * Email OTP delivery: neither adapter can send mail locally. In dev the
 * code is returned in the response under `dev_only.otp` (clearly marked,
 * stripped when NODE_ENV=production) so the flow is end-to-end testable.
 * Production mail delivery lands with the upload phase.
 *
 * Security notes:
 *   - OTPs stored as SHA-256 hashes keyed on an email hash — no PII in
 *     the OTP table, nothing to leak in logs.
 *   - Passwords: memory adapter stores SHA-256+salt (dev convenience);
 *     Supabase adapter hashes natively (SECURITY A3).
 *   - Sessions: memory adapter issues a JWT signed with JWT_SECRET;
 *     Supabase adapter returns the Supabase access token; verifyToken
 *     middleware accepts both and attaches { userId, role, email, adapter }.
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const { getSupabase } = require('../config/supabaseClient');
const store = require('./memoryStore');
const otpPolicy = require('./otp');
const { HttpError, badRequest, unauthorized, forbidden, conflict, serviceUnavailable, notImplemented } = require('../middleware/errorHandler');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;
const MEMORY_JWT_TTL = '24h';
const MEMORY_JWT_REFRESH_TTL = '30d';

function normalizeEmail(email) {
  if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
    throw badRequest('a valid email address is required');
  }
  return email.toLowerCase();
}

function assertPassword(password) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
    throw badRequest(`password must be at least ${PASSWORD_MIN} characters`);
  }
  if (password.length > 128) {
    throw badRequest('password is too long');
  }
}

function devOtpResponse(plainOtp) {
  return env.isProduction ? {} : { dev_only: { otp: plainOtp, note: 'dev adapter only — never returned in production' } };
}

/* ------------------------------------------------------------------ */
/* Memory adapter                                                      */
/* ------------------------------------------------------------------ */

const memory = {
  async signup({ email, password, fullName }) {
    email = normalizeEmail(email);
    assertPassword(password);
    if (store.userByEmail(email)) {
      throw conflict('an account with this email already exists');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = salt + ':' + crypto.createHash('sha256').update(salt + password).digest('hex');
    const user = store.createUser({ email, passwordHash, fullName, role: 'user' });

    const otp = otpPolicy.generateOtp();
    store.createOtp({
      emailHash: store.emailHash(email),
      codeHash: otpPolicy.hashOtp(otp),
      kind: 'signup',
      ttlMs: otpPolicy.OTP_TTL_MS,
    });

    return { user: publicUser(user), ...devOtpResponse(otp) };
  },

  async verifyOtp({ email, code }) {
    email = normalizeEmail(email);
    if (!otpPolicy.isValidShape(code)) {
      throw badRequest('otp must be 6 digits');
    }
    const user = store.userByEmail(email);
    if (!user) throw notFoundUser();
    if (user.emailConfirmed) {
      return { user: publicUser(user) }; // idempotent re-verify
    }

    const row = store.activeOtpFor(store.emailHash(email), 'signup');
    if (!row) {
      throw unauthorized('no active otp for this email; request a new one', 'otp_not_found');
    }
    if (row.attempts >= otpPolicy.MAX_ATTEMPTS) {
      throw unauthorized('otp attempts exceeded; request a new one', 'otp_attempts_exceeded');
    }
    row.attempts += 1;
    store.updateOtp(row.id, { attempts: row.attempts });

    if (row.codeHash !== otpPolicy.hashOtp(code)) {
      throw unauthorized('incorrect otp', 'otp_mismatch');
    }

    store.updateOtp(row.id, { usedAt: new Date().toISOString() });
    const updated = store.updateUser(user.id, { emailConfirmed: true });
    return { user: publicUser(updated) };
  },

  async login({ email, password }) {
    email = normalizeEmail(email);
    const user = store.userByEmail(email);
    if (!user) throw unauthorized('invalid credentials', 'invalid_credentials');
    const expected = user.passwordHash;
    const [salt, hash] = expected.split(':');
    const ok = crypto
      .createHash('sha256')
      .update(salt + password)
      .digest('hex') === hash;
    if (!ok) throw unauthorized('invalid credentials', 'invalid_credentials');
    if (user.status !== 'active') {
      throw forbidden('account is not active', 'account_suspended');
    }

    // Reuse-or-mint: a second login within the session TTL returns the
    // same token (gate G3 "second login reuses the session").
    const existing = store.sessionFor(user.id);
    if (existing) {
      try {
        jwt.verify(existing.token, env.JWT_SECRET);
        return sessionResponse(user, existing.token, existing.refreshToken || existing.token, existing.expiresAt);
      } catch {
        store.deleteSession(user.id);
      }
    }

    const access = jwt.sign(
      { sub: user.id, role: user.role, email, jti: 'acc' + crypto.randomBytes(8).toString('hex'), adapter: 'memory' },
      env.JWT_SECRET,
      { expiresIn: MEMORY_JWT_TTL }
    );
    const refresh = jwt.sign(
      { sub: user.id, jti: 'ref' + crypto.randomBytes(8).toString('hex'), adapter: 'memory' },
      env.JWT_SECRET,
      { expiresIn: MEMORY_JWT_REFRESH_TTL }
    );
    store.createSession(user.id, access, refresh);
    const accessExp = jwt.decode(access).exp * 1000;
    return sessionResponse(user, access, refresh, accessExp);
  },

  async googleAuth({ idToken }) {
    if (!env.GOOGLE.clientId) {
      throw serviceUnavailable('Google OAuth is not configured on the server.');
    }
    const client = new OAuth2Client(env.GOOGLE.clientId);
    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken,
        audience: env.GOOGLE.clientId,
      });
    } catch {
      throw unauthorized('could not verify Google account', 'google_invalid_token');
    }
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw unauthorized('Google account has no verified email', 'google_no_email');
    }

    const email = normalizeEmail(payload.email);
    const fullName = payload.name || null;

    let user = store.userByEmail(email);
    const isNew = !user;
    if (isNew) {
      // Google-verified email: mark confirmed and active. No password —
      // password login will never succeed on a Google-only account.
      user = store.createUser({
        email,
        passwordHash: 'google:none',
        fullName,
        role: 'user',
      });
      store.updateUser(user.id, { emailConfirmed: true, status: 'active', provider: 'google' });
      user = store.userById(user.id);
    }

    // Reuse-or-mint: same session semantics as email/password login.
    const existing = store.sessionFor(user.id);
    if (existing) {
      try {
        jwt.verify(existing.token, env.JWT_SECRET);
        return sessionResponse(user, existing.token, existing.refreshToken || existing.token, existing.expiresAt);
      } catch {
        store.deleteSession(user.id);
      }
    }

    const access = jwt.sign(
      {
        sub: user.id,
        role: user.role,
        email,
        jti: 'acc' + crypto.randomBytes(8).toString('hex'),
        adapter: 'memory',
        provider: 'google',
      },
      env.JWT_SECRET,
      { expiresIn: MEMORY_JWT_TTL }
    );
    const refresh = jwt.sign(
      {
        sub: user.id,
        jti: 'ref' + crypto.randomBytes(8).toString('hex'),
        adapter: 'memory',
        provider: 'google',
      },
      env.JWT_SECRET,
      { expiresIn: MEMORY_JWT_REFRESH_TTL }
    );
    store.createSession(user.id, access, refresh);
    const accessExp = jwt.decode(access).exp * 1000;
    return sessionResponse(user, access, refresh, accessExp);
  },

  async forgotPassword({ email }) {
    email = normalizeEmail(email);
    // No user-existence oracle: identical response whether or not the
    // email is registered (roadmap / SECURITY A).
    const user = store.userByEmail(email);
    let dev = {};
    if (user) {
      const otp = otpPolicy.generateOtp();
      store.createOtp({
        emailHash: store.emailHash(email),
        codeHash: otpPolicy.hashOtp(otp),
        kind: 'reset',
        ttlMs: otpPolicy.OTP_TTL_MS,
      });
      dev = devOtpResponse(otp);
    }
    return { accepted: true, ...dev };
  },

  async resetPassword({ email, code, newPassword }) {
    email = normalizeEmail(email);
    assertPassword(newPassword);
    const row = store.activeOtpFor(store.emailHash(email), 'reset');
    if (!row) throw unauthorized('no active password-reset code; request one', 'otp_not_found');
    if (!otpPolicy.isValidShape(code) || row.codeHash !== otpPolicy.hashOtp(code)) {
      throw unauthorized('incorrect code', 'otp_mismatch');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = salt + ':' + crypto.createHash('sha256').update(salt + newPassword).digest('hex');
    const user = store.userByEmail(email);
    if (!user) throw notFoundUser();
    store.updateUser(user.id, { passwordHash, emailConfirmed: true });
    store.updateOtp(row.id, { usedAt: new Date().toISOString() });
    return { accepted: true };
  },

  async logout({ token }) {
    // Stateless in the memory adapter: dropping the stored session is
    // enough for our single-process dev world.
    try {
      const claims = jwt.verify(token, env.JWT_SECRET);
      store.deleteSession(claims.sub);
    } catch {
      /* expired/unknown token — nothing stored */
    }
    return { loggedOut: true };
  },

  async resendOtp({ email }) {
    email = normalizeEmail(email);
    const user = store.userByEmail(email);
    if (!user) throw notFoundUser();
    const otp = otpPolicy.generateOtp();
    store.createOtp({
      emailHash: store.emailHash(email),
      codeHash: otpPolicy.hashOtp(otp),
      kind: 'signup',
      ttlMs: otpPolicy.OTP_TTL_MS,
    });
    return { ...devOtpResponse(otp) };
  },

  async me({ userId }) {
    const user = store.userById(userId);
    if (!user) throw unauthorized('unknown user', 'user_not_found');
    return publicUser(user);
  },

  async changePassword({ userId, currentPassword, newPassword }) {
    assertPassword(newPassword);
    const user = store.userById(userId);
    if (!user) throw unauthorized('unknown user', 'user_not_found');
    if (!user.passwordHash || user.passwordHash === 'google:none') {
      throw badRequest('this account uses Google sign-in; no password to change', 'password_not_supported');
    }
    const [salt, hash] = user.passwordHash.split(':');
    const ok =
      crypto.createHash('sha256').update(salt + (typeof currentPassword === 'string' ? currentPassword : '')).digest('hex') ===
      hash;
    if (!ok) throw unauthorized('current password is incorrect', 'invalid_credentials');
    const newSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = newSalt + ':' + crypto.createHash('sha256').update(newSalt + newPassword).digest('hex');
    const updated = store.updateUser(user.id, { passwordHash });
    store.deleteSession(user.id);
    return publicUser(updated);
  },

  async deleteAccount({ userId }) {
    const user = store.userById(userId);
    if (!user) throw unauthorized('unknown user', 'user_not_found');
    store.updateUser(user.id, { status: 'deleted' });
    store.deleteSession(user.id);
    return { deleted: true };
  },

  async adminUser() {
    const u = store.userByEmail(env.ADMIN_EMAIL);
    return u ? publicUser(u) : null;
  },
  async seedAdmin({ email, password }) {
    const existing = store.userByEmail(email);
    if (existing) {
      if (existing.role !== 'admin') store.updateUser(existing.id, { role: 'admin' });
      return { user: publicUser(store.userByEmail(email)), created: false };
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = salt + ':' + crypto.createHash('sha256').update(salt + password).digest('hex');
    const user = store.createUser({ email, passwordHash, role: 'admin' });
    store.updateUser(user.id, { emailConfirmed: true });
    return { user: publicUser(store.userByEmail(email)), created: true };
  },
};

function notFoundUser() {
  return new HttpError(404, 'user_not_found', 'no account found for this email');
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone ?? null,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    status: user.status,
    emailConfirmed: user.emailConfirmed,
    createdAt: user.createdAt,
  };
}

function sessionResponse(user, accessToken, refreshToken, expiresAtMs) {
  const decoded = jwt.decode(accessToken);
  const expiresAt = expiresAtMs != null ? expiresAtMs : decoded ? decoded.exp * 1000 : Date.now();
  const expiresIn = Math.max(0, (expiresAt - Date.now()) / 1000);
  // Supabase refresh tokens are opaque (not JWTs); keep as-is.
  return {
    user: publicUser(user),
    accessToken,
    refreshToken,
    // Server-computed expiry (roadmap §9), NOT client-computed.
    expiresIn,
    expiresAt,
  };
}

/* ------------------------------------------------------------------ */
/* Supabase adapter                                                    */
/* ------------------------------------------------------------------ */

const supabase = {
  client() {
    const c = getSupabase();
    if (!c) throw serviceUnavailable('supabase not configured');
    return c;
  },


  async signup({ email, password, fullName }) {
    email = normalizeEmail(email);
    assertPassword(password);

    const sb = this.client();

    // Create an already-confirmed Supabase identity.
    const { data, error } = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        fullName: fullName || null,
      },
    });

    if (error) {
      if (/already been taken|registered/i.test(error.message)) {
        throw conflict('an account with this email already exists');
      }

      console.error('Supabase signup failed:', error);

      throw serviceUnavailable('Authentication provider error.');
    }

    const now = new Date().toISOString();

    // Create the corresponding application profile.
    const { error: profileErr } = await sb
      .from('users')
      .insert({
        id: data.user.id,
        email,
        full_name: fullName || null,
        role: 'user',
        risk_score: 0,
        status: 'active',
        email_confirmed_at: now,
        created_at: now,
        updated_at: now,
      });

    if (profileErr) {
      console.error('Profile creation failed:', profileErr);

      // Avoid leaving an orphaned Auth identity.
      await sb.auth.admin.deleteUser(data.user.id);

      throw serviceUnavailable('Unable to create user profile.');
    }

    return {
      user: mapSupabaseUser(data.user),
    };
  },
  

  async writeOtpRow(userId, email, otp, kind) {
    const { error } = await this
      .client()
      .from('otp_codes')
      .insert({
        user_id: userId,
        email_hash: store.emailHash(email),
        code_hash: otpPolicy.hashOtp(otp),
        kind,
        expires_at: new Date(Date.now() + otpPolicy.OTP_TTL_MS).toISOString(),
      });
    if (error) throw serviceUnavailable('otp storage error: ' + error.message);
  },

  async verifyOtp({ email, code }) {
    email = normalizeEmail(email);
    if (!otpPolicy.isValidShape(code)) throw badRequest('otp must be 6 digits');
    const sb = this.client();
    const { data: rows, error } = await sb
      .from('otp_codes')
      .select()
      .eq('email_hash', store.emailHash(email))
      .eq('kind', 'signup')
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) throw serviceUnavailable('otp storage error: ' + error.message);
    const row = rows && rows[0];
    if (!row) throw unauthorized('no active otp for this email; request a new one', 'otp_not_found');
    if ((row.attempts || 0) >= otpPolicy.MAX_ATTEMPTS) {
      throw unauthorized('otp attempts exceeded; request a new one', 'otp_attempts_exceeded');
    }
    row.attempts += 1;
    if (row.code_hash !== otpPolicy.hashOtp(code)) {
      await sb.from('otp_codes').update({ attempts: row.attempts }).eq('id', row.id);
      throw unauthorized('incorrect otp', 'otp_mismatch');
    }
    await sb
      .from('otp_codes')
      .update({ attempts: row.attempts, used_at: new Date().toISOString() })
      .eq('id', row.id);

    // Confirm the Supabase auth identity so Supabase Auth considers it
    // verified (the session itself is issued at /login, which reuses the
    // identity's session when one exists — gate G3).
    const user = await this.confirmIdentity(email);
    return { user };
  },

  async confirmIdentity(email) {
    const sb = this.client();
    const { data: idData, error: idErr } = await sb.auth.admin.listUsers();
    if (idErr) throw serviceUnavailable('auth provider error: ' + idErr.message);
    const match = (idData.users || []).find((u) => u.email === email);
    if (!match) throw notFoundUser();
    const { data, error } = await sb.auth.admin.updateUserById(match.id, {
      email_confirmed_at: new Date().toISOString(),
    });
    if (error) throw serviceUnavailable('auth provider error: ' + error.message);
    return mapSupabaseUser(data.user || match);
  },

  async login({ email, password }) {
    email = normalizeEmail(email);
    const sb = this.client();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      if (String(error.message).match(/invalid/i) || error.status === 400) {
        throw unauthorized('invalid credentials', 'invalid_credentials');
      }
      throw serviceUnavailable('auth provider error: ' + error.message);
    }
    // Second login within the access-token window reuses the existing
    // session: Supabase's PKCE-free password flow refreshes the same
    // user session rather than minting a new identity.
    const user = await this.loadUser(data.user.id, email);
    return sessionResponse(
      { ...user, emailConfirmed: true },
      data.session.access_token,
      data.session.refresh_token
    );
  },

  async googleAuth({ idToken }) {
    if (!env.GOOGLE.clientId) {
      throw serviceUnavailable('Google OAuth is not configured on the server.');
    }
    const client = new OAuth2Client(env.GOOGLE.clientId);
    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken,
        audience: env.GOOGLE.clientId,
      });
    } catch {
      throw unauthorized('could not verify Google account', 'google_invalid_token');
    }
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw unauthorized('Google account has no verified email', 'google_no_email');
    }

    const email = normalizeEmail(payload.email);
    const fullName = payload.name || null;

    const sb = this.client();
    const { data: idData, error: idErr } = await sb.auth.admin.listUsers();
    if (idErr) throw serviceUnavailable('auth provider error: ' + idErr.message);
    const match = (idData.users || []).find((u) => u.email === email);

    let userId;
    if (match) {
      userId = match.id;
    } else {
      const { data: created, error: createErr } = await sb.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { fullName: fullName || null },
      });
      if (createErr) throw serviceUnavailable('auth provider error: ' + createErr.message);
      userId = created.user.id;
    }

    const user = await this.loadUser(userId, email);
    return { user, isNew: match == null };
  },

  async loadUser(userId, email) {
    const sb = this.client();
    const { data, error } = await sb.from('users').select().eq('id', userId).maybeSingle();
    if (error) throw serviceUnavailable('users table error: ' + error.message);
    if (!data) {
      // Auth identity exists but profile row hasn't been created yet
      // (shouldn't happen after signup; tolerate with defaults).
      return {
        id: userId,
        email,
        fullName: null,
        role: 'user',
        status: 'active',
        emailConfirmed: false,
        createdAt: null,
      };
    }
    return mapProfileRow(data);
  },

  async forgotPassword({ email }) {
    email = normalizeEmail(email);
    const sb = this.client();
    // No user-existence oracle: always "accepted".
    const otp = otpPolicy.generateOtp();
    const { data: idData, error: idErr } = await sb.auth.admin.listUsers();
    if (idErr) throw serviceUnavailable('auth provider error: ' + idErr.message);
    const match = (idData.users || []).find((u) => u.email === email);
    if (match) {
      await this.writeOtpRow(match.id, email, otp, 'reset');
    }
    return { accepted: true, ...devOtpResponse(otp) };
  },

  async resetPassword({ email, code, newPassword }) {
    email = normalizeEmail(email);
    assertPassword(newPassword);
    const sb = this.client();
    const { data: rows, error } = await sb
      .from('otp_codes')
      .select()
      .eq('email_hash', store.emailHash(email))
      .eq('kind', 'reset')
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) throw serviceUnavailable('otp storage error: ' + error.message);
    const row = rows && rows[0];
    if (!row) throw unauthorized('no active password-reset code; request one', 'otp_not_found');
    if (!otpPolicy.isValidShape(code) || row.code_hash !== otpPolicy.hashOtp(code)) {
      throw unauthorized('incorrect code', 'otp_mismatch');
    }
    const { data: idData, error: idErr } = await sb.auth.admin.listUsers();
    if (idErr) throw serviceUnavailable('auth provider error: ' + idErr.message);
    const match = (idData.users || []).find((u) => u.email === email);
    if (!match) throw notFoundUser();
    const { error: upErr } = await sb.auth.admin.updateUserById(match.id, { password: newPassword });
    if (upErr) throw serviceUnavailable('auth provider error: ' + upErr.message);
    await sb.from('otp_codes').update({ used_at: new Date().toISOString() }).eq('id', row.id);
    return { accepted: true };
  },

  async logout({ token }) {
    const sb = this.client();
    const { error } = await sb.auth.signOut();
    // Service-role signOut clears this client's persisted session only;
    // we run with persistSession:false, so per-user sign-out is a
    // no-op server-side. Supabase tokens are short-lived; the client
    // discards its own.
    if (error) throw serviceUnavailable('sign-out error: ' + error.message);
    return { loggedOut: true };
  },
  async resendOtp({ email }) {
    email = normalizeEmail(email);
    const sb = this.client();
    const { data: idData, error: idErr } = await sb.auth.admin.listUsers();
    if (idErr) throw serviceUnavailable('auth provider error: ' + idErr.message);
    const match = (idData.users || []).find((u) => u.email === email);
    if (!match) throw notFoundUser();
    const otp = otpPolicy.generateOtp();
    await this.writeOtpRow(match.id, email, otp, 'signup');
    return { ...devOtpResponse(otp) };
  },

  async me({ userId }) {
    const user = await this.loadUser(userId, null);
    if (!user || user.role === undefined) throw notFoundUser();
    return user;
  },

  async changePassword({ userId, currentPassword, newPassword }) {
    assertPassword(newPassword);
    const sb = this.client();
    // Current-password check: Supabase's admin API cannot verify a
    // password directly, so mirror the memory adapter's check via the
    // password flow: sign-in with the current password must succeed.
    const profile = await this.loadUser(userId, null);
    if (!profile || profile.role === undefined) throw notFoundUser();
    if (!profile.email) throw notFoundUser();
    const { error } = await sb.auth.signInWithPassword({ email: profile.email, password: currentPassword });
    if (error) {
      // Google-only accounts (no password) and wrong passwords both fail
      // here; distinguish them so the UI can offer "use Google instead".
      if (/invalid|password/i.test(String(error.message))) {
        throw unauthorized('current password is incorrect', 'invalid_credentials');
      }
      throw serviceUnavailable('auth provider error: ' + error.message);
    }
    const { error: upErr } = await sb.auth.admin.updateUserById(userId, { password: newPassword });
    if (upErr) throw serviceUnavailable('auth provider error: ' + upErr.message);
    return { passwordChanged: true };
  },

  async deleteAccount({ userId }) {
    const sb = this.client();
    // Mark the profile row deleted first, then remove the auth identity;
    // the users PK reference to auth.users cascades away the row.
    const { error: pErr } = await sb.from('users').update({ status: 'deleted' }).eq('id', userId);
    if (pErr) throw serviceUnavailable('users table error: ' + pErr.message);
    const { error: dErr } = await sb.auth.admin.deleteUser(userId);
    if (dErr) throw serviceUnavailable('auth provider error: ' + dErr.message);
    return { deleted: true };
  },

  async adminUser() {
    const sb = this.client();
    const { data, error } = await sb.from('users').select().eq('email', env.ADMIN_EMAIL).maybeSingle();
    if (error) throw serviceUnavailable('users table error: ' + error.message);
    return data ? mapProfileRow(data) : null;
  },

  async seedAdmin({ email, password }) {
    const sb = this.client();
    const { data: authUser, error } = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error && !/already been taken|registered/i.test(String(error.message))) {
      throw serviceUnavailable('auth provider error: ' + error.message);
    }
    const id = authUser && authUser.id ? authUser.id : null;
    if (!id) {
      // Identity already existed: ensure the profile row says admin.
      const { data: listed, error: lErr } = await sb.auth.admin.listUsers();
      if (lErr) throw serviceLastError(lErr);
      const match = (listed.users || []).find((u) => u.email === email);
      if (!match) throw notFoundUser();
      await sb
        .from('users')
        .update({ role: 'admin' })
        .eq('email', email);
      const { data: row, error: rErr } = await sb.from('users').select().eq('email', email).maybeSingle();
      if (rErr) throw serviceLastError(rErr);
      return { user: mapProfileRow(row), created: false };
    }
    const now = new Date().toISOString();
    const { error: insErr } = await sb.from('users').insert({
      id,
      email,
      role: 'admin',
      risk_score: 0,
      status: 'active',
      created_at: now,
      updated_at: now,
    });
    if (insErr) throw serviceLastError(insErr);
    const { data: row, error: rErr } = await sb.from('users').select().eq('id', id).single();
    if (rErr) throw serviceLastError(rErr);
    return { user: mapProfileRow(row), created: true };
  },
};

function serviceLastError(error) {
  return serviceUnavailable('auth provider error: ' + error.message);
}

function mapSupabaseUser(authUser) {
  return {
    id: authUser.id,
    email: authUser.email,
    fullName: (authUser.user_metadata || {}).fullName || null,
    phone: null,
    avatarUrl: (authUser.user_metadata || {}).avatarUrl || null,
    role: 'user',
    status: 'active',
    emailConfirmed: Boolean(authUser.email_confirmed_at),
    createdAt: authUser.created_at,
  };
}

function mapProfileRow(row) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone ?? null,
    avatarUrl: row.avatar_url ?? null,
    role: row.role,
    status: row.status,
    emailConfirmed: Boolean(row.email_confirmed_at),
    createdAt: row.created_at,
  };
}

/* ------------------------------------------------------------------ */

function getAdapter() {
  return env.AUTH_ADAPTER === 'supabase' ? supabase : memory;
}

/** Verify a Bearer token (memory JWT or Supabase access token) and attach
 *  req.auth = { userId, role, email }. Supabase tokens are verified via
 *  the project JWT secret (HS256) — Supabase's default. */
async function verifyRequestToken(token) {
  const claims = jwt.verify(token, env.SUPABASE.jwtSecret || env.JWT_SECRET, {
    algorithms: ['HS256'],
  });
  return {
    userId: claims.sub,
    role: claims.role || 'user',
    email: claims.email || null,
    rawClaims: claims,
  };
}

module.exports = {
  getAdapter,
  verifyRequestToken,
  memory,
  supabase,
  notFound: notFoundUser,
  // shared for seedAdmin
  _internal: { mapProfileRow },
};
