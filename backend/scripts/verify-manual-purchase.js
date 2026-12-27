'use strict';

/**
 * Manual-purchase E2E against the RUNNING dev backend on :4000
 * (memory adapter + Razorpay TEST MODE only).
 *
 * Mirrors exactly what the user does in the UI:
 *   1. A seller submits a VALID coupon (future expiry, sell price < face
 *      value) -> lands in the admin review queue (status under_review).
 *   2. An admin approves it -> status listed.
 *   3. A buyer checks out -> real Razorpay test order; /verify with the
 *      correct client HMAC flips the order to paid; the seller ledger gains
 *      exactly one sale_credit + one commission_debit (5%, integer paise).
 *   4. The buyer (only, and only now that it is paid) reveals the code ->
 *      it matches the code the seller submitted (code-vault round-trip).
 *   5. The public coupon detail still exposes NO code (gate G5).
 *
 * Secrets are never printed: the Razorpay KEY_SECRET is read from .env for
 * the client-signature computation only; admin credentials come from env.
 *
 * Run:  node scripts/verify-manual-purchase.js   (dev backend on :4000)
 */

const assert = require('node:assert');
const crypto = require('node:crypto');
const env = require('../src/config/env');
const { commissionPaise } = require('../src/lib/paise');

const BASE = 'http://127.0.0.1:4000';
const DAY_MS = 24 * 60 * 60 * 1000;
let passed = 0;
function ok(label) {
  passed += 1;
  console.log(`  [ok] ${label}`);
}

