'use strict';

/**
 * OTP policy (SECURITY A / roadmap G4):
 *   - 6 digits
 *   - single-use
 *   - 10-minute TTL
 *   - max 3 verification attempts per code
 * Resend pacing (1/min) is enforced by the route-level rate limiter,
 * NOT here — keep the policy (a code) separate from the limiter (a window).
 */

const crypto = require('crypto');

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 3;

function generateOtp() {
  // 6 digits, rejection-sampled to avoid modulo bias.
  const max = Math.floor(0xffffffff / 1e6) * 1e6;
  let code;
  do {
    code = crypto.randomInt(0, 0xffffffff);
  } while (code >= max);
  return String(100000 + (code % 100000)); // leading digit never 0
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

function isValidShape(code) {
  return typeof code === 'string' && /^\d{6}$/.test(code);
}

module.exports = {
  OTP_TTL_MS,
  MAX_ATTEMPTS,
  generateOtp,
  hashOtp,
  isValidShape,
};
