# Coupiefy — Architecture

> **Version:** 1.0 (Draft for review)
> **Date:** 2026-12-25
> **Depends on:** `PRD.md`
> **Related:** `DESIGN.md` · `SECURITY.md` · `TEST_PLAN.md`

---

## 0. Summary of Locked Decisions

| Area | Decision |
|---|---|
| Frontend | React + JavaScript + Tailwind CSS |
| Backend | Node.js + Express |
| Database / auth / storage / cron | Supabase (managed Postgres) |
| Payments | Razorpay (orders + webhooks) |
| Auth model | Email + password (Supabase Auth) + OTP for verify/reset/sensitive actions |
| Verification | **Adapter pattern**: rule-based + admin fallback as the MVP default; merchant-API adapters are plug-in modules enabled per-merchant when access is granted |
| Currency / locale / TZ | INR / en-IN / IST (fixed for MVP) |
| No local PostgreSQL | Supabase only |

**Investigation result (PRD §8.1):** As of 2026-12, none of GPay, Paytm, Swiggy, Zomato, Amazon, Flipkart, Ola, or Uber exposes a public, self-serve API for validating arbitrary user-held coupon codes. Swiggy (Builders Club) and Zomato (partner POS program) have gated partner access; Amazon/Flipkart/GPay/Paytm codes are app-internal. **The architecture therefore treats "API check" as an optional plug-in capability, not a baseline.** The MVP verification pipeline is: rules → (adapter if available) → admin fallback → buyer redemption feedback.

---

## 1. High-Level System View

```
┌────────────────────────────────────────────────────────────────────────┐
│  Frontend (React SPA, Vite + Tailwind)                                │
│  • Public: home, search, category, coupon detail                      │
│  • Authed buyer: my orders, saved coupons, profile, checkout          │
│  • Authed seller: dashboard, my coupons, earnings, withdraw request   │
│  • Admin: moderation, users, merchants, disputes, settings, audit     │
└────────────────────────────────────────────────────────────────────────┘
            │  REST/JSON (JWT from Supabase Auth; session refresh)
            ▼
┌────────────────────────────────────────────────────────────────────────┐
│  Backend (Node + Express) — single API service                         │
│  • Auth middleware (verify Supabase JWT)                               │
│  • Marketplace routes (coupons, search, detail, orders, my-orders)    │
│  • Seller routes (upload, my-coupons, earnings, withdrawal)           │
│  • Admin routes (moderation, users, merchants, categories, disputes)  │
│  • Payment routes (Razorpay order create, webhook, refund)            │
│  • Verification pipeline (rule engine + adapter registry + scoring)   │
│  • Earnings ledger service (append-only)                              │
│  • Audit log service (append-only)                                     │
└────────────────────────────────────────────────────────────────────────┘
            │                                            │
            ▼                                            ▼
┌────────────────────────────────────────┐  ┌──────────────────────────┐
│  Supabase (managed Postgres)           │  │  Supabase Storage       │
│  • Auth (users, sessions, OTP)         │  │  • merchant-logos       │
│  • Public tables + RLS policies        │  │  • coupon-evidence      │
│  • Background cron (expiry, retry)     │  │    (private bucket,     │
│  • Realtime (optional, low priority)   │  │    admin-only reads)   │
└────────────────────────────────────────┘  └──────────────────────────┘
            │
            ▼ (outbound, async)
┌────────────────────────────────────────┐
│  External services                     │
│  • Razorpay (orders, webhooks, refund) │
│  • Email provider (OTP, notifications) │
│  • Merchant adapters (optional, per    │
│    merchant, when access granted)      │
└────────────────────────────────────────┘
```

**Design principle:** one Express service owns all business logic, state transitions, and integrations. Supabase provides Postgres, auth tokens, storage, and cron. The frontend is a pure SPA that never writes directly to the database — all mutations go through the API (keeps audit, ledger, and webhook integrity centralized; also keeps RLS simple).

---

## 2. Frontend Architecture

### 2.1 Stack
- React 18+, Vite, JavaScript (no TS, per user preference)
- Tailwind CSS with the Coupiefy design system tokens (from `coupiefy_design_system.md`) extracted to `tailwind.config.js`
- React Router v6
- Axios or `fetch` wrapper for API
- Zustand (lightweight state) for cart/session; React Query for server state

