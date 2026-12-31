'use strict';

/**
 * Dev-only persistence for the in-memory auth adapter.
 *
 * JSON files under backend/.data-dev/ (gitignored). This is NOT a
 * production store — it exists so gate G3 (signup -> OTP -> login ->
 * dashboard) can be demonstrated with zero external services. Every
 * table mirrors the Supabase baseline schema 1:1 so the two adapters
 * behave identically for the auth phase.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { CATEGORIES, MERCHANTS } = require('./seeds');

const DATA_DIR = path.join(__dirname, '..', '..', '.data-dev');
const FILES = {
  users: path.join(DATA_DIR, 'users.json'),
  otps: path.join(DATA_DIR, 'otps.json'),
  sessions: path.join(DATA_DIR, 'sessions.json'),
  coupons: path.join(DATA_DIR, 'coupons.json'),
  orders: path.join(DATA_DIR, 'orders.json'),
  payments: path.join(DATA_DIR, 'payments.json'),
  earnings: path.join(DATA_DIR, 'earnings.json'),
  auditLog: path.join(DATA_DIR, 'audit_log.json'),
  verificationFeedback: path.join(DATA_DIR, 'verification_feedback.json'),
  withdrawals: path.join(DATA_DIR, 'withdrawals.json'),
  savedCoupons: path.join(DATA_DIR, 'saved_coupons.json'),
  activityEvents: path.join(DATA_DIR, 'activity_events.json'),
};

function loadTable(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return { rows: {} };
  }
}

function saveTable(file, table) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(table, null, 2));
  fs.renameSync(tmp, file);
}

function newId(prefix) {
  return prefix + '_' + crypto.randomBytes(12).toString('hex');
}

// Seed the fixed catalogue (categories/merchants) into a fresh table. The
// dev store keeps the catalogue immutable (mirrors the migration seeds).
function seedTable(rows) {
  const table = { rows: {} };
  for (const row of rows) table.rows[String(row.id)] = { ...row };
  return table;
}

// Surrogate bigserial replacement: max persisted numeric id + 1. `store` is
// resolved at call time (always after module load completes).
const SEQ_BY_PREFIX = {
  cpn: 'coupons',
  ord: 'orders',
  pay: 'payments',
  lng: 'earnings',
  aud: 'auditLog',
  fbk: 'verificationFeedback',
  wdl: 'withdrawals',
  svd: 'savedCoupons',
  act: 'activityEvents',
};
function nextSeq(prefix) {
  const table = store[SEQ_BY_PREFIX[prefix]];
  let max = 0;
  for (const key of Object.keys(table.rows)) {
    const n = Number(key);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max + 1;
}

const store = {
  users: loadTable(FILES.users),
  otps: loadTable(FILES.otps),
  sessions: loadTable(FILES.sessions),
  coupons: loadTable(FILES.coupons),
  orders: loadTable(FILES.orders),
  payments: loadTable(FILES.payments),
  earnings: loadTable(FILES.earnings),
  auditLog: loadTable(FILES.auditLog),
  verificationFeedback: loadTable(FILES.verificationFeedback),
  withdrawals: loadTable(FILES.withdrawals),
  savedCoupons: loadTable(FILES.savedCoupons),
  activityEvents: loadTable(FILES.activityEvents),

  // Rebuild the in-process email index from persisted rows so lookups and
  // the duplicate check work across restarts (the index itself is not
  // persisted — it is a cache over store.users.rows).
  usersByEmail: Object.values(loadTable(FILES.users).rows).reduce(
    (acc, r) => {
      acc[r.email.toLowerCase()] = r.id;
      return acc;
    },
    {}
  ),

  persist(kind) {
    saveTable(FILES[kind], store[kind]);
  },

  // --- users (mirrors public.users + auth.id) ---
  createUser({ email, passwordHash, fullName, role }) {
    const id = newId('usr');
    const now = new Date().toISOString();
    const row = {
      id,
      email,
      passwordHash,
      fullName: fullName || null,
      role: role || 'user',
      riskScore: 0,
      status: 'active',
      emailConfirmed: false,
      createdAt: now,
      updatedAt: now,
    };
    store.users.rows[id] = row;
    store.usersByEmail = store.usersByEmail || {};
    store.usersByEmail[email.toLowerCase()] = id;
    this.persist('users');
    return row;
  },
  userByEmail(email) {
    const key = String(email).toLowerCase();
    const known = (store.usersByEmail || {})[key];
    if (known && store.users.rows[known]) return store.users.rows[known];
    // usersByEmail is an in-process index only — after a restart it is
    // empty, so fall back to scanning the persisted rows.
    const row = Object.values(store.users.rows).find((r) => r.email.toLowerCase() === key);
    if (row) store.usersByEmail = { ...store.usersByEmail, [key]: row.id };
    return row || null;
  },
  userById(id) {
    return store.users.rows[id] || null;
  },
  updateUser(id, patch) {
    const row = store.users.rows[id];
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date().toISOString() });
    this.persist('users');
    return row;
  },

  // --- otp_codes (mirrors public.otp_codes; short-TTL, no PII plaintext) ---
  createOtp({ emailHash, codeHash, kind, ttlMs }) {
    const id = newId('otp');
    const row = {
      id,
      emailHash,
      codeHash,
      kind: kind || 'signup',
      attempts: 0,
      usedAt: null,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + ttlMs).toISOString(),
    };
    store.otps.rows[id] = row;
    this.persist('otps');
    return row;
  },
  activeOtpFor(emailHash, kind) {
    const now = Date.now();
    const rows = Object.values(store.otps.rows)
      .filter((r) => r.emailHash === emailHash && r.kind === (kind || 'signup'))
      .filter((r) => !r.usedAt && new Date(r.expiresAt).getTime() > now)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return rows[0] || null;
  },
  updateOtp(id, patch) {
    const row = store.otps.rows[id];
    if (!row) return null;
    Object.assign(row, patch);
    this.persist('otps');
    return row;
  },

  // --- sessions (adapter-local; Supabase keeps its own) ---
  createSession(userId, token, refreshToken) {
    store.sessions.rows[userId] = {
      token,
      refreshToken: refreshToken || null,
      createdAt: new Date().toISOString(),
    };
    this.persist('sessions');
  },
  sessionFor(userId) {
    const s = store.sessions.rows[userId];
    if (!s) return null;
    // Verify token is still valid (not expired): the caller re-verifies.
    return s;
  },
  deleteSession(userId) {
    delete store.sessions.rows[userId];
    this.persist('sessions');
  },

  // --- seeded catalogue (mirrors migration seeds via services/seeds.js) ---
  categories: seedTable(CATEGORIES),
  merchants: seedTable(MERCHANTS),
  categoryBySlug(slug) {
    return Object.values(this.categories.rows).find((r) => r.slug === slug) || null;
  },
  merchantBySlug(slug) {
    return Object.values(this.merchants.rows).find((r) => r.slug === slug) || null;
  },

  // --- coupons (mirrors public.coupons; plaintext code never stored) ---
  createCoupon(fields) {
    const id = nextSeq('cpn');
    const now = new Date().toISOString();
    const row = {
      id,
      sellerId: fields.sellerId,
      merchantId: fields.merchantId,
      codeCiphertext: fields.codeCiphertext || null,
      codeIv: fields.codeIv || null,
      codeHash: fields.codeHash || null,
      title: fields.title,
      description: fields.description || null,
      discountType: fields.discountType,
      discountValue: fields.discountValue,
      originalValue: fields.originalValue,
      minPurchase: fields.minPurchase || 0,
      restrictions: fields.restrictions || null,
      applicableTo: fields.applicableTo || null,
      expiryAt: fields.expiryAt,
      sellPrice: fields.sellPrice,
      evidenceImageUrl: fields.evidenceImageUrl || null,
      status: fields.status || 'pending',
      verificationStatus: fields.verificationStatus || {},
      fraudFlags: {},
      // New fields for eligibility, max discount cap, and T&C
      eligibility: fields.eligibility || null,
      maxDiscount: fields.maxDiscount != null ? Number(fields.maxDiscount) : null,
      termsConditions: fields.termsConditions || null,
      // Pricing v2: instant-portion value type + separate cashback benefit
      discountValueType: fields.discountValueType || null,
      cashbackValue: fields.cashbackValue != null ? Number(fields.cashbackValue) : null,
      cashbackType: fields.cashbackType || null,
      cashbackConditions: fields.cashbackConditions || null,
      cashbackMax: fields.cashbackMax != null ? Number(fields.cashbackMax) : null,
      createdAt: now,
      updatedAt: now,
    };
    store.coupons.rows[String(id)] = row;
    this.persist('coupons');
    return row;
  },
  couponById(id) {
    return store.coupons.rows[String(id)] || null;
  },
  couponsForSeller(sellerId) {
    return Object.values(store.coupons.rows).filter((r) => r.sellerId === sellerId);
  },
  couponsByCodeHash(codeHash, exceptCouponId) {
    return Object.values(store.coupons.rows).filter(
      (r) => r.codeHash === codeHash && Number(r.id) !== Number(exceptCouponId)
    );
  },
  updateCoupon(id, patch) {
    const row = this.couponById(id);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date().toISOString() });
    this.persist('coupons');
    return row;
  },
  couponsWithStatus(status) {
    return Object.values(store.coupons.rows).filter((r) => r.status === status);
  },

  // --- orders (mirrors public.orders; optimistic lock via version) ---
  createOrder(fields) {
    const id = nextSeq('ord');
    const now = new Date().toISOString();
    const row = {
      id,
      buyerId: fields.buyerId,
      sellerId: fields.sellerId,
      couponId: fields.couponId,
      amount: fields.amount,
      commission: fields.commission,
      status: 'pending_payment',
      razorpayOrderId: fields.razorpayOrderId || null,
      razorpayPaymentId: null,
      razorpaySignature: null,
      version: 0,
      createdAt: now,
      updatedAt: now,
    };
    store.orders.rows[String(id)] = row;
    this.persist('orders');
    return row;
  },
  orderById(id) {
    return store.orders.rows[String(id)] || null;
  },
  /**
   * Reverse lookup used by the Razorpay webhook (payload.order_id is a
   * RAZORPAY order id, not the Coupiefy order id): the order whose
   * razorpay_order_id matches. At most one per checkout (Razorpay orders
   * are single-use); null when unknown.
   */
  orderForRazorpay(razorpayOrderId) {
    return Object.values(store.orders.rows).find((r) => r.razorpayOrderId === razorpayOrderId) || null;
  },
  ordersForBuyer(buyerId) {
    return Object.values(store.orders.rows).filter((r) => r.buyerId === buyerId);
  },
  paidOrderFor(couponId, buyerId) {
    return Object.values(store.orders.rows).find(
      (r) => Number(r.couponId) === Number(couponId) && r.buyerId === buyerId && r.status === 'paid'
    );
  },
  /**
   * Optimistic-lock transition (ARCHITECTURE §3.2): succeeds only when the
   * row still carries the expected version AND status; returns the new row,
   * or null when the lock is lost (duplicate webhook, concurrent state).
   */
  transitionOrder(id, expectedVersion, fromStatus, patch) {
    const row = this.orderById(id);
    if (!row || row.version !== expectedVersion || row.status !== fromStatus) return null;
    row.version += 1;
    Object.assign(row, patch, { updatedAt: new Date().toISOString() });
    this.persist('orders');
    return row;
  },
  pendingOrdersForCoupon(couponId) {
    return Object.values(store.orders.rows).filter(
      (r) => Number(r.couponId) === Number(couponId) && r.status === 'pending_payment'
    );
  },

  // --- payments (mirrors public.payments; webhook_event_id unique) ---
  paymentByWebhookEventId(eventId) {
    return Object.values(store.payments.rows).find((r) => r.webhookEventId === eventId);
  },
  insertPayment(fields) {
    const id = nextSeq('pay');
    const row = {
      id,
      orderId: fields.orderId,
      webhookEventId: fields.webhookEventId,
      amount: fields.amount,
      status: fields.status || 'received',
      raw: fields.raw || null,
      processedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    store.payments.rows[String(id)] = row;
    this.persist('payments');
    return row;
  },

  // --- earnings (append-only ledger; corrections are new rows) ---
  insertEarning(fields) {
    const id = nextSeq('lng');
    const row = {
      id,
      sellerId: fields.sellerId,
      orderId: fields.orderId || null,
      type: fields.type,
      amount: fields.amount, // debit rows are stored negative
      note: fields.note || null,
      createdBy: fields.createdBy || null,
      createdAt: new Date().toISOString(),
    };
    store.earnings.rows[String(id)] = row;
    this.persist('earnings');
    return row;
  },
  earningsForSeller(sellerId) {
    return Object.values(store.earnings.rows).filter((r) => r.sellerId === sellerId);
  },

  // --- withdrawals (mirrors public.withdrawals) ---
  createWithdrawal(fields) {
    const id = nextSeq('wdl');
    const row = {
      id,
      sellerId: fields.sellerId,
      amount: fields.amount,
      status: 'requested',
      requestedAt: new Date().toISOString(),
    };
    store.withdrawals.rows[String(id)] = row;
    this.persist('withdrawals');
    return row;
  },

  // --- audit_log (append-only, PII-free; never contains the code) ---
  insertAuditLog(fields) {
    const id = nextSeq('aud');
    const row = {
      id,
      actorId: fields.actorId || null,
      action: fields.action,
      targetType: fields.targetType || null,
      targetId: fields.targetId ? String(fields.targetId) : null,
      payload: fields.payload || {},
      ip: fields.ip || null,
      createdAt: new Date().toISOString(),
    };
    store.auditLog.rows[String(id)] = row;
    this.persist('auditLog');
    return row;
  },

  // --- verification_feedback (mirrors public.verification_feedback) ---
  insertFeedback(fields) {
    const id = nextSeq('fbk');
    const row = {
      id,
      orderId: fields.orderId,
      buyerId: fields.buyerId,
      result: fields.result,
      note: fields.note || null,
      createdAt: new Date().toISOString(),
    };
    store.verificationFeedback.rows[String(id)] = row;
    this.persist('verificationFeedback');
    return row;
  },
  failuresForCodeHashSince(codeHash, sinceMs) {
    const since = new Date(sinceMs).toISOString();
    const failing = Object.values(store.verificationFeedback.rows).filter(
      (r) => r.result === 'failure' && r.createdAt >= since
    );
    // Map feedback rows back to code hashes via their orders/coupons.
    return failing.filter((f) => {
      const order = this.orderById(f.orderId);
      if (!order) return false;
      const coupon = this.couponById(order.couponId);
      return coupon && coupon.codeHash === codeHash;
    });
  },

  // --- saved_coupons (mirrors public.saved_coupons; buyer bookmarks) ---
  saveCoupon(buyerId, couponId) {
    // unique (buyer_id, coupon_id): idempotent, no duplicate row
    const existing = this.savedCouponFor(buyerId, couponId);
    if (existing) return existing;
    const id = nextSeq('svd');
    const row = {
      id,
      buyerId,
      couponId: Number(couponId),
      savedAt: new Date().toISOString(),
    };
    store.savedCoupons.rows[String(id)] = row;
    this.persist('savedCoupons');
    return row;
  },
  savedCouponFor(buyerId, couponId) {
    return (
      Object.values(store.savedCoupons.rows).find(
        (r) => r.buyerId === buyerId && Number(r.couponId) === Number(couponId)
      ) || null
    );
  },
  savedCouponsFor(buyerId) {
    return Object.values(store.savedCoupons.rows).filter((r) => r.buyerId === buyerId);
  },
  unsaveCoupon(buyerId, couponId) {
    const row = this.savedCouponFor(buyerId, couponId);
    if (!row) return false;
    delete store.savedCoupons.rows[String(row.id)];
    this.persist('savedCoupons');
    return true;
  },

  // --- activity_events (append-only buyer feed) ---
  logActivity(fields) {
    const id = nextSeq('act');
    const row = {
      id,
      buyerId: fields.buyerId,
      kind: fields.kind,
      couponId: fields.couponId != null ? Number(fields.couponId) : null,
      merchantId: fields.merchantId != null ? Number(fields.merchantId) : null,
      metadata: fields.metadata || {},
      createdAt: new Date().toISOString(),
    };
    store.activityEvents.rows[String(id)] = row;
    this.persist('activityEvents');
    return row;
  },
  activitiesFor(buyerId, kind) {
    const rows = Object.values(store.activityEvents.rows).filter(
      (r) => r.buyerId === buyerId && (!kind || r.kind === kind)
    );
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  // --- dashboard summary (aggregates for the buyer dashboard) ---
  dashboardSummary(buyerId) {
    const orders = this.ordersForBuyer(buyerId);
    const paid = orders.filter((o) => o.status === 'paid');
    const spend = paid.reduce((sum, o) => sum + o.amount, 0);
    const savedCount = this.savedCouponsFor(buyerId).length;
    const byKind = {};
    for (const k of ['viewed', 'copied', 'redeemed', 'saved', 'purchased']) byKind[k] = 0;
    for (const r of Object.values(store.activityEvents.rows)) {
      if (r.buyerId === buyerId && byKind[r.kind] != null) byKind[r.kind] += 1;
    }
    return {
      orders: orders.length,
      paidOrders: paid.length,
      spendPaise: spend,
      savedCoupons: savedCount,
      activityByKind: byKind,
    };
  },

  emailHash: (email) =>
    crypto.createHash('sha256').update(String(email).toLowerCase()).digest('hex').slice(0, 32),

  isDev: true,
};

module.exports = store;
