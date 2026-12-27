# Coupiefy — Development Roadmap

> **Version:** 1.0 (Draft for review)
> **Date:** 2026-12-25
> **Depends on:** `PRD.md` · `ARCHITECTURE.md`
> **Execution model:** work is developed **feature by feature**, in phase order. Each phase is a self-contained slice: Database → Backend → Frontend → Security hardening → acceptance gate.
> **Reference:** existing UI mockups in `Coupiefy Ui/stitch_coupiefy_homepage_recreation/`; component specs in `DESIGN.md` (when written); all .md docs live in `docs/` folder.

---

## 0. How To Use This Roadmap

- **One phase at a time.** Do not start phase N+1 until phase N's acceptance gate passes.
- Each phase lists work in layer order (Database → Backend → Frontend → Security) because that is the build dependency, but the *deliverable* is the user-facing feature, not the layer.
- Every task ends with a ✅ **gate** — a concrete, testable condition. Write the check into `MEMORY.md` when it passes.
- Phase 0 is scaffolding only — no product features.
- "Sandbox" = Razorpay test mode; switch to live keys only at the Release gate (§12).

---

## 1. Phase 0 — Project Scaffolding (no features)

**Goal:** all three projects exist, run locally together, and deploy to staging.

| Layer | Tasks |
|---|---|
| Repo | Initialize git; root layout per ARCHITECTURE §10 (`frontend/`, `backend/`, `supabase/`, docs at root) |
| Frontend | Vite + React 18 + JS (no TS); Tailwind with design-system tokens from `coupiefy_design_system.md` (colors, type scale, spacing, radii); React Router v6; API client wrapper (fetch/axios, paise-amount helper, IST date helper) |
| Backend | Node 20 + Express; config/env modules; middleware skeleton (error handler, request logger, auth placeholder); module layout per ARCHITECTURE §3.1 |
| Database | Supabase project created; `supabase/migrations/` with baseline tables (`users` extensions, `categories`, `merchants`, `coupons`, `orders`, `payments`, `earnings`, `withdrawals`, `audit_log`, `verification_feedback`); RLS ON everywhere; service-role key wired into backend only |
| CI | GitHub Actions: install + lint + unit test on PR |
| Deploy | Frontend → static host (staging URL); backend → Render/Railway (staging); Razorpay test keys; mailer (OTP) configured to a staging inbox/relay |

**Gate ✅:** staging URLs up; `GET /api/health` returns 200; a migration can be applied/reverted cleanly; a React page renders with the design tokens.

---

## 2. Phase 1 — Authentication & User Roles

**Feature:** a person can sign up, verify email, log in, reset password, and act as user or admin.

| Layer | Tasks |
|---|---|
| Database | `users` (email, role, risk_score, status); Supabase Auth for sessions + email identities; OTP storage (short-TTL table or auth magic-link flow) |
| Backend | `POST /api/auth/signup` (create user, send OTP); `verify-otp`; `login` (returns Supabase session token); `forgot-password` + `reset-password`; `logout`; JWT verification middleware; admin-seeding script |
| Frontend | `sign_up`, `login`, `email_otp_verification`, `forgot_password` screens → React routes (mockups exist in Phase 2 UI); auth state (session, refresh, role) via Zustand; protected-route wrapper; role-based nav (seller links vs admin links) |
| Security | Rate-limit auth endpoints (per-IP + per-account); OTP: 6 digits, single-use, 10-min TTL, max 3 attempts; password hashing via Supabase Auth (argon2/bcrypt); no PII in logs |

**Gate ✅:** full signup → OTP → login → dashboard flow works on staging; a second login attempt reuses the session; admin can log in and sees admin nav; 5th OTP resend within a minute is rate-limited.

---

## 3. Phase 2 — Merchants & Categories (data-driven catalogue)

**Feature:** the platform supports the PRD §4.3 merchant list and **any future merchant added by an admin without code changes.**