### 2.2 Routes (mapped from existing UI phases; new screens flagged)

| Route | UI mockup source | Status |
|---|---|---|
| `/` | `coupiefy_homepage_desktop_1440px` | existing |
| `/explore` | `PHASE 1/2_explore_coupons` | existing |
| `/category/:id` | `category_listing_electronics` | existing |
| `/merchant/:id` | `2a_brand_store_listing` | existing |
| `/search?q=` | `search_results_nike` | existing |
| `/coupon/:id` | `coupon_deal_details` | existing |
| `/signup` | `sign_up` | existing |
| `/login` | `login` | existing |
| `/verify-otp` | `email_otp_verification` | existing |
| `/forgot-password` | `forgot_password` | existing |
| `/dashboard` | `user_dashboard` | existing |
| `/my-coupons` | — | **new** (seller) |
| `/earnings` | — | **new** (seller ledger + withdraw) |
| `/saved` | `saved_coupons` | existing |
| `/activity` | `my_activity_coupon_history` | existing |
| `/profile` | `my_profile` | existing |
| `/submit-coupon` | `submit_a_coupon` | existing (used for seller upload) |
| `/orders` | — | **new** (buyer My Orders + code reveal) |
| `/checkout/:couponId` | — | **new** (buyer purchase + Razorpay) |
| `/admin` | `admin_dashboard` | existing |
| `/admin/moderation` | `coupon_moderation` | existing |
| `/admin/users` | `user_management` | existing |
| `/admin/merchants` | `brand_category_management` | existing |
| `/admin/disputes` | — | **new** |
| `/about`, `/contact`, `/faq`, `/privacy`, `/terms` | Phase 4 | existing (static content) |
| `/partner` | `partner_with_us` | existing (future: merchant portal entry) |

### 2.3 Component Library (extracted from mockups)
The design system references `components/` (buttons, cards, chips, searchbar). These must be extracted into a shared React component library in `Coupiefy/frontend/src/components/` before the first real page is built. Each component maps to a design-system spec (see `DESIGN.md` for the full mapping).

### 2.4 Code-Protection Frontend Behavior
- Coupon detail and listing pages **never render the coupon code** — it is not in the API response.
- The code is shown only on `/orders` for the purchasing user's paid orders, via a dedicated endpoint (`GET /api/orders/:id/code`) that the backend authorizes strictly.

---

## 3. Backend Architecture (Node + Express)

### 3.1 Service Layout (monolith, modular)

```
backend/
├── src/
│   ├── index.js                 # Express app bootstrap
│   ├── config/                  # env, constants (commission rate, etc.)
│   ├── middleware/              # auth, error, rate-limit, audit
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── coupon.routes.js     # public listing/search/detail
│   │   ├── seller.routes.js     # upload, my-coupons, earnings, withdraw
│   │   ├── buyer.routes.js      # orders, my-orders, checkout
│   │   ├── admin.routes.js
│   │   └── payment.routes.js    # razorpay order + webhook + refund
│   ├── services/
│   │   ├── coupon.service.js
│   │   ├── order.service.js
│   │   ├── payment.service.js
│   │   ├── earnings.service.js  # append-only ledger
│   │   ├── verification/
│   │   │   ├── pipeline.js      # orchestrates rules → adapters → admin queue
│   │   │   ├── rules.js         # merchant-agnostic rules
│   │   │   ├── adapters/        # one file per merchant, registered in registry
│   │   │   │   ├── registry.js
│   │   │   │   ├── swiggy.js   # placeholder until access granted
│   │   │   │   └── ...
│   │   │   └── scoring.js       # fraud heuristics
│   │   ├── refund.service.js
│   │   └── audit.service.js
│   ├── jobs/                    # scheduled jobs (see §7)
│   │   ├── expirySweep.js
│   │   ├── webhookRetry.js
│   │   └── otpExpiry.js
│   └── lib/                     # db client, razorpay client, mailer
├── package.json
└── ...
```

