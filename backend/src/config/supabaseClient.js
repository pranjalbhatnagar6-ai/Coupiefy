'use strict';

/**
 * Supabase service-role client (backend-only).
 *
 * The service-role key bypasses RLS and must NEVER be shipped to the
 * browser or logged. It is used solely for:
 *   - admin seeding (creating the admin identity / row)
 *   - the OTP table (short-TTL, keyed on a token hash, no PII)
 *   - reading the users table for session bootstrap
 *
 * When the backend runs against the in-memory dev adapter this module
 * exports null and callers must branch on config.env.AUTH_ADAPTER.
 */

const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

function getSupabase() {
  if (env.AUTH_ADAPTER !== 'supabase') return null;
  if (!getSupabase._client) {
    getSupabase._client = createClient(env.SUPABASE.url, env.SUPABASE.serviceRoleKey, {
      auth: { persistSession: false },
    });
  }
  return getSupabase._client;
}

module.exports = { getSupabase };
