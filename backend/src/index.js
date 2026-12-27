'use strict';

/**
 * Coupiefy backend entry point (roadmap Phase 0).
 *
 *   - GET /api/health        -> 200 (gate G1)
 *   - /api/auth/*            -> auth routes (Phase 1)
 *   - /api/* (feature)       -> 501 stubs until their phases land
 *
 * Boots with or without a Supabase project; missing config degrades to
 * the in-memory dev adapter (dev only) — see config/env.js.
 */

const env = require('./config/env');
const { createApp } = require('./app');
const { getAdapter } = require('./services/authService');

const app = createApp();

if (env.AUTH_ADAPTER === 'memory') {
  try {
    const adapter = getAdapter();
    if (adapter && adapter.seedAdmin) {
      adapter.seedAdmin({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
      console.log(
        `[boot] seedAdmin called for memory adapter with email ${env.ADMIN_EMAIL}`
      );
    }
  } catch (err) {
    // seedAdmin is best-effort; do not prevent startup on error
    console.warn('[boot] seedAdmin best-effort failed:', err.message);
  }
}

const server = app.listen(env.PORT, () => {
  console.log(
    `[boot] Coupiefy backend on :${env.PORT} (NODE_ENV=${env.NODE_ENV}, authAdapter=${env.AUTH_ADAPTER})`
  );
  if (env.USING_DEV_JWT_SECRET) {
    console.warn(
      '[boot] WARNING: using the built-in dev JWT secret; set JWT_SECRET for anything shared.'
    );
  }
});

module.exports = { app, server };