**Why monolith + modular services (not microservices):** MVP scale, one deploy target, transactional integrity on payment state changes, one audit-log source. Modular `services/` boundaries keep it refactorable later.

### 3.2 Key Invariants (enforced in services, not UI)

1. **Coupon code is never returned by any endpoint except** `GET /api/orders/:id/code` (buyer of that order) **and** the admin audit endpoint (`GET /api/admin/coupons/:id/audit`, admin-only).
2. **All order state transitions happen in one DB transaction** with an optimistic lock on the order row (version column) to prevent duplicate-webhook corruption.
3. **Earnings ledger is append-only**: no UPDATE/DELETE; corrections are new entries with `reason = 'refund_reversal'` / `adjustment'.
4. **Verification status changes only via the pipeline** (§5) or admin override (audit-logged). No other code path can mark a coupon `verified`.

---

## 4. Database — Supabase Schema (logical)

All tables under `public` schema with RLS enabled. The Express API connects with the `supabase` service-role key (bypasses RLS); the frontend **does not** connect directly.

### 4.1 Core Tables

```
users(id PK, email, email_verified_at, password_hash, role ['user','admin'],
      risk_score, status ['active','suspended','deleted'], created_at, updated_at)

merchants(id PK, name, slug, category_id FK, logo_url,
          verification_methods text[],   -- e.g. ['rules','admin','swiggy_api']
          active, created_at, updated_at)

categories(id PK, name, slug, description, active, sort_order, created_at)

coupons(id PK, seller_id FK, merchant_id FK,
        code_encrypted bytea, code_hash text,  -- hash for dup-detect, no plaintext at rest
        code_ciphertext text, code_iv text,    -- app-layer AES-256-GCM (see SECURITY)
        title, description,
        discount_type ['amount','percent'], discount_value numeric(10,2),
        original_value numeric(10,2), min_purchase numeric(10,2),
        restrictions text, applicable_to text,
        expiry_at timestamptz,
        sell_price numeric(10,2),
        evidence_image_url,
        status ['pending','verified','under_review','rejected','listed','sold','expired','refunded'],
        verification_status jsonb,   -- { method: 'rules'|'swiggy_api'|'admin', checked_at, result, notes }
        fraud_flags jsonb,
        created_at, updated_at,
        unique(merchant_id, code_hash, seller_id, status in ['listed','pending','verified']))

