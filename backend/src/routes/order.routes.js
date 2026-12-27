'use strict';

/**
 * Order routes (Task 1: Fix missing backend endpoints).
 *
 * Mount:  /api/orders (app.js) and /api/buyer (app.js) for buyer endpoints.
 */

const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/verifyToken');
const { wrap } = require('../middleware/asyncHandler');
const { badRequest, forbidden, notFound } = require('../middleware/errorHandler');
const { orderById, paidOrderFor } = require('../services/order.service');
const { decryptCode } = require('../services/codeVault');
const { getDb } = require('../services/db');

/**
 * GET /api/orders/:id — owner-gated order detail.
 *   - Any authenticated buyer whose order.buyerId matches req.auth.userId, or
 *     any admin role.
 *   - Return order shape as exported by orderById.
 */
router.get('/:id', verifyToken, wrap(async (req, res) => {
  const { id } = req.params;
  const order = await orderById(id);
  if (!order) {
    throw notFound('order not found', 'order_not_found');
  }
  // Authorization: buyer or admin.
  const isBuyer = order.buyerId === req.auth.userId;
  const isAdmin = req.auth.role === 'admin';
  if (!isBuyer && !isAdmin) {
    throw forbidden('access denied', 'access_denied');
  }
  return res.json(order);
}));

/**
 * GET /api/orders/:id/code — buyer-only paid-order code reveal (T8.1/S1).
 *   - Only the buyer (order.buyerId === req.auth.userId) of a **paid** order.
 *   - Decrypt the coupon's code (codeCiphertext/codeIv) via codeVault.decryptCode.
 *   - Return { code }.
 *   - Any violation is a 404 (not found) to avoid leaking existence.
 */
router.get('/:id/code', verifyToken, wrap(async (req, res) => {
  const { id } = req.params;
  const order = await orderById(id);
  if (!order) {
    throw notFound('order not found', 'order_not_found');
  }
  // Only buyer of a paid order is authorized.
  if (order.buyerId !== req.auth.userId || order.status !== 'paid') {
    throw notFound('order not found', 'order_not_found');
  }
  // The vault fields (codeCiphertext/codeIv) live on the coupon, not the order.
  const db = getDb();
  const coupon = await db.couponById(order.couponId);
  if (!coupon || !coupon.codeCiphertext || !coupon.codeIv) {
    throw notFound('order not found', 'order_not_found');
  }
  let code;
  try {
    code = decryptCode(coupon.codeCiphertext, coupon.codeIv);
  } catch {
    // Decryption failures are treated as access denied (same as no code).
    throw notFound('order not found', 'order_not_found');
  }
  return res.json({ code });
}));

module.exports = router;