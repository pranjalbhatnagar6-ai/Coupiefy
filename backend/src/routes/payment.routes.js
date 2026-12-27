'use strict';

/**
 * Payment routes (Task 3, gate N5).
 *
 *   POST /api/payments/webhook — Razorpay webhook handler (HMAC-SHA512)
 *   POST /api/payments/verify  — Standard Checkout client signature check
 *   POST /api/checkout/:couponId — create Coupiefy order + Razorpay test-order
 *
 * Mounted at both /api/payments and /api/checkout (see app.js). The literal
 * `/webhook` and `/verify` routes are registered before the parameterised
 * `/:couponId` route, so they win over the param on the /api/checkout mount.
 */

const crypto = require('crypto');
const express = require('express');
const Razorpay = require('razorpay');
const router = express.Router();
const { wrap } = require('../middleware/asyncHandler');
const { verifyToken } = require('../middleware/verifyToken');
const { getDb } = require('../services/db');
const { createOrder, orderForRazorpay } = require('../services/order.service');
const {
  paymentByWebhookEventId,
  insertPayment,
  markPaid,
} = require('../services/payment.service');
const { commissionPaise } = require('../lib/paise');
const {
  badRequest,
  unauthorized,
  serviceUnavailable,
  internalError,
} = require('../middleware/errorHandler');
const { RAZORPAY } = require('../config/env');

// Raw body parser needed for Razorpay webhook signature verification.
// NOTE: app.js mounts express.raw on /api/payments/webhook only, before the
// global express.json — for the /api/checkout mount, the raw parsing here
// covers webhook calls that arrive via that mount.
router.use(express.raw({ type: 'application/json' }));

/**
 * POST /api/payments/webhook — Razorpay webhook handler.
 *
 * Registered BEFORE the parameterised checkout route: this router is also
 * mounted at /api/checkout, and the literal segment `webhook` would
 * otherwise satisfy the `:couponId` param and be swallowed by the checkout
 * handler (which 401s before the signature check). Order matters here.
 */
router.post('/webhook', wrap(async (req, res) => {
  const signature = req.headers['x-signature'] || '';
  const payload = req.body.toString();

  // Verify signature (HMAC-SHA512 of the EXACT raw bytes).
  const { webhookSecret } = RAZORPAY;
  const expectedSignature = crypto
    .createHmac('sha512', webhookSecret)
    .update(payload)
    .digest('hex');
  if (signature !== expectedSignature) {
    throw unauthorized('invalid webhook signature', 'invalid_signature');
  }

  const parsed = JSON.parse(payload);
  const eventId = parsed.id;
  const eventType = parsed.event;

  // Dedupe via webhook_event_id unique constraint
  const existing = await paymentByWebhookEventId(eventId);
  if (existing) {
    // Already processed — return the stored response.
    return res.json(existing);
  }

  // Process the event based on type
  const db = getDb();
  const now = new Date().toISOString();

  try {
    if (eventType === 'payment.captured') {
      // payload.order_id is the RAZORPAY order id (order_xxx) — reverse
      // lookup the Coupiefy order that carries it (set at checkout time).
      const rzpOrderId = parsed.payload.order_id;
      const rzpPaymentId = parsed.payload.payment_id;
      const amount = parsed.payload.amount; // already in paise

      const rzpOrder = await orderForRazorpay(rzpOrderId);
      if (!rzpOrder) {
        throw badRequest(
          `no Coupiefy order found for razorpay order ${rzpOrderId}`,
          'unknown_razorpay_order',
        );
      }
      const orderId = rzpOrder.id;

      // Version-locked transition: exactly one of {/verify, webhook} can win
      // pending_payment -> paid. A 2nd writer sees version 1 and no-ops.
      const order = await db.transitionOrder(orderId, 0, 'pending_payment', {
        status: 'paid',
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: signature,
        updatedAt: now,
      });
      if (!order) {
        // Lost the lock — the /verify path already settled this order
        // (payment + ledger rows written there). Replays/duplicates are
        // idempotent no-ops.
        return res.json({ processed: true, orderId, paymentId: rzpPaymentId, deduped: true });
      }

      // Record payment + append ledger rows (shared with the /verify path).
      await markPaid(order, rzpPaymentId, signature, eventId, amount);

      return res.json({ processed: true, paymentId: rzpPaymentId, orderId });
    }

    if (eventType === 'payment.failed') {
      const rzpOrder = await orderForRazorpay(parsed.payload.order_id);
      if (!rzpOrder) {
        return res.json({ processed: true, eventType });
      }
      // Mark order as payment_failed (valid orders enum value).
      await db.transitionOrder(rzpOrder.id, 0, 'pending_payment', {
        status: 'payment_failed',
        updatedAt: now,
      });
      // Log failure event
      await db.insertAuditLog({
        action: 'payment_failed',
        targetType: 'order',
        targetId: rzpOrder.id,
        payload: { event: parsed.event, raw: payload },
        ip: req.ip,
      });
      return res.json({ processed: true, eventType });
    }

    // For other events (refund, etc.) handle in future phases
    return res.json({ processed: true, eventType });
  } catch (err) {
    console.error('[webhook error]', err);
    // Log the error and surface a 500 — the global errorHandler formats it
    // (Razorpay will retry the webhook; dedupe keeps it idempotent).
    throw internalError('internal error', 'internal_error');
  }
}));

/**
 * POST /api/payments/verify — verify a Standard Checkout payment.
 *
 * The Razorpay client returns { razorpay_payment_id, razorpay_order_id,
 * razorpay_signature } on success. We verify the signature server-side:
 *   HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, KEY_SECRET)
 * must equal razorpay_signature. Mismatch or missing fields → 400 and the
 * order is NOT marked paid. On match, the version-locked transition to
 * paid + payment/ledger writes happens here; the webhook that arrives
 * later is an idempotent no-op.
 */
