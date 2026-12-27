'use strict';

/**
 * Coupon code vault — AES-256-GCM at rest (Task 2, gate N3).
 *
 * The plaintext code is captured exactly once, at upload time. After that
 * the system stores ONLY:
 *   code_ciphertext  base64( ciphertext || authTag )
 *   code_iv          base64( 12-byte IV )
 *   code_hash        sha256( normalized code ).hex   (for duplicate detection)
 *
 * Decryption happens only in the two authorized surfaces:
 *   1. GET /api/orders/:id/code  — buyer of a paid order (TEST_PLAN T8.1)
 *   2. GET /api/admin/coupons/:id/audit — admin audit view
 * The audit log and every other API response NEVER contain the plaintext.
 */

const crypto = require('crypto');
const env = require('../config/env');

const ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

function key() {
  return Buffer.from(env.CODE_VAULT.keyHex, 'hex');
}

function normalizeCode(raw) {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (!code) return null;
  return code;
}

/** sha256 of the normalized code — the stable identity used for dedupe. */
function codeHashOf(rawCode) {
  const normalized = normalizeCode(rawCode);
  if (normalized === null) return null;
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * Encrypt once. Returns the three storage fields. The caller passes the
 * plaintext exactly once; it must not be logged, echoed or re-stored.
 */
function encryptCode(plaintext) {
  const normalized = normalizeCode(plaintext);
  if (normalized === null) {
    const { badRequest } = require('../middleware/errorHandler');
    throw badRequest('coupon code is required', 'invalid_code');
  }
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key(), iv, { authTagLength: AUTH_TAG_BYTES });
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    codeCiphertext: Buffer.concat([encrypted, authTag]).toString('base64'),
    codeIv: iv.toString('base64'),
    codeHash: codeHashOf(normalized),
  };
}

/**
 * Decrypt for an authorized reader only (paid-order buyer or admin audit).
 * Throws a safe error on tamper/mistake — never leaks the plaintext on
 * failure.
 */
function decryptCode(codeCiphertext, codeIv) {
  if (!codeCiphertext || !codeIv) {
    const { badRequest } = require('../middleware/errorHandler');
    throw badRequest('coupon code vault entry is incomplete', 'code_not_encrypted');
  }
  const raw = Buffer.from(codeCiphertext, 'base64');
  const iv = Buffer.from(codeIv, 'base64');
  if (raw.length <= AUTH_TAG_BYTES || iv.length !== IV_BYTES) {
    const { conflict } = require('../middleware/errorHandler');
    throw conflict('unable to restore coupon code', 'code_vault_error');
  }
  const ciphertext = raw.subarray(0, raw.length - AUTH_TAG_BYTES);
  const authTag = raw.subarray(raw.length - AUTH_TAG_BYTES);
  try {
    const decipher = crypto.createDecipheriv(ALGO, key(), iv, { authTagLength: AUTH_TAG_BYTES });
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    const { conflict } = require('../middleware/errorHandler');
    throw conflict('unable to restore coupon code', 'code_vault_error');
  }
}

module.exports = { encryptCode, decryptCode, codeHashOf, normalizeCode };
