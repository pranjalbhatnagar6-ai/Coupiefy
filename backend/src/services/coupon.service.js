'use strict';

/**
 * Coupon service (Task 2, gates N3–N4).
 *
 * All DB calls go through the adapter-agnostic db.js. The service handles:
 *   • createDraft — encrypt code once, run rule-based verification, pipe
 *     to the correct status (listed / under_review / rejected).
 *   • list/search projections — NEVER include the plaintext code field.
 *   • seller own-coupons (owner-gated)
 *   • PATCH while pending|rejected
 *   • Code hash dedupe
 */

const { getDb } = require('../services/db');
const { encryptCode, codeHashOf } = require('../services/codeVault');
const { verifyUpload } = require('../services/verification/pipeline');
const { verifyToken, requireRole } = require('../middleware/verifyToken');

/**
 * paise-on-wire (ARCHITECTURE §money contract): `sellPrice` arrives as integer
 * paise and is stored as-is. No rupees→paise conversion here — rupee display
 * is a purely presentational frontend concern.
 */
function paiseOf(value) {
  const p = Number(value);
  if (!Number.isSafeInteger(p) || p <= 0) {
    throw new Error('sellPrice must be a positive integer (paise)');
  }
  return p;
}
const { badRequest, conflict, unauthorized, notFound, forbidden, internalError } = require('../middleware/errorHandler');

/**
 * Run the rule-based verification pipeline against a coupon upload.
 * Maps pipeline status → DB status and method per ARCHITECTURE §5:
 *   verified   → status='verified', method='rules+api'
 *   under_review → status='under_review', method='rules'
 *   rejected   → status='rejected', method='rules'
 */
async function runVerification({ code, expiryAt, originalValue, discountType, discountValue, sellPrice, minPurchase, restrictions, adapterEnabled, adapterPromise, existsFn }) {
  return verifyUpload({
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
  });
}

/**
 * Resolve a merchant slug → numeric merchantId via db.merchantBySlug.
 * If slug not found, return null.
 */
async function resolveMerchantId(merchantSlug, db) {
  if (!merchantSlug) return null;
  const resolved = await db.merchantBySlug(merchantSlug);
  return resolved ? Number(resolved.id) : null;
}

