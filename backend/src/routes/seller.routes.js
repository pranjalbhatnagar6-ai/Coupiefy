'use strict';

/**
 * Seller coupon routes (Task 2, gates N3–N4).
 *
 * All URLs are mounted at /api/seller in app.js (e.g. app.use('/api/seller', sellerRouter)).
 *
 * Endpoints:
 *   POST /api/seller/coupons           — create draft (verifyToken only, no admin role)
 *   GET  /api/seller/coupons           — list own coupons (verifyToken, own only)
 *   PATCH /api/seller/coupons/:id      — edit own coupon while pending|rejected
 *   GET  /api/seller/earnings          — earnings ledger for the authenticated seller
 *   POST /api/seller/withdrawals       — create withdrawal request (admin-processed later phase)
 */

const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/verifyToken');
const {
  createDraft,
  sellerOwnCoupons,
  editCoupon,
} = require('../services/coupon.service');
const { toPaise } = require('../lib/paise');
const { getDb } = require('../services/db');
const { codeHashOf } = require('../services/codeVault');
const { badRequest, conflict, internalError } = require('../middleware/errorHandler');

router.post('/coupons', verifyToken, async (req, res) => {
  await createDraft(req, res);
});

router.get('/coupons', verifyToken, async (req, res) => {
  await sellerOwnCoupons(req, res);
});

router.patch('/coupons/:id', verifyToken, async (req, res) => {
  await editCoupon(req, res);
});

