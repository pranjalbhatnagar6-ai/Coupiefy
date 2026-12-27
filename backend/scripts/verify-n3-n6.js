'use strict';

/**
 * Offline verification driver for gates N3–N6 on the memory adapter.
 *
 *   N3 — seller uploads a coupon: plaintext code captured ONCE, stored only as
 *        AES-256-GCM ciphertext (+iv, +sha256 hash). Grep-verify NO plaintext
 *        code appears in the persisted store.
 *   N4 — rule-passing coupon lands in under_review; admin approve/reject writes
 *        status + audit_log; rejected coupons are not listable.
 *   N5 — test-mode payment end-to-end. Always SKIPPED in this offline driver
 *        (not FAILED): with no API keys the env gate is proven (401 unauth /
 *        503 razorpay_not_configured); with keys present, live order creation
 *        + webhook E2E run in scripts/verify-n5-live.js instead.
 *   N6 — buyer of a paid order decrypts the code via GET /api/orders/:id/code;
 *        different user / pending order / refunded order / nonexistent id → 404.
 *
 * Runs the real app in-process (createApp, ephemeral port) against the memory
 * adapter; rows persist under .data-dev/ (unique per-run suffixes keep re-runs
 * from colliding). Exit 0 when every in-scope gate passes or is honestly
 * skipped. Run:  node scripts/verify-n3-n6.js
 */

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../src/app');
const env = require('../src/config/env');
const { getDb } = require('../src/services/db');
const { codeHashOf } = require('../src/services/codeVault');
const { getAdapter } = require('../src/services/authService');

const DAY_MS = 24 * 60 * 60 * 1000;

let passed = 0;
function ok(label) {
  passed += 1;
  console.log(`  [ok] ${label}`);
}

