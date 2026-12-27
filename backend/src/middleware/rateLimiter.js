'use strict';

/**
 * In-memory rate limiter (roadmap G4 / SECURITY S4).
 *
 * Two key namespaces:
 *   - per-IP:      keyed on the client address (x-forwarded-for aware)
 *   - per-account: keyed on an identifier the SERVER resolves from
 *                  validated input (`req.rateLimitKey`). The client never
 *                  chooses its own key. It is stored hashed — no PII.
 *
 * A fixed-window bucket is sufficient at this scale; state is
 * per-process by design (no Redis mandate in the roadmap).
 *
 * The G4 gate ("5th OTP resend within a minute is rate-limited") is met
 * by applying a 4-per-minute limiter to the resend-triggering routes
 * (signup re-issues the OTP, forgot-password issues a reset code).
 */

const crypto = require('crypto');

function createLimiter({ windowMs, max, namespace }) {
  const buckets = new Map(); // key -> { count, resetAt }

  const sweep = () => {
    const now = Date.now();
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  };

  function check(key) {
    sweep();
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  check._reset = () => buckets.clear();
  check._state = (key) => buckets.get(key);

  return (req, res, next) => {
    let key;
    if (namespace === 'account') {
      // Set server-side from validated input (e.g. normalised email).
      if (!req.rateLimitKey) return next(); // unidentifiable: per-IP governs
      key =
        'acc_' +
        crypto.createHash('sha256').update(String(req.rateLimitKey).toLowerCase()).digest('hex').slice(0, 32);
    } else {
      const fwd = req.get('x-forwarded-for');
      const raw = fwd ? fwd.split(',')[0].trim() : req.socket.remoteAddress || 'unknown';
      key = 'ip_' + raw;
    }

    const result = check(key);
    if (!result.allowed) {
      res.set('Retry-After', String(result.retryAfterSec));
      return next({
        status: 429,
        code: 'rate_limited',
        message: 'too many requests',
        extra: { retry_after_seconds: result.retryAfterSec },
        name: 'HttpError',
      });
    }
    next();
  };
}

module.exports = { createLimiter };