| Layer | Tasks |
|---|---|
| Database | Seed `categories` (Payments, Food, Transportation, Shopping, Travel, Movies, Entertainment, Other) and `merchants` (GPay, Paytm, Zomato, Swiggy, Ola, Uber, Amazon, Flipkart + 2 "Other" examples); `merchants.verification_methods` column; storage bucket `merchant-logos` (public) |
| Backend | CRUD admin routes (`/api/admin/merchants`, `/api/admin/categories`); public catalogue routes (`/api/merchants`, `/api/categories`); logo upload to Supabase Storage |
| Frontend | `brand_category_management` screen → admin UI (add/edit/deactivate merchant & category, upload logo); merchant picker on the seller upload form (pre-wired even before Phase 3 ships it) |
| Security | Admin-only writes; RLS: public read, no public write; storage bucket policies |

**Gate ✅:** admin adds "BookMyShow" (Travel) with logo on staging; it appears in the public catalogue API and in the seller merchant picker — **with zero code deploys.**

---

## 4. Phase 3 — Seller Coupon Upload

**Feature:** a seller lists a coupon with all required terms; it lands in `pending` and runs through the rule engine.

| Layer | Tasks |
|---|---|
| Database | Complete `coupons` table (all PRD §4.2 fields + `code_ciphertext`, `code_iv`, `code_hash`); evidence-image storage bucket `coupon-evidence` (private); unique active-duplicate constraint on (merchant, code_hash, seller) |
| Backend | `POST /api/seller/coupons`: validation (sell_price > 0 **and** < face-value discount; expiry in future; required fields), code encrypted at rest (AES-256-GCM, key from env), code_hash for dup detection, evidence image → Storage; `PATCH` while `pending`/`rejected` only; `GET /api/seller/coupons` (list + statuses, **no code field**) |
| Frontend | `submit_a_coupon` screen → full upload form with per-field validation, evidence-image preview, submit confirmation state ("Submitted for Review" per the mockup); `my_coupons` screen (**new**) with status chips per coupon |
| Security | Ownership checks (seller_id = session user); evidence bucket: uploader writes, admin/seller reads, public never; code plaintext never logged |

**Gate ✅:** seller uploads a valid + an invalid coupon on staging; valid → `pending` in "My Coupons"; invalid → field-level errors; duplicate code while active → rejected with clear reason; code stored only encrypted (verified in DB).

---

## 5. Phase 4 — Verification Engine v1 (rules + admin fallback; adapters scaffolded)

**Feature:** coupons move `pending → verified / under_review / rejected` honestly; admin moderates the queue; adapter registry exists (all disabled).

| Layer | Tasks |
|---|---|
| Database | `verification_status jsonb` on coupons; admin queue indexes; `audit_log` writes on every status transition |
| Backend | Rule engine (format-per-merchant-regex, expiry, price < face value, min-purchase consistency, dup check, completeness); **adapter registry** per ARCHITECTURE §5.2 with `swiggy.js` stub (disabled); pipeline orchestration (rules → adapter-if-enabled → decision); admin routes: `GET /api/admin/queue`, `verify`, `reject` (with reason), `GET /api/admin/coupons/:id/audit` (decrypted code, admin-only); adapter toggles in `PUT /api/admin/settings` |
| Frontend | `coupon_moderation` screen → admin queue UI: evidence image viewer, term summary, verify/reject with reason, "what was actually checked" badge (rules / admin-reviewed / API — per PRD honest-status rule) |
| Security | Pipeline + admin override are the **only** paths to `verified`/`listed`; every transition audit-logged (actor, action, target, timestamp); adapter timeouts → SKIPPED, never auto-verify |

**Gate ✅:** a coupon with no adapter enabled lands in `under_review`; admin verifies it from the queue with a note; it becomes `listed`; DB shows `verification_status.method='admin'` + audit row; an admin rejection carries a reason the seller sees.

---

## 6. Phase 5 — Homepage, Search, Detail (code hidden, live countdown)

**Feature:** buyers discover and inspect coupons; the code is nowhere; expiry counts down live.

