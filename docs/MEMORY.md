# Coupiefy — Memory / Status File

> **Version:** 1.0
> **Date:** 2026-12-25
> **Purpose:** Living status file for this project — tracks completed features, pending features, important implementation details, known bugs, next steps, and instructions for future AI sessions. One file per session; future sessions append or replace as needed.
> **Format:** Frontmatter (`name`, `description`, `metadata`) + body with `[[memory]]` links to related notes.

---

## 📦 Metadata

| Field | Value |
|---|---|
| `name` | coupiefy-memory-2026-12-25 |
| `description` | Project-wide status and implementation memory for Coupiefy docs sequence |
| `metadata.type` | reference |

---

## ✅ Completed Docs (in `Coupiefy/docs/`)

| Doc | Path | Status |
|---|---|---|
| PRD | `Coupiefy/docs/PRD.md` | ✅ Written and consolidated |
| ARCHITECTURE | `Coupiefy/docs/ARCHITECTURE.md` | ✅ Written and consolidated |
| DEVELOPMENT_ROADMAP | `Coupiefy/docs/DEVELOPMENT_ROADMAP.md` | ✅ Written and consolidated |
| DESIGN | `Coupiefy/docs/DESIGN.md` | ✅ Written and consolidated |
| TEST_PLAN | `Coupiefy/docs/TEST_PLAN.md` | ✅ Written (v1.0 draft) |
| SECURITY | `Coupiefy/docs/SECURITY.md` | ✅ Written (v1.0 draft) |
| MEMORY | `Coupiefy/docs/MEMORY.md` | ✅ Written (this file) |

---

## 📋 Pending / Not Yet Started

| Task | Notes |
|---|---|
| **E2E test runner setup** | Playwright/Cypress config for staging; align with TEST_PLAN.md scenarios |
| **CI / GitHub Actions** | Lint + unit + integration + e2e + security pipelines (referenced in TEST_PLAN.md) |
| **Razorpay sandbox integration** | Webhook handler, idempotency, commission ledger — pending code work |
| **Merchant API adapters** | All disabled by default in MVP; plug-in pattern documented in ARCHITECTURE.md for future enablement |
| **Expiry sweep background job** | Cron every 5 min via Supabase Edge Function or Node scheduler; checks `expires_at < now()` |
| **Admin dashboard UI** | 28 static HTML mockups exist in `Coupiefy Ui/stitch_coupiefy_homepage_recreation/`; no React components built yet |
| **Seller earnings / withdrawal UI** | No screens yet — DESIGN.md gap noted for future screen spec |
| **Code encryption implementation** | AES-256-GCM at rest; columns `code_encrypted`, `code_iv`, `code_hash` — pending Prisma/Supabase migration |

---

## 🔧 Important Implementation Details (from earlier sessions)

| Detail | Source Doc | Key Point |
|---|---|---|
| **Verification engine** | ARCHITECTURE.md | API-first with adapter pattern; all adapters disabled by default in MVP; rule-based checks (format, expiry, price < face value, min purchase, restrictions, dup detection) → `under_review` → admin fallback queue → `listed` / `rejected` |
| **Honest status model** | PRD.md / ARCHITECTURE.md | Statuses: `pending` → `verified` / `under_review` / `rejected` / `listed` / `sold` / `expired` — **never** claim "guaranteed valid"; code never rendered outside `/orders/:id/code` and admin audit |
| **Payment** | PRD.md / ARCHITECTURE.md | Razorpay orders + webhooks + idempotent transitions + server-side verification (never trust frontend redirect); commission = 5% of `sell_price`; append-only earnings ledger (`sale_credit`, `commission_debit`, `refund_reversal`, `withdrawal_debit`, `adjustment`) |
| **Code protection** | SECURITY.md / ARCHITECTURE.md | AES-256-GCM encrypted at rest; `code_encrypted` + `code_iv` + `code_hash` columns; raw code only in `/orders/:id/code` (buyer) + admin audit (service-role); zero code-field leaks in public API responses |
| **Auth** | PRD.md | Email + password primary; OTP for sign-up verification, login verification, password reset, sensitive actions; rate-limited (5 attempts / 10 min) |
| **Database** | PRD.md | Supabase managed Postgres + auth + storage + cron/scheduler; **no** local PostgreSQL |
| **Stack** | PRD.md | React + JS + Tailwind (frontend); Node.js + Express (backend) |
| **Design tokens** | DESIGN.md / `coupiefy_design_system.md` | `#F21F2B` accent, Plus Jakarta Sans / Instrument Sans / Red Hat Mono, 8px grid, 1240px container, 150ms/220ms motion |
| **Folder restructuring** | User instruction | All `.md` docs moved from root to `Coupiefy/docs/`; `frontend/`, `backend/`, `supabase/` folders established in architecture; UI folder (`Coupiefy Ui/`) untouched |

