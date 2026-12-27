# Coupiefy — Product Requirements Document (PRD)

> **Version:** 1.0 (Draft for review)
> **Date:** 2026-12-25
> **Status:** Awaiting user review — next document is `ARCHITECTURE.md`
> **Related docs:** `ARCHITECTURE.md` · `TASK/DEVELOPMENT_ROADMAP.md` · `DESIGN.md` · `TEST_PLAN.md` · `SECURITY.md` · `MEMORY.md`

---

## 1. Product Overview

**Coupiefy** is a digital coupon resale marketplace. It connects **sellers** who hold unused discount coupons (received via GPay, Paytm, Zomato, Swiggy, Amazon, Flipkart, etc.) with **buyers** who actually need those coupons, at a price below the coupon's face-value discount.

**One person's unused coupon becomes another person's opportunity to save money.**

### 1.1 Problem Statement

- Transactions through GPay, Paytm and other apps frequently award coupons and promotional offers.
- Many recipients cannot or will not use the coupon (wrong merchant, below minimum purchase, expired, forgotten).
- Unused coupons expire and their value is lost.
- Simultaneously, other users actively want that exact coupon at a discount.
- **There is no efficient marketplace bridging coupon holders and coupon seekers.**

### 1.2 Solution

- Sellers list unused coupons with full terms (discount, minimum purchase, restrictions, expiry).
- The platform **verifies** coupons before listing (see §4.4 — honesty model).
- Buyers discover, purchase, and receive the coupon code **only after** the backend confirms payment.
- Coupiefy earns a **5% seller commission** on every sale.

### 1.3 Success Criteria (MVP)

1. A complete, testable end-to-end flow: seller upload → verification → listing → buyer search → purchase → payment (Razorpay) → commission split → code reveal → My Orders → seller earnings recorded.
2. No coupon code is ever exposed before verified payment.
3. Expired coupons are auto-detected, hidden from listings/search, unpurchasable, and retained for audit.
4. Verification status is honest: a coupon displays `Verified` only when a check actually established it; otherwise `Under Review` / `Unverified` — never a guaranteed-validity claim.
5. Admin can manage users, moderate coupons, resolve disputes, and view platform operations.

---

## 2. Business Model

### 2.1 MVP Monetization — Seller Commission

- **5% commission on the coupon's selling price, deducted from the seller's earnings.**
- Commission rate is configurable in platform settings (initially 2–5% range; start at 5%).

**Worked example**

| Item | Value |
|---|---|
| Original product price | ₹2,500 |
| Available discount | 15% |
| Seller lists coupon for | ₹400 |
| Buyer pays Coupiefy | ₹400 |
| Coupiefy commission (5%) | ₹20 |
| Seller earnings (recorded) | ₹380 |

### 2.2 Future Monetization (OUT OF MVP SCOPE)

- Buyer platform fee (2–5%)
- Premium features (featured listings, analytics for sellers)
- Merchant partnerships / advertising
- Payout-fee monetization

None of these are built in MVP unless explicitly approved in a later review.

### 2.3 Settlement Note

Recording seller earnings **does not** mean money has been transferred to the seller. Marketplace settlement/payout mechanics (Razorpay split / manual settlement / bank transfer) are a separate workstream to be investigated in `ARCHITECTURE.md` and are **not** part of the MVP money movement — MVP records earnings in a ledger only.

---

## 3. Target Users

### 3.1 Seller

- Register and log in
- Upload unused coupons (details in §4.2)
- Submit coupons for verification
- View coupon status (pending / verified / under review / rejected / expired / sold)
- Track sales
- View commission deductions
- Track earnings (ledger)
- Withdraw available earnings (MVP: withdrawal request flow; actual payout mechanics deferred — see §2.3)

### 3.2 Buyer

- Register and log in
- Browse and search available coupons (filters: category, merchant, discount, price, expiry)
- View coupon details (code **hidden** until purchase)
- Purchase coupons via payment gateway
- Access purchased coupon codes in **My Orders**
- View purchase history
- Provide redemption feedback (§4.4 — feeds verification trust)

### 3.3 Admin

- Manage users (sellers, buyers; enable/disable; investigate)
- Manage coupons (moderation queue, approve/reject, override verification status)
- Manage merchants and categories (data-driven additions without code changes)
- Manage disputes and buyer redemption feedback
- Platform operations: commissions, earnings ledger, refunds, audit logs

### 3.4 Roles & Authorization