router.post('/verify', verifyToken, wrap(async (req, res) => {
  const { userId } = req.auth || {};
  if (!userId) {
    throw unauthorized('authentication required', 'unauthorized');
  }

  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body || {};
  if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
    throw badRequest(
      'razorpay_payment_id, razorpay_order_id and razorpay_signature are required',
      'missing_payment_fields',
    );
  }
  if (!RAZORPAY.keyId || !RAZORPAY.keySecret) {
    throw serviceUnavailable(
      'Razorpay is not configured for test mode. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      'razorpay_not_configured',
    );
  }

  // Reverse-lookup the Coupiefy order by its RAZORPAY order id.
  const rzpOrder = await orderForRazorpay(razorpay_order_id);
  if (!rzpOrder) {
    throw badRequest(
      `no Coupiefy order found for razorpay order ${razorpay_order_id}`,
      'unknown_razorpay_order',
    );
  }
  // Only the buyer of the order may verify it.
  if (rzpOrder.buyerId !== userId) {
    throw badRequest('this order does not belong to you', 'order_not_owned');
  }

  // Constant-time HMAC-SHA256 comparison (the client-side signature scheme
  // of the Standard Checkout; distinct from the webhook's HMAC-SHA512).
  const expected = crypto
    .createHmac('sha256', RAZORPAY.keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');
  const sigBuf = Buffer.from(razorpay_signature);
  const expBuf = Buffer.from(expected);
  const match =
    sigBuf.length === expBuf.length &&
    crypto.timingSafeEqual(sigBuf, expBuf);
  if (!match) {
    // Signature mismatch → do NOT mark paid.
    throw badRequest('payment signature verification failed', 'invalid_signature');
  }

  // Winner: pending_payment -> paid via the version lock. The loser (a
  // later webhook, or a second verify) gets null here and returns
  // already_paid instead of duplicating the ledger rows.
  const now = new Date().toISOString();
  const db = getDb();
  const order = await db.transitionOrder(rzpOrder.id, 0, 'pending_payment', {
    status: 'paid',
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
    updatedAt: now,
  });
  if (!order) {
    return res.json({
      orderId: rzpOrder.id,
      alreadyPaid: rzpOrder.status === 'paid',
      status: rzpOrder.status,
    });
  }

  // Record payment + ledger (synthetic event id keeps this row distinct
  // from webhook events — payments.webhook_event_id is NOT NULL + unique).
  await markPaid(order, razorpay_payment_id, razorpay_signature, `verify:${razorpay_payment_id}`, rzpOrder.amount);

  return res.json({
    orderId: order.id,
    status: 'paid',
    razorpayPaymentId: razorpay_payment_id,
  });
}));

/**
 * POST /api/checkout/:couponId — create a Coupiefy order + Razorpay test-order.
 *
 * Implements Task 1.2: create Coupiefy order (pending_payment) via the
 * order service, then a real Razorpay test-mode order. Returns
 * { orderId, razorpayOrderId, amount (integer paise), keyId } matching
 * the frontend CheckoutResponse type (frontend/src/lib/api.ts).
 */
router.post('/:couponId', verifyToken, wrap(async (req, res) => {
  const { couponId } = req.params;
  const { userId } = req.auth || {};

  // Require an authenticated buyer (any authenticated user; buyers are 'user' role).
  if (!userId) {
    throw unauthorized('authentication required', 'unauthorized');
  }

  // Order creation needs the two API keys; the webhook secret is only
  // needed when verifying webhook events (the /verify path works without it).
  if (!RAZORPAY.keyId || !RAZORPAY.keySecret) {
    throw serviceUnavailable(
      'Razorpay is not configured for test mode. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      'razorpay_not_configured',
    );
  }

  const db = getDb();
  const coupon = await db.couponById(couponId);
  if (!coupon) {
    throw badRequest('coupon not found', 'coupon_not_found');
  }
  const active = coupon.status === 'listed' || coupon.status === 'verified';
  if (!active) {
    throw badRequest('this coupon is not available for purchase', 'coupon_not_available');
  }
  const amount = Number(coupon.sellPrice); // integer paise (stored via toPaiseLib)
  if (!Number.isInteger(amount) || amount < 100) {
    throw badRequest(
      'coupon price must be at least 100 paise (₹1) for Razorpay',
      'amount_too_low',
    );
  }
  const commission = commissionPaise(amount);

  // 1. Persist the Coupiefy order (pending_payment, version 0).
  const rzp = new Razorpay({ key_id: RAZORPAY.keyId, key_secret: RAZORPAY.keySecret });
  let razorpayOrderId;
  try {
    const rzpOrder = await rzp.orders.create({
      amount,
      currency: 'INR',
      receipt: `cpn-${coupon.id}-byr-${userId}`,
    });
    razorpayOrderId = rzpOrder.id;
  } catch (err) {
    // The Razorpay SDK can throw a plain object (not an Error); log it safely.
    console.error('[checkout] razorpay orders.create failed:', err && err.message ? err.message : JSON.stringify(err), err && err.stack ? err.stack : '');
    throw internalError('could not create Razorpay order', 'razorpay_error');
  }

  const order = await createOrder({
    buyerId: userId,
    sellerId: coupon.sellerId,
    couponId: coupon.id,
    amount,
    commission,
    razorpayOrderId,
  });

  return res.json({
    orderId: order.id,
    razorpayOrderId,
    amount,
    keyId: RAZORPAY.keyId,
  });
}));

module.exports = router;
