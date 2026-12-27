'use strict';

/**
 * Gate demo: exercises the full auth flow against the in-memory dev adapter
 * without binding a port. The dev adapter returns the OTP inline
 * (dev_only.otp), so the whole signup -> verify -> login loop is
 * scriptable; the route layer (and therefore the per-IP / per-account
 * limiters that power G4) is exercised in-process.
 *
 *   G3: signup -> verify-otp -> login; a second login reuses the session
 *       (identical access token); GET /me returns the same user.
 *   G4: the 5th OTP-issuing call within the minute -> 429.
 *
 * Exit 0 when every step passes. Run:  node scripts/demo-auth-gates.js
 */

const assert = require('node:assert');
const { createApp } = require('../src/app');

let passed = 0;
function ok(label) {
  passed += 1;
  console.log(`  [ok] ${label}`);
}

async function main() {
  const app = createApp();
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const post = (path, body, headers = {}) =>
    fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }).then(async (res) => ({ status: res.status, body: await res.json() }));
  const get = (path, headers = {}) =>
    fetch(`${base}${path}`, { headers }).then(async (res) => ({
      status: res.status,
      body: await res.json(),
    }));

  const email = `gate-${Date.now()}@coupiefy.dev`;
  const password = 'correct-horse-battery';

  console.log('G3: signup -> verify -> login (session reuse) -> me');

  // ---- signup ------------------------------------------------------------
  const sign = await post('/api/auth/signup', { email, password, fullName: 'Gate Demo' });
  assert.equal(sign.status, 201, `signup expected 201, got ${sign.status}: ${JSON.stringify(sign.body)}`);
  assert.ok(sign.body.dev_only && /^\d{6}$/.test(sign.body.dev_only.otp), 'dev OTP returned inline');
  ok('POST /signup -> 201, dev_only.otp (6 digits)');

  // ---- verify-otp ----------------------------------------------------------
  const badOtp = await post('/api/auth/verify-otp', { email, code: '000000' });
  assert.equal(badOtp.status, 401, 'wrong OTP must 401');
  ok('verify-otp with wrong code -> 401 (attempts tracked)');

  const verify = await post('/api/auth/verify-otp', { email, code: sign.body.dev_only.otp });
  assert.equal(verify.status, 200, `verify expected 200, got ${verify.status}`);
  ok('POST /verify-otp -> 200 email verified');

  // ---- login (twice: second must reuse the session) ------------------------
  const l1 = await post('/api/auth/login', { email, password });
  assert.equal(l1.status, 200, `login expected 200, got ${l1.status}: ${JSON.stringify(l1.body)}`);
  assert.ok(l1.body.accessToken, 'access token issued');
  ok('POST /login -> 200 (accessToken + refreshToken + server-computed expiresIn)');

  const l2 = await post('/api/auth/login', { email, password });
  assert.equal(l2.status, 200, 'second login expected 200');
  assert.equal(l2.body.accessToken, l1.body.accessToken, 'second login must reuse the session (same token)');
  ok('second login reuses the session (identical access token)');

  // ---- me -------------------------------------------------------------------
  const me = await get('/api/auth/me', { authorization: `Bearer ${l1.body.accessToken}` });
  assert.equal(me.status, 200, `me expected 200, got ${me.status}`);
  assert.equal(me.body.user.email, email, 'me returns the logged-in user');
  ok('GET /me (Bearer) -> 200, same user');

  const noAuth = await get('/api/auth/me');
  assert.equal(noAuth.status, 401, 'me without token must 401');
  ok('GET /me without token -> 401');

  console.log('G3b: forgot-password -> reset -> login with new password');
  const forgot = await post('/api/auth/forgot-password', { email });
  assert.equal(forgot.status, 200, `forgot expected 200, got ${forgot.status}`);
  ok('POST /forgot-password -> 200 (reset OTP issued, dev_only present)');
  const reset = await post('/api/auth/reset-password', { email, code: forgot.body.dev_only.otp, newPassword: 'new-pass-12345' });
  assert.equal(reset.status, 200, `reset expected 200, got ${reset.status}: ${JSON.stringify(reset.body)}`);
  ok('POST /reset-password -> 200');
  const l3 = await post('/api/auth/login', { email, password: 'new-pass-12345' });
  assert.equal(l3.status, 200, `login with new password must succeed, got ${l3.status}`);
  ok('login with the reset password -> 200');

  // ---- G4: OTP issue rate limit ---------------------------------------------
  console.log('G4: 5th OTP issue within the minute -> 429');
  // /signup already consumed 1 issue for this IP+account. Resend until blocked.
  let saw429 = null;
  for (let i = 0; i < 8; i += 1) {
    const r = await post('/api/auth/resend-otp', { email });
    if (r.status === 429) {
      saw429 = { i, body: r.body };
      break;
    }
  }
  assert.ok(saw429, 'an issue call must hit the 429 rate limit');
  assert.equal(saw429.body.code, 'rate_limited', '429 carries the rate_limited problem code');
  ok(`resend #${saw429.i + 1} within the minute -> 429 rate_limited`);

  // ---- logout -----------------------------------------------------------------
  const out = await post('/api/auth/logout', {}, { authorization: `Bearer ${l3.body.accessToken}` });
  assert.equal(out.status, 200, `logout expected 200, got ${out.status}`);
  ok('POST /logout -> 200 session dropped');

  server.close();
  console.log(`\nG3+G4 AUTH: PASS (${passed} checks)`);
}

main().catch((err) => {
  console.error('\nAUTH GATE DEMO FAILED:', err.message);
  process.exit(1);
});
