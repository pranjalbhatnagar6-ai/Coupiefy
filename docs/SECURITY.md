# Coupiefy — Security Document

> **Version:** 1.0
> **Date:** 2026-12-25
> **Status:** Draft — aligned with `PRD.md`, `ARCHITECTURE.md`, `TEST_PLAN.md`
> **Depends on:** `PRD.md` · `ARCHITECTURE.md` · `TEST_PLAN.md`
> **Execution model:** One source of truth for all security boundaries, data protection, and fraud prevention rules. Review before every release gate.

---

## 1. Code Protection — Coupon Code Never Exposed Pre-Purchase

| Boundary | Rule | Enforcement |
|---|---|---|
| **S1 — Code-field leak sweep** | `grep -R "code"\` over all API response mappers + route handlers returns **zero** matches outside `/orders/:id/code` (buyer detail) and the admin audit endpoint | Automated CI grep job; any match blocks merge; developer must document exception |
| **S2 — DB column reality** | The `coupons` table has **no** `code` column. The code exists only as `code_encrypted` (AES-256-GCM), `code_iv`, `code_hash`. Raw code is **never** written to DB logs or dumps. | Migration script creates only encrypted columns; `SELECT code_encrypted FROM coupons` returns binary ciphertext |
| **S3 — Pre-purchase surfaces** | Code field is **absent** from every public API response, homepage listing, search results, detail page (before payment) | Unit + integration tests (T5.1) verify `grep -R "code"` returns 0 matches on active surfaces |
| **S4 — Post-purchase reveal** | Code is revealed **only** via `GET /api/orders/:id/code` with strict guards: `session.user.id === order.buyer.id AND status='paid'` | Endpoint returns 403 for any other user; audit row written on every code access; code appears in Red Hat Mono `code-md` component; clipboard-copy enabled |
| **S5 — Admin audit access** | Only admin service-role key can decrypt/read the code; normal user 403 | Pen test: simulate non-admin request → 403; admin dashboard shows audit log with timestamps but code redacted unless actor is verified admin |

**Encryption details** (from `ARCHITECTURE.md`):
- AES-256-GCM with environment-provided key
- `code_encrypted` = ciphertext, `code_iv` = initialization vector, `code_hash` = SHA-256 of raw code for dup detection
- Raw code exists only in: (a) seller upload form (transient, not persisted), (b) `/orders/:id/code` endpoint (authenticated buyer only), (c) admin audit endpoint (service-role key)

---

## 2. Authorization & Authentication

| Boundary | Rule | Enforcement |
|---|---|---|
| **A1 — Auth method** | **Email + password primary**; OTP for sign-up verification, login verification, password reset, sensitive actions | Supabase Auth handles signup/verify; Express API issues short-lived JWTs for session; OTP resend rate-limited (1/min); 5 attempts / 10 min lockout |
| **A2 — Role checks** | `user.role ∈ {user, admin}`; admin flag set by super-admin or self-serve onboarding flow | RBAC enforced at Express middleware level; `if (req.user.role !== 'admin') return 403` on all admin-only routes |
| **A3 — OTP purpose** | OTP only for: sign-up verification, login verification, password reset, sensitive profile changes | OTP never used as primary auth factor; valid for 5 min; single-use per action |
| **A4 — Rate limiting** | Auth endpoints: 5 OTP attempts / 10 min per IP; after limit → "Too many attempts, try again later" | Express rate-limit middleware (e.g. `express-rate-limit`); IP tracking in Redis or DB |

---

## 3. Payment Verification & Fraud Prevention

| Boundary | Rule | Enforcement |
|---|---|---|
| **P1 — Webhook signature** | Razorpay webhook payload must have valid `x-razorpay-signature`; tampered payload → rejected (401) | Middleware verifies signature using webhook secret; wrong secret → 401; event processed only once |
| **P2 — Webhook event_id dedup** | `webhook_event_id` is unique in `order_events` table; duplicate event → no-op (state unchanged) | DB constraint + idempotent handler; `orders.version` optimistic lock prevents double transition |
| **P3 — Payment failure** | `payment.failed` → order → `payment_failed`, coupon stays `listed`; no commission entry; buyer can retry | Webhook handler sets status; earnings ledger has zero new rows for failed events |
| **P4 — Expired-mid-checkout** | If coupon expires between checkout initiation and webhook capture → order → `cancelled`, coupon → `listed` (if still valid) or `expired`; refund initiated via Razorpay | Background job checks expiry at webhook time; refund flow follows T7.3 |
| **P5 — Commission correctness** | Commission = 5% of `sell_price` (or configured rate); recorded as `commission_debit` in earnings ledger; `sale_credit` to seller | Transactional DB write: one `sale_credit` row + one `commission_debit` row + one audit row, all in same commit |
| **P6 — Refund reversal** | Admin issues refund → two new earnings rows: `refund_reversal` (credit + debit reversal); coupon → `listed` if unexpired; audit entries | Correction is **append-only** — no UPDATE/DELETE on existing ledger rows; new rows record the adjustment |

---

## 4. API Security

| Boundary | Rule | Enforcement |
|---|---|---|
| **API1 — RLS policies ON** | Frontend (simulated service-role key) **cannot** perform any write; only Express API (service-role key) can write to Supabase tables | Pen test: unauthenticated PostgREST write → 403 or permission denied; all API writes go through Express layer |
| **API2 — Rate-limit public routes** | `/api/coupons` listing, search, detail endpoints: 60 req/min per IP; auth routes: 5 OTP / 10 min | Middleware; burst allowed but hard cap enforced |
| **API3 — Input validation** | All payloads validated against JSON schemas before DB write; sanitized; no SQL injection possible | Express-validator or Zod schemas; every route has a schema |
| **API4 — No secret exposure** | Razorpay keys, Supabase anon key never sent to frontend; only Razorpay `key_id` (public) goes to client; Supabase real-time uses service-role behind proxy | Environment variables; build-time injection only |
| **API5 — CORS** | `Origin` restricted to `https://coupiefy.app` (production) and `http://localhost:5173` (staging); no `*` | Express `cors` config; subdomain-level allowlist |