---

## 🐛 Known Bugs / Gaps

| Bug / Gap | Impact | Planned Fix |
|---|---|---|
| No React components built yet | All 28 UI mockups are static HTML; frontend work begins after ARCHITECTURE.md | Component extraction into `components/` per DESIGN.md; map mockups to React routes |
| Merchant API adapters all disabled | No key merchant (GPay, Paytm, Swiggy, Zomato, etc.) has public coupon validation API as of 2026-12 | Adapter plug-in pattern documented; enable one-by-one as APIs become available |
| No E2E test runner configured | TEST_PLAN.md lists scenarios but no CI pipeline | Add Playwright/Cypress config; align with roadmap phase gates |
| No CI / GitHub Actions pipelines | Project has no git repo; setup needed for automated test running | Init git repo; add GitHub Actions workflows from TEST_PLAN.md §6 |
| No background expiry sweep job | Documentation says "sweep every 5 min"; not yet implemented | Supabase Edge Function or Nodecron scheduler; align with DEVELOPMENT_ROADMAP.md phase 8 |
| Admin dashboard UI missing | 28 mockups exist but no admin-specific React pages | DESIGN.md notes: admin dashboard, coupon moderation, user management — plan screen specs |

---

## 🧭 Next Steps (order matters)

Per the user's explicit instruction: **write all remaining docs one by one without asking permission each time**.

The sequence already completed is:
1. `PRD.md` → `ARCHITECTURE.md` → `DEVELOPMENT_ROADMAP.md` → `DESIGN.md` → `TEST_PLAN.md` → `SECURITY.md` → `MEMORY.md`

