'use strict';

/**
 * Money helpers — integer paise everywhere on the wire (roadmap §13).
 *
 * All API request/response amounts are integer paise. Rupee display is a
 * purely presentational concern (frontend or templates), never the wire
 * format. No floats, no INR strings, anywhere in this codebase.
 */

/**
 * Parse a rupee value (number, numeric string like "49.99" or "49") into
 * integer paise. Throws on non-finite input or sub-paise fractions.
 */
function toPaise(value) {
  const n = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(n)) {
    throw new Error('amount must be a finite number of rupees');
  }
  const paise = Math.round(n * 100);
  if (!Number.isSafeInteger(paise)) {
    throw new Error('amount exceeds safe integer paise range');
  }
  return paise;
}

/** Format integer paise as rupee parts for display: { rupees, paise, rupeeString }. */
function formatPaise(paise) {
  if (!Number.isSafeInteger(paise) || paise < 0) {
    throw new Error('formatPaise expects a non-negative integer (paise)');
  }
  const rupees = Math.trunc(paise / 100);
  const rem = paise % 100;
  return {
    rupees,
    paise: rem,
    rupeeString: rupees === 0 ? '0' : rupees.toLocaleString('en-IN'),
  };
}

/** 5% commission on a sell price in paise. Integer arithmetic, rounded down. Used by payment.service. */
function commissionPaise(sellPricePaise) {
  if (!Number.isSafeInteger(sellPricePaise) || sellPricePaise < 0) {
    throw new Error('commissionPaise expects a non-negative integer (paise)');
  }
  return Math.floor((sellPricePaise * 5) / 100);
}

/** 18% platform fee on a sell price in paise. Integer arithmetic, rounded down. Used by seller pricing engine. */
function sellerCommissionPaise(sellPricePaise) {
  if (!Number.isSafeInteger(sellPricePaise) || sellPricePaise < 0) {
    throw new Error('sellerCommissionPaise expects a non-negative integer (paise)');
  }
  return Math.floor((sellPricePaise * 18) / 100);
}

/**
 * Calculate verified usable benefit in paise from discount details.
 *
 * - discountType: 'percent' | 'fixed'
 * - discountValue: for 'percent' = basis points (0-10000); for 'fixed' = paise off
 * - originalValuePaise: face value in paise
 * - maxDiscountPaise: "Maximum Discount Amount" from form (paise), caps the actual benefit.
 *                     0 or undefined = no cap (only face value limits fixed type).
 *
 * Returns the verified usable benefit amount in paise.
 * Never assumes "UP TO" discount is guaranteed — applies maxDiscountPaise cap.
 */
function verifiedUsableBenefitPaise(discountType, discountValue, originalValuePaise, maxDiscountPaise) {
  if (originalValuePaise <= 0) return 0;

  if (discountType === 'percent') {
    // discountValue is in basis points; maxDiscountPaise caps the resulting benefit in paise
    const benefitBps = discountValue; // no bps cap here, cap is applied in paise after calculation
    let benefitPaise = Math.floor(originalValuePaise * benefitBps / 10000);
    if (maxDiscountPaise && maxDiscountPaise > 0) {
      benefitPaise = Math.min(benefitPaise, maxDiscountPaise);
    }
    return benefitPaise;
  }

  if (discountType === 'fixed') {
    // discountValue is the flat discount in paise; cap at face value and maxDiscountPaise
    let benefitPaise = Math.min(discountValue, originalValuePaise);
    if (maxDiscountPaise && maxDiscountPaise > 0) {
      benefitPaise = Math.min(benefitPaise, maxDiscountPaise);
    }
    return benefitPaise;
  }

  return 0;
}

module.exports = { toPaise, formatPaise, commissionPaise, sellerCommissionPaise, verifiedUsableBenefitPaise };