---

## 5. Data Protection & Privacy

| Boundary | Rule | Enforcement |
|---|---|---|
| **D1 — Supabase storage buckets** | `merchant-logos` bucket: private; only admin/service-role can list/read; seller uploads via signed URL; buyer never accesses other seller's logos | Bucket RLS policy: `role = 'service_role'` OR (auth.role = 'authenticated' AND owner = auth.uid()) |
| **D2 — No PII in URLs** | Coupon codes never appear in URL paths or query params; codes are encrypted at rest | Route param sanitization; code hash used for internal lookups only |
| **D3 — Append-only earnings ledger** | `earnings` table: INSERT-only; no UPDATE or DELETE; corrections as new rows with `refund_reversal`/`adjustment` types | DB constraint or app-layer guard; every mutation has an audit entry |
| **D4 — Audit log completeness** | Every state change (verification, payment, refund, withdrawal) writes an audit row: `actor`, `action`, `target_type`, `target_id`, `old_state`, `new_state`, `timestamp` | DB trigger or Express middleware; paginated admin view (T10.4) |

---

## 6. Fraud Prevention Heuristics

| Heuristic | Trigger | Action |
|---|---|---|
| **F1 — Duplicate code detection** | `code_hash` matches existing active coupon → rejected at upload | UI: "This coupon code is already listed"; `code_hash` column enforces uniqueness |
| **F2 — Buyer failure feedback loop** | 2+ buyers report "coupon didn't work" on same `code_hash` within 30 days → coupon → `under_review` + fraud_score bump | Seller dashboard shows demotion risk; admin may manually review |
| **F3 — Price anomaly** | `sell_price >= face_value_discount` → rejected at upload | Form validation block; clear error message |
| **F4 — Expiry abuse** | Coupon listed with `expiry_at` in past → immediate `expired` status; no listing | Background sweep + upload-time check |
| **F5 — Min-purchase validation** | `min_purchase` > buyer's cart total → order blocked at checkout | Frontend + backend validation; cart total computed before Razorpay order |

---

## 7. Incident Response

| Scenario | Owner | Escalation |
|---|---|---|
| **Code leak detected** | Security lead + engineering | Immediate: rotate encryption key, audit all code accesses, notify affected buyers |
| **Webhook replay attack** | Backend lead | Investigate `webhook_event_id` dedup failure; add monotonic counter if needed |
| **Unauthorized admin access** | CTO + security | Revoke session, audit all actions by actor, reset admin credentials |
| **Rate-limit bypass** | Engineering | Patch rate-limit middleware; add IP-based progressive delays |

---

## 8. Security Test Cases (from TEST_PLAN.md)

| Test ID | Scenario | Expected |
|---|---|---|
| S1 | Code-field leak sweep: grep all API response mappers + route handlers for `"code"` or `"coupon_code"` — zero matches outside authorized endpoints | Pass = no leak; Fail = add `@Ignore` + document why (then fix) |
| S2 | RLS policies ON: frontend (service-role key simulated) cannot perform any write; only the Express API (service-role key) can write | Pass = 403 for unauthenticated write; Fail = bypass possible |
| S3 | Webhook signature verification: tamper with payload → rejected; wrong secret → rejected | Pass = 401; Fail = webhook processes malicious event |
| S4 | Rate-limit auth endpoints: 5 OTP attempts / 10 min per IP; after limit → "Too many attempts, try again later" | Pass = rate-limit enforced; Fail = bypass possible |
| S5 | Encryption at rest: coupon `code_encrypted` column contains AES-256-GCM ciphertext; raw code never in DB logs or dumps | Pen test: `SELECT code_encrypted FROM coupons` returns binary; no `code` column exists |
| S6 | Admin audit view: only admin service-role key can decrypt/read code; normal user 403 | Pass = 403 for non-admin; Fail = code exposed |

---

*End of SECURITY.md v1.0 draft.*
