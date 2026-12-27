'use strict';

/**
 * Payment service (Task 3, gates N3–N4).
 *
 * Mirrors memoryStore.js business methods; delegates to db.js which routes
 * to memoryStore (offline) or supabase (live) via the adapter-agnostic db layer.
 */

const { getDb } = require('./db');
const { commissionPaise } = require('../lib/paise');

async function paymentByWebhookEventId(eventId) {
  const db = getDb();
  return db.paymentByWebhookEventId(eventId);
}

async function insertPayment(fields) {
  const db = getDb();
  return db.insertPayment(fields);
}

/**
 * Mark a paid order (caller must have already won the version-locked
 * pending_payment->paid transition) and append the two ledger rows.
 *
 * Shared by the /verify endpoint (Standard Checkout success) and the
 * webhook so both write identical evidence + ledger rows. The version
 * lock in transitionOrder guarantees at most one writer succeeds, so the
 * ledger stays append-only with exactly one sale_credit + one
 * commission_debit pair per order.
 *
 * `webhookEventId`: the webhook event id, or `verify:<razorpay_payment_id>`
 * on the client-verify path (payments.webhook_event_id is NOT NULL and
 * unique — the synthetic prefix keeps the two paths structurally apart).
 */
async function markPaid(order, paymentId, signature, webhookEventId, amountPaise) {
  const db = getDb();
  await insertPayment({
    orderId: order.id,
    webhookEventId,
    amount: amountPaise,
    status: 'captured',
    raw: { source: 'verify', razorpayPaymentId: paymentId },
  });
  const commission = commissionPaise(amountPaise);
  const saleCredit = amountPaise - commission;
  await db.insertEarning({
    sellerId: order.sellerId,
    orderId: order.id,
    type: 'sale_credit',
    amount: saleCredit,
    note: 'razorpay payment captured',
    createdBy: null,
  });
  await db.insertEarning({
    sellerId: order.sellerId,
    orderId: order.id,
    type: 'commission_debit',
    amount: -commission,
    note: '5% platform commission',
    createdBy: null,
  });
}

module.exports = {
  paymentByWebhookEventId,
  insertPayment,
  markPaid,
};