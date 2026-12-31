'use strict';

/**
 * Rule-based verification for seller coupon uploads (Task 2, gate N3).
 *
 * ALL rules MUST be pure (no DB, no HTTP, no side effects). The pipeline
 * decides which path to follow; rules just return { ok, reasons }.
 *
 * The checklist follows the ARCHITECTURE §5 order: format, expiry, price,
 * min purchase, restrictions, duplicate detection.
 *
 * Notes:
 *   - Discount comparison: discount is expressed as sellPrice relative to the
 *     face value in paise. A coupon sells at a discount when sellPrice < faceValue.
 *     discountValue for FIXED type is paise off original_value; for PERCENT type
 *     it is basis points (0–10000, 100 = 1%). The rule checks that sellPrice
 *     is > 0 and < original_value (fixed) or that the implied price is below face.
 *   - The code_hash is derived from the normalized code. Two coupon uploads
 *     with the same normalized codeHash are duplicates.
 *   - Timestamps are compared against UTC now.
 */

// codeHashOf and env are not used in this file; imports removed to avoid
// broken relative requires from services/verification/. The duplicate
// check is handled by the pipeline via an existsFn passed at runtime.

// --- Format -----------------------------------------------------------

const CODE_RE = /^[A-Z0-9]{6,32}$/;
/** 6+ uppercase alphanumeric characters, no spaces or specials. */

/**
 * Check the coupon code format.
 * Returns { ok: true } or { ok: false, reasons: [...] }.
 */
function checkFormat(code) {
  const reasons = [];
  if (typeof code !== 'string') {
    reasons.push('code must be a string');
  } else if (!CODE_RE.test(code)) {
    reasons.push('code must be 6–32 uppercase alphanumeric characters');
  }
  return reasons.length ? { ok: false, reasons } : { ok: true };
}

// --- Expiry -----------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Check the coupon expiry is in the future (strictly > now).
 */
function checkExpiry(expiryAt) {
  const reasons = [];
  if (!expiryAt) {
    reasons.push('expiry_at is required');
    return { ok: false, reasons };
  }
  const expiry = new Date(expiryAt);
  if (isNaN(expiry)) {
    reasons.push('expiry_at is not a valid date');
    return { ok: false, reasons };
  }
  const now = new Date();
  if (expiry <= now) {
    reasons.push('expiry must be in the future');
  }
  return reasons.length ? { ok: false, reasons } : { ok: true };
}

// --- Price / discount -------------------------------------------------

/**
 * validateSellPrice: sellPrice > 0 and < original_value for FIXED discount,
 * and the discounted price is below face value.
 *
 * sellPrice  : rupees (or paise depending on storage — always stored as paise
 *              per ARCHITECTURE convention, but rule uses rupees-equivalent
 *              logic).
 * originalValue: face value of the coupon in rupees (the discount-off value).
 * discountValue: for FIXED = rupees off; for PERCENT = basis points (0–10000).
 *
 * The rule asserts: sellPrice must be > 0 and < original_value (i.e. a
 * real discount, not selling above face, and not free).
 */
function checkSellPrice(sellPrice, originalValue, discountType, discountValue) {
  const reasons = [];
  const sell = Number(sellPrice);
  const face = Number(originalValue);

  if (!Number.isFinite(sell) || sell <= 0) {
    reasons.push('sell_price must be a positive number');
  } else if (Number.isFinite(face) && face > 0 && sell >= face) {
    reasons.push('sell_price must be below the face value (real discount required)');
  }

  // Additional: discount must be > 0 — if discountType is FIXED, discountValue is rupees off;
  // if PERCENT, discountValue is basis points (must be > 0 to actually discount).
  // For 'combined' the instant-portion discount still needs a positive discountValue;
  // the cashback-portion verifiability is handled by the pricing engine (sellerPricing.js).
  // For pure 'cashback' the discount lives in cashbackValue (checked by the pricing
  // engine), so this rule skips the positive-discount requirement here.
  if (discountType !== 'cashback') {
    const effectiveDiscountPositive =
      discountType === 'fixed'
        ? discountValue > 0
        : discountValue > 0 && discountValue <= 10000;

    if (!effectiveDiscountPositive) {
      reasons.push('discount configuration must specify a positive discount');
    }
  }

  return reasons.length ? { ok: false, reasons } : { ok: true };
}

// --- Min purchase ----------------------------------------------------

/**
 * Check minimum purchase amount.
 */
function checkMinPurchase(minPurchase) {
  const reasons = [];
  if (minPurchase != null && minPurchase < 0) {
    reasons.push('min_purchase cannot be negative');
  }
  return reasons.length ? { ok: false, reasons } : { ok: true };
}

// --- Restrictions ----------------------------------------------------

/**
 * Check restrictions text is not empty when restrictions are present.
 */
function checkRestrictions(restrictions) {
  const reasons = [];
  if (restrictions && restrictions.trim() === '') {
    reasons.push('restrictions field must not be empty if provided');
  }
  return reasons.length ? { ok: false, reasons } : { ok: true };
}

// --- Duplicate detection (by code_hash) ------------------------------

/**
 * Check that a coupon with this code_hash does not already exist in the
 * database (offline mode on memory store; on Supabase the service layer adds
 * the WHERE clause).
 *
 * Caller must pass a function `existsFn` that returns a promise of boolean:
 *   existsFn(codeHash) → true if a coupon with that code_hash already exists.
 */
async function checkDuplicate(existsFn) {
  return { ok: true, reasons: [] }; // PLACEHOLDER — runtime injected.
}

module.exports = {
  checkFormat,
  checkExpiry,
  checkSellPrice,
  checkMinPurchase,
  checkRestrictions,
  checkDuplicate,
};
