'use strict';

/**
 * Admin coupon verification routes (Task 2, gates N4–N5).
 *
 * Endpoints:
 *   GET    /api/admin/queue          — list coupons under_review
 *   POST   /api/admin/coupons/:id/verify  — override to listed (method='admin')
 *   POST   /api/admin/coupons/:id/reject    — with reason, → rejected
 *   GET    /api/admin/coupons/:id/audit   — admin-only; includes decrypted code
 *
 * All require requireRole('admin') from the verifyToken middleware.
 * Each admin decision writes verification_feedback + audit_log.
 * The audit view NEVER logs the plaintext code.
 */

const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/verifyToken');
const { decryptCode } = require('../services/codeVault');
const { getDb } = require('../services/db');
const { badRequest, notFound, forbidden, conflict, serviceUnavailable, internalError } = require('../middleware/errorHandler');

router.use(verifyToken);
router.use(requireRole('admin'));

// GET /api/admin/queue — list coupons currently under_review
router.get('/queue', async (req, res) => {
  try {
    const db = getDb();
    const rows = await db.listCoupons({ statuses: ['under_review'] });
    const safe = rows.map((c) => ({
      id: c.id,
      title: c.title,
      status: c.status,
      verificationStatus: c.verificationStatus,
      sellerId: c.sellerId,
      merchantId: c.merchantId,
      expiryAt: c.expiryAt,
    }));
    return res.json(safe);
  } catch (err) {
    console.error('[admin queue error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
});

// POST /api/admin/coupons/:id/verify — admin approves, → listed
router.post('/coupons/:id/verify', async (req, res) => {
  try {
    const adminId = req.auth.userId;
    const { id } = req.params;
    const { note } = req.body; // free-text reason/admin note

    const db = getDb();
    const coupon = await db.couponById(id);
    if (!coupon) {
      const errObj = notFound('coupon not found', 'not_found');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (coupon.status !== 'under_review') {
      const errObj = badRequest('coupon is not in under_review queue', 'not_under_review');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    // Override status to listed, method='admin', write audit.
    const updated = await db.updateCoupon(Number(id), {
      status: 'listed',
      verificationStatus: { method: 'admin', adminNote: note, reviewedAt: new Date().toISOString() },
    });

    // Audit log — code NOT included. Admin decisions do not write
    // verification_feedback (that table is order-scoped: order_id/buyer_id
    // are NOT NULL); the audit row is the durable record of the decision.
    await db.insertAuditLog({
      actorId: adminId,
      action: 'coupon_verify_approved',
      targetType: 'coupon',
      targetId: updated.id,
      payload: { status: updated.status, adminNote: note },
      ip: req.ip,
    });

    return res.json({
      id: updated.id,
      title: updated.title,
      status: updated.status,
      verificationStatus: updated.verificationStatus,
    });
  } catch (err) {
    console.error('[admin verify error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
});

// POST /api/admin/coupons/:id/reject — admin rejects with reason
router.post('/coupons/:id/reject', async (req, res) => {
  try {
    const adminId = req.auth.userId;
    const { id } = req.params;
    const { reason } = req.body; // free-text reason

    const db = getDb();
    const coupon = await db.couponById(id);
    if (!coupon) {
      const errObj = notFound('coupon not found', 'not_found');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }
    if (coupon.status !== 'under_review') {
      const errObj = badRequest('coupon is not in under_review queue', 'not_under_review');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    // Override status to rejected.
    const updated = await db.updateCoupon(Number(id), {
      status: 'rejected',
      verificationStatus: { method: 'admin', adminReason: reason, reviewedAt: new Date().toISOString() },
    });

    // Audit log — code NOT included. Admin decisions do not write
    // verification_feedback (order-scoped, NOT NULL columns); the audit row
    // is the durable record of the decision.
    await db.insertAuditLog({
      actorId: adminId,
      action: 'coupon_rejected',
      targetType: 'coupon',
      targetId: updated.id,
      payload: { status: updated.status, adminReason: reason },
      ip: req.ip,
    });

    // Rejected coupons are excluded from listing automatically (listing filter).
    return res.json({
      id: updated.id,
      title: updated.title,
      status: updated.status,
      verificationStatus: updated.verificationStatus,
    });
  } catch (err) {
    console.error('[admin reject error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
});

// GET /api/admin/coupons/:id/audit — admin view including decrypted code
router.get('/coupons/:id/audit', async (req, res) => {
  try {
    const adminId = req.auth.userId;
    const { id } = req.params;

    const db = getDb();
    const coupon = await db.couponById(id);
    if (!coupon) {
      const errObj = notFound('coupon not found', 'not_found');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    // Decrypt the code for the admin audit view ONLY (T8.1 authorized surface 2).
    let plaintext;
    try {
      plaintext = decryptCode(coupon.codeCiphertext, coupon.codeIv);
    } catch (decErr) {
      // Vault error (incomplete entry / tamper): report without leaking anything.
      const errObj = decErr.status ? decErr : conflict('unable to restore coupon code', 'code_vault_error');
      return res.status(errObj.status).type('application/problem+json').json({
        title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
      });
    }

    // Admin-audit response: metadata + the decrypted code, admin-only surface.
    return res.json({
      id: coupon.id,
      title: coupon.title,
      sellerId: coupon.sellerId,
      merchantId: coupon.merchantId,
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
      // The plaintext code is supplied ONLY on this admin endpoint; it never
      // appears in public projections or audit logs.
      code: plaintext,
    });
  } catch (err) {
    console.error('[admin audit error]', err);
    const errObj = internalError('server error', 'internal_error');
    return res.status(errObj.status).type('application/problem+json').json({
      title: errObj.message, status: errObj.status, code: errObj.code, ...errObj.extra,
    });
  }
});

module.exports = router;