- Any authenticated user can act as both buyer and seller (MVP does not enforce seller-only accounts; seller capabilities are available to all authenticated users).
- Admin is a separate privileged role (flag on user record).
- All authorization is enforced server-side (see `SECURITY.md`).

---

## 4. Functional Requirements

### 4.1 Authentication (per locked decision: **password + OTP**)

- Email + password registration and login.
- OTP (email) for: sign-up verification, password reset, and sensitive actions (withdrawing earnings, changing account email).
- Session management, logout, token refresh.
- Roles: `user`, `admin`.

### 4.2 Seller Journey — Coupon Upload

**Flow:** Register/Login → Upload Coupon → Enter Details → Submit for Verification → Verification Engine → Approved → Homepage Listing.

Required fields at upload:

| Field | Notes |
|---|---|
| Merchant | Chosen from merchant catalogue (extensible, §4.3) |
| Coupon code | Stored encrypted/protected; **never returned by listing endpoints** |
| Coupon title | Short, buyer-facing |
| Description | Free text, buyer-facing |
| Discount | Amount (₹) or percentage |
| Original product/service value | Where applicable |
| Minimum purchase | Where applicable |
| Applicable products/services | Scope of use |
| Restrictions | e.g. new users only, single use, region |
| Expiry date & time | Timezone-aware |
| Seller's selling price | ₹, must be below face-value discount (validated) |
| Supporting image/screenshot (optional) | Evidence of the coupon's existence/terms |

Rules:
- Selling price must be greater than 0 and less than the coupon's face-value discount (a coupon sold for more than its discount value is not a deal — rejected at validation).
- Expiry must be in the future at submission.
- One seller may list the same code only once while active (duplicate detection).

### 4.3 Merchants & Categories (extensible)

- Categories: **Payments** (GPay, Paytm), **Food** (Zomato, Swiggy), **Transportation** (Ola, Uber), **Shopping** (Amazon, Flipkart), **Travel**, **Movies**, **Entertainment**, **Other**.
- Merchants and categories are **data, not code**: stored in tables so admins can add new merchants/categories without deployment or redesign.
- Each merchant carries metadata: logo, default category, supported verification method (API / rule-based / manual) — see §4.4.

### 4.4 Coupon Verification Engine (API-first strategy, per locked decision)

**Objective:** prevent fake, invalid, expired, or misdescribed coupons from reaching listings.

**Strategy: API-first for key merchants, hybrid fallback.**

1. **Merchant-API adapters (API-first):** for merchants where a reachable validation path exists (initially investigate: Swiggy, Zomato, GPay offers endpoints), a pluggable adapter checks code validity, expiry, and terms. Adapters are isolated modules: adding a merchant = adding/configuring an adapter, never a core change.
2. **Rule-based checks (all merchants):** format sanity per merchant pattern, expiry in future, minimum-purchase consistency, discount plausibility (price < face value), merchant/category match, restriction completeness, duplicate-code detection.
3. **Admin/manual verification (fallback):** every coupon that cannot reach a `verified` state via API + rules enters the admin moderation queue. Admins can inspect evidence (screenshot uploaded by seller) and mark `verified` or `rejected`.
4. **Fraud heuristics:** seller risk scoring (new account + high volume + identical codes + price anomalies), code-pattern abuse, redemption failure reports.
5. **Buyer redemption feedback:** after purchase, the buyer reports "redeemed successfully" / "failed to redeem". Failures flag the coupon (and the merchant+code pattern) for review and adjust trust scores.

**Honest status model (hard requirement):**

| Status | Meaning |
|---|---|
| `pending` | submitted, checks running or queued |
| `verified` | an automated OR admin check actually established validity — shown as "Verified" |
| `under_review` | cannot be auto-verified; awaiting admin |
| `rejected` | failed checks or admin rejection (reason recorded) |
| `listed` | verified and live on homepage/search |
| `sold` | purchased; code revealed to buyer |
| `expired` | past expiry (auto, §4.6) |

> **The system must never claim a coupon is "guaranteed valid."** Where verification was not actually established, the UI shows `Under Review` / `Unverified — redeemability not confirmed`. Listing policy: MVP requires `verified` or admin-approved `under_review→listed` decision; the platform label shown to buyers reflects what was actually checked.

### 4.5 Homepage Listing, Search & Coupon Detail