| Layer | Tasks |
|---|---|
| Database | Composite index `(status, expiry_at)` + `(merchant_id, status, sell_price)`; listing queries |
| Backend | `GET /api/coupons` (filters: category, merchant, discount, price cap, expiry window, text `q`; **response schema excludes code fields** — enforced at the query layer, not just the serializer); `GET /api/coupons/:id`; `expires_in_seconds` on all responses; expired coupons excluded from every listing path |
| Frontend | `coupiefy_homepage_desktop_1440px`, `2_explore_coupons`, `category_listing_*`, `search_results_*`, `2a_brand_store_listing` → React routes with shared DealCard component; `coupon_deal_details` → detail page (terms, "How to redeem", **masked code placeholder** "Available after purchase", countdown ticking from `expires_in_seconds`); saved-coupons flow (`saved_coupons` mockup) optional stretch |
| Security | Code-field leak test: grep API responses + route handlers for code fields; detail page HTML contains no code attribute; expired-coupon detail → "expired" state, not 404 |

**Gate ✅:** on staging with ~20 seeded listings, search + all filters return correct results; detail page shows countdown; network tab + source of every public endpoint contain no code data; an expired coupon disappears from listing/search within one sweep interval.

---

## 7. Phase 6 — Purchase Workflow (checkout + Razorpay order)

**Feature:** a buyer starts a purchase; order + Razorpay order are created; payment can complete in test mode.

| Layer | Tasks |
|---|---|
| Database | `orders` (with `version` optimistic lock, `razorpay_order_id`); one-paid-order-per-(coupon,buyer) constraint |
| Backend | `POST /api/checkout/:couponId`: server re-checks status/expiry/duplicates → creates order (`pending_payment`, paise amounts) → creates Razorpay order (idempotency key = order id) → returns { order, razorpay order, key }; `payment_failed` handling; **new** `checkout/:couponId` screen wiring |
| Frontend | `checkout` screen (**new**, design-system compliant): order summary (coupon, price, "Coupiefy commission is included — no extra buyer fees" note), Razorpay Checkout script, success/failure/cancel states; failure → "Coupon still available, retry" |
| Security | Idempotency key per order; amount sent to gateway = amount on order (single source of truth); gateway key server-side only; CSRF: same-origin session + token verification on POSTs |

**Gate ✅:** buyer on staging completes a ₹400 test payment; DB shows order `pending_payment` with a real `razorpay_order_id`; a second checkout for the same coupon by the same buyer is blocked; a closed/cancelled checkout leaves the coupon `listed` and retryable.

---

## 8. Phase 7 — Webhook Settlement: Commission, Earnings, Code Reveal

**Feature:** payment success is verified **server-side**; money math is recorded; the code is revealed to exactly one person.

| Layer | Tasks |
|---|---|
| Database | `payments` (`webhook_event_id` unique); `earnings` append-only (sale_credit, commission_debit); `coupons.status → 'sold'` |
| Backend | `POST /api/payment/webhook` (signature verification; dedupe by event id; transaction: order version-locked transition + payment insert + coupon→sold + two earnings entries + audit row); refund events → order `refunded` + earnings reversal + coupon restored if unexpired; **re-check `expiry_at` at capture** → if expired, auto-cancel + refund; `GET /api/orders/:id/code` (strictly: session user = order.buyer AND status='paid'); `webhookRetry` job (stale `pending_payment` > 30 min → server-side fetch + same idempotent transition) |
| Frontend | Post-payment success screen ("Code available in My Orders"); **no** code shown on the success screen from the redirect — only via the authorized endpoint when the user views the order |
| Security | Webhook secret rotation procedure; plaintext code logging ban (test-enforced); duplicate-webhook test (replay ×3 → one state change); non-buyer access to `/code` → 403 + audit entry |

**Gate ✅:** replayed webhooks change state exactly once; refund on a paid order reverses earnings (new ledger rows, coupon back to `listed`); the code endpoint returns the code only to the buying account; a coupon that expires between checkout and webhook capture auto-cancels + refunds.

---

## 9. Phase 8 — My Orders + Redemption Feedback

**Feature:** buyer's purchase history with code access; feedback that feeds verification trust.