function clientSig(orderId, paymentId) {
  // The Standard Checkout client-side scheme; computed locally because this
  // script holds the TEST key secret (a real browser never would).
  return crypto
    .createHmac('sha256', env.RAZORPAY.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

const post = (p, body, headers = {}) =>
  fetch(`${BASE}${p}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  }).then(async (res) => ({ status: res.status, body: await res.json() }));
const get = (p, headers = {}) =>
  fetch(`${BASE}${p}`, { headers }).then(async (res) => ({
    status: res.status,
    body: await res.json(),
  }));

async function main() {
  assert.ok(env.RAZORPAY.keyId && env.RAZORPAY.keySecret, 'Razorpay test keys required');
  const runId = Date.now().toString(36).toUpperCase();
  const code = `MCODE${runId}`;
  console.log(`run ${runId} — code under test: ${code}`);

  // ---------------------------------------------------------------------
  console.log('step 1: seller submits a valid coupon -> admin queue');
  const sellerEmail = `manual-seller-${runId.toLowerCase()}@coupiefy.dev`;
  const s = await post('/api/auth/signup', {
    email: sellerEmail,
    password: 'pw-s-12345',
    fullName: 'Manual E2E seller',
  });
  assert.equal(s.status, 201, `seller signup: ${JSON.stringify(s.body)}`);
  await post('/api/auth/verify-otp', { email: sellerEmail, code: s.body.dev_only.otp });
  const sLogin = await post('/api/auth/login', { email: sellerEmail, password: 'pw-s-12345' });
  const sellerTok = sLogin.body.accessToken;
  const sellerId = sLogin.body.user.id;

  const created = await post(
    '/api/seller/coupons',
    {
      code,
      title: `Manual E2E ${runId}`,
      description: 'manual purchase e2e coupon',
      discountType: 'percent',
      discountValue: 5000, // 50% off (basis points)
      originalValue: 1000, // face value ₹10 (paise)
      sellPrice: 500, // ₹5 — below face value, >= 100 paise minimum
      minPurchase: 0,
      merchantId: 'zomato',
      expiryAt: new Date(Date.now() + 30 * DAY_MS).toISOString(),
    },
    { authorization: `Bearer ${sellerTok}` }
  );
  assert.equal(created.status, 200, `upload: ${created.status} ${JSON.stringify(created.body)}`);
  assert.equal(created.body.status, 'under_review', 'a valid submission enters the review queue');
  const couponId = created.body.id;
  ok(`coupon ${couponId} submitted -> under_review (this is where the UI's "Submit for review" lands it)`);

  // ---------------------------------------------------------------------
  console.log('step 2: admin sees it in the queue and approves');
  const adminLogin = await post('/api/auth/login', {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  });
  assert.equal(adminLogin.status, 200, 'admin login (env credentials)');
  const adminTok = adminLogin.body.accessToken;

  const queue = await get('/api/admin/queue', { authorization: `Bearer ${adminTok}` });
  assert.equal(queue.status, 200, 'admin queue read');
  assert.ok(
    queue.body.some((q) => String(q.id) === String(couponId)),
    'the submitted coupon is in the admin queue'
  );
  ok(`admin queue contains coupon ${couponId}`);

  const approved = await post(
    `/api/admin/coupons/${couponId}/verify`,
    { note: 'approved via manual e2e' },
    { authorization: `Bearer ${adminTok}` }
  );
  assert.equal(approved.status, 200, `approve: ${JSON.stringify(approved.body)}`);
  assert.equal(approved.body.status, 'listed');
  ok('admin approval -> coupon listed (now buyable)');

  // ---------------------------------------------------------------------
  console.log('step 3: buyer checks out and pays (Razorpay TEST order)');
  const buyerEmail = `manual-buyer-${runId.toLowerCase()}@coupiefy.dev`;
  const b = await post('/api/auth/signup', {
    email: buyerEmail,
    password: 'pw-b-12345',
    fullName: 'Manual E2E buyer',
  });
  assert.equal(b.status, 201, `buyer signup: ${JSON.stringify(b.body)}`);
  await post('/api/auth/verify-otp', { email: buyerEmail, code: b.body.dev_only.otp });
  const bLogin = await post('/api/auth/login', { email: buyerEmail, password: 'pw-b-12345' });
  const buyerTok = bLogin.body.accessToken;

  const chk = await post(`/api/checkout/${couponId}`, {}, { authorization: `Bearer ${buyerTok}` });
  assert.equal(chk.status, 200, `checkout: ${chk.status} ${JSON.stringify(chk.body)}`);
  assert.ok(String(chk.body.razorpayOrderId).startsWith('order_'), 'a real Razorpay test order id');
  assert.equal(chk.body.amount, 500, 'amount in integer paise');
  const rzpOrderId = chk.body.razorpayOrderId;
  const coupOrderId = chk.body.orderId;
  ok(`Razorpay test order ${rzpOrderId} created (500 paise)`);

  const payId = `pay_manual_${runId}`;
  const verified = await post(
    '/api/payments/verify',
    {
      razorpay_payment_id: payId,
      razorpay_order_id: rzpOrderId,
      razorpay_signature: clientSig(rzpOrderId, payId),
    },
    { authorization: `Bearer ${buyerTok}` }
  );
  assert.equal(verified.status, 200, `verify: ${JSON.stringify(verified.body)}`);
  assert.equal(verified.body.status, 'paid');
  ok('order paid via /verify (client HMAC accepted)');

  // The HTTP /api/seller/earnings projection declares snake_case amount
  // fields the store never populates (a separate bug), so verify the
  // append-only ledger from its source of truth on disk: exactly one
  // sale_credit + one commission_debit pair for this order, integer paise.
  const fs = require('node:fs');
  const path = require('node:path');
  const ledgerFile = path.join(__dirname, '..', '.data-dev', 'earnings.json');
  const ledger = Object.values(JSON.parse(fs.readFileSync(ledgerFile, 'utf8')).rows)
    .filter((r) => String(r.orderId) === String(coupOrderId));
  const commission = commissionPaise(500);
  assert.equal(ledger.length, 2, 'exactly two ledger rows for this order');
  const credit = ledger.find((r) => r.type === 'sale_credit');
  const debit = ledger.find((r) => r.type === 'commission_debit');
  assert.equal(credit.amount, 500 - commission, 'sale_credit = amount - 5%');
  assert.equal(debit.amount, -commission, 'commission_debit stored negative');
  ok(`seller ledger (on disk): sale_credit(${credit.amount}) + commission_debit(${debit.amount}) — one pair, integer paise`);

  // ---------------------------------------------------------------------
  console.log('step 4: buyer reveals the code; no one else can');
  const reveal = await get(`/api/orders/${coupOrderId}/code`, {
    authorization: `Bearer ${buyerTok}`,
  });
  assert.equal(reveal.status, 200, 'buyer code reveal');
  assert.equal(reveal.body.code, code, 'decrypted code matches the submitted code');
  ok(`buyer revealed code "${reveal.body.code}" (vault round-trip intact)`);

  const sellerReveal = await get(`/api/orders/${coupOrderId}/code`, {
    authorization: `Bearer ${sellerTok}`,
  });
  assert.equal(sellerReveal.status, 404, 'the SELLER cannot reveal the code (buyer-only endpoint)');
  ok('code endpoint is buyer-only (seller gets 404, no existence leak)');

  // ---------------------------------------------------------------------
  console.log('step 5: gate G5 — public surfaces still show no code');
  const pub = await get(`/api/coupons/${couponId}`);
  assert.equal(pub.status, 200, 'public detail read');
  assert.ok(
    !JSON.stringify(pub.body).includes(code),
    'public coupon detail must not contain the code'
  );
  assert.ok(!('codeCiphertext' in pub.body) && !('codeIv' in pub.body), 'no vault fields in projection');
  ok('public detail exposes no code / no vault fields (G5)');

  console.log(
    `\nMANUAL-PURCHASE E2E PASS — ${passed} checks (live backend :4000; Razorpay test mode; ledger one pair)`
  );
}

main().catch((err) => {
  console.error('\nMANUAL-PURCHASE E2E FAILED:', err.message);
  process.exit(1);
});