- Approved (`listed`) coupons appear on homepage and in search.
- Filters: category, merchant, discount type/amount, max price, expiry window; text search on title/merchant.
- Detail page shows: merchant, title, description, discount, original value, minimum purchase, restrictions, selling price, **expiry countdown**, verification badge (per §4.4), "How to redeem" steps.
- **The coupon code is never rendered in any pre-purchase surface** — not in HTML, not in listing API responses, not in detail API responses. It is returned only by the post-purchase endpoint for the owning buyer (§7, `SECURITY.md`).
- Expired coupons are absent from listings and search; a coupon with no stock/expired shows as unavailable with history intact.

### 4.6 Expiry Management

- Every coupon has expiry date & time (timezone-aware, IST).
- Live countdown on detail pages.
- Background job (Supabase cron / Express scheduler) auto-marks `listed`/`under_review` coupons as `expired` when time elapses.
- Expired coupons are excluded from active listings and search.
- Purchase of an expired coupon is blocked at order-creation time (server re-check, not just UI state).
- **No physical deletion:** expired coupons, orders, payments, and earnings records are retained for financial records, disputes, and auditing.

### 4.7 Buyer Journey — Purchase & Payment (Razorpay, per locked decision)

**Flow:** Browse/Search → Coupon Detail → Buy Now → Payment Gateway → **Backend Payment Verification** → Commission Calculation → Seller Earnings Recording → Coupon Code Revealed → My Orders.

1. Buyer initiates purchase on a `listed` coupon → backend creates an **order** (status `pending_payment`).
2. Backend creates a **Razorpay order** (amount, coupon reference, idempotency key per buyer+coupon).
3. Buyer completes payment in gateway.
4. Payment is **verified by the backend via Razorpay webhook** (signature-checked) and/or server-side order fetch — **never** by trusting a frontend redirect.
5. On confirmed payment:
   - Order → `paid`
   - Commission calculated (5%) and recorded
   - Seller earnings ledger entry created (net of commission)
   - Coupon → `sold`
   - Code reveal permission granted to the buying user only
6. Buyer sees the coupon code on a post-purchase screen and in **My Orders**.

**Edge cases (must be handled):**
- **Failed payment** → order stays `pending_payment` / marked `payment_failed`; coupon remains listed; buyer can retry.
- **Duplicate webhooks** → idempotent processing (webhook event dedup, e.g. by Razorpay `event.id` or order status transitions).
- **Duplicate purchase** → a buyer cannot hold two active orders for the same coupon; one coupon = one sale (MVP: single-unit coupons; multi-unit listings out of scope).
- **Refunds** → admin-initiated; order → `refunded`, earnings entry reversed, coupon status restored to `listed` (if unexpired) with redemption-feedback flag.
- **Coupon expires mid-checkout** → server re-checks at payment confirmation; if expired, payment is not captured / auto-refund path, order → `cancelled`.

### 4.8 Commission & Seller Earnings

- Ledger model: one row per event (sale credit, commission debit, refund reversal, withdrawal request).
- Seller dashboard shows: total earnings, pending (unsettled), available (per payout policy), and the ledger with commission deductions per sale.
- **Withdrawing available earnings** (MVP): request flow + admin approval + settlement record. Actual fund movement is out of MVP (§2.3).

### 4.9 My Orders (Buyer)

- List of purchases: coupon, merchant, price paid, date, status.
- Code access: shown for `paid`/delivered orders; masked/removed for refunded orders (with refund note).
- Redemption feedback control (success/failure + note) after code reveal.

### 4.10 Admin Operations

- Dashboard: pending verifications, sales, revenue, disputes, expiring-soon coupons.
- **Coupon moderation queue** (from §4.4): approve / reject with reason; view seller evidence.
- **User management**: view sellers/buyers, risk scores, enable/disable.
- **Disputes & refunds**: view failed-redemption reports, issue refunds, adjust statuses.
- **Merchants & categories management**: add/edit merchants (logo, category, verification method), add categories.
- **Platform settings**: commission rate.
- All admin actions are audit-logged (actor, action, target, timestamp).

---

## 5. Non-Functional Requirements

- **Security** — see `SECURITY.md` for detail; baseline: code protection (§4.5/§4.7), webhook signature verification, server-side authorization, rate limiting on auth and purchase endpoints, encrypted storage of the code field.
- **Performance** — homepage/search p95 < 500 ms; detail page p95 < 400 ms at MVP scale; countdowns computed client-side from server-issued expiry timestamps.
- **Auditability** — all state transitions on coupons, orders, earnings, and admin actions are logged with actor + timestamp; records are never hard-deleted.
- **Availability** — target 99.5% for marketplace hours; verification job failures degrade to the admin queue, not to auto-approval.
- **Extensibility** — merchants/categories/verification-methods are data; new merchant = data + optional adapter module.
- **i18n / locale** — MVP: English, IST timezone default, INR currency only.

