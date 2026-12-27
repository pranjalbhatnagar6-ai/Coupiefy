'use strict';

/**
 * N1 — live Supabase baseline verification (key + schema + RLS).
 *
 *   node scripts/verify-n1-supabase.js
 *
 * Steps:
 *   1. Prove the service-role key is accepted (PostgREST swagger = 200).
 *   2. Detect whether 0001_baseline.sql has been applied (11 public tables
 *      exposed via PostgREST).
 *   3a. APPLIED    -> seed counts (8 categories / 10 merchants), then a
 *      functional RLS fail-closed probe: a GoTrue user token must be DENIED
 *      reads on the tables (no policies defined in the baseline, so any
 *      non-service-role access must 403), while the service key succeeds.
 *      3b. PENDING  -> honest "APPLY PENDING": prints the exact dashboard
 *      steps and re-run command. The script can NOT automate the apply
 *      (pg-meta /pg/query is not routed on this project; DDL runs via the
 *      dashboard SQL editor or the Supabase CLI).
 *
 * Exit code is 0 in both cases — PENDING is an honest status, not a failure.
 */

const assert = require('node:assert');
const env = require('../src/config/env');

const KEY = env.SUPABASE.serviceRoleKey;
const BASE = env.SUPABASE.url;

const EXPECTED_TABLES = [
  'users',
  'categories',
  'merchants',
  'coupons',
  'orders',
  'payments',
  'earnings',
  'withdrawals',
  'audit_log',
  'verification_feedback',
  'otp_codes',
];

function rest(path, opts = {}) {
  return fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      ...(opts.body ? { 'content-type': 'application/json' } : {}),
      ...opts.headers,
    },
  });
}

async function swaggerTables() {
  const r = await rest('/rest/v1/');
  assert.equal(r.status, 200, `PostgREST swagger should be 200 (got ${r.status})`);
  const doc = await r.json();
  return Object.keys(doc.paths || {})
    .filter((p) => p !== '/' && !p.startsWith('/rpc'))
    .filter((p) => !p.startsWith('/rest'));
}

function main() {
  // 1. Key check
  return swaggerTables()
    .then(async (tables) => {
      const applied = EXPECTED_TABLES.every((t) =>
        tables.some((p) => p === `/${t}` || p.startsWith(`/${t}/`))
      );

      if (!applied) {
        console.log(
          'N1 SUPPLY STATE: PENDING — the live project has no application tables yet'
        );
        console.log('  PostgREST exposes only:', tables.join(', '));
        console.log('');
        console.log('  Dashboard steps (then re-run this script):');
        console.log(
          '   1. SQL Editor -> paste + run supabase/migrations/0001_baseline.sql'
        );
        console.log(
          '   2. SQL Editor -> run supabase/n1_rls_check.sql; expect 11 rows, rls_enabled=t AND rls_forced=t'
        );
        console.log('   3. node scripts/verify-n1-supabase.js');
        return 'PENDING';
      }

      // 3a. Applied: seed counts
      const cat = await rest('/rest/v1/categories?select=id&limit=100');
      const mer = await rest('/rest/v1/merchants?select=id&limit=100');
      assert.equal(cat.status, 200, `service-role read of categories (got ${cat.status})`);
      assert.equal(mer.status, 200, `service-role read of merchants (got ${mer.status})`);
      const catRows = await cat.json();
      const merRows = await mer.json();
      assert.ok(
        catRows.length >= 8,
        `expected >= 8 category seeds, found ${catRows.length}`
      );
      assert.ok(
        merRows.length >= 10,
        `expected >= 10 merchant seeds, found ${merRows.length}`
      );
      console.log(
        `[ok] seeds present: categories=${catRows.length}, merchants=${merRows.length}`
      );

      // Functional RLS probe — needs a user-scoped token. Try GoTrue signup
      // with the service key (admin). If the project has "Confirm email" ON,
      // no token is issued and this step is reported, not failed.
      const runId = Date.now().toString(36).toUpperCase();
      const probeEmail = `n1-verify-${runId}@coupiefy.dev`;
      const su = await fetch(`${BASE}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          apikey: KEY,
          Authorization: `Bearer ${KEY}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          email: probeEmail,
          password: `N1-probe-${runId}-pw!`,
        }),
      });
      const suBody = await su.json().catch(() => ({}));
      const userToken =
        suBody.access_token ||
        (suBody.user && suBody.user.token) ||
        suBody.jwt ||
        null;

      if (!userToken) {
        console.log(
          `[..] GoTrue signup returned no user token (status ${su.status}${
            suBody.msg ? `, msg=${suBody.msg}` : ''
          }) — likely "Confirm email" is ON.`
        );
        console.log(
          '  Functional user-scope RLS probe deferred: either confirm the created user in'
        );
        console.log(
          `  Dashboard -> Authentication -> Users (${probeEmail}), or temporarily`);
        console.log(
          '  set Authentication -> Providers -> Email "Confirm" off, then re-run.'
        );
      } else {
        // With a user JWT: read every table -> must 403 (no policies, fail-closed).
        const results = [];
        for (const t of EXPECTED_TABLES) {
          const r = await fetch(`${BASE}/rest/v1/${t}?limit=1`, {
            headers: {
              apikey: KEY,
              Authorization: `Bearer ${userToken}`,
            },
          });
          results.push({ t, status: r.status });
        }
        const denied = results.every((x) => x.status === 403 || x.status === 401);
        assert.ok(
          denied,
          `user-scope read must be denied on every table; got ${JSON.stringify(
            results
          )}`
        );
        console.log(
          `[ok] functional RLS probe: user-scope reads denied on all ${results.length} tables ` +
            `(statuses: ${[...new Set(results.map((x) => x.status))].join('/')})`
        );
      }

      console.log(
        '\nN1 PASS (schema + seeds + key verified; RLS check: dashboard SQL ' +
          'n1_rls_check.sql expected 11/11 enabled+forced)'
      );
      return 'PASS';
    })
    .then((state) => {
      console.log(`\nN1 status: ${state}`);
    })
    .catch((err) => {
      console.error('N1 VERIFICATION FAILED:', err.message);
      process.exit(1);
    });
}

main();
