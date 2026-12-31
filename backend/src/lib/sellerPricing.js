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
 * @param {object} p
 * @param {'percent'|'fixed'} p.discountType
 * @param {number} p.discountValue   rupees off (fixed) | basis points (percent)
 * @param {number} [p.maxDiscountPaise]  form "Maximum Discount Amount" in paise (0/undefined = no cap)
 * @param {number} [p.minPurchasePaise]  form "Minimum Purchase Amount" in paise (0/undefined = none)
 * @returns {{
 *   verifiable: boolean,
 *   benefitPaise: number|null,
 *   maxSellPricePaise: number|null,
 *   commissionPaise: number|null,
 *   sellerRevenuePaise: number|null,
 * }}
 */
function computeSellerPricing({ discountType, discountValue, maxDiscountPaise, minPurchasePaise }) {
  const capPaise =
    Number.isSafeInteger(maxDiscountPaise) && maxDiscountPaise > 0 ? maxDiscountPaise : null;

  let benefitPaise = null;
  if (discountType === 'fixed' && Number.isFinite(discountValue) && discountValue > 0) {
    // Flat ₹ off is guaranteed for the buyer — convert rupees → paise.
    const flatPaise = Math.round(discountValue * 100);
    benefitPaise = capPaise != null ? Math.min(flatPaise, capPaise) : flatPaise;
  } else if (
    discountType === 'percent' &&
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
    benefitPaise = capPaise != null ? Math.min(atMinCart, capPaise) : atMinCart;
  }

  if (benefitPaise == null || benefitPaise <= 0) {
    return {
      verifiable: false,
      benefitPaise: null,
      maxSellPricePaise: null,
      commissionPaise: null,
      sellerRevenuePaise: null,
    };
  }

  const maxSellPricePaise = Math.floor((benefitPaise * SELLER_PRICE_CAP_BPS) / 10000);
  return {
    verifiable: true,
    benefitPaise,
    maxSellPricePaise,
    commissionPaise: null,
    sellerRevenuePaise: null,
  };
}

/**
 * Commission (8%) and seller revenue for a chosen sell price in paise.
 * Used for the live calculator snapshot and for the audit payload at submit.
 */
function sellerRevenueFor(sellPricePaise) {
  const commissionPaise = sellerCommissionPaise(sellPricePaise);
  return { commissionPaise, sellerRevenuePaise: sellPricePaise - commissionPaise };
}

module.exports = { computeSellerPricing, sellerRevenueFor, SELLER_PRICE_CAP_BPS };
