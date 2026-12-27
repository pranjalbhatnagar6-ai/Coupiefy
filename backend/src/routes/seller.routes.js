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
const { badRequest, internalError } = require('../middleware/errorHandler');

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
    const safe = rows.map((r) => ({
      id: r.id,
      type: r.type,
      sale_credit: r.sale_credit,
      commission_debit: r.commission_debit,
      refund_reversal: r.refund_reversal,
      withdrawal_debit: r.withdrawal_debit,
      adjustment: r.adjustment,
      coupon_id: r.coupon_id,
      order_id: r.order_id,
      status: r.status,
      created_at: r.createdAt,
    }));
    return res.json(safe);
  } catch (err) {
    console.error('[seller earnings error]', err);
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
        title: err.message, status: err.code, ...err.extra,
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
      title: err2.message, status: err2.code, ...err2.extra,
    });
  }
});

module.exports = router;
