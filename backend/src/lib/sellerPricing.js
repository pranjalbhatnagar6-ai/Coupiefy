'use strict';

/**
 * Seller pricing engine (Upload Coupon form — dashboard Upload Coupon + Earnings).
 *
 * Money contract: integer paise on the wire, EXCEPT `discountValue` for the
 * 'fixed' type, which the verification pipeline (services/verification/rules.js)
 * defines as RUPEES off. 'percent' discountValue is basis points (1% = 100 bps).
 *
 * Verified usable benefit = the benefit a buyer is GUARANTEED to receive:
 *   • fixed   → the flat rupee amount off (capped by the form's Maximum
 *               Discount Amount, when provided).
 *   • percent → discount% × minimum qualifying purchase, capped by Maximum
 *               Discount Amount. The "UP TO" cap itself is NEVER treated as
 *               guaranteed (brief: "Do not assume 'UP TO' discount or maximum
 *               cashback is guaranteed benefit").
 *
 * If the benefit cannot be reliably derived (verifiable=false), the coupon
 * must be routed to Pending Review — never auto-approve a price for it.
 *
 * All enforcement (70% sell-price cap) happens server-side: coupon.service
 * re-runs this at submit time and rejects any sellPrice above maxSellPricePaise.
 */

const { sellerCommissionPaise } = require('./paise');

/** Max allowed selling price = 70% of the verified usable benefit (configurable constant). */
const SELLER_PRICE_CAP_BPS = 7000; // 70% in basis points

/**
 * Compute the verified usable benefit and backend-approved maximum sell price.
 *
 * Supports four discount types:
 *   • 'fixed'    — flat rupees off
 *   • 'percent'  — discount% × minimum qualifying purchase, capped by "Upto"
 *   • 'cashback' — cashback counted SEPARATELY from instant discounts; only
 *                  verified when the seller has provided cashback conditions
 *                  (spec item 4: never treat as guaranteed instant savings
 *                  without verifying its conditions)
 *   • 'combined' — "Discount + Cashback": instant-discount benefit + verified
 *                  cashback benefit; both must be verifiable, otherwise the
 *                  coupon routes to Pending Review.
 *
 * @param {object} p
 * @param {'percent'|'fixed'|'cashback'|'combined'} p.discountType
 * @param {number} p.discountValue   rupees off (fixed) | basis points (percent)
 * @param {number} [p.maxDiscountPaise]  form "Maximum Discount Amount" in paise (0/undefined = no cap)
 * @param {number} [p.minPurchasePaise]  form "Minimum Purchase Amount" in paise (0/undefined = none)
 * @param {'percent'|'fixed'} [p.discountValueType]  for 'combined': instant-portion type ('percent'|'fixed')
 * @param {number} [p.cashbackValue]   rupees (flat) or basis points (percent) for the cashback portion
 * @param {'percent'|'flat'} [p.cashbackType]   how to interpret `cashbackValue`
 * @param {string} [p.cashbackConditions]  T&C/conditions for the cashback (required for it to count)
 * @param {number} [p.cashbackMaxPaise]  optional "upto" cap for the cashback portion, in paise
 * @returns {{
 *   verifiable: boolean,
 *   benefitPaise: number|null,
 *   maxSellPricePaise: number|null,
 *   commissionPaise: number|null,
 *   sellerRevenuePaise: number|null,
 *   instantBenefitPaise: number|null,
 *   cashbackBenefitPaise: number|null,
 *   cashbackVerified: boolean,
 * }}
 */
