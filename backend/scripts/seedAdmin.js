'use strict';

/**
 * Admin seeding script (roadmap Task 3).
 *
 *   node scripts/seedAdmin.js
 *
 * Creates (or promotes) the admin identity defined by ADMIN_EMAIL /
 * ADMIN_PASSWORD in .env. Idempotent: re-running upgrades an existing
 * row to role='admin' rather than failing.
 *
 * Works against whichever auth adapter is active (dev memory adapter or
 * Supabase). No PII beyond the admin email is logged.
 */

require('dotenv').config();
const env = require('../src/config/env');
const { getAdapter } = require('../src/services/authService');

(async () => {
  const adapter = getAdapter();
  if (!adapter.seedAdmin) {
    console.error('active adapter does not support admin seeding');
    process.exit(1);
  }
  const email = process.env.ADMIN_EMAIL || env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD;

  if (password === 'change-me-strong') {
    console.warn('[seed] ADMIN_PASSWORD is the placeholder; choose a real one for anything shared.');
  }

  const result = await adapter.seedAdmin({ email, password });
  console.log(
    `[seed] admin ${result.created ? 'created' : 'already present'}: ${email} (role=${result.user.role}, adapter=${env.AUTH_ADAPTER})`
  );
})().catch((err) => {
  console.error('[seed] failed:', err.status ? `${err.status} ${err.message}` : err);
  process.exit(1);
});