router.get('/earnings', verifyToken, async (req, res) => {
  try {
    const db = getDb();
    const user = req.auth.userId;
    const rows = await db.earningsForSeller(user);
    // Normalize both memory camelCase rows and Supabase snake_case rows.
    // Memory adapter returns camelCase: {id, sellerId, orderId, type, amount, note, createdBy, createdAt}
    // Supabase returns snake_case rows (unmapped) — need to normalize.
    const safe = rows.map((r) => {
      // Ensure type is always present
      const type = r.type || r.type;
      return {
        id: r.id,
        type: type,
        amount: r.amount,
        note: r.note,
        createdAt: r.createdAt || r.created_at,
        // Per-projection fields — normalize both shapes.
        sale_credit: r.sale_credit !== undefined ? r.sale_credit : (type === 'sale_credit' ? r.amount : null),
        commission_debit: r.commission_debit !== undefined ? r.commission_debit : (type === 'commission_debit' ? r.amount : null),
        refund_reversal: r.refund_reversal,
        withdrawal_debit: r.withdrawal_debit,
        adjustment: r.adjustment,
        coupon_id: r.coupon_id,
        order_id: r.order_id,
      };
    });
    return res.json(safe);
  } catch (err) {
    console.error('[seller earnings error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
});

router.get('/earnings/summary', verifyToken, async (req, res) => {
  try {
    const db = getDb();
    const user = req.auth.userId;
    const rows = await db.earningsForSeller(user);
    // Normalize rows: handle both camelCase (memory) and snake_case (supabase unmapped).
    const normalized = rows.map((r) => ({
      id: r.id,
      type: r.type,
      amount: r.amount,
      note: r.note ?? null,
      createdAt: r.createdAt || r.created_at || null,
    }));
    // Calculate summary
    let totalEarned = 0;      // sum of all sale_credit amounts (positive)
    let totalPending = 0;     // earned minus withdrawn/settled
    let completedSales = 0;   // count of paid/sale_credit rows
    const transactionHistory = [];

    for (const r of normalized) {
      const amt = r.amount || 0;
      // Normalize createdAt from both camelCase and snake_case shapes
      const created = r.createdAt || r.created_at || null;
      if (r.type === 'sale_credit') {
        totalEarned += amt;
        completedSales += 1;
        transactionHistory.push({ id: r.id, type: r.type, amount: amt, description: r.note, createdAt: created });
      } else if (r.type === 'commission_debit') {
        // Commission is a cost; reduce pending
        totalPending -= amt;
        transactionHistory.push({ id: r.id, type: r.type, amount: amt, description: r.note, createdAt: created });
      } else if (r.type === 'refund' || r.type === 'refund_reversal') {
        // Refund reversal (typically positive correction)
        totalEarned += Math.abs(amt);
        transactionHistory.push({ id: r.id, type: r.type, amount: amt, description: r.note, createdAt: created });
      } else if (r.type === 'withdrawal_debit') {
        // Withdrawal debit reduces pending
        totalPending -= Math.abs(amt);
      } else if (r.type === 'adjustment') {
        // Adjustment could be positive or negative
        totalPending += amt;
      }
    }

    // Pending = total earned - total withdrawn (withdrawal debits)
    // We compute pending as earned minus sum of withdrawal debits
    const withdrawalRows = normalized.filter((r) => r.type === 'withdrawal_debit');
    const totalWithdrawn = withdrawalRows.reduce((sum, r) => sum + Math.abs(r.amount || 0), 0);
    const pendingEarnings = totalEarned - totalWithdrawn;

    return res.json({
      totalEarned,
      pendingEarnings,
      completedSales,
      transactionHistory,
    });
  } catch (err) {
    console.error('[seller earnings summary error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
});

router.post('/coupons/verify', verifyToken, async (req, res) => {
  try {
    const db = getDb();
    const user = req.auth.userId;
    const {
      code,
      expiryAt,
      originalValue,
      discountType,
      discountValue,
      sellPrice,
      minPurchase,
      restrictions,
      discountValueType,
      cashbackValue,
      cashbackType,
      cashbackConditions,
      cashbackMax,
    } = req.body || {};
    if (!code) {
      const err = badRequest('code is required', 'missing_code');
      return res.status(err.status).type('application/problem+json').json({
        title: err.message, status: err.status, code: err.code, detail: err.message, ...err.extra,
      });
    }
    // Real duplicate check via db.couponsByCodeHash with proper hash (same pattern as createDraft).
    const codeHash = codeHashOf(code);
    const existing = await db.couponsByCodeHash(codeHash, null);
    if (existing.length > 0) {
      const err = conflict('a coupon with this code already exists', 'duplicate_code');
      return res.status(err.status).type('application/problem+json').json({
        title: err.message, status: err.status, code: err.code, detail: err.message, ...err.extra,
      });
    }
    // Use existing verifyUpload pipeline with real existsFn and adapterEnabled:false
    // Build the fields object expected by pipeline.runVerification
    // pipeline.verifyUpload expects: code, expiryAt, originalValue, discountType, discountValue, sellPrice, minPurchase, restrictions, adapterEnabled, adapterPromise, existsFn
    // The pipeline internally uses existsFn for duplicate check; we already checked above.
    // But verifyUpload runs rules engine, so we pass existsFn that checks db.
    const existsFn = async (hash) => {
      const rows = await db.couponsByCodeHash(hash, null);
      return rows.length > 0;
    };
    // We need to run verification via the pipeline service
    const { verifyUpload } = require('../services/verification/pipeline');
    const verificationResult = await verifyUpload({
      code,
      expiryAt: expiryAt ? new Date(expiryAt).toISOString() : null,
      originalValue: typeof originalValue === 'number' ? originalValue : 0,
      discountType: discountType || 'percent',
      discountValue: typeof discountValue === 'number' ? discountValue : 0,
      sellPrice: typeof sellPrice === 'number' ? sellPrice : 0,
      minPurchase: typeof minPurchase === 'number' ? minPurchase : 0,
      restrictions: restrictions || null,
      adapterEnabled: false, // all brand adapters disabled in MVP; rules-only pass → 'under_review'
      adapterPromise: null,
      existsFn,
    });
    // Map pipeline result to response — compute pricing for verified AND under_review (not just verified).
    // under_review means rules passed but no adapter → we can still compute backend-approved price.
    let pricing = null;
    if (verificationResult.status === 'verified' || verificationResult.status === 'under_review') {
      const { computeSellerPricing, sellerRevenueFor } = require('../lib/sellerPricing');
      const maxDiscountPaiseRaw = req.body && req.body.maxDiscount != null ? Number(req.body.maxDiscount) : 0;
      const maxDiscountPaise = Number.isFinite(maxDiscountPaiseRaw) && maxDiscountPaiseRaw > 0 ? Math.round(maxDiscountPaiseRaw) : 0;
      const minPurchasePaiseRaw = req.body && req.body.minPurchase != null ? Number(req.body.minPurchase) : 0;
      const minPurchasePaise = Number.isFinite(minPurchasePaiseRaw) && minPurchasePaiseRaw > 0 ? Math.round(minPurchasePaiseRaw) : 0;
      const cashbackMaxPaiseRaw = req.body && req.body.cashbackMax != null ? Number(req.body.cashbackMax) : 0;
      const cashbackMaxPaise = Number.isFinite(cashbackMaxPaiseRaw) && cashbackMaxPaiseRaw > 0 ? Math.round(cashbackMaxPaiseRaw) : 0;
      const computed = computeSellerPricing({
        discountType: discountType || 'percent',
        discountValue: typeof discountValue === 'number' ? discountValue : 0,
        maxDiscountPaise,
        minPurchasePaise,
        discountValueType,
        cashbackValue: typeof cashbackValue === 'number' ? cashbackValue : 0,
        cashbackType: cashbackType || 'percent',
        cashbackConditions: typeof cashbackConditions === 'string' ? cashbackConditions : null,
        cashbackMaxPaise,
      });
      // Live calculator snapshot for the entered sell price (may be null when
      // the seller hasn't chosen a price yet — frontend handles null).
      const sellPricePaise = Number.isFinite(Number(sellPrice)) && Number(sellPrice) > 0 ? Math.round(Number(sellPrice)) : 0;
      const revenue = sellPricePaise > 0 ? sellerRevenueFor(sellPricePaise) : { commissionPaise: null, sellerRevenuePaise: null };
      pricing = {
        verifiable: computed.verifiable,
        verifiedUsableBenefitPaise: computed.benefitPaise,
        maxSellPricePaise: computed.maxSellPricePaise,
        commissionPaise: revenue.commissionPaise,
        sellerRevenuePaise: revenue.sellerRevenuePaise,
        instantBenefitPaise: computed.instantBenefitPaise,
        cashbackBenefitPaise: computed.cashbackBenefitPaise,
        cashbackVerified: computed.cashbackVerified,
      };
    }
    // 'rejected' → no auto-approved pricing (frontend shows verification errors)
    return res.json({
      status: verificationResult.status, // 'rejected' | 'under_review' | 'verified'
      reasonCode: verificationResult.reasonCode, // e.g. 'format', 'expiry', 'price', 'minPurchase', 'restrictions', 'duplicate'
      reasons: verificationResult.reasons,
      method: verificationResult.method, // 'rules' | 'rules+api'
      pricing,
    });
  } catch (err) {
    console.error('[seller coupon verify error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
});

router.post('/withdrawals', verifyToken, async (req, res) => {
  try {
    const db = getDb();
    const user = req.auth.userId;
    const { amount } = req.body;
    if (!amount) {
      const err = badRequest('amount is required', 'missing_amount');
      return res.status(err.status).type('application/problem+json').json({
        title: err.message, status: err.status, code: err.code, detail: err.message, ...err.extra,
      });
    }
    const withdrawal = await db.createWithdrawal({
      sellerId: user,
      amount: toPaise(amount),
    });
    return res.json({
      id: withdrawal.id,
      amount: withdrawal.amount,
      status: withdrawal.status,
    });
  } catch (err) {
    console.error('[seller withdrawals error]', err);
    const err2 = internalError('server error', 'internal_error');
    return res.status(err2.status).type('application/problem+json').json({
      title: err2.message, status: err2.status, code: err2.code, detail: err2.message, ...err2.extra,
    });
  }
});

module.exports = router;
