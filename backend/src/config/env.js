'use strict';

/**
 * Centralised, validated environment configuration.
 *
 * The backend must boot and serve GET /api/health even when no Supabase
 * project is configured (roadmap Phase 0). When Supabase vars are missing
 * and NODE_ENV !== 'production', the auth layer transparently falls back
 * to the in-memory dev adapter so the full signup -> OTP -> login flow
 * can be demonstrated locally (gate G3). In production a memory adapter
 * is a hard startup failure.
 */

const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

const DEV_FALLBACK_JWT_SECRET = 'coupiefy-dev-only-secret-do-not-use-in-prod';

function resolveAuthAdapter() {
  const explicit = (process.env.AUTH_ADAPTER || 'auto').toLowerCase();
  const hasSupabase = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  if (explicit === 'memory') {
    if (isProduction) {
      throw new Error('AUTH_ADAPTER=memory is not allowed in production');
    }
    return 'memory';
  }
  if (explicit === 'supabase') {
    if (!hasSupabase) {
      throw new Error(
        'AUTH_ADAPTER=supabase requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY'
      );
    }
    return 'supabase';
  }
  // auto
  return hasSupabase ? 'supabase' : 'memory';
}

const AUTH_ADAPTER = resolveAuthAdapter();

const env = {
  NODE_ENV,
  isProduction,
  PORT: Number.parseInt(process.env.PORT || '4000', 10),
  // Keep CORS strict: explicit origin list only.
  CORS_ORIGIN: (process.env.CORS_ORIGIN || 'https://coupiefy.vercel.app,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  AUTH_ADAPTER,
  SUPABASE: {
    url: process.env.SUPABASE_URL || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    // Supabase issues auth JWTs signed with the project's JWT secret.
    jwtSecret:
      process.env.SUPABASE_JWT_SECRET ||
      (AUTH_ADAPTER === 'supabase'
        ? (() => {
            throw new Error(
              'SUPABASE_JWT_SECRET is required when AUTH_ADAPTER=supabase ' +
                '(Supabase project settings -> API -> JWT Secret).'
            );
          })()
        : ''),
  },

  // Memory adapter: JWT signed with this secret (dev convenience only).
  JWT_SECRET:
    process.env.JWT_SECRET ||
    (isProduction
      ? (() => {
          throw new Error('JWT_SECRET is required in production');
        })()
      : DEV_FALLBACK_JWT_SECRET),
  USING_DEV_JWT_SECRET: !process.env.JWT_SECRET,

  // Base URLs used by OAuth redirects
  API_BASE_URL: process.env.API_BASE_URL || 'http://localhost:4000',
  FRONTEND_BASE_URL: process.env.FRONTEND_BASE_URL || 'http://localhost:5173',

  // Admin seeding script
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@coupiefy.dev',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'change-me-strong',

  // Google OAuth (web application) — configured in Google Cloud Console.
  // Required: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
  // Redirect URI registered in GCP: http://localhost:4000/api/auth/google/callback
  GOOGLE: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl:
      process.env.GOOGLE_CALLBACK_URL ||
      `${process.env.API_BASE_URL || 'http://localhost:4000'}/api/auth/google/callback`,
  },

  // Coupon code vault (AES-256-GCM). 32-byte key as 64 hex chars.
  // Dev fallback is a fixed local key (never used in production).
  CODE_VAULT: (() => {
    const provided = process.env.CODE_ENCRYPTION_KEY || '';
    if (provided && !/^[0-9a-f]{64}$/i.test(provided)) {
      throw new Error('CODE_ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
    }
    if (provided) {
      return { keyHex: provided.toLowerCase(), usingDevFallback: false };
    }
    if (isProduction) {
      throw new Error('CODE_ENCRYPTION_KEY is required in production');
    }
    const devFallback = crypto
      .createHash('sha256')
      .update('coupiefy-dev-code-vault-key-do-not-use-in-prod')
      .digest('hex');
    return { keyHex: devFallback, usingDevFallback: true };
  })(),

  // Razorpay (test mode in dev; ARCHITECTURE §6). Webhook signature is
  // verified server-side with the webhook secret; the frontend redirect
  // is never trusted.
  RAZORPAY: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
};

module.exports = env;