async function createDraft(req, res) {
  try {
    // req.user set by verifyToken middleware; req.body has the upload fields.
    const user = req.auth.userId;
    if (!user) {
      throw new Error('authentication required');
    }

    const {
      code,
      title,
      description,
      discountType,
      discountValue,
      originalValue,
      sellPrice,
      minPurchase,
      restrictions,
      applicableTo,
      merchantId,
      expiryAt,
      eligibility,
      maxDiscount,
      termsConditions,
      evidenceImageUrl,
      discountValueType,
      cashbackValue,
      cashbackType,
      cashbackConditions,
      cashbackMax,
    } = req.body;

    if (!code || typeof code !== 'string') {
      throw new Error('coupon code is required');
    }

    // Screenshot guard: evidenceImageUrl arrives as a base64 data-URL inside the
    // JSON body (100kb limit). Enforce the budget server-side with a clear error
    // (the raw body-limit error would be an opaque 413). Stored privately —
    // never included in public projections.
    const MAX_EVIDENCE_CHARS = 60_000; // ≈45KB binary after base64 overhead
    if (evidenceImageUrl != null) {
      if (typeof evidenceImageUrl !== 'string') {
        throw new Error('evidence image must be a data URL string');
      }
      if (evidenceImageUrl.length > MAX_EVIDENCE_CHARS) {
        throw new Error('evidence image is too large (max ~45KB after encoding)');
      }
      if (evidenceImageUrl !== '' && !/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(evidenceImageUrl)) {
        throw new Error('evidence image must be a base64 data URL (png/jpeg/webp/gif)');
      }
    }

    // 1. AES-256-GCM encrypt the plaintext ONCE (captured only here).
    const vault = encryptCode(code);

    // 2. Get db adapter and resolve merchant config.
    const db = getDb();
    const merchantIdNum = await resolveMerchantId(merchantId, db);

    // 3. Duplicate check — adapter-dependent; on memory store we scan code_hash.
    const dbMemory = getDb(); // this gives us memory impl
    const existing = await dbMemory.couponsByCodeHash(vault.codeHash, null);
    if (existing.length > 0) {
      throw new Error('duplicate: a coupon with this code already exists');
    }

    // 4. Compute verified usable benefit and max allowed selling price server-side
//    via the shared pricing engine. Enforces the 70% cap; never assumes
//    "UP TO" discount is guaranteed. If the benefit cannot be reliably derived
//    (e.g. percent discount without a minimum purchase), the coupon is NOT
//    hard-rejected on price — it flows to the pipeline which routes it to
//    under_review (Pending Review) for manual approval of the price.
const { computeSellerPricing, sellerRevenueFor } = require('../lib/sellerPricing');
    const maxDiscountPaise = maxDiscount != null && Number(maxDiscount) > 0 ? Math.round(Number(maxDiscount)) : 0;
    const minPurchasePaise = minPurchase != null && Number(minPurchase) > 0 ? Math.round(Number(minPurchase)) : 0;
    const cashbackMaxPaise = cashbackMax != null && Number(cashbackMax) > 0 ? Math.round(Number(cashbackMax)) : 0;
    const pricing = computeSellerPricing({
      discountType,
      discountValue: typeof discountValue === 'number' ? discountValue : 0,
      maxDiscountPaise,
      minPurchasePaise,
      discountValueType,
      cashbackValue: typeof cashbackValue === 'number' ? cashbackValue : 0,
      cashbackType: cashbackType || 'percent',
      cashbackConditions: typeof cashbackConditions === 'string' ? cashbackConditions : null,
      cashbackMaxPaise,
    });
    const sellPricePaise = paiseOf(sellPrice);
    if (pricing.verifiable && sellPricePaise > pricing.maxSellPricePaise) {
      throw new Error(`sellPrice exceeds the backend-approved maximum of ₹${Math.floor(pricing.maxSellPricePaise / 100)} (70% of verified usable benefit ₹${Math.floor(pricing.benefitPaise / 100)})`);
    }
    const { commissionPaise: commissionPaiseVal, sellerRevenuePaise } = sellerRevenueFor(sellPricePaise);

    // 5. Run the rule pipeline.
    const pipelineResult = await runVerification({
      code,
      expiryAt,
      originalValue,
      discountType,
      discountValue,
      sellPrice,
      minPurchase,
      restrictions,
      adapterEnabled: false, // all adapters DISABLED per MVP
      adapterPromise: undefined,
      existsFn: async (codeHash) => existing.length > 0,
    });

    // 6. Map pipeline status → DB status per ARCHITECTURE §5:
    //    verified   → status='verified'   (method='rules+api')
    //    under_review → status='under_review' (method='rules')
    //    rejected   → status='rejected'    (method='rules')
    let dbStatus, method;
    if (pipelineResult.status === 'rejected') {
      dbStatus = 'rejected';
      method = 'rules';
    } else if (pipelineResult.status === 'under_review') {
      dbStatus = 'under_review';
      method = 'rules';
    } else {
      // verified
      dbStatus = 'verified';
      method = 'rules+api';
    }

    // 7. Persist via the db service (memory or supabase) — include new fields.
    const coupon = await db.createCoupon({
      sellerId: user,
      merchantId: merchantIdNum,
      codeCiphertext: vault.codeCiphertext,
      codeIv: vault.codeIv,
      codeHash: vault.codeHash,
      title,
      description,
      discountType,
      discountValue,
      originalValue,
      sellPrice: sellPricePaise,
      minPurchase: minPurchase != null ? Number(minPurchase) : 0,
      restrictions,
      applicableTo,
      expiryAt,
      status: dbStatus,
      verificationStatus: { method, reasons: pipelineResult.reasons },
      fraudFlags: {},
      // New fields for the pricing engine and eligibility
      eligibility: eligibility || null,
      maxDiscount: maxDiscount != null ? Number(maxDiscount) : null,
      termsConditions: termsConditions || null,
      evidenceImageUrl: evidenceImageUrl || null,
      discountValueType: discountValueType || null,
      cashbackValue: typeof cashbackValue === 'number' ? cashbackValue : null,
      cashbackType: cashbackType || null,
      cashbackConditions: typeof cashbackConditions === 'string' ? cashbackConditions : null,
      cashbackMax: cashbackMax != null ? Number(cashbackMax) : null,
    });

    // 8. Audit the creation event — never log the plaintext code.
    const db2 = getDb();
    await db2.insertAuditLog({
      actorId: user,
      action: 'coupon_create',
      targetType: 'coupon',
      targetId: coupon.id,
      payload: { method, status: dbStatus, reasonCount: pipelineResult.reasons.length, commissionPaise: commissionPaiseVal, sellerRevenuePaise, instantBenefitPaise: pricing.instantBenefitPaise ?? null, cashbackBenefitPaise: pricing.cashbackBenefitPaise ?? null, cashbackVerified: pricing.cashbackVerified ?? false },
      ip: req.ip,
    });

    // 9. Respond: NO code field in the public projection.
    return res.json({
      id: coupon.id,
      title: coupon.title,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      originalValue: coupon.originalValue,
      sellPrice: coupon.sellPrice,
      minPurchase: coupon.minPurchase,
      restrictions: coupon.restrictions,
      applicableTo: coupon.applicableTo,
      expiryAt: coupon.expiryAt,
      status: coupon.status,
      verificationStatus: coupon.verificationStatus,
      // Expose eligibility, maxDiscount, termsConditions, evidenceImageUrl to the owner (seller)
      eligibility: coupon.eligibility,
      maxDiscount: coupon.maxDiscount,
      termsConditions: coupon.termsConditions,
      evidenceImageUrl: coupon.evidenceImageUrl,
      discountValueType: coupon.discountValueType ?? null,
      cashbackValue: coupon.cashbackValue ?? null,
      cashbackType: coupon.cashbackType ?? null,
      cashbackConditions: coupon.cashbackConditions ?? null,
      cashbackMax: coupon.cashbackMax ?? null,
    });
  } catch (err) {
    if (err.message && err.message.startsWith('coupon code')) {
      const errObj = badRequest(err.message, 'invalid_code');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (err.message === 'duplicate: a coupon with this code already exists') {
      const errObj = conflict('a coupon with this code already exists', 'duplicate_code');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (err.message.startsWith('sellPrice must')) {
      const errObj = badRequest(err.message, 'invalid_sell_price');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (err.message.startsWith('evidence image')) {
      const errObj = badRequest(err.message, 'invalid_evidence_image');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (err.message && err.message.includes('exceeds the backend-approved maximum')) {
      const errObj = badRequest(err.message, 'sell_price_exceeds_maximum');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (err.message === 'authentication required') {
      const errObj = unauthorized('authentication required', 'unauthorized');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    console.error('[coupon create error]', err);
    const err2 = internalError('server error', 'internal_error');
    return res.status(err2.status).type('application/problem+json').json({
      title: err2.message, status: err2.status, code: err2.code, ...err2.extra,
    });
  }
}

async function listCouponsPublic(req, res) {
  try {
    const db = getDb();
    const filter = { ...req.query };

    // Remove internal / auth fields from public list.
    delete filter._limit;
    delete filter._page;

    const rows = await db.listCoupons(filter);

    // Public projection: omit codeCiphertext, codeIv, codeHash.
    const safe = rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description || null,
      discountType: r.discountType,
      discountValue: r.discountValue,
      originalValue: r.originalValue,
      sellPrice: r.sellPrice,
      minPurchase: r.minPurchase,
      restrictions: r.restrictions,
      applicableTo: r.applicableTo,
      expiryAt: r.expiryAt,
      status: r.status,
      merchant: r.merchantId ? { id: r.merchantId, name: null } : null,
      verificationStatus: r.verificationStatus,
    }));

    return res.json(safe);
  } catch (err) {
    console.error('[list coupons error]', err);
    const { internalError } = require('../middleware/errorHandler');
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
}

async function detailCouponPublic(req, res) {
  try {
    const db = getDb();
    const coupon = await db.couponById(req.params.id);
    if (!coupon) {
      const errObj = notFound('coupon not found', 'not_found');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    // Public detail: same fields as list, no code. Merchant projection matches
    // the list shape ({ id, name: null } — name is presentation-only, resolved
    // on the frontend from the seed catalogue).
    return res.json({
      id: coupon.id,
      sellerId: coupon.sellerId,
      merchantId: coupon.merchantId,
      merchant: coupon.merchantId ? { id: coupon.merchantId, name: null } : null,
      title: coupon.title,
      description: coupon.description || null,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      originalValue: coupon.originalValue,
      sellPrice: coupon.sellPrice,
      minPurchase: coupon.minPurchase,
      restrictions: coupon.restrictions,
      applicableTo: coupon.applicableTo,
      expiryAt: coupon.expiryAt,
      status: coupon.status,
      verificationStatus: coupon.verificationStatus,
      fraudFlags: coupon.fraudFlags,
    });
  } catch (err) {
    console.error('[detail coupon error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
}

async function sellerOwnCoupons(req, res) {
  try {
    const user = req.auth.userId;
    const db = getDb();
    const rows = await db.couponsForSeller(user);

    const safe = rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description || null,
      discountType: r.discountType,
      discountValue: r.discountValue,
      originalValue: r.originalValue,
      sellPrice: r.sellPrice,
      minPurchase: r.minPurchase,
      restrictions: r.restrictions,
      applicableTo: r.applicableTo,
      expiryAt: r.expiryAt,
      status: r.status,
      verificationStatus: r.verificationStatus,
    }));

    return res.json(safe);
  } catch (err) {
    console.error('[seller own coupons error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
}

async function editCoupon(req, res) {
  try {
    const user = req.auth.userId;
    const { id } = req.params;
    const { status, ...patch } = req.body;

    // Owner may edit only while status is pending or rejected.
    const db = getDb();
    const coupon = await db.couponById(id);
    if (!coupon) {
      const errObj = notFound('coupon not found', 'not_found');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (coupon.sellerId !== user) {
      const errObj = forbidden('not your coupon', 'forbidden');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    if (!['pending', 'rejected'].includes(coupon.status)) {
      const errObj = badRequest('coupon may be edited only while pending or rejected', 'edit_locked');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    // If editing the code, re-encrypt it (capture plaintext once).
    if (patch.code) {
      const vault = encryptCode(patch.code);
      patch.codeCiphertext = vault.codeCiphertext;
      patch.codeIv = vault.codeIv;
      patch.codeHash = vault.codeHash;
      delete patch.code; // strip plaintext from patch
    }

    const updated = await db.updateCoupon(Number(id), patch);
    if (!updated) {
      const errObj = notFound('coupon not found', 'not_found');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    // Audit the edit event.
    await db.insertAuditLog({
      actorId: user,
      action: 'coupon_edit',
      targetType: 'coupon',
      targetId: updated.id,
      payload: { previousStatus: coupon.status, newStatus: updated.status },
      ip: req.ip,
    });

    return res.json({
      id: updated.id,
      title: updated.title,
      description: updated.description || null,
      discountType: updated.discountType,
      discountValue: updated.discountValue,
      originalValue: updated.originalValue,
      sellPrice: updated.sellPrice,
      minPurchase: updated.minPurchase,
      restrictions: updated.restrictions,
      applicableTo: updated.applicableTo,
      expiryAt: updated.expiryAt,
      status: updated.status,
      verificationStatus: updated.verificationStatus,
    });
  } catch (err) {
    console.error('[edit coupon error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
}

module.exports = { createDraft, listCouponsPublic, detailCouponPublic, sellerOwnCoupons, editCoupon };