orders(id PK, buyer_id FK, coupon_id FK, seller_id FK,
       amount numeric(10,2), commission numeric(10,2),
       status ['pending_payment','paid','refunded','cancelled','payment_failed'],
       razorpay_order_id, razorpay_payment_id,
       redeemed_success bool, redeemed_at,
       version int,           -- optimistic lock
       created_at, updated_at,
       unique(coupon_id, buyer_id, status='paid')  -- one paid order per coupon per buyer

payments(id PK, order_id FK, razorpay_payment_id, amount, status,
         webhook_event_id,   -- idempotency key
         processed_at, created_at,
         unique(webhook_event_id))

earnings(id PK, seller_id FK, order_id FK,
         type ['sale_credit','commission_debit','refund_reversal','withdrawal_debit','adjustment'],
         amount numeric(10,2), note, created_by, created_at)
         -- append-only; no PK-based updates, no DELETE

audit_log(id PK, actor_id FK users, action, target_type, target_id,
          payload jsonb, ip, created_at)
         -- append-only

withdrawals(id PK, seller_id FK, amount, status ['requested','approved','settled','rejected'],
            settled_at, settle_method, processed_by FK, created_at, updated_at)

verification_feedback(id PK, order_id FK, buyer_id FK, result ['success','failure'],
                      note, created_at)

-- Supabase-managed (do not duplicate)
-- auth.users, auth.sessions, auth.identities, auth.mfa_factors, ...
```

### 4.2 RLS Strategy

- **All tables: `FORCE ROW LEVEL SECURITY` ON.**
- The Express API uses the service-role key (bypasses RLS).
- **No direct PostgREST exposure** for writes. (If read-only real-time is desired later, add RLS policies per table.)
- Merchant logos and coupon evidence images: Supabase Storage buckets with `public` (logos) and `private` (evidence; admin-only reads via service role).

### 4.3 Key Indexes
- `coupons(status, expiry_at)` — expiry sweep
- `coupons(merchant_id, status, sell_price)` — listing/search
- `orders(coupon_id, buyer_id, status)` — dup-purchase guard
- `payments(webhook_event_id)` — idempotency
- `earnings(seller_id, created_at)` — ledger read

---

## 5. Verification Pipeline (Adapter Pattern)

### 5.1 Pipeline Stages

```
coupon submitted
   │
   ▼
[Stage 1] Rule engine (merchant-agnostic)
   • code format sanity per merchant pattern (regex from merchant config)
   • expiry_at > now
   • sell_price < face_value(discount)
   • min_purchase / restrictions present where required
   • dup-code check against active listings (by code_hash)
   → result: PASS | FAIL(reasons[])
   │
   ▼
[Stage 2] Merchant adapter (if one is registered AND enabled for this merchant)
   • adapters/registry.js maps merchant.slug → adapter function
   • adapter returns { ok, reasons, checked_at }
   • Default: no adapter → SKIP (falls through, no false "verified")
   → result: VERIFIED_BY_API | FAILED | SKIPPED
   │
   ▼
[Stage 3] Decision
   • PASS rules AND VERIFIED_BY_API   → status = 'verified' (verification_status.method='rules+api')
   • PASS rules AND (SKIPPED or no adapter) → status = 'under_review' (goes to admin queue)
   • FAIL rules OR FAILED adapter     → status = 'rejected' (reasons recorded; seller notified)
   │
   ▼
[Stage 4] Admin moderation (queue for 'under_review')
   • admin inspects evidence image + terms
   • override → 'listed' (verification_status.method='admin', note logged) OR 'rejected'
   │
   ▼
[Stage 5] Ongoing: buyer redemption feedback
   • 'failure' reports flag the coupon + (merchant, code_hash) pattern
   • 2+ failures on same code_hash within 30 days → auto-demote to 'under_review' + fraud flag
   • feeds seller risk_score
```

### 5.2 Adapter Contract

```js
// backend/src/services/verification/adapters/contract.js
// An adapter is:
{
  merchantSlug: string,            // e.g. 'swiggy'
  enabled: boolean,                // toggle per merchant (admin-configurable)
  check(coupon): Promise<{
    ok: boolean,
    reasons: string[],
    checkedAt: Date,
    source: string,                // e.g. 'swiggy_offers_api'
  }>,
  timeoutMs: number,              // default 8000; on timeout → SKIPPED (not FAIL)
}
```

**Adding a merchant = adding one file + a row in `merchants.verification_methods`.** No core change.

### 5.3 MVP Default State

- All adapters start `enabled: false`.
- Admin UI exposes a per-merchant toggle to enable a specific adapter once access is granted.
- The UI label for a `listed` coupon reflects what was actually checked: "Verified — rules + Swiggy API" vs "Listed — admin reviewed" (per PRD §4.4 honest-status rule).

---

## 6. Payment Architecture (Razorpay)

### 6.1 Flow

```
buyer clicks "Buy" on /coupon/:id
   │
   ▼
POST /api/checkout/:couponId
   • server re-checks: coupon.status==='listed', expiry_at > now, no existing paid order for buyer+coupon
   • creates orders row (status='pending_payment', version=1)
   • creates Razorpay order via API (amount, notes.order_id, notes.coupon_id, idempotency-key=order.id)
   → returns { order, razorpay_order, key }
   │
   ▼
frontend loads Razorpay Checkout (script), completes payment
   │
   ▼
Razorpay webhook → POST /api/payment/webhook (signature verified with webhook secret)
   • dedupe by webhook_event_id (payments table unique)
   • verify: fetch Razorpay payment + order, confirm amount & status
   • BEGIN transaction:
       - update orders SET status='paid' WHERE id AND version=expected AND status='pending_payment'
       - if rowcount=0 → duplicate/expired → log, no-op
       - insert payments
       - update coupons SET status='sold'
       - insert earnings: sale_credit (+sell_price), commission_debit (-5% of sell_price)
       - insert audit_log
     COMMIT
   → order now owns code-reveal permission
   │
   ▼
frontend GET /api/orders/:id → { code, ... }  (only after status='paid')
```

### 6.2 Webhook Events Handled

| Event | Action |
|---|---|
| `payment.captured` | main success path above |
| `payment.failed` | order → `payment_failed`, coupon remains `listed` |
| `refund.created` / `refund.completed` | order → `refunded`, earnings reversed (append-only), coupon → `listed` if unexpired else `expired`; redemption-flag applied |

### 6.3 Idempotency & Safety

- `payments.webhook_event_id` unique — duplicate webhooks are no-ops.
- `orders.version` optimistic lock — only the first successful transition from `pending_payment` to `paid` succeeds; later ones are no-ops.
- **Never** trust the frontend redirect for payment success; only the webhook (and a server-side Razorpay `fetchOrder` fallback) confirms.
- **Coupon expiring mid-checkout:** at webhook confirmation, re-check `coupons.expiry_at > now`; if not, cancel the order + auto-initiate refund.

### 6.4 Refunds

- Admin-initiated only in MVP (no buyer self-serve refunds).
- Refund via Razorpay `refunds` API against the original payment; on success → order `refunded` + earnings reversal.
- Partial refunds are out of scope for MVP.

---

## 7. Background Jobs

Supabase cron or a lightweight Node scheduler (node-cron / node-schedule) hitting the API's internal endpoints.

| Job | Cadence | Action |
|---|---|---|
| `expirySweep` | every 5 min | `UPDATE coupons SET status='expired', updated_at=now() WHERE status IN ('listed','pending','verified','under_review') AND expiry_at <= now()`. Also cancels any `pending_payment` orders for those coupons (→ `cancelled`). |
| `webhookRetry` | every 15 min | For orders in `pending_payment` older than 30 min, query Razorpay `fetchOrder` / `fetchPayment`; if paid server-side, run the same transition as the webhook (idempotent). |
| `otpExpiry` | every 5 min | Delete expired unverified OTP rows from `auth` (or let Supabase handle TTL). |
| `auditPrune` | monthly | No-op for MVP (records are retained). Future: archive to cold storage, never delete. |

**Job implementation choice:** a small `jobs/` module in the same Express service, run via `node-cron`. Keeps deploy simple; move to a separate worker later if load demands.

---

## 8. API Structure (Express)

### 8.1 Auth
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/auth/signup` | — | creates user, sends OTP |
| POST | `/api/auth/verify-otp` | — | email + otp |
| POST | `/api/auth/login` | — | email + password → Supabase session/JWT |
| POST | `/api/auth/forgot-password` | — | sends reset OTP |
| POST | `/api/auth/reset-password` | OTP | sets new password |
| POST | `/api/auth/logout` | user | clears session |

### 8.2 Public Marketplace
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/coupons` | — | list/search; filters: category, merchant, discount, price, expiry, q. **No code field.** |
| GET | `/api/coupons/:id` | — | detail; **no code field.** |
| GET | `/api/merchants` | — | catalogue |
| GET | `/api/categories` | — | catalogue |

### 8.3 Seller
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/seller/coupons` | user | upload (fields per PRD §4.2); triggers verification pipeline |
| GET | `/api/seller/coupons` | user | own coupons + statuses |
| PATCH | `/api/seller/coupons/:id` | user, owner | edit only while `pending`/`rejected` (not `listed`/`sold`) |
| GET | `/api/seller/earnings` | user | ledger + available balance |
| POST | `/api/seller/withdrawals` | user, OTP-verified | request withdrawal (admin-processed) |

### 8.4 Buyer
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/checkout/:couponId` | user | create order + Razorpay order |
| GET | `/api/orders` | user, buyer | My Orders |
| GET | `/api/orders/:id` | user, buyer | order detail (no code unless `paid`) |
| GET | `/api/orders/:id/code` | user, buyer, `paid` | **code reveal — strictly authorized** |
| POST | `/api/orders/:id/feedback` | user, buyer | redemption success/failure |

### 8.5 Payment
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/payment/webhook` | Razorpay sig | `payment.captured`, `payment.failed`, `refund.*` |

### 8.6 Admin
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/admin/queue` | admin | `under_review` coupons |
| POST | `/api/admin/coupons/:id/verify` | admin | override to `listed` (with note) |
| POST | `/api/admin/coupons/:id/reject` | admin | with reason |
| GET | `/api/admin/coupons/:id/audit` | admin | **includes decrypted code** (audit view) |
| CRUD | `/api/admin/merchants`, `/api/admin/categories` | admin | data-driven additions |
| CRUD | `/api/admin/users` | admin | role, status, risk |
| POST | `/api/admin/orders/:id/refund` | admin | initiate refund |
| GET | `/api/admin/audit` | admin | audit log |
| PUT | `/api/admin/settings` | admin | commission rate, adapter toggles |

---

## 9. Frontend ↔ Backend Contract Notes

- All amounts are **integer paise** on the wire (avoid float).
- All timestamps are **ISO-8601 UTC**; frontend converts to IST for display.
- Coupon list responses include `expires_in_seconds` (computed server-side) so the countdown is consistent.
- Errors: RFC-7807 problem+json.

---

## 10. Module Boundaries & Ownership

| Concern | Owner |
|---|---|
| UI / design tokens / components | `Coupiefy/frontend` (React + Tailwind) |
| API, business logic, integrations | `Coupiefy/backend` (Node + Express) |
| Data model, RLS, storage, cron | Supabase project (managed) |
| Payment gateway | Razorpay (external) |
| Email / OTP delivery | A mail provider (e.g. Resend, Nodemailer with SMTP) |
| Merchant adapters | `backend/src/services/verification/adapters/` |

**Repo layout (to be created in DEVELOPMENT_ROADMAP.md):**

```
Coupiefy/
├── frontend/        # React SPA
├── backend/         # Express API + jobs
├── supabase/        # migrations, RLS policies, cron defs
├── docs/            # ALL project .md docs live here (PRD, ARCHITECTURE, DEVELOPMENT_ROADMAP, DESIGN, TEST_PLAN, SECURITY, MEMORY)
├── Coupiefy Ui/     # existing UI mockups (read-only reference)
└── ...
```

---

## 11. Deployment Topology (MVP)

- **Frontend:** static build → Vercel / Netlify / Supabase Hosting
- **Backend:** Node container → Render / Railway / a single VPS (any Node 20+ host)
- **Database / auth / storage / cron:** Supabase (managed)
- **Env split:** `.env.local` (dev), `.env.production` (deploy). Secrets: Supabase service-role key, Razorpay key + webhook secret, app-layer code-encryption key, mailer credentials.
- **CI/CD:** GitHub Actions — lint + test on PR; deploy on main.

---

## 12. Risks & Mitigations (architecture-level)

| Risk | Mitigation |
|---|---|
| Merchant API access never granted | Adapter pattern is optional; MVP works fully with rules + admin fallback |
| Webhook lost / delayed | `webhookRetry` job + server-side `fetchOrder` fallback; idempotent transitions |
| Coupon code leaked in logs / API | Code stored encrypted (AES-256-GCM), returned only by two strictly-authorized endpoints; audit log never writes the plaintext code |
| Duplicate webhooks corrupt state | `payments.webhook_event_id` unique + `orders.version` optimistic lock |
| Expired coupon purchased mid-checkout | Server re-check at webhook confirmation; auto-cancel + refund |
| RLS misconfiguration | API uses service-role key (bypasses RLS); no direct client writes; migration tests assert RLS is ON |
| Verification falsely marked "verified" | Only rules+adapter or admin override can set `verified`; UI labels what was actually checked (PRD §4.4) |

---

## 13. What This Document Does NOT Cover

- Component-level React structure → `DESIGN.md`
- Test strategy → `TEST_PLAN.md`
- Detailed security controls (encryption keys, rate limits, audit specifics) → `SECURITY.md`
- Task-by-task build plan → `TASK/DEVELOPMENT_ROADMAP.md`
- Current status / next steps → `MEMORY.md`

---

*End of ARCHITECTURE.md v1.0 draft. Next: `TASK/DEVELOPMENT_ROADMAP.md`.*
