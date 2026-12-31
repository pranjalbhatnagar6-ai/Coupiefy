'use strict';

/**
 * Business data layer — one interface, two backends.
 *
 *   memory   -> services/memoryStore.js (JSON under .data-dev/, dev-only)
 *   supabase -> service-role client against the baseline schema + the
 *               0002 account-experience tables (13 public tables)
 *
 * Services (coupon/order/payment/earnings/audit) call ONLY this module so
 * they behave identically offline (N3–N6 on the memory adapter) and live
 * (N1/N2 on Supabase). The service-role key is backend-only and never
 * leaves the process; the frontend never talks to the DB directly.
 *
 * Row mappers convert Postgres snake_case rows into the camelCase shape the
 * rest of the backend uses, so callers never touch adapter specifics.
 */

const env = require('../config/env');
const store = require('./memoryStore');
const { getSupabase } = require('../config/supabaseClient');
const { serviceUnavailable } = require('../middleware/errorHandler');

function sb() {
  const c = getSupabase();
  if (!c) throw serviceUnavailable('supabase not configured');
  return c;
}

/* ---- Supabase row -> service-shape mappers --------------------------- */

function mapCoupon(r) {
  return {
    id: r.id,
    sellerId: r.seller_id,
    merchantId: r.merchant_id,
    codeCiphertext: r.code_ciphertext,
    codeIv: r.code_iv,
    codeHash: r.code_hash,
    title: r.title,
    description: r.description,
    discountType: r.discount_type,
    discountValue: r.discount_value,
    originalValue: r.original_value,
    minPurchase: r.min_purchase,
    restrictions: r.restrictions,
    applicableTo: r.applicable_to,
    expiryAt: r.expiry_at,
    sellPrice: r.sell_price,
    evidenceImageUrl: r.evidence_image_url,
    eligibility: r.eligibility,
    maxDiscount: r.max_discount,
    termsConditions: r.terms_conditions,
    discountValueType: r.discount_value_type,
    cashbackValue: r.cashback_value,
    cashbackType: r.cashback_type,
    cashbackConditions: r.cashback_conditions,
    cashbackMax: r.cashback_max,
    status: r.status,
    verificationStatus: r.verification_status || {},
    fraudFlags: r.fraud_flags || {},
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapOrder(r) {
  return {
    id: r.id,
    buyerId: r.buyer_id,
    sellerId: r.seller_id,
    couponId: r.coupon_id,
    amount: r.amount,
    commission: r.commission,
    status: r.status,
    razorpayOrderId: r.razorpay_order_id,
    razorpayPaymentId: r.razorpay_payment_id,
    razorpaySignature: r.razorpay_signature,
    version: r.version,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapMerchant(r) {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    categoryId: r.category_id,
    logoUrl: r.logo_url,
    verificationMethods: r.verification_methods || ['rule_based', 'manual'],
    active: r.active,
    createdAt: r.created_at,
  };
}

function mapCategory(r) {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    active: r.active,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
  };
}

function mapSavedCoupon(r) {
  return {
    id: r.id,
    buyerId: r.buyer_id,
    couponId: r.coupon_id,
    savedAt: r.saved_at,
  };
}

function mapActivityEvent(r) {
  return {
    id: r.id,
    buyerId: r.buyer_id,
    kind: r.kind,
    couponId: r.coupon_id != null ? r.coupon_id : null,
    merchantId: r.merchant_id != null ? r.merchant_id : null,
    metadata: r.metadata || {},
    createdAt: r.created_at,
  };
}

/**
 * Public, code-masked coupon shape for buyer-facing surfaces (saved list,
 * activity feed, embedded coupons). Strips seller internals and encrypted
 * code fields so no secret reaches the client. Accepts either a memory
 * camelCase row or a mapped supabase row (both camelCase after mapCoupon).
 */
function publicCoupon(c) {
  if (!c) return null;
  return {
    id: c.id,
    title: c.title,
    description: c.description || null,
    discountType: c.discountType,
    discountValue: c.discountValue,
    originalValue: c.originalValue,
    sellPrice: c.sellPrice,
    minPurchase: c.minPurchase,
    restrictions: c.restrictions || null,
    applicableTo: c.applicableTo || null,
    expiryAt: c.expiryAt,
    status: c.status,
    verificationStatus: c.verificationStatus || {},
  };
}

/* ---- memory implementation (delegates to memoryStore) ---------------- */

const memory = {
  backend: 'memory',

  async categories() {
    return Object.values(store.categories.rows).sort((a, b) => a.sortOrder - b.sortOrder);
  },
  async merchants() {
    return Object.values(store.merchants.rows)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .map(mapMerchant);
  },
  async merchantBySlug(slug) {
    const row = store.merchantBySlug(slug);
    return row ? mapMerchant(row) : null;
  },

  async createCoupon(fields) {
    return store.createCoupon(fields);
  },
  async couponById(id) {
    return store.couponById(id);
  },
  async couponsForSeller(sellerId) {
    return store.couponsForSeller(sellerId);
  },
  async couponsByCodeHash(codeHash, exceptId) {
    return store.couponsByCodeHash(codeHash, exceptId);
  },
  async updateCoupon(id, patch) {
    return store.updateCoupon(id, patch);
  },
  async listCoupons(filter = {}) {
    let rows = Object.values(store.coupons.rows);
    if (filter.merchantId != null) rows = rows.filter((r) => Number(r.merchantId) === Number(filter.merchantId));
    if (filter.categorySlug) {
      const cat = store.categoryBySlug(filter.categorySlug);
      if (cat) {
        const merchantIds = Object.values(store.merchants.rows)
          .filter((m) => m.categoryId === cat.id)
          .map((m) => m.id);
        rows = rows.filter((r) => merchantIds.includes(Number(r.merchantId)));
      }
    }
    if (filter.q) {
      const q = String(filter.q).toLowerCase();
      rows = rows.filter(
        (r) =>
          (r.title || '').toLowerCase().includes(q) ||
          (r.description || '').toLowerCase().includes(q)
      );
    }
    if (filter.maxPrice != null) rows = rows.filter((r) => r.sellPrice <= Number(filter.maxPrice));
    if (filter.minDiscount != null) rows = rows.filter((r) => r.discountValue >= Number(filter.minDiscount));
    rows = rows.filter((r) => filter.statuses ? filter.statuses.includes(r.status) : r.status !== 'rejected');
    rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return rows;
  },

  async createOrder(fields) {
    return store.createOrder(fields);
  },
  async orderById(id) {
    return store.orderById(id);
  },
  async orderForRazorpay(razorpayOrderId) {
    return store.orderForRazorpay(razorpayOrderId);
  },
  async ordersForBuyer(buyerId) {
    return store.ordersForBuyer(buyerId);
  },
  async paidOrderFor(couponId, buyerId) {
    return store.paidOrderFor(couponId, buyerId);
  },
  async transitionOrder(id, expectedVersion, fromStatus, patch) {
    return store.transitionOrder(id, expectedVersion, fromStatus, patch);
  },
  async updateOrder(id, patch) {
    const row = store.orderById(id);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date().toISOString() });
    store.persist('orders');
    return row;
  },
  async pendingOrdersForCoupon(couponId) {
    return store.pendingOrdersForCoupon(couponId);
  },

  async paymentByWebhookEventId(eventId) {
    return store.paymentByWebhookEventId(eventId);
  },
  async insertPayment(fields) {
    return store.insertPayment(fields);
  },

  async insertEarning(fields) {
    return store.insertEarning(fields);
  },
  async earningsForSeller(sellerId) {
    return store.earningsForSeller(sellerId);
  },
  async createWithdrawal(fields) {
    return store.createWithdrawal(fields);
  },

  async insertAuditLog(fields) {
    return store.insertAuditLog(fields);
  },
  async auditLog({ limit = 50 } = {}) {
    return Object.values(store.auditLog.rows)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  },

  async insertFeedback(fields) {
    return store.insertFeedback(fields);
  },
  async failuresForCodeHashSince(codeHash, sinceMs) {
    return store.failuresForCodeHashSince(codeHash, sinceMs);
  },

  // --- saved coupons (buyer bookmarks, enriched with coupon + merchant) ---
  async listSavedForBuyer(buyerId) {
    const rows = store.savedCouponsFor(buyerId);
    const out = [];
    for (const r of rows) {
      const coupon = store.couponById(r.couponId);
      if (!coupon) continue;
      out.push({ ...r, coupon: publicCoupon(coupon), merchant: merchantFromStore(coupon.merchantId) });
    }
    out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    return out;
  },
  async saveCouponForBuyer(buyerId, couponId) {
    const coupon = store.couponById(couponId);
    if (!coupon) return null;
    const created = !store.savedCouponFor(buyerId, couponId);
    const row = store.saveCoupon(buyerId, couponId);
    return {
      row: { ...row, coupon: publicCoupon(coupon), merchant: merchantFromStore(coupon.merchantId) },
      created,
    };
  },
  async unsaveCouponForBuyer(buyerId, couponId) {
    return store.unsaveCoupon(buyerId, couponId);
  },

  // --- activity feed (append-only) ---
  async logActivity(fields) {
    return store.logActivity(fields);
  },
  async listActivityForBuyer(buyerId, { kind, limit = 50 } = {}) {
    let rows = store.activitiesFor(buyerId, kind);
    if (limit) rows = rows.slice(0, limit);
    const out = [];
    for (const r of rows) {
      const coupon = r.couponId != null ? store.couponById(r.couponId) : null;
      out.push({
        ...r,
        coupon: publicCoupon(coupon) || null,
        merchant: r.merchantId != null ? merchantFromStore(r.merchantId) : null,
      });
    }
    return out;
  },

  // --- buyer dashboard summary ---
  async dashboardSummary(buyerId) {
    return store.dashboardSummary(buyerId);
  },

  // --- user profile (memory adapter owns the users table) ---
  async getUserProfile(userId) {
    const row = store.userById(userId);
    if (!row) return null;
    return {
      fullName: row.fullName,
      phone: row.phone || null,
      avatarUrl: row.avatarUrl || null,
      role: row.role,
      status: row.status,
      emailConfirmed: !!row.emailConfirmed,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },
  async updateUserProfile(userId, patch) {
    const row = store.updateUser(userId, patch);
    if (!row) return null;
    return this.getUserProfile(userId);
  },
};

function merchantFromStore(merchantId) {
  if (merchantId == null) return null;
  const m = Object.values(store.merchants.rows).find((x) => x.id === Number(merchantId));
  return m ? mapMerchant(m) : null;
}

/* ---- supabase implementation (service-role, RLS bypass) ------------- */

const supabaseImpl = {
  backend: 'supabase',

  async categories() {
    const { data, error } = await sb().from('categories').select('*').eq('active', true).order('sort_order');
    if (error) throw serviceUnavailable('categories error: ' + error.message);
    return (data || []).map(mapCategory);
  },
  async merchants() {
    const { data, error } = await sb().from('merchants').select('*').eq('active', true).order('id');
    if (error) throw serviceUnavailable('merchants error: ' + error.message);
    return (data || []).map(mapMerchant);
  },
  async merchantBySlug(slug) {
    const { data, error } = await sb().from('merchants').select('*').eq('slug', slug).maybeSingle();
    if (error) throw serviceUnavailable('merchants error: ' + error.message);
    return data ? mapMerchant(data) : null;
  },

  async createCoupon(fields) {
    const now = new Date().toISOString();
    const { data, error } = await sb().from('coupons').insert({
      seller_id: fields.sellerId,
      merchant_id: fields.merchantId,
      code_ciphertext: fields.codeCiphertext,
      code_iv: fields.codeIv,
      code_hash: fields.codeHash,
      title: fields.title,
      description: fields.description || null,
      discount_type: fields.discountType,
      discount_value: fields.discountValue,
      original_value: fields.originalValue,
      min_purchase: fields.minPurchase || 0,
      restrictions: fields.restrictions || null,
      applicable_to: fields.applicableTo || null,
      expiry_at: fields.expiryAt,
      sell_price: fields.sellPrice,
      evidence_image_url: fields.evidenceImageUrl || null,
      status: fields.status || 'pending',
      verification_status: fields.verificationStatus || {},
      eligibility: fields.eligibility || null,
      max_discount: fields.maxDiscount || null,
      terms_conditions: fields.termsConditions || null,
      discount_value_type: fields.discountValueType || null,
      cashback_value: fields.cashbackValue != null ? fields.cashbackValue : null,
      cashback_type: fields.cashbackType || null,
      cashback_conditions: fields.cashbackConditions || null,
      cashback_max: fields.cashbackMax != null ? fields.cashbackMax : null,
      created_at: now,
      updated_at: now,
    }).select('*').single();
    if (error) throw serviceUnavailable('coupon insert error: ' + error.message);
    return mapCoupon(data);
  },
  async couponById(id) {
    const { data, error } = await sb().from('coupons').select('*').eq('id', Number(id)).maybeSingle();
    if (error) throw serviceUnavailable('coupons error: ' + error.message);
    return data ? mapCoupon(data) : null;
  },
  async couponsForSeller(sellerId) {
    const { data, error } = await sb()
      .from('coupons')
      .select('*')
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false });
    if (error) throw serviceUnavailable('coupons error: ' + error.message);
    return (data || []).map(mapCoupon);
  },
  async couponsByCodeHash(codeHash, exceptId) {
    const { data, error } = await sb()
      .from('coupons')
      .select('*')
      .eq('code_hash', codeHash)
      .neq('id', Number(exceptId || 0));
    if (error) throw serviceUnavailable('coupons error: ' + error.message);
    return (data || []).map(mapCoupon);
  },
  async updateCoupon(id, patch) {
    const { data, error } = await sb()
      .from('coupons')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', Number(id))
      .select('*')
      .maybeSingle();
    if (error) throw serviceUnavailable('coupons error: ' + error.message);
    return data ? mapCoupon(data) : null;
  },
  async listCoupons(filter = {}) {
    let q = sb().from('coupons').select('*');
    if (filter.merchantId != null) q = q.eq('merchant_id', Number(filter.merchantId));
    if (filter.statuses) q = q.in('status', filter.statuses);
    else q = q.neq('status', 'rejected');
    if (filter.q) q = q.or(`title.ilike.%${filter.q}%,description.ilike.%${filter.q}%`);
    if (filter.maxPrice != null) q = q.lte('sell_price', Number(filter.maxPrice));
    if (filter.minDiscount != null) q = q.gte('discount_value', Number(filter.minDiscount));
    q = q.order('created_at', { ascending: false });
    if (filter.categorySlug) {
      // Resolve the category's merchants, then filter in JS (small table).
      const merchants = await this.merchants();
      const cats = await this.categories();
      const cat = cats.find((c) => c.slug === filter.categorySlug);
      if (cat) {
        const ids = merchants.filter((m) => m.categoryId === cat.id).map((m) => m.id);
        q = q.in('merchant_id', ids.length ? ids : [0]);
      }
    }
    const { data, error } = await q;
    if (error) throw serviceUnavailable('coupons error: ' + error.message);
    return (data || []).map(mapCoupon);
  },

  async createOrder(fields) {
    const now = new Date().toISOString();
    const { data, error } = await sb().from('orders').insert({
      buyer_id: fields.buyerId,
      seller_id: fields.sellerId,
      coupon_id: fields.couponId,
      amount: fields.amount,
      commission: fields.commission,
      status: 'pending_payment',
      razorpay_order_id: fields.razorpayOrderId || null,
      version: 0,
      created_at: now,
      updated_at: now,
    }).select('*').single();
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return mapOrder(data);
  },
  async orderById(id) {
    const { data, error } = await sb().from('orders').select('*').eq('id', Number(id)).maybeSingle();
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return data ? mapOrder(data) : null;
  },
  async orderForRazorpay(razorpayOrderId) {
    const { data, error } = await sb()
      .from('orders')
      .select('*')
      .eq('razorpay_order_id', razorpayOrderId)
      .maybeSingle();
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return data ? mapOrder(data) : null;
  },
  async ordersForBuyer(buyerId) {
    const { data, error } = await sb()
      .from('orders')
      .select('*')
      .eq('buyer_id', buyerId)
      .order('created_at', { ascending: false });
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return (data || []).map(mapOrder);
  },
  async paidOrderFor(couponId, buyerId) {
    const { data, error } = await sb()
      .from('orders')
      .select('*')
      .eq('coupon_id', Number(couponId))
      .eq('buyer_id', buyerId)
      .eq('status', 'paid')
      .maybeSingle();
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return data ? mapOrder(data) : null;
  },
  /**
   * Optimistic-lock transition (ARCHITECTURE §3.2). The WHERE clause IS the
   * lock: version must match AND status must equal `fromStatus`. When no row
   * is updated the caller treats the transition as already applied.
   */
  async transitionOrder(id, expectedVersion, fromStatus, patch) {
    const now = new Date().toISOString();
    const { data, error } = await sb()
      .from('orders')
      .update({ ...patch, version: expectedVersion + 1, updated_at: now })
      .eq('id', Number(id))
      .eq('version', expectedVersion)
      .eq('status', fromStatus)
      .select('*')
      .maybeSingle();
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return data ? mapOrder(data) : null;
  },
  async updateOrder(id, patch) {
    const { data, error } = await sb()
      .from('orders')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', Number(id))
      .select('*')
      .maybeSingle();
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return data ? mapOrder(data) : null;
  },
  async pendingOrdersForCoupon(couponId) {
    const { data, error } = await sb()
      .from('orders')
      .select('*')
      .eq('coupon_id', Number(couponId))
      .eq('status', 'pending_payment');
    if (error) throw serviceUnavailable('orders error: ' + error.message);
    return (data || []).map(mapOrder);
  },

  async paymentByWebhookEventId(eventId) {
    const { data, error } = await sb()
      .from('payments')
      .select('*')
      .eq('webhook_event_id', eventId)
      .maybeSingle();
    if (error) throw serviceUnavailable('payments error: ' + error.message);
    return data ? data : null;
  },
  async insertPayment(fields) {
    const now = new Date().toISOString();
    const { data, error } = await sb().from('payments').insert({
      order_id: fields.orderId,
      webhook_event_id: fields.webhookEventId,
      amount: fields.amount,
      status: fields.status || 'received',
      raw: fields.raw || null,
      processed_at: now,
      created_at: now,
    }).select('*').single();
    if (error) throw serviceUnavailable('payments error: ' + error.message);
    return data;
  },

  async insertEarning(fields) {
    const { data, error } = await sb().from('earnings').insert({
      seller_id: fields.sellerId,
      order_id: fields.orderId || null,
      type: fields.type,
      amount: fields.amount,
      note: fields.note || null,
      created_by: fields.createdBy || null,
      created_at: new Date().toISOString(),
    }).select('*').single();
    if (error) throw serviceUnavailable('earnings error: ' + error.message);
    return data;
  },
  async earningsForSeller(sellerId) {
    const { data, error } = await sb()
      .from('earnings')
      .select('*')
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: true });
    if (error) throw serviceUnavailable('earnings error: ' + error.message);
    return data || [];
  },
  async createWithdrawal(fields) {
    const { data, error } = await sb().from('withdrawals').insert({
      seller_id: fields.sellerId,
      amount: fields.amount,
      status: 'requested',
      requested_at: new Date().toISOString(),
    }).select('*').single();
    if (error) throw serviceUnavailable('withdrawals error: ' + error.message);
    return data;
  },

  async insertAuditLog(fields) {
    const { error } = await sb().from('audit_log').insert({
      actor_id: fields.actorId || null,
      action: fields.action,
      target_type: fields.targetType || null,
      target_id: fields.targetId != null ? String(fields.targetId) : null,
      payload: fields.payload || {},
      ip: fields.ip || null,
      created_at: new Date().toISOString(),
    });
    if (error) throw serviceUnavailable('audit_log error: ' + error.message);
  },
  async auditLog({ limit = 50 } = {}) {
    const { data, error } = await sb()
      .from('audit_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw serviceUnavailable('audit_log error: ' + error.message);
    return data || [];
  },

  async insertFeedback(fields) {
    const { data, error } = await sb().from('verification_feedback').insert({
      order_id: fields.orderId,
      buyer_id: fields.buyerId,
      result: fields.result,
      note: fields.note || null,
      created_at: new Date().toISOString(),
    }).select('*').single();
    if (error) throw serviceUnavailable('verification_feedback error: ' + error.message);
    return data;
  },
  async failuresForCodeHashSince(codeHash, sinceMs) {
    // Join feedback -> orders -> coupons on code_hash; small table, so
    // fetch failure rows and resolve in JS.
    const { data, error } = await sb()
      .from('verification_feedback')
      .select('*')
      .eq('result', 'failure')
      .gte('created_at', new Date(sinceMs).toISOString());
    if (error) throw serviceUnavailable('verification_feedback error: ' + error.message);
    const rows = data || [];
    const out = [];
    for (const f of rows) {
      const order = await this.orderById(f.order_id);
      if (!order) continue;
      const coupon = await this.couponById(order.coupon_id);
      if (coupon && coupon.codeHash === codeHash) out.push(f);
    }
    return out;
  },

  // --- saved coupons (buyer bookmarks, enriched with coupon + merchant) ---
  async listSavedForBuyer(buyerId) {
    const { data, error } = await sb()
      .from('saved_coupons')
      .select('*, coupon:coupons(*), merchant:merchants(*)')
      .eq('buyer_id', buyerId)
      .order('saved_at', { ascending: false });
    if (error) throw serviceUnavailable('saved_coupons error: ' + error.message);
    return (data || []).map((r) => ({
      ...mapSavedCoupon(r),
      coupon: r.coupon ? publicCoupon(mapCoupon(r.coupon)) : null,
      merchant: r.merchant ? mapMerchant(r.merchant) : null,
    }));
  },
  async saveCouponForBuyer(buyerId, couponId) {
    const { data: existing } = await sb()
      .from('saved_coupons')
      .select('id')
      .eq('buyer_id', buyerId)
      .eq('coupon_id', Number(couponId))
      .maybeSingle();
    const created = !existing;
    const { data, error } = await sb()
      .from('saved_coupons')
      .upsert({ buyer_id: buyerId, coupon_id: Number(couponId) }, { onConflict: 'buyer_id,coupon_id', ignore: true })
      .select('*, coupon:coupons(*), merchant:merchants(*)')
      .maybeSingle();
    if (error) throw serviceUnavailable('saved_coupons error: ' + error.message);
    if (!data) return null;
    return {
      row: {
        ...mapSavedCoupon(data),
        coupon: data.coupon ? publicCoupon(mapCoupon(data.coupon)) : null,
        merchant: data.merchant ? mapMerchant(data.merchant) : null,
      },
      created,
    };
  },
  async unsaveCouponForBuyer(buyerId, couponId) {
    const { error } = await sb()
      .from('saved_coupons')
      .delete()
      .eq('buyer_id', buyerId)
      .eq('coupon_id', Number(couponId));
    if (error) throw serviceUnavailable('saved_coupons error: ' + error.message);
    return true;
  },

  // --- activity feed (append-only) ---
  async logActivity(fields) {
    const { data, error } = await sb().from('activity_events').insert({
      buyer_id: fields.buyerId,
      kind: fields.kind,
      coupon_id: fields.couponId != null ? Number(fields.couponId) : null,
      merchant_id: fields.merchantId != null ? Number(fields.merchantId) : null,
      metadata: fields.metadata || {},
      created_at: new Date().toISOString(),
    })
      .select('*')
      .single();
    if (error) throw serviceUnavailable('activity_events error: ' + error.message);
    return mapActivityEvent(data);
  },
  async listActivityForBuyer(buyerId, { kind, limit = 50 } = {}) {
    let q = sb().from('activity_events').select('*, coupon:coupons(*), merchant:merchants(*)').eq('buyer_id', buyerId);
    if (kind) q = q.eq('kind', kind);
    q = q.order('created_at', { ascending: false }).limit(limit);
    const { data, error } = await q;
    if (error) throw serviceUnavailable('activity_events error: ' + error.message);
    return (data || []).map((r) => ({
      ...mapActivityEvent(r),
      coupon: r.coupon ? publicCoupon(mapCoupon(r.coupon)) : null,
      merchant: r.merchant ? mapMerchant(r.merchant) : null,
    }));
  },

  // --- buyer dashboard summary ---
  async dashboardSummary(buyerId) {
    const [ordersRes, savedRes, actRes] = await Promise.all([
      sb().from('orders').select('id, status, amount').eq('buyer_id', buyerId),
      sb().from('saved_coupons').select('id').eq('buyer_id', buyerId),
      sb().from('activity_events').select('kind').eq('buyer_id', buyerId),
    ]);
    if (ordersRes.error) throw serviceUnavailable('orders error: ' + ordersRes.error.message);
    if (savedRes.error) throw serviceUnavailable('saved_coupons error: ' + savedRes.error.message);
    if (actRes.error) throw serviceUnavailable('activity_events error: ' + actRes.error.message);
    const orders = ordersRes.data || [];
    const paid = orders.filter((o) => o.status === 'paid');
    const byKind = {};
    for (const k of ['viewed', 'copied', 'redeemed', 'saved', 'purchased']) byKind[k] = 0;
    for (const r of actRes.data || []) if (byKind[r.kind] != null) byKind[r.kind] += 1;
    return {
      orders: orders.length,
      paidOrders: paid.length,
      spendPaise: paid.reduce((sum, o) => sum + o.amount, 0),
      savedCoupons: (savedRes.data || []).length,
      activityByKind: byKind,
    };
  },

  // --- user profile (service-role writes; RLS bypass is backend-only) ---
  async getUserProfile(userId) {
    const { data, error } = await sb().from('users').select('*').eq('id', userId).maybeSingle();
    if (error) throw serviceUnavailable('users error: ' + error.message);
    if (!data) return null;
    return {
      fullName: data.full_name,
      phone: data.phone || null,
      avatarUrl: data.avatar_url || null,
      role: data.role,
      status: data.status,
      emailConfirmed: !!data.email_confirmed_at,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  },
  async updateUserProfile(userId, patch) {
    const fields = {};
    if (patch.fullName != null) fields.full_name = patch.fullName;
    if (patch.phone != null) fields.phone = patch.phone;
    if (patch.avatarUrl != null) fields.avatar_url = patch.avatarUrl;
    fields.updated_at = new Date().toISOString();
    const { data, error } = await sb()
      .from('users')
      .update(fields)
      .eq('id', userId)
      .select('*')
      .maybeSingle();
    if (error) throw serviceUnavailable('users error: ' + error.message);
    if (!data) return null;
    return this.getUserProfile(userId);
  },
};

function getDb() {
  return env.AUTH_ADAPTER === 'supabase' ? supabaseImpl : memory;
}

module.exports = { getDb };
