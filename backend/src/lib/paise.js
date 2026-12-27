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

/** 5% commission on a sell price in paise. Integer arithmetic, rounded down. */
function commissionPaise(sellPricePaise) {
  if (!Number.isSafeInteger(sellPricePaise) || sellPricePaise < 0) {
    throw new Error('commissionPaise expects a non-negative integer (paise)');
  }
  return Math.floor((sellPricePaise * 5) / 100);
}

module.exports = { toPaise, formatPaise, commissionPaise };
