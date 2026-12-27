'use strict';

/**
 * Order service (Task 3, gates N3–N4).
 *
 * Mirrors memoryStore.js business methods; delegates to it so the same
 * service code works offline (memory) and live (supabase) via db.js.
 */

const { getDb } = require('./db');

async function createOrder(fields) {
  const db = getDb();
  return db.createOrder(fields);
}

async function orderById(id) {
  const db = getDb();
  return db.orderById(id);
}

async function orderForRazorpay(razorpayOrderId) {
  const db = getDb();
  return db.orderForRazorpay(razorpayOrderId);
}

async function ordersForBuyer(buyerId) {
  const db = getDb();
  return db.ordersForBuyer(buyerId);
}

async function paidOrderFor(couponId, buyerId) {
  const db = getDb();
  return db.paidOrderFor(couponId, buyerId);
}

async function transitionOrder(id, expectedVersion, fromStatus, patch) {
  const db = getDb();
  return db.transitionOrder(id, expectedVersion, fromStatus, patch);
}

async function updateOrder(id, patch) {
  const db = getDb();
  return db.updateOrder(id, patch);
}

async function pendingOrdersForCoupon(couponId) {
  const db = getDb();
  return db.pendingOrdersForCoupon(couponId);
}

module.exports = {
  createOrder,
  orderById,
  orderForRazorpay,
  ordersForBuyer,
  paidOrderFor,
  transitionOrder,
  updateOrder,
  pendingOrdersForCoupon,
};