| Layer | Tasks |
|---|---|
| Database | `verification_feedback` table; orders indexes for buyer reads |
| Backend | `GET /api/orders` (buyer's, with statuses); `POST /api/orders/:id/feedback` (success/failure + note, once per order); failure logic: 2+ failures on same `code_hash` in 30 days → auto-demote coupon to `under_review` + fraud flag + seller `risk_score` bump |
| Frontend | `orders` screen (**new**): order cards, code display with copy (per design system `code-md` Red Hat Mono), "Did this work?" feedback control, refunded-state notes; profile activity (`my_activity_coupon_history` mockup) wired to real data |
| Security | Feedback authorized to the order's buyer; demotions audit-logged |

**Gate ✅:** buyer sees their paid order with working code + copy; submits "failure" twice on the same code_hash pattern; the coupon drops to `under_review` with a fraud flag; seller dashboard shows the demotion.

---

## 10. Phase 9 — Seller Earnings & Withdrawal Requests

**Feature:** seller sees exactly where their money is; can request withdrawal (request only — no fund movement in MVP).

| Layer | Tasks |
|---|---|
| Database | `withdrawals` table; earnings balance query (available = credits − debits − open withdrawals) |
| Backend | `GET /api/seller/earnings` (totals + ledger, commission per sale visible); `POST /api/seller/withdrawals` (OTP-verified, min-amount rule, one open request at a time); admin: approve/reject + `settled` recording (settlement is a **record**, fund movement deferred per PRD §2.3) |
| Frontend | `earnings` screen (**new**): available/pending/withdrawn summary, ledger table, withdraw request modal (OTP step reusing Phase 1 flow); admin withdrawal management panel |
| Security | Withdrawal requires a fresh OTP; balance can never go negative (DB constraint); all ledger writes are the only mutation path to money math |

**Gate ✅:** after two sales, seller sees ₹380 + net-of-commission on the second sale, ledger rows per event, one open withdrawal blocked by a second; admin approves → `settled` with processor recorded; DB constraint rejects any negative-balance attempt.

---

## 11. Phase 10 — Admin Operations & Audit (close-out)

**Feature:** an admin can run the platform end to end.

| Layer | Tasks |
|---|---|
| Backend | `GET /api/admin/dashboard` (pending verifications, sales, revenue, disputes, expiring-soon); disputes route (failed-redemption reports + refund action); `GET /api/admin/audit` (paginated); commission-rate setting (applies to **new** orders only — recorded in order, not back-filled) |
| Frontend | `admin_dashboard`, `user_management`, `merchant_analytics`-style panels → real data; `disputes` screen (**new**); audit log viewer |
| Security | Every admin mutation audit-logged; admin sessions separately flagged in logs |

**Gate ✅:** admin walkthrough on staging: approve a pending coupon → view a dispute → refund it → change commission rate from 5% to 3% → a new order at 3% lands correctly while old orders keep 5% → audit log shows every action with actor + timestamp.

---

## 12. Release Gate (MVP Definition of Done)

Run the PRD §9 acceptance checklist on a clean staging environment, then:

1. **Security pass** (against `SECURITY.md` when written): rate limits live, RLS verified ON, code-field leak sweep, webhook secret rotated, encryption keys out of git
2. Switch Razorpay to **live keys** (production webhook URL + secret); run one live-rupee test purchase + one refund
3. Deploy production; verify expiry sweep + webhookRetry jobs fire in production
4. Seed admin account; document payout-settlement process (manual) in runbook
5. Create `MEMORY.md` with current status, known gaps, next steps

**MVP ships when:** the full journey from PRD §4 works on production — upload → verify → list → buy → pay → code → My Orders → seller earnings — with admin able to moderate, refund, and audit.

---

## 13. Cross-Phase Rules (apply to every phase)

- **Money:** integer paise everywhere; commission read from the order's recorded rate.
- **Codes:** plaintext exists in exactly two places — the `GET /orders/:id/code` handler and the admin audit view. Nothing else.
- **State transitions:** only through the named services (`order.service`, `verification/pipeline`, admin override) — never ad-hoc UPDATEs.
- **Ledger:** append-only; corrections are new rows with a reason.
- **Every phase:** adds its tasks to `MEMORY.md` as done/next so any future session can resume cold.
- **UI:** new screens follow the design system tokens and existing mockup patterns; no redesign of existing screens (per product doc §8).

---

*End of DEVELOPMENT_ROADMAP.md v1.0 draft. Next: `DESIGN.md`.*
