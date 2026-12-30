'use strict';

/**
 * Buyer routes (Task 3, gates N3–N4 + account experience):
 *
 *   GET  /api/buyer/coupons           — list public coupons (no code)
 *   GET  /api/buyer/coupons/:id       — coupon detail (no code)
 *   GET  /api/buyer/orders            — buyer's own orders (behind verifyToken)
 *   GET  /api/buyer/earnings          — buyer's earnings ledger (behind verifyToken)
 *   GET  /api/buyer/withdrawals       — buyer's withdrawal requests
 *   GET  /api/buyer/saved             — buyer's saved coupons (behind verifyToken)
 *   POST /api/buyer/saved             — save a coupon (behind verifyToken)
 *   DELETE /api/buyer/saved/:couponId — unsave a coupon (behind verifyToken)
 *   GET  /api/buyer/activity          — recent activity events (?kind=&limit=)
 *   GET  /api/buyer/dashboard/summary — dashboard counters + breakdowns
 */

const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/verifyToken');
const { wrap } = require('../middleware/asyncHandler');
const { getDb } = require('../services/db');
const { badRequest, notFound } = require('../middleware/errorHandler');

router.get('/coupons', wrap(async (req, res) => {
  const db = getDb();
  const rows = await db.listCoupons({ statuses: ['verified', 'under_review'] });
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
}));

router.get('/coupons/:id', wrap(async (req, res) => {
  const db = getDb();
  const coupon = await db.couponById(req.params.id);
  if (!coupon) {
    throw notFound('coupon not found', 'not_found');
  }
  return res.json({
    id: coupon.id,
    sellerId: coupon.sellerId,
    merchantId: coupon.merchantId,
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
}));

/**
 * GET /api/buyer/orders — the caller's own order list (behind verifyToken).
 *   - Raw wire shape is the source of truth: integer-paise `amount`, ISO
 *     `createdAt`/`updatedAt`, `razorpayOrderId`/`razorpayPaymentId`, and
 *     statuses pending_payment / paid / payment_failed / refunded.
 */
router.get('/orders', verifyToken, wrap(async (req, res) => {
  try {
    const db = getDb();
    const rows = await db.ordersForBuyer(req.auth.userId);
    const safe = rows.map((r) => ({
      id: r.id,
      couponId: r.couponId,
      buyerId: r.buyerId,
      sellerId: r.sellerId ?? null,
      amount: r.amount,
      commission: r.commission ?? null,
      status: r.status,
      razorpayOrderId: r.razorpayOrderId ?? null,
      razorpayPaymentId: r.razorpayPaymentId ?? null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
    return res.json(safe);
  } catch (err) {
    console.error('[buyer orders error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

router.get('/earnings', verifyToken, wrap(async (req, res) => {
  try {
    const db = getDb();
    const user = req.auth.userId;
    const rows = await db.earningsForSeller(user);
    const safe = rows.map((r) => ({
      id: r.id,
      type: r.type,
      amount: r.amount,
      note: r.note,
      createdBy: r.createdBy,
      createdAt: r.createdAt,
    }));
    return res.json(safe);
  } catch (err) {
    console.error('[buyer earnings error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

router.get('/withdrawals', verifyToken, wrap(async (req, res) => {
  try {
    const db = getDb();
    // withdrawalsForBuyer is not exposed in the adapter; return empty for now.
    return res.json([]);
  } catch (err) {
    console.error('[buyer withdrawals error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

/**
 * Saved coupons (account experience): the caller's saved list, save and
 * unsave. Rows embed the full coupon + merchant so the client can render
 * without a second fetch.
 */
router.get('/saved', verifyToken, wrap(async (req, res) => {
  try {
    const db = getDb();
    const rows = await db.listSavedForBuyer(req.auth.userId);
    return res.json(rows);
  } catch (err) {
    console.error('[buyer saved error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

router.post('/saved', verifyToken, wrap(async (req, res) => {
  try {
    const couponId = Number((req.body || {}).couponId);
    if (!Number.isInteger(couponId) || couponId <= 0) {
      throw badRequest('couponId (positive integer) is required');
    }
    const db = getDb();
    const result = await db.saveCouponForBuyer(req.auth.userId, couponId);
    if (!result) {
      throw notFound('coupon not found', 'coupon_not_found');
    }
    if (result.created) {
      const row = result.row;
      db.logActivity({
        buyerId: req.auth.userId,
        kind: 'saved',
        couponId: row.coupon ? row.coupon.id : couponId,
        merchantId: row.merchant ? row.merchant.id : null,
      }).catch(() => {});
    }
    return res.status(201).json(result.row);
  } catch (err) {
    if (err && err.status) throw err; // RFC-7807 errors from the guards
    console.error('[buyer save coupon error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

router.delete('/saved/:couponId', verifyToken, wrap(async (req, res) => {
  try {
    const couponId = Number(req.params.couponId);
    const db = getDb();
    const ok = await db.unsaveCouponForBuyer(req.auth.userId, couponId);
    if (!ok) {
      throw notFound('saved coupon not found', 'not_found');
    }
    return res.status(204).end();
  } catch (err) {
    if (err && err.status) throw err;
    console.error('[buyer unsave coupon error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

/**
 * Activity feed: recent events for the caller, newest first.
 *   ?kind=viewed|copied|redeemed|saved|purchased&limit=1..100
 */
router.get('/activity', verifyToken, wrap(async (req, res) => {
  try {
    const kind = typeof req.query.kind === 'string' && req.query.kind ? req.query.kind : undefined;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const db = getDb();
    const rows = await db.listActivityForBuyer(req.auth.userId, { kind, limit });
    return res.json(rows);
  } catch (err) {
    console.error('[buyer activity error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

/** Dashboard counters + breakdowns for the caller. */
router.get('/dashboard/summary', verifyToken, wrap(async (req, res) => {
  try {
    const db = getDb();
    const summary = await db.dashboardSummary(req.auth.userId);
    return res.json(summary);
  } catch (err) {
    console.error('[buyer dashboard summary error]', err);
    return res.status(500).json({ title: 'server error', code: 'internal_error' });
  }
}));

module.exports = router;