async function main() {
  assert.equal(env.AUTH_ADAPTER, 'memory',
    'N3–N6 offline run requires the memory adapter (AUTH_ADAPTER resolves to "memory")');
  assert.equal(process.env.NODE_ENV || 'development', process.env.NODE_ENV ? 'development' : 'development',
    'offline driver assumes a non-production NODE_ENV (dev_only.otp)');

  const app = createApp();
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const db = getDb();

  const post = (p, body, headers = {}) =>
    fetch(`${base}${p}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }).then(async (res) => ({ status: res.status, body: await res.json() }));
  const get = (p, headers = {}) =>
    fetch(`${base}${p}`, { headers }).then(async (res) => ({ status: res.status, body: await res.json() }));

  // Unique-per-run identifiers (36-base uppercase → valid code charset).
  const runId = Date.now().toString(36).toUpperCase();
  const codeA = `N3${runId}`;      // coupon that will be admin-approved
  const codeB = `N3B${runId}`;     // coupon that will be admin-rejected

  // ---------------------------------------------------------------------
  console.log('setup: seed admin + two buyer accounts (memory adapter)');

  const adminEmail = `admin-n3n6-${runId.toLowerCase()}@coupiefy.dev`;
  await getAdapter().seedAdmin({ email: adminEmail, password: 'admin-pw-12345' });
  const adminLogin = await post('/api/auth/login', { email: adminEmail, password: 'admin-pw-12345' });
  assert.equal(adminLogin.status, 200, `admin login: ${JSON.stringify(adminLogin.body)}`);
  assert.equal(adminLogin.body.user.role, 'admin', 'seeded admin has role=admin');
  const adminTok = adminLogin.body.accessToken;
  ok('admin seeded + login (role=admin)');

  async function makeUser(tag, pw) {
    const email = `n3n6-${tag}-${runId.toLowerCase()}@coupiefy.dev`;
    const s = await post('/api/auth/signup', { email, password: pw, fullName: `N3N6 ${tag}` });
    assert.equal(s.status, 201, `signup ${tag}: ${JSON.stringify(s.body)}`);
    const v = await post('/api/auth/verify-otp', { email, code: s.body.dev_only.otp });
    assert.equal(v.status, 200, `verify-otp ${tag}: ${JSON.stringify(v.body)}`);
    const l = await post('/api/auth/login', { email, password: pw });
    assert.equal(l.status, 200, `login ${tag}: ${JSON.stringify(l.body)}`);
    return { email, token: l.body.accessToken, userId: l.body.user.id };
  }
  const userA = await makeUser('a', 'pw-a-12345'); // seller of the test coupons
  const userB = await makeUser('b', 'pw-b-12345'); // buyer of the test orders
  ok('two users created via signup -> verify-otp -> login');

  const couponPayload = (code, title) => ({
    code,
    title,
    description: 'offline verification coupon',
    discountType: 'percent',
    discountValue: 5000, // 50% (basis points, 0–10000)
    originalValue: 200,  // face value
    sellPrice: 100,      // < face value, > 0
    minPurchase: 0,
    merchantId: 'zomato', // slug resolved via db.merchantBySlug
    expiryAt: new Date(Date.now() + 30 * DAY_MS).toISOString(),
  });

  // ---------------------------------------------------------------------
  console.log('N3: upload -> encrypt-once, no plaintext at rest');

  const created = await post('/api/seller/coupons', couponPayload(codeA, `Zomato 50% off ${runId}`),
    { authorization: `Bearer ${userA.token}` });
  assert.equal(created.status, 200, `upload: ${created.status} ${JSON.stringify(created.body)}`);
  assert.equal(created.body.status, 'under_review', 'rules pass + adapter disabled -> under_review');
  assert.equal(created.body.verificationStatus && created.body.verificationStatus.method, 'rules');
  assert.equal(created.body.code, undefined, 'public projection must not carry the code');
  ok('POST /api/seller/coupons -> 200 under_review (method=rules), no code in response');

  const couponsFile = path.join(__dirname, '..', '.data-dev', 'coupons.json');
  const rawStore = fs.readFileSync(couponsFile, 'utf8');
  assert.ok(!rawStore.includes(codeA), 'grep gate: plaintext code must be absent from the persisted store');
  const rowA = await db.couponById(created.body.id);
  assert.ok(rowA.codeCiphertext, 'ciphertext present');
  assert.ok(rowA.codeIv, 'iv present');
  assert.equal(rowA.codeHash, codeHashOf(codeA), 'sha256 hash of the normalized code');
  assert.equal(rowA.code, undefined, 'no plaintext code column exists on the row');
  ok('grep-verify: plaintext absent from .data-dev/coupons.json; row stores ciphertext+iv+hash only');

  const dup = await post('/api/seller/coupons', couponPayload(codeA, 'duplicate attempt'),
    { authorization: `Bearer ${userA.token}` });
  assert.equal(dup.status, 409, `duplicate code upload: ${dup.status} ${JSON.stringify(dup.body)}`);
  assert.equal(dup.body.code, 'duplicate_code');
  ok('duplicate upload with same normalized code -> 409 duplicate_code');

  // ---------------------------------------------------------------------
  console.log('N4: admin review queue -> approve / reject, audit_log, listability');

  const q = await get('/api/admin/queue', { authorization: `Bearer ${adminTok}` });
  assert.equal(q.status, 200, `queue: ${JSON.stringify(q.body)}`);
  assert.ok(q.body.some((c) => c.id === created.body.id), 'under_review coupon is in the admin queue');
  ok('GET /api/admin/queue lists the under_review coupon');

  const qAsUser = await get('/api/admin/queue', { authorization: `Bearer ${userA.token}` });
  assert.equal(qAsUser.status, 403, 'non-admin must be forbidden on the queue');
  ok('GET /api/admin/queue as non-admin -> 403');

  const approve = await post(`/api/admin/coupons/${created.body.id}/verify`, { note: 'offline ok' },
    { authorization: `Bearer ${adminTok}` });
  assert.equal(approve.status, 200, `approve: ${JSON.stringify(approve.body)}`);
  assert.equal(approve.body.status, 'listed');
  assert.equal(approve.body.verificationStatus.method, 'admin');
  ok('POST /verify -> status listed, verificationStatus.method=admin');

  let audits = await db.auditLog({ limit: 200 });
  assert.ok(audits.some((a) => a.action === 'coupon_verify_approved' && String(a.targetId) === String(created.body.id)),
    'audit_log row coupon_verify_approved written');
  ok('audit_log: coupon_verify_approved present (payload is PII-free)');

  const auditView = await get(`/api/admin/coupons/${created.body.id}/audit`, { authorization: `Bearer ${adminTok}` });
  assert.equal(auditView.status, 200);
  assert.equal(auditView.body.code, codeA, 'admin audit surface decrypts the code (T8.1 surface 2)');
  ok('GET /api/admin/coupons/:id/audit -> 200, decrypted code matches');

  const created2 = await post('/api/seller/coupons', couponPayload(codeB, `Reject me ${runId}`),
    { authorization: `Bearer ${userA.token}` });
  assert.equal(created2.status, 200, 'second coupon created');
  const reject = await post(`/api/admin/coupons/${created2.body.id}/reject`, { reason: 'offline reject' },
    { authorization: `Bearer ${adminTok}` });
  assert.equal(reject.status, 200, `reject: ${JSON.stringify(reject.body)}`);
  assert.equal(reject.body.status, 'rejected');
  audits = await db.auditLog({ limit: 200 });
  assert.ok(audits.some((a) => a.action === 'coupon_rejected' && String(a.targetId) === String(created2.body.id)),
    'audit_log row coupon_rejected written');
  ok('POST /reject -> status rejected, audit_log coupon_rejected present');

  const listing = await get('/api/buyer/coupons');
  assert.equal(listing.status, 200);
  assert.ok(!listing.body.some((c) => c.id === created2.body.id),
    'rejected coupon must not appear in the buyer listing');
  const defaultList = await db.listCoupons({});
  assert.ok(!defaultList.some((c) => c.id === created2.body.id),
    'default listing filter excludes rejected coupons');
  ok('rejected coupon is not listable (buyer listing + default db filter)');

  // ---------------------------------------------------------------------
  console.log('N5: test-mode payment end-to-end (offline)');
  const rzp = env.RAZORPAY;
  // Live E2E (real order creation + a Razorpay-captured webhook) additionally
  // needs the webhook signature secret + network; that runs in
  // scripts/verify-n5-live.js. This driver stays SKIPPED (not FAILED) when
  // the full live path can't run here.
  const n5Skipped = !(rzp.keyId && rzp.keySecret && rzp.webhookSecret);
  assert.ok(n5Skipped, 'offline N3–N6 run defers live N5 E2E to verify-n5-live.js');
  const chkNoAuth = await post(`/api/checkout/${created.body.id}`, {});
  assert.equal(chkNoAuth.status, 401, 'checkout without auth -> 401 (auth gate before config check)');
  const chkAuth = await post(`/api/checkout/${created.body.id}`, {}, { authorization: `Bearer ${userB.token}` });
  if (!rzp.keyId || !rzp.keySecret) {
    assert.equal(chkAuth.status, 503, `checkout without keys: ${chkAuth.status} ${JSON.stringify(chkAuth.body)}`);
    assert.equal(chkAuth.body.code, 'razorpay_not_configured');
    ok('N5 SKIPPED (not FAILED): keys absent -> 401 unauth / 503 razorpay_not_configured');
  } else {
    // API keys present: the request passes every in-process gate. Offline it
    // then fails at the Razorpay API call (500 razorpay_error); online it
    // succeeds (200 + a real test-order, left unpaid) — both prove the gates.
    assert.ok(
      chkAuth.status === 200 ||
      (chkAuth.status === 500 && chkAuth.body.code === 'razorpay_error'),
      `checkout with keys: ${chkAuth.status} ${JSON.stringify(chkAuth.body)}`,
    );
    ok('N5 SKIPPED (not FAILED): keys present -> live E2E (ledger + webhook) deferred ' +
      'to verify-n5-live.js');
  }

  // ---------------------------------------------------------------------
  console.log('N6: paid-order code reveal (T8.1) + negative surfaces');

  const amountPaise = 10000; // 100 INR
  const order = await db.createOrder({
    buyerId: userB.userId,
    sellerId: userA.userId,
    couponId: created.body.id,
    amount: amountPaise,
    commission: 500,
    razorpayOrderId: `rzp_test_${runId}`,
  });
  assert.equal(order.status, 'pending_payment');

  const pendReveal = await get(`/api/orders/${order.id}/code`, { authorization: `Bearer ${userB.token}` });
  assert.equal(pendReveal.status, 404, 'pending order must not reveal the code (404, no existence leak)');
  ok('pending_payment order -> 404 (code not revealed pre-payment)');

  const paid = await db.transitionOrder(order.id, 0, 'pending_payment', {
    status: 'paid',
    razorpayPaymentId: `pay_test_${runId}`,
    razorpaySignature: 'sig-test',
    updatedAt: new Date().toISOString(),
  });
  assert.ok(paid && paid.status === 'paid', 'transition to paid (optimistic lock v0)');

  const reveal = await get(`/api/orders/${order.id}/code`, { authorization: `Bearer ${userB.token}` });
  assert.equal(reveal.status, 200, `reveal: ${JSON.stringify(reveal.body)}`);
  assert.equal(reveal.body.code, codeA, 'decrypted code equals the uploaded plaintext');
  ok('buyer of the paid order -> 200 { code } (decrypts to the original)');

  const stranger = await get(`/api/orders/${order.id}/code`, { authorization: `Bearer ${userA.token}` });
  assert.equal(stranger.status, 404, 'a different user must NOT see the code');
  ok('different user -> 404');

  const detailAsBuyer = await get(`/api/orders/${order.id}`, { authorization: `Bearer ${userB.token}` });
  assert.equal(detailAsBuyer.status, 200, 'owner-gated order detail -> 200 for the buyer');
  const detailAsStranger = await get(`/api/orders/${order.id}`, { authorization: `Bearer ${userA.token}` });
  assert.equal(detailAsStranger.status, 403, 'order detail is 403 for non-buyer/non-admin');
  ok('GET /api/orders/:id -> 200 buyer / 403 stranger');

  const order2 = await db.createOrder({
    buyerId: userB.userId,
    sellerId: userA.userId,
    couponId: created.body.id,
    amount: amountPaise,
    commission: 500,
    razorpayOrderId: `rzp_test_${runId}b`,
  });
  await db.transitionOrder(order2.id, 0, 'pending_payment', {
    status: 'paid', razorpayPaymentId: `pay_test_${runId}b`, razorpaySignature: 'sig-test',
    updatedAt: new Date().toISOString(),
  });
  await db.updateOrder(order2.id, { status: 'refunded' });
  const refundedReveal = await get(`/api/orders/${order2.id}/code`, { authorization: `Bearer ${userB.token}` });
  assert.equal(refundedReveal.status, 404, 'refunded order must not reveal the code');
  ok('refunded order -> 404');

  const missing = await get('/api/orders/99999999/code', { authorization: `Bearer ${userB.token}` });
  assert.equal(missing.status, 404, 'nonexistent order -> 404');
  ok('nonexistent order id -> 404');

  // ---------------------------------------------------------------------
  server.close();
  const keysPresent = Boolean(rzp.keyId && rzp.keySecret);
  console.log(
    `\nN3 PASS · N4 PASS · N5 SKIPPED (live E2E deferred to N5-live${keysPresent ? '; test keys present' : '; no test keys'}) · N6 PASS` +
    ` — ${passed} checks`
  );
}

main().catch((err) => {
  console.error('\nN3–N6 VERIFICATION FAILED:', err.message);
  process.exit(1);
});