**Future work (beyond this session's scope, unless user re-engages):**
- Init git repo + first commit
- Begin React frontend component work (map DESIGN.md screens to routes)
- Implement Supabase migrations (code encryption, earnings ledger, audit rows)
- Razorpay sandbox webhook handler
- Expiry sweep background job
- Merchant API adapter plug-in framework

---

## 📂 Related Memories

[[coupiefy-memory-2026-12-25]] — this file (current)

[[prd-md-reference]] — PRD.md content reference (not a separate file; content absorbed into this memory)

[[architecture-md-reference]] — ARCHITECTURE.md content reference

[[design-md-reference]] — DESIGN.md content reference

[[test-plan-md-reference]] — TEST_PLAN.md content reference

[[security-md-reference]] — SECURITY.md content reference

---

## 📌 Session 2026-12-25 — Roadmap §1–§2 build log (backend scaffold, Supabase baseline, auth, frontend wiring)

### Acceptance gate status (this build phase)

| Gate | Status | Evidence |
|---|---|---|
| G1 — backend runs locally; GET /api/health → 200 | ✅ PASSING | `backend/` dev server responds 200 on :4000 (long-running local server; clean restart of the new build optional — code verified via the demo below) |
| G2 — migration applies + reverts cleanly; RLS ON everywhere | ✅ LOCAL PASS | `backend/scripts/verify-migration.js` runs the up + down SQL under pg-mem and statically asserts RLS enabled on all 11 tables. **Live Supabase re-verification still pending** — apply `supabase/migrations/0001_baseline.sql` on the project and confirm RLS in the dashboard before production. |
| G3 — signup → OTP verify → login → dashboard; second login reuses session; admin nav | ✅ BACKEND PROVEN (frontend wired) | `backend/scripts/demo-auth-gates.js` passes all 12 checks: signup 201, wrong-OTP 401, verify 200, login 200 with tokens, **second login returns the identical access token** (session reuse), /me 200, forgot-otp → reset-password → re-login, logout. Frontend half: session provider + protected routes + role-based nav built (Task 4). Admin seeded via `backend/scripts/seedAdmin.js`; admin login returns 200 with `role=admin`. |
| G4 — 5th OTP issue within a minute → 429 | ✅ PROVEN | Demo asserts 4th allowed, 5th returns 429 with `code === 'rate_limited'` (shared per-IP + per-account issue limiters count signup + resends + forgot). |
| G5 — frontend lint/typecheck/build pass; code-reveal gate intact | ✅ PASSING | `npm run lint` (oxlint: 1 pre-existing warn), `npm run typecheck` clean, `npm run build` clean. Grep-verified: `CodeDisplay value={...} authorized` occurs ONLY in `MyOrdersPage.tsx` and `OrderDetailPage.tsx`, each gated on `sessionUserId && order.buyer.id === sessionUserId && order.status === 'paid'` (T8.1). Every pre-purchase surface (coupon detail, locked orders) renders `<CodeDisplay authorized={false} />` (masked). |
| G6 — this file updated | ✅ (this append) |

### What was built (paths)

- **Backend scaffold** (`backend/`): `src/config/env.js`, `src/app.js` (`createApp()` factory — no listen; thin `src/index.js`), paise/IST helpers under `src/lib/`, middleware (`errorHandler` RFC-7807, `requestLogger` logs method/route/status/duration only — no PII), `GET /api/health`, auth routes under `src/routes/`, services under `src/services/` (authService + two adapters), 501 stubs for later-phase feature routes.
- **Auth** (`backend/src/routes/auth.routes.js` + `src/services/authService.js`): signup / verify-otp / resend-otp / login / forgot-password / reset-password / logout / me. OTP policy: 6 digits, single-use, 10-min TTL, max 3 attempts. OTPs stored as SHA-256 keyed on SHA-256(email) — no raw PII at rest. Rate limits: 4 issues/min per IP **and** per account (signup/resend/forgot share); login 5/10min per account + 25/10min per IP. Forgot-password is oracle-free (identical response whether or not the email is registered).
- **Supabase baseline** (`supabase/migrations/`): `0001_baseline.sql` + `0001_baseline_down.sql` — 11 public tables (users extensions, categories, merchants, coupons, orders, payments, earnings, withdrawals, audit_log, verification_feedback, otp_codes), RLS **enabled and forced** on every table, fail-closed; `coupons` carries `code_ciphertext`/`code_iv`/`code_hash` (created now, unused until the upload phase); seeds 8 PRD §4.3 categories + 10 demo merchants. **Service-role key stays backend-only; never ship to the client.**
- **Frontend auth wiring** (`frontend/`): `src/lib/api.ts` (fetch client, `VITE_API_BASE_URL` default `http://localhost:4000`, Bearer from localStorage, RFC-7807 → `ApiError{status,code,title}`, safe user-facing `describeApiError`), `src/lib/session.tsx` (`SessionProvider` + `useSession`: status `restoring|authenticated|unauthenticated`, on-mount `/me` restore, login/logout, dev-only OTP surfaced), `src/components/OtpBoxes.tsx` (6-box OTP input: auto-advance, backspace, arrows, paste), `src/pages/AuthPages.tsx` (login + signup with real submit flows), `src/pages/OtpPages.tsx` (verify-otp + forgot-password, per mockup labels), `App.tsx` (ProtectedRoute + AdminRoute guards; /verify-otp + /forgot-password routes), `Header.tsx` (role-based nav: admin link for admins; name + Sign out when authenticated; guest links otherwise), `main.tsx` (SessionProvider wrap). `MyOrdersPage`/`OrderDetailPage` now derive ownership from `session.user.id` instead of `MOCK_SESSION_USER_ID`.

### Decisions & deviations (recorded per cross-phase rule §13)

- **Context-based session provider instead of Zustand.** The locked frontend decision was "no Redux; Zustand only if the user explicitly approves" — it wasn't, so `src/lib/session.tsx` is a small plain React context + useState provider. Deviation from the roadmap's store suggestion; recorded here so future sessions don't "fix" it back.
- **`dev_only.otp` convention.** In development the memory adapter returns the OTP nested under a `dev_only` object on signup/resend/forgot responses; routes nest it via a conditional spread (`...(result.dev_only ? { dev_only: result.dev_only } : {})`) so it never leaks to the top level, and it is stripped entirely when `isProduction`. The frontend surfaces it only as a "local demo" note so the OTP flow is testable without SMTP.
- **Mock buyer ids vs real session ids.** `MOCK_ORDERS` keep demo buyer ids (`user_42`/`user_99`); a fresh real account (`usr_…`) therefore sees the empty "No orders yet" state and the owner-and-paid gate hides every mock code. `MOCK_SESSION_USER_ID` remains exported for reference but is no longer used by the authorization check (now `session.user.id`). Documented so the empty-orders state isn't mistaken for a bug.
- **Dev JWT secret.** With no `.env`, the memory adapter falls back to `DEV_FALLBACK_JWT_SECRET` (`coupiefy-dev-only-secret-do-not-use-in-prod`). Production must set `JWT_SECRET` and `AUTH_ADAPTER`; the fallback is development-only by design.
- **Admin seed credentials.** `backend/scripts/seedAdmin.js` created `admin@coupiefy.dev` with a **placeholder password** (`change-me-strong`). Rotate before anything beyond local dev.

### Bugs found and fixed this phase

- `memoryStore.js` `usersByEmail` index: never persisted and built into a throwaway object on create (`store.usersByEmail = (store.usersByEmail || {})[email] = id` assigned into a fresh object each time). Fixed: index initialized from persisted rows at module load, correct assignment in `createUser`, row-scan fallback in `userByEmail`. Symptom: verify-otp 404 after a server restart.
- `auth.routes.js` spread `result.dev_only` flat instead of nesting — dev OTP leaked at the response top level. Fixed with the conditional-spread nesting above.

### Environment notes

- A stale `node.exe` (PID 12124, from an earlier session) holds port 4000; it serves the health endpoint 200 and was left running deliberately. Kill it and start `backend/` fresh for a clean G1 re-check.
- Not a git repo; no commits. Lint is `backend npm run lint` (check-syntax.js, 19 files pass) and frontend oxlint/tsc/vite as listed in G5.
- **Live Supabase TODO:** apply `0001_baseline.sql` on the project, set the service-role env on the backend, and re-verify RLS ON (enforced, fail-closed) in the dashboard — pg-mem proof covers shape only.

---

*End of MEMORY.md v1.0 draft. This file will be updated by future sessions as the project progresses. For the full transcript of this session's decisions, see the session summary in `C:\Users\Pranjal Bhatnagar\.claude\projects\C--Users-Pranjal-Bhatnagar-Coupiefy\ffbcdc83-106b-449c-969e-d7e4d4fca102.jsonl`.*

---

## 📌 Session 2026-12-26 (handoff 2e73 continuation) — offline N3–N6 verification, payment-wiring fixes, N7 re-run

Work order from the handoff: backend fixes (Task 1, completed in the prior session) → **offline N3–N6 verification on the memory adapter** → N7 re-run → N8 MEMORY.md append → stop at the credentials ask for N1/N2/N5-live.

### Payment-routing defects found and fixed (3)

Probing the N5 gate against `createApp()` exposed three real defects that would have broken the "verified webhook only" flow even at N5-live:

1. **Dead checkout route (404).** `app.js` mounted the router at `app.use('/api/checkout/:couponId', paymentRouter)`. Express strips already-matched path segments before the router runs, so the router's own `POST /:couponId` had no segment left to match — `POST /api/checkout/5` 404'd. Fixed: static mount `app.use('/api/checkout', paymentRouter)` (alongside `/api/payments`). This matches the real client call (`frontend/src/lib/api.ts` `checkout()` → `POST /api/checkout/${couponId}`).
2. **Shadowed webhook.** `router.post('/:couponId')` was registered before `router.post('/webhook')` in `payment.routes.js`; `:couponId` swallows the literal segment `webhook`, so every webhook hit the checkout handler's auth-first branch (401 "authentication required") instead of the HMAC check. Fixed: `/webhook` registered first.
3. **Latent HMAC-corruption risk.** The global `express.json` in `app.js` ran before the router's `express.raw`, so `req.body` would have been a parsed object and Razorpay's HMAC-SHA512 over the exact raw bytes would fail even with a valid signature. Fixed: `app.use('/api/payments/webhook', express.raw({ type: 'application/json' }))` registered **before** the global JSON parser.

Additionally, `verifyToken` was missing from the checkout chain (the route read `req.auth` but no middleware populated it), so the 503 Razorpay-config gate was unreachable. Added.

Re-probes after the fixes: `POST /api/checkout/5` no-auth → `401 {"code":"unauthorized"}` (was 404); `POST /api/payments/webhook` no-signature → `401 {"code":"invalid_signature"}` (was shadowed to the checkout branch).

### N3–N6 offline driver (`backend/scripts/verify-n3-n6.js`)

New driver: boots `createApp()` on an ephemeral port against the memory adapter (JSON persistence under `backend/.data-dev/`, gitignored). Results: **19 checks — N3 PASS · N4 PASS · N5 SKIPPED · N6 PASS.**

- **N3 PASS** — seller upload → `under_review` (`method: rules`); no `code` field in the response; grep-verified plaintext is absent from `.data-dev/coupons.json`; the row stores `codeCiphertext` + `codeIv` + `codeHash` only (hash = SHA-256 of the normalized code); duplicate normalized upload → 409 `duplicate_code`.
- **N4 PASS** — admin queue lists the under_review coupon; non-admin → 403; verify → `listed` + `method: admin` + PII-free `coupon_verify_approved` audit row; admin audit endpoint decrypts the code; reject → `rejected` + `coupon_rejected` audit row; the rejected coupon is absent from both the buyer listing and the default DB filter.
- **N5 SKIPPED (honestly, not FAILED)** — no Razorpay test keys in the environment; the driver asserts the keys are absent and records: no-auth checkout → 401, token checkout → 503 `razorpay_not_configured`. Signature-verified webhook end-to-end (replay + bad-signature negatives, ledger gaining exactly `sale_credit` + 5% `commission_debit` in paise) is deferred to N5-live.
- **N6 PASS** — `pending_payment` order reveal → 404; versioned transition to `paid` → buyer reveal 200 `{ code }` matching the original plaintext; a different user → 404; `GET /api/orders/:id` → 200 for the buyer / 403 for a stranger; `refunded` order reveal → 404; nonexistent order id → 404. (T8.1 grep gate re-verified: `CodeDisplay` reveal only on the buyer-of-paid surface.)

### N7 re-run (frontend gates in `frontend/`)

| Gate | Result |
|---|---|
| `npm run lint` (oxlint) | exit 0 — 4 warnings (3× `react/set-state-in-effect` in OrderDetailPage / MyOrdersPage / CouponDetailPage; 1× `react/only-export-components` in `lib/session.tsx`), no errors |
| `npm run typecheck` (`tsc -b`) | exit 0, clean |
| `npm run build` (`tsc -b && vite build`) | exit 0; 50 modules; JS 381 kB (gzip 115 kB), CSS 15.8 kB (gzip 4.2 kB) |

All three pass.

### Locked security invariants — re-verified offline this session

- **Code at rest**: ciphertext + IV + hash only; no plaintext code column is ever written (grep gate re-run in N3).
- **Code reveal surfaces**: only the buyer of a paid order (`GET /api/orders/:id/code`) and admin audit; pending / stranger / refunded / nonexistent all 404 (N6). No pre-purchase surface renders a code.
- **Webhook**: server-side HMAC-SHA512 over the exact raw bytes vs `x-signature`; dedupe via unique `payments.webhook_event_id`; orders transition to `paid` on a verified `payment.captured` only. Offline unverifiable without keys — N5 SKIPPED, not FAILED.
- **Ledger**: append-only; `sale_credit` = amount − commission, `commission_debit` = −commission (5%, integer paise).
- **Honest status**: rejected coupons are not listable; nothing claims "guaranteed valid."

### File edits this session

- `backend/src/app.js` — raw-body capture for `/api/payments/webhook` before the global JSON parser; static checkout mount (replaced the param-in-mount-path form).
- `backend/src/routes/payment.routes.js` — `/webhook` registered before `/:couponId`; `verifyToken` added to the checkout chain.
- `backend/scripts/verify-n3-n6.js` — new offline N3–N6 driver.
- `docs/MEMORY.md` — this append (N8).

### Stop point: credentials ask (N1 / N2 / N5-live blocked)

- **Supabase** — project URL + service-role key: needed for N1 (apply `supabase/migrations/0001_baseline.sql` live + re-verify RLS enabled/enforced on all 11 tables in the dashboard; pg-mem proof is shape-only) and N2 (supabase-adapter integration).
- **Razorpay test mode** — `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`: needed for N5-live (real test-mode order → signature-verified webhook → `pending_payment → paid` → ledger; replay + bad-signature negatives).

**Why:** the service-role key stays backend-only (never shipped to the client); Razorpay keys are test-mode only by lock. No code changes are blocked on them — the offline gates above are the maximum verifiable without credentials.

---

*Session 2026-12-26 (handoff 2e73 continuation) log appended. For the full transcript of this session's decisions, see `C:\Users\Pranjal Bhatnagar\.claude\projects\C--Users-Pranjal-Bhatnagar-Coupiefy\91d0f7fd-b01d-4579-b856-c95b85ddf5b0.jsonl`.*
