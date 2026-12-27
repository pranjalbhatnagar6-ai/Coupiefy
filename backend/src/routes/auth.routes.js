'use strict';

/**
 * Auth routes (roadmap Phase 1 / ARCHITECTURE §8.1):
 *
 *   POST /api/auth/signup            -> create user, issue email OTP
 *   POST /api/auth/resend-otp        -> re-issue the signup OTP  (rate-limited)
 *   POST /api/auth/verify-otp        -> confirm email, mark user active
 *   POST /api/auth/login             -> email+password, returns session token
 *   POST /api/auth/forgot-password   -> issue reset OTP           (rate-limited)
 *   POST /api/auth/reset-password    -> consume reset OTP, set new password
 *   POST /api/auth/logout            -> drop the session
 *   GET  /api/auth/me                -> current identity (behind verifyToken)
 *
 * Rate limits (G4 / SECURITY S4):
 *   - per-IP:   4 OTP-issues per rolling minute (signup/resend/forgot)
 *   - per-acc:  4 OTP-issues per rolling minute keyed on normalised email
 *   The 5th OTP-issuing call within a minute -> 429.
 *   - login:    5 attempts per 10 min per account (SECURITY A2).
 *
 * No PII in responses other than what the client itself submitted; no PII
 * in logs (SECURITY D).
 */

const express = require('express');
const env = require('../config/env');
const { getAdapter } = require('../services/authService');
const { createLimiter } = require('../middleware/rateLimiter');
const { wrap } = require('../middleware/asyncHandler');
const { verifyToken } = require('../middleware/verifyToken');
const { badRequest } = require('../middleware/errorHandler');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Server-side account key for per-account limiting: the normalised email
 * (the only identity available pre-auth). Set on req.rateLimitKey — the
 * limiter hashes it; no PII ever enters the limiter's state.
 */
function accountKeyFromBody(req) {
  const email = (req.body && req.body.email) || '';
  if (EMAIL_RE.test(email)) req.rateLimitKey = email.toLowerCase();
}

/** 4 issues per rolling minute, per IP (the 5th in a minute is blocked). */
const ipIssueLimiter = createLimiter({ windowMs: 60_000, max: 4, namespace: 'ip' });
/** 4 issues per rolling minute, per account (email). */
const accountIssueLimiter = createLimiter({ windowMs: 60_000, max: 4, namespace: 'account' });
/** 5 logins per 10 minutes per account (SECURITY A2 lockout). */
const accountLoginLimiter = createLimiter({ windowMs: 600_000, max: 5, namespace: 'account' });
/** 25 logins per 10 minutes per IP (coarse DoS brake). */
const ipLoginLimiter = createLimiter({ windowMs: 600_000, max: 25, namespace: 'ip' });

function validateOtpIssuance(req) {
  const { email } = req.body || {};
  if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
    throw badRequest('a valid email address is required');
  }
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw badRequest('password must be 8-128 characters');
  }
}

function validateCode(code) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    throw badRequest('otp must be exactly 6 digits');
  }
}

const adapter = getAdapter();

// POST /api/auth/signup ------------------------------------------------
router.post(
  '/signup',
  (req, res, next) => {
    // Resolve the per-IP limiter BEFORE the account key is known.
    ipIssueLimiter(req, res, () => {
      accountKeyFromBody(req);
      accountIssueLimiter(req, res, next);
    });
  },
  wrap(async (req, res) => {
    validateOtpIssuance(req);
    const { email, password, fullName } = req.body;
    validatePassword(password);
    const result = await adapter.signup({ email, password, fullName: fullName || null });
    res.status(201).json({
      message: 'account created; verification otp sent to your email',
      user: result.user,
      ...(result.dev_only ? { dev_only: result.dev_only } : {}), // dev adapter only; absent in supabase/prod
    });
  })
);

// POST /api/auth/resend-otp --------------------------------------------
// G4: the 5th issue within a minute (signup x4 or any mix) -> 429.
router.post(
  '/resend-otp',
  (req, res, next) => {
    ipIssueLimiter(req, res, () => {
      accountKeyFromBody(req);
      accountIssueLimiter(req, res, next);
    });
  },
  wrap(async (req, res) => {
    validateOtpIssuance(req);
    const { email } = req.body;
    const result = await adapter.resendOtp({ email });
    res.json({
      message: 'a new verification code has been sent',
      ...(result.dev_only ? { dev_only: result.dev_only } : {}),
    });
  })
);

// POST /api/auth/verify-otp ---------------------------------------------
router.post(
  '/verify-otp',
  wrap(async (req, res) => {
    validateOtpIssuance(req);
    validateCode(req.body.code);
    const { email, code } = req.body;
    const { user } = await adapter.verifyOtp({ email, code });
    res.json({ message: 'email verified', user });
  })
);

// POST /api/auth/login ---------------------------------------------------
router.post(
  '/login',
  ipLoginLimiter,
  (req, res, next) => {
    accountKeyFromBody(req);
    accountLoginLimiter(req, res, next);
  },
  wrap(async (req, res) => {
    validateOtpIssuance(req);
    const { email, password } = req.body;
    if (typeof password !== 'string' || password.length === 0) {
      throw badRequest('password is required');
    }
    const result = await adapter.login({ email, password });
    res.json(result);
  })
);

// POST /api/auth/forgot-password ----------------------------------------
router.post(
  '/forgot-password',
  (req, res, next) => {
    ipIssueLimiter(req, res, () => {
      accountKeyFromBody(req);
      accountIssueLimiter(req, res, next);
    });
  },
  wrap(async (req, res) => {
    validateOtpIssuance(req);
    const { email } = req.body;
    const result = await adapter.forgotPassword({ email });
    // No user-existence oracle: identical body whether or not known.
    res.json({
      message: 'if that email is registered, a reset code has been sent',
      ...(result.dev_only ? { dev_only: result.dev_only } : {}),
    });
  })
);

// POST /api/auth/reset-password -----------------------------------------
router.post(
  '/reset-password',
  wrap(async (req, res) => {
    validateOtpIssuance(req);
    validateCode(req.body.code);
    const { email, code, newPassword } = req.body;
    validatePassword(newPassword);
    await adapter.resetPassword({ email, code, newPassword });
    res.json({ message: 'password updated' });
  })
);

// POST /api/auth/logout ---------------------------------------------------
router.post(
  '/logout',
  verifyToken,
  wrap(async (req, res) => {
    const authHeader = req.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    await adapter.logout({ token });
    res.json({ message: 'signed out' });
  })
);

// GET /api/auth/me --------------------------------------------------------
router.get('/me', verifyToken, wrap(async (req, res) => {
  const me = await adapter.me({ userId: req.auth.userId });
  res.json({ user: me, adapter: env.AUTH_ADAPTER });
}));

module.exports = router;
module.exports._limiterInternals = { ipIssueLimiter, accountIssueLimiter };
