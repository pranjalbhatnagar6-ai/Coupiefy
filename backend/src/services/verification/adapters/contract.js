'use strict';

/**
 * Adapter contract (ARCHITECTURE §5).
 *
 * Every merchant adapter must implement this exact shape so the pipeline
 * can call it uniformly. The default in MVP returns { ok: false, reasons:
 * ['adapter disabled'] } — only a later phase plugs in real APIs.
 *
 * Contract:
 *   verify(code, metadata?) → Promise<{ ok: boolean, reasons?: string[] }>
 *
 *   code: the plaintext coupon code (provided once; after this call the
 *         caller must NOT retain the plaintext beyond this function's return).
 *   metadata: { sellerId, merchantId, originalValue, discountType, discountValue,
 *             sellPrice, minPurchase, restrictions } — the fields the adapter
 *         may need to make its decision.
 *
 *   ok: true → adapter confirmed the coupon is valid.
 *   ok: false → adapter reasons (format, expiry, price, etc. as the merchant
 *     defines). These reasons are forwarded to the rejection path.
 *
 * The frontend and audit log NEVER see the plaintext after upload. The
 * adapter receives it only in-process, validates, and returns a verdict.
 */

module.exports = {
  // Default: adapter disabled (MVP). A later phase replaces this with
  // the real implementation for the merchant.
  async verify(code, metadata) {
    // Never reach here in MVP; the registry checks enabled: false first.
    // But we keep this as the shape every adapter must conform to.
    return { ok: false, reasons: ['merchant adapter not configured'] };
  },
};