function computeSellerPricing({
  discountType,
  discountValue,
  maxDiscountPaise,
  minPurchasePaise,
  discountValueType,
  cashbackValue,
  cashbackType,
  cashbackConditions,
  cashbackMaxPaise,
}) {
  const capPaise =
    Number.isSafeInteger(maxDiscountPaise) && maxDiscountPaise > 0 ? maxDiscountPaise : null;

  // --- Instant-discount portion (fixed/percent, or the instant half of 'combined') ---
  const instantType =
    discountType === 'combined' ? (discountValueType === 'fixed' ? 'fixed' : 'percent') : discountType;

  let instantBenefitPaise = null;
  if (instantType === 'fixed' && Number.isFinite(discountValue) && discountValue > 0) {
    // Flat ₹ off is guaranteed for the buyer — convert rupees → paise.
    const flatPaise = Math.round(discountValue * 100);
    instantBenefitPaise = capPaise != null ? Math.min(flatPaise, capPaise) : flatPaise;
  } else if (
    instantType === 'percent' &&
    Number.isSafeInteger(discountValue) &&
    discountValue > 0 &&
    discountValue <= 10000 &&
    Number.isSafeInteger(minPurchasePaise) &&
    minPurchasePaise > 0
  ) {
    // Guaranteed benefit = discount% × minimum qualifying cart, capped by the
    // stated maximum discount. Without a min purchase the actual benefit is
    // unknowable ("20% off" of a ₹10 cart is ₹2) → left null → Pending Review.
    const atMinCart = Math.floor((minPurchasePaise * discountValue) / 10000);
    instantBenefitPaise = capPaise != null ? Math.min(atMinCart, capPaise) : atMinCart;
  }

  // --- Cashback portion, computed separately and only when conditions exist ---
  const cashbackVerified =
    typeof cashbackConditions === 'string' && cashbackConditions.trim().length > 0;

  let cashbackBenefitPaise = null;
  if ((discountType === 'cashback' || discountType === 'combined') && cashbackVerified) {
    const capForCashback =
      Number.isSafeInteger(cashbackMaxPaise) && cashbackMaxPaise > 0 ? cashbackMaxPaise : null;

    if (
      cashbackType === 'percent' &&
      Number.isSafeInteger(cashbackValue) &&
      cashbackValue > 0 &&
      cashbackValue <= 10000 &&
      Number.isSafeInteger(minPurchasePaise) &&
      minPurchasePaise > 0
    ) {
      const atMinCart = Math.floor((minPurchasePaise * cashbackValue) / 10000);
      cashbackBenefitPaise = capForCashback != null ? Math.min(atMinCart, capForCashback) : atMinCart;
    } else if (
      cashbackType === 'flat' &&
      Number.isFinite(cashbackValue) &&
      cashbackValue > 0
    ) {
      const flatPaise = Math.round(cashbackValue * 100);
      cashbackBenefitPaise = capForCashback != null ? Math.min(flatPaise, capForCashback) : flatPaise;
    }
  }

  // --- Total verified usable benefit ---
  let benefitPaise;
  if (discountType === 'cashback') {
    benefitPaise = cashbackBenefitPaise; // verifiable only when conditions present + numbers complete
  } else if (discountType === 'combined') {
    // "Instant + verified cashback" — both portions must be verified, or the
    // whole combined benefit is not verifiable → Pending Review.
    benefitPaise =
      instantBenefitPaise != null && cashbackBenefitPaise != null
        ? instantBenefitPaise + cashbackBenefitPaise
        : null;
  } else {
    benefitPaise = instantBenefitPaise;
  }

  if (benefitPaise == null || benefitPaise <= 0) {
    return {
      verifiable: false,
      benefitPaise: null,
      maxSellPricePaise: null,
      commissionPaise: null,
      sellerRevenuePaise: null,
      instantBenefitPaise,
      cashbackBenefitPaise: cashbackVerified ? cashbackBenefitPaise : null,
      cashbackVerified,
    };
  }

  const maxSellPricePaise = Math.floor((benefitPaise * SELLER_PRICE_CAP_BPS) / 10000);
  return {
    verifiable: true,
    benefitPaise,
    maxSellPricePaise,
    commissionPaise: null,
    sellerRevenuePaise: null,
    instantBenefitPaise,
    cashbackBenefitPaise: cashbackVerified ? cashbackBenefitPaise : null,
    cashbackVerified,
  };
}

/**
 * Commission (18% platform fee) and seller revenue for a chosen sell price in paise.
 * Used for the live calculator snapshot and for the audit payload at submit.
 */
function sellerRevenueFor(sellPricePaise) {
  const commissionPaise = sellerCommissionPaise(sellPricePaise);
  return { commissionPaise, sellerRevenuePaise: sellPricePaise - commissionPaise };
}

module.exports = { computeSellerPricing, sellerRevenueFor, SELLER_PRICE_CAP_BPS };
