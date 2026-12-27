'use strict';

/**
 * Verification pipeline (ARCHITECTURE §5, §8 endpoint table).
 *
 * Decision table:
 *   PASS all rules + adapter enabled → `verified`   (method='rules+api')
 *   PASS all rules + adapter not enabled → `under_review` (admin queue)
 *   FAIL any rule or adapter error → `rejected`      (reasons recorded)
 *
 * All rules are pure; the runtime injects the `existsFn` for duplicate
 * detection so the pipeline stays adapter-agnostic.
 */

const { checkFormat, checkExpiry, checkSellPrice, checkMinPurchase, checkRestrictions } = require('./rules');
const { codeHashOf } = require('../codeVault');

/**
 * Run the rule-based verification pipeline against a coupon upload.
 *
 * Input:
 *   code                plaintext coupon code (provided once at upload)
 *   expiryAt            ISO-8601 or comparable date string
 *   originalValue       face value (rupees) of the coupon
 *   discountType        'fixed' | 'percent'
 *   discountValue       basis points or rupees off (per type)
 *   sellPrice           rupees the coupon is being sold for
 *   minPurchase         optional minimum purchase (paise or rupees)
 *   restrictions        optional text restrictions
 *   existsFn(codeHash)  → async boolean: true if a coupon with that code_hash
 *                         already exists in the DB (adapter-dependent)
 *
 * Output: { status, reasonCode?, reasons[], method, note }
 *
 * Statuses:
 *   'verified'   — rules all PASS, and adapter confirmed verification
 *   'under_review' — rules all PASS, but no adapter enabled → admin queue
 *   'rejected'   — one or more rules FAIL
 */

async function verifyUpload({
  code,
  expiryAt,
  originalValue,
  discountType,
  discountValue,
  sellPrice,
  minPurchase,
  restrictions,
  adapterEnabled,
  adapterPromise,
  existsFn,
}) {
  const reasons = [];

  // 1. Format
  const fmt = checkFormat(code);
  if (!fmt.ok) {
    reasons.push(...fmt.reasons.map((r) => `format:${r}`));
  }

  // 2. Expiry
  const exp = checkExpiry(expiryAt);
  if (!exp.ok) {
    reasons.push(...exp.reasons.map((r) => `expiry:${r}`));
  }

  // 3. Sell price relative to face value
  const price = checkSellPrice(sellPrice, originalValue, discountType, discountValue);
  if (!price.ok) {
    reasons.push(...price.reasons.map((r) => `price:${r}`));
  }

  // 4. Min purchase
  const min = checkMinPurchase(minPurchase);
  if (!min.ok) {
    reasons.push(...min.reasons.map((r) => `minPurchase:${r}`));
  }

  // 5. Restrictions
  const res = checkRestrictions(restrictions);
  if (!res.ok) {
    reasons.push(...res.reasons.map((r) => `restrictions:${r}`));
  }

  // 6. Duplicate detection (adapter-dependent)
  if (adapterEnabled && existsFn) {
    const codeHash = codeHashOf(code);
    const exists = await existsFn(codeHash);
    if (exists) {
      reasons.push('duplicate: a coupon with this code already exists');
    }
  }

  // --- Decision ---
  if (reasons.length > 0) {
    return {
      status: 'rejected',
      reasonCode: reasons[0].split(':')[0],
      reasons,
      method: 'rules', // not adapter-confirmed
    };
  }

  // All rules passed
  if (adapterEnabled && adapterPromise) {
    // Adapter verified — the caller provides a promise that resolves when the
    // external API has confirmed. For MVP all adapters are disabled, so we
    // never hit this branch without explicit enable.
    await adapterPromise; // resolve any side-effects
    return {
      status: 'verified',
      reasonCode: 'rules+api',
      reasons: [],
      method: 'rules+api',
    };
  }

  // All rules passed, but no adapter → admin review queue
  return {
    status: 'under_review',
    reasonCode: 'rules-only',
    reasons: [],
    method: 'rules',
  };
}

module.exports = { verifyUpload };