---

## 6. MVP Scope

### 6.1 Recommended Build Sequence (dependency-ordered)

1. **Authentication & user roles** (email+password, OTP flows, `user`/`admin`)
2. **Supabase data model** (users, merchants, categories, coupons, orders, payments, earnings ledger, audit log)
3. **Seller coupon upload** (form, validation rules, optional evidence image)
4. **Verification engine v1** (rule-based + admin fallback first; merchant-API adapters as plug-ins, starting with whichever 1–2 merchants have confirmed reachable validation paths)
5. **Approved-coupon listing** (homepage, search, filters, detail page, code protection, expiry countdown)
6. **Purchase workflow** (order creation, Razorpay order + checkout)
7. **Payment verification & settlement of state** (webhook, idempotency, failed/duplicate/expired-mid-checkout handling)
8. **Commission calculation, seller earnings ledger, code reveal**
9. **My Orders** (+ redemption feedback)
10. **Admin management** (moderation queue, users, merchants/categories, disputes/refunds, platform settings, audit)
11. **Expiry background job** + audit retention (runs across 5–10; implemented as a cross-cutting job early so listing integrity holds from day one)
12. **Seller earnings withdrawal request flow** (request + admin approval; no fund movement)

> Note: items 4 and 11 are deliberately front-loaded so the homepage is never showing untrusted or stale coupons. Razorpay sandbox is used through steps 6–8; live keys are a deployment task.

### 6.2 Explicitly Out of MVP

- Buyer platform fees, premium features (see §2.2)
- Automated payout/settlement fund movement (§2.3)
- Multi-unit coupon listings, bargaining/haggling on price
- Native mobile apps (responsive web only)
- .md docs are in `docs/` folder — `Coupiefy/docs/`
- Merchant self-serve dashboards (`partner_with_us` exists as a UI mockup; the merchant portal is a future phase — admin manages merchants in MVP)
- Marketing/SEO pages beyond the drawn static content pages (about, FAQ, contact, terms, privacy)

---

## 7. Future Scope (post-MVP, for planning)

- Payouts automation (Razorpay split / UPI settlement to seller bank)
- Merchant self-serve dashboards (the Phase 5 merchant UI mockups already exist)
- Multi-unit listings & coupon bundles
- Trust program: verified-seller badges from redemption history
- Buyer fee layer, featured/boosted listings
- Notifications (email/push) for verification results, sale, expiry warnings
- Data: seller analytics (views, conversion), category demand reports

---

## 8. Open Questions → `ARCHITECTURE.md`

1. **Which merchant verification APIs actually exist and are usable** (Swiggy/Zomato/GPay offers endpoints — investigate; treat "none confirmed" as the default until proven).
2. **Auth hosting:** Supabase Auth vs Express-issued JWTs vs hybrid (Supabase Postgres + Auth with an Express API layer).
3. **Razorpay settlement mechanics** for the deferred payout workstream (Razorpay Marketplace/Orders API + splits vs manual UPI).
4. **Code-field encryption at rest** scheme and key management (Supabase Postgres column encryption vs app-layer).
5. **Image storage** for merchant logos and seller evidence (Supabase Storage buckets + access policies).
6. **Scheduler:** Supabase cron vs a Node job process for expiry sweep and webhook retry.
7. Commission rounding rules (₹ paise precision) and refund-partial scenarios.

---

## 9. Acceptance Criteria Highlights (MVP Definition of Done)

- [ ] New seller can register, verify email (OTP), and list a coupon with all §4.2 fields
- [ ] Coupon passes rules + (adapter OR admin) → `listed` on homepage with code hidden and live countdown
- [ ] Buyer can search, filter, open detail, and complete Razorpay (sandbox) purchase
- [ ] Webhook confirms payment server-side; commission + earnings recorded; code revealed only to that buyer in My Orders
- [ ] Expired coupon is auto-hidden, unpurchasable, and retained with full history
- [ ] Admin can reject a coupon, issue a refund, add a merchant/category without code changes, and view audit log
- [ ] No API endpoint returns a coupon code to anyone other than the paying buyer (or admin on audit view)

---

*End of PRD v1.0 draft. Next: user review, then `ARCHITECTURE.md`.*
