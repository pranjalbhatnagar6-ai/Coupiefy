'use strict';

/**
 * Earnings ledger service (Task 3, gates N3–N4).
 *
 * Mirrors memoryStore.js business methods; delegates to db.js for adapter-agnostic
 * access (memory offline, supabase live). Append-only ledger; corrections as new rows.
 */

const { getDb } = require('./db');

async function insertEarning(fields) {
  const db = getDb();
  return db.insertEarning(fields);
}

async function earningsForSeller(sellerId) {
  const db = getDb();
  return db.earningsForSeller(sellerId);
}

module.exports = {
  insertEarning,
  earningsForSeller,
};