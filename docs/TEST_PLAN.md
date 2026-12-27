# Coupiefy — Test Plan

> **Version:** 1.0 (Draft for review)
> **Date:** 2026-12-25
> **Depends on:** `PRD.md` · `ARCHITECTURE.md` · `DESIGN.md` · `DEVELOPMENT_ROADMAP.md`
> **Execution model:** test one feature per phase — aligns with `TASK/DEVELOPMENT_ROADMAP.md` phase order.

---

## 0. Test Strategy Overview

| Goal | Ensure every MVP feature works end-to-end, with automated guards against the most common failures, and that no coupon code ever leaks outside strictly authorized paths. |
|---|---|
| Test pyramid | 70% feature (unit/component), 20% integration (API + DB), 10% E2E (full marketplace flow) |
| Environment | Staging (separate DB, Razorpay sandbox keys); production smoke tests after Release gate |
| CI integration | GitHub Actions: lint on every PR; unit + integration test matrix on merge; E2E test run nightly |
| Code-proverage | All API response schemas have a `grep` assertion that no code field appears outside `/orders/:id/code` and the admin audit endpoint; unit tests mock the encryption layer |

---

## 1. Feature Test Cases (per roadmap phase)

### 1.1 Phase 1 — Authentication & User Roles

| Test ID | Scenario | Expected |
|---|---|---|
| T1.1 | New user signs up → receives OTP → verifies OTP → logs in | User session created; role `user` or `admin` as seeded; nav updates accordingly |
| T1.2 | Login with wrong password 3 times → account locked out or OTP re-prompt | Rate-limit enforcement (5 attempts / 10 min); error message displayed |
| T1.3 | Admin logs in → sees admin-only nav items (moderation, users, merchants) | Role check enforced; non-admin sees standard nav |
| T1.4 | Forgot password → reset OTP sent → new password set → login with new password | Full password-reset flow works; old password no longer valid |
| T1.5 | OTP resend within 1 minute is rate‑limited | No new OTP delivered; UI shows "Resend in X seconds" |

**Unit test matrix** (mock Supabase Auth):

```js
// e.g. signup.test.js
test('signup creates user and sends OTP', async () => {
  const { data, error } = await supabase.auth.signUp({ email, password });
  expect(error).toBeNull();
  expect(data.user).toBeDefined();
});
```

**Gate ✅:** all 5 tests pass on staging DB; rate-limit counters reset only after 10 min wall-clock.

---

### 1.2 Phase 2 — Merchants & Categories

| Test ID | Scenario | Expected |
|---|---|---|
| T2.1 | Admin adds a new merchant + logo → appears in public `/api/merchants` catalogue | New merchant row in DB; logo in `merchant-logos` bucket; no code deploy needed |
| T2.2 | Buyer can filter coupons by merchant in listing + search | API returns only that merchant's coupons; facet chip selected state persists |
| T2.3 | Category dropdown on seller upload form populates from `categories` table | 8 default categories (Payments, Food, Transportation, Shopping, Travel, Movies, Entertainment, Other) displayed; sortable by `sort_order` |

**Gate ✅:** T2.1 passes on staging with zero backend restart; T2.2 returns correct subset; T2.3 categories match the 8 PRD defaults.

---

### 1.3 Phase 3 — Seller Coupon Upload

| Test ID | Scenario | Expected |
|---|---|---|
| T3.1 | Seller submits a coupon with all required fields → status = `pending` | Coupon row created; code encrypted at rest; code_hash present; evidence image stored; `pending` status |
| T3.2 | Seller submits a coupon where sell_price ≥ face-value discount → validation error | Clear field error: "Selling price must be less than the discount value" |
| T3.3 | Seller submits a duplicate active code (same merchant, same seller) → rejected with reason | UI: "This coupon code is already listed by you" — no duplicate row created |
| T3.4 | Upload with missing required field → form validation blocks submit | At least one field missing; submit disabled until all fields filled |
| T3.5 | Evidence image upload → stores to Supabase private bucket, returns URL | URL is private; only admin/service-role can read; seller cannot access another seller's evidence |

**Gate ✅:** T3.1 creates a `pending` coupon; T3.2–T3.5 all produce the expected UI/backend behavior; T3.5 URL is not guessable.

---

### 1.4 Phase 4 — Verification Engine v1 (rules + admin fallback; adapters disabled)

| Test ID | Scenario | Expected |
|---|---|---|
| T4.1 | Coupon submitted with valid format, future expiry, price < discount → enters `under_review` (no adapter enabled) | Rules pass → decision = `under_review`; coupon appears in admin moderation queue |
| T4.2 | Admin verifies coupon from queue → status becomes `listed` | Coupon visible on homepage/search; `verification_status.method='admin'`; audit row written |
| T4.3 | Admin rejects coupon → status = `rejected`, seller sees reason | Seller notification; coupon stays `rejected`; no listing |
| T4.4 | Coupon with format error (bad code pattern) → `rejected` | Clear reason recorded; seller sees it |
| T4.5 | Adapter timeouts (>8s) → SKIPPED, not FAILED; rules decide | Pipeline does not mark `verified` just because adapter timed out; stays `under_review` |

**Gate ✅:** T4.1–T4.5 all pass; T4.2-admin-verified coupon appears on homepage with live countdown; T4.3 rejection is permanent until admin re-verifies.

---

### 1.5 Phase 5 — Homepage, Search, Detail (code hidden, live countdown)

| Test ID | Scenario | Expected |
|---|---|---|
| T5.1 | Homepage loads with ~20 `listed` coupons; code field absent from every API response | `grep -R "code" over all API response bodies returns 0 matches outside /orders/:id/code |
| T5.2 | Buyer filters by category, merchant, price cap, expiry window → correct subset returned | API query params produce exact subset; no extra coupons leak |
| T5.3 | Expired coupon (expiry_at passed) removed from listings + search after one sweep | After `expirySweep` job (5 min), coupon status = `expired`; absent from `GET /api/coupons` active results |
| T5.4 | Coupon detail page shows countdown timer → reaches 0 → shows `"Expired"` | Countdown computed from `expires_in_seconds`; at 0, text changes to `"Expired"`; purchase button disabled |
| T5.5 | Open coupon detail in new tab, then sweep expires it → detail page reflects `expired` state | Real-time reactivity (or poll-every-30s) picks up status change; UI updates without full reload |

**Gate ✅:** T5.1 zero-code-leak verified; T5.2 all filters return exact subsets; T5.3 expired coupon gone from active list within 5 min of sweep; T5.4 countdown hits 0 correctly; T5.5 status sync works across tabs.

---

### 1.6 Phase 6 — Purchase Workflow (checkout + Razorpay order)

| Test ID | Scenario | Expected |
|---|---|---|
| T6.1 | Buyer completes Razorpay sandbox purchase of ₹400 coupon → order → `paid` | DB: order `paid`, payment `captured`, commission entry in earnings ledger; Razorpay `payment.captured` webhook fired |
| T6.2 | Duplicate webhook (same `webhook_event_id`) → state changes exactly once | Idempotent: second webhook is a no-op; `orders.version` lock prevents double transition |
| T6.3 | Buyer attempts second checkout for same coupon → blocked | Error: "You already have a pending order for this coupon" |
| T6.4 | Coupon expires between checkout and webhook capture → auto-cancel + refund | Order → `cancelled`, coupon back to `listed` (or `expired`), refund initiated via Razorpay |
| T6.5 | Payment fails (simulate in sandbox) → order → `payment_failed`, coupon stays `listed` | No commission entry; coupon remains listed; buyer can retry |

**Gate ✅:** T6.1 full flow end-to-end in sandbox; T6.2 duplicate webhook no-op; T6.3 second checkout blocked; T6.4 expired-mid-checkout auto-cancel/refund; T6.5 failed payment leaves coupon listed.

---

### 1.7 Phase 7 — Webhook Settlement: Commission, Earnings, Code Reveal

| Test ID | Scenario | Expected |
|---|---|---|
| T7.1 | Webhook `payment.captured` → order → `paid` + earnings: sale_credit + commission_debit + audit row | All three DB changes in one transaction; amounts in paise; commission = 5% of sell_price |
| T7.2 | Webhook `payment.failed` → order → `payment_failed`, coupon stays `listed` | No earnings entries; coupon remains listed for retry |
| T7.3 | Admin issues refund → order → `refunded` + earnings reversal (new rows) + coupon → `listed` if unexpired | Two new earnings rows: `refund_reversal`; coupon status restored; redemption flag applied |
| T7.4 | Buyer accesses `GET /api/orders/:id/code` only when `session.user.id === order.buyer.id AND status='paid'` | 403 for any other user; code appears; audit entry written |
| T7.5 | Replayed webhook (x3) → state changes once, rest are no-ops | Same as T6.2 — optimistic lock + dedupe key |

**Gate ✅:** T7.1–T7.5 all pass; commission amounts correct to paise; code revealed to exactly one buyer; refund reverses ledger.

---

### 1.8 Phase 8 — My Orders + Redemption Feedback

| Test ID | Scenario | Expected |
|---|---|---|
| T8.1 | Buyer views `/orders` → list of paid orders with code display + copy | Each paid order shows code in `code-md` Red Hat Mono; "Copy" copies to clipboard |
| T8.2 | Buyer submits "failure" feedback twice on same coupon code_hash within 30 days → coupon → `under_review` + fraud flag | Two failure reports auto-demote the coupon; seller dashboard shows demotion + risk_score bump |
| T8.3 | Buyer views a refunded order → code masked / removed, note says "Refunded" | Code not shown; status badge says `refunded`; note visible |

**Gate ✅:** T8.1 code displays + copy works; T8.2 coupon demoted after 2 failures; T8.3 code absent for refunded orders.

---

### 1.9 Phase 9 — Seller Earnings & Withdrawal Requests

| Test ID | Scenario | Expected |
|---|---|---|
| T9.1 | After 2 sales, seller sees earnings ledger: sale_credit + commission_debit per event | Ledger rows append-only; totals: available = credits − debits; commission visible per sale |
| T9.2 | Seller requests withdrawal → status → `requested`; admin can approve/reject → `settled` | New withdrawal row; admin UI shows pending requests; upon approval, status = `settled` (no fund movement) |
| T9.3 | Seller attempts withdrawal when balance = 0 → blocked | DB constraint or UI guard: "Insufficient earnings" |

**Gate ✅:** T9.1 ledger correct; T9.2 withdrawal request flow works; T9.3 zero-balance blocked.

---

### 1.10 Phase 10 — Admin Operations & Audit

| Test ID | Scenario | Expected |
|---|---|---|
| T10.1 | Admin approves a pending coupon → listed on homepage within one sweep | Admin action → `listed`; verification_status.method='admin'; audit row with actor + timestamp |
| T10.2 | Admin issues a refund on a paid order → order → `refunded`, earnings reversed, coupon → `listed` if unexpired | Two earnings reversal rows; coupon restored; audit entries |
| T10.3 | Admin changes commission rate from 5% → 3% → new orders reflect 3% | New orders have commission = 3% of sell_price; old orders keep 5% (not back-filled) |
| T10.4 | Admin views audit log → paginated, shows actor, action, target, timestamp | Filterable; searchable; every mutation from Phase 4–9 has an entry |

**Gate ✅:** T10.1–T10.4 all pass; audit log is complete and paginated.

---

## 2. Integration Tests (API + DB)

| Test Area | What's Covered |
|---|---|
| **API contract tests** | Every route returns schema matching PRD definitions; `response` payload validated against JSON schemas; no code fields leak |
| **DB constraint tests** | Unique constraints (one paid order per coupon+buyer; `webhook_event_id` dedup; `code_hash` dup check); RLS policies ON and enforced; append-only earnings ledger cannot be mutated |
| **End-to-end flow tests** | Full journeys: seller upload → verify → list → buy → pay → code → My Orders → seller earnings → withdrawal request; each gate from the roadmap is a test milestone |
| **Payment gateway mock** | Razorpay sandbox integration tested with webhook replay, duplicate events, failed payments, expired-mid-checkout; no test uses real money |

---

## 3. Security Test Cases

| Test ID | Scenario | Expected |
|---|---|---|
| S1 | Code-field leak sweep: grep all API response mappers + route handlers for `"code"` or `"coupon_code"` — zero matches outside authorized endpoints | Pass = no leak; Fail = add `@Ignore` + document why (then fix) |
| S2 | RLS policies ON: frontend (service-role key simulated) cannot perform any write; only the Express API (service-role key) can write | Pen test: simulate unauthenticated PostgREST write → 403 or permission denied |
| S3 | Webhook signature verification: tamper with payload → rejected; wrong secret → rejected | Pass = 401; Fail = webhook processes malicious event |
| S4 | Rate-limit auth endpoints: 5 OTP attempts / 10 min per IP; after limit → "Too many attempts, try again later" | Pass = rate-limit enforced; Fail = bypass possible |
| S5 | Encryption at rest: coupon `code_encrypted` column contains AES-256-GCM ciphertext; raw code never in DB logs or dumps | Pen test: `SELECT code_encrypted FROM coupons` returns binary; no `code` column exists |
| S6 | Admin audit view: only admin service-role key can decrypt/read code; normal user 403 | Pass = 403 for non-admin; Fail = code exposed |

---

## 4. E2E Test Scenarios (full marketplace flow)

| Scenario ID | Flow | Success Criteria |
|---|---|---|
| E2E-1 | **Complete seller journey**: register → OTP verify → list coupon → rules pass → admin verifies → listed on homepage → buyer purchases → Razorpay success → code revealed in My Orders → seller earnings recorded | All steps pass; no code leak; commission = 5% |
| E2E-2 | **Complete buyer journey**: register → browse/search → detail (code hidden, countdown) → buy → Razorpay success → code revealed → view in My Orders → submit "did this work?" feedback | Code visible only to buying account; feedback accepted |
| E2E-3 | **Expired coupon protection**: seller lists coupon with future expiry → expiry sweep marks expired → coupon removed from listings → buyer cannot purchase → historical record retained | Expired coupon absent from active listings; DB row still present; purchase button disabled |
| E2E-4 | **Admin dispute handling**: admin views failed-redemption report → issues refund → order → refunded, earnings reversed, coupon restored if unexpired → audit logged | Refund successful; ledger has reversal rows; audit entry present |
| E2E-5 | **Duplicate webhook resilience**: replay same webhook 3 times → order state changes once, rest no-ops → no double-charge, no corrupted earnings | Single state transition; earnings entries exactly two (credit + debit) |

---

## 5. Test Matrix Summary

| Phase | Unit | Integration | E2E | Security |
|---|---|---|---|---|
| 1 — Auth | 5 | — | — | 4 |
| 2 — Merchants | 3 | 3 | — | — |
| 3 — Upload | 5 | 5 | — | — |
| 4 — Verification | 5 | 5 | — | — |
| 5 — Listing/search/detail | 4 | 4 | 5 | — |
| 6 — Checkout | 3 | 3 | 5 | — |
| 7 — Webhook settlement | 3 | 3 | — | 5 |
| 8 — My Orders + feedback | 3 | 3 | — | — |
| 9 — Earnings + withdrawal | 3 | 3 | — | — |
| 10 — Admin + audit | 3 | 3 | — | 5 |

**Total:** ~44 unit, ~36 integration, ~10 E2E, ~14 security = **~104 test cases**.

---

## 6. CI / GitHub Actions (suggested workflow)

```yaml
# .github/workflows/test.yml
name: Test

on: [pull_request, push to main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run lint

  unit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm test -- --run  # vitest/jest

  integration:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run test:integration  # supabase-emu or real staging DB

  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run test:e2e  # playwright/cypress against staging URLs

  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run test:security  # custom scripts for S1–S6
```

---

## 7. Acceptance Gates (aligned to roadmap)

Each phase's ✅ gate from `DEVELOPMENT_ROADMAP.md` has a corresponding test checklist above. A phase is **not** marked done until:

- All unit tests pass (`npm test -- --run`)
- All integration tests pass (`npm run test:integration`)
- The E2E scenario for that phase passes (`npm run test:e2e` — where applicable)
- Security test suite (S1–S6) passes
- No `code` field appears in any public API response outside `/orders/:id/code` (automated grep)

---

*End of TEST_PLAN.md v1.0 draft.*
