'use strict';

/**
 * Refund service (Task 3, gates N3–N4).
 *
 * Mirrors the memory store patterns; delegates to db.js for adapter-agnostic
 * access. Refunds are tracked in the audit log and earnings ledger.
 */

const { getDb } = require('./db');

async function insertRefund(fields) {
  const db = getDb();
  // Record refund as an earnings correction (debit row stored negative).
  await db.insertEarning({
    sellerId: fields.sellerId,
    orderId: fields.orderId,
    type: 'refund',
    amount: -Math.abs(fields.amount),
    note: fields.note || null,
    createdBy: fields.createdBy || null,
  });
  // Also log the refund event in the audit log.
  await db.insertAuditLog({
    actorId: fields.actorId || null,
    action: 'refund',
    targetType: 'order',
    targetId: fields.orderId,
    payload: { amount: fields.amount, note: fields.note },
    ip: fields.ip || null,
  });
}

async function getRefundsForSeller(sellerId) {
  const db = getDb();
  // Return all negative-amount earnings rows for the seller (refund debits).
  const all = await db.earningsForSeller(sellerId);
  return all.filter((r) => r.amount < 0 && r.type === 'refund');
}

module.exports = {
  insertRefund,
  getRefundsForSeller,
};