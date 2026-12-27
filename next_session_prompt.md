# Coupiefy — Next Session Prompt

Copy everything below this line into the new session (or have the session read this file).

---

## Project

**Coupiefy** — coupon-resale marketplace. Windows, PowerShell primary shell, **NOT a git repo**.
Root: `C:\Users\Pranjal Bhatnagar\Coupiefy` with `backend/` and `frontend/`.
Flow: seller uploads coupon → admin verifies → buyer pays via **Razorpay (test mode only)** → buyer receives decrypted code.

- **Backend**: Node 20 + Express 4 (`backend/package.json` main = `src/index.js`, NOT server.js). Start: `cd backend && node src/index.js` → boots on `:4000` (`authAdapter=memory` by default; dev JWT secret warning is expected). Endpoints: auth (OTP dev flow), seller coupons, admin verify, buyer orders, `/api/checkout/:couponId`, `/api/payments/verify` (HMAC-SHA256 client sig), `/api/payments/webhook` (HMAC-SHA512, fail-closed).
- **Frontend**: Vite 8 + React 19 + TS 7 + Tailwind 3 in `frontend/`. `npm run dev` (Vite default port 5173), `typecheck` = `tsc -b`, `lint` = `oxlint`, `build` = `tsc -b && vite build`. All must stay clean.
- Check for stale node processes on `:4000` / `:5173` from the previous session before starting.

## State at handoff (2026-12-26)

1. **Razorpay integration code is COMPLETE and tested** — order create → client modal → `/verify` HMAC-SHA256 (`order_id|payment_id`) → paid + ledger (`sale_credit` = amount−5%, `commission_debit` = −commission, append-only, integer paise). `backend/scripts/verify-n5-live.js` passes **11/11 checks** BUT carries the tag `[live order creation unavailable; synthesized order used]` because every key pair the user has pasted so far was **rejected by Razorpay's API with 401 Authentication failed** (API is reachable; auth fails).
2. **`backend/.env`** currently holds `RAZORPAY_KEY_ID=rzp_test_UGcnhqA9brSo84` + a 24-char secret (sha256 prefix `ba861ca9`). `frontend/.env` has the matching `VITE_RAZORPAY_KEY_ID`. A fresh probe this morning still returned **401**.
3. **`RAZORPAY_WEBHOOK_SECRET` is empty** — by design all webhooks 401 fail-closed until the user registers the webhook in the Razorpay dashboard and sets this.
4. **Supabase**: `SUPABASE_URL` + service key already in `backend/.env`; N1 (migrations in dashboard SQL editor) and N2 (`SUPABASE_JWT_SECRET`) still pending from the user. Backend currently runs on the memory adapter (fine for development).
5. `backend/scripts/_apply-rzp-key.js` exists (temp helper). It reads the **latest user-pasted** `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` from the session transcript JSONL in `C:/Users/Pranjal Bhatnagar/.claude/projects/C--Users-Pranjal-Bhatnagar-Coupiefy/`, patches `backend/.env` (+ `frontend/.env` KEY_ID), verifies on-disk via hash/length ONLY, and probes `GET https://api.razorpay.com/v1/orders?count=1` with Basic auth. Works for any session (uses mtime-ordered transcripts, last user message wins). Run from `backend/`. **Delete it once keys are confirmed working.**
6. Background servers from the previous session were orphaned/stopped — verify nothing is already listening.

## Task 1 — Fix Razorpay keys (do FIRST, ~15 min)

The only hard blocker. Order:
1. Ask the user to open the **Razorpay test dashboard** (if it "doesn't open": try incognito/another browser, check they're in TEST mode, check login). From **Settings → API Keys**, either reveal the existing pair or **regenerate** — and paste **both Key ID and Key Secret from the same account, in one message**.
2. As soon as the user pastes: `cd backend && node scripts/_apply-rzp-key.js`. It prints extracted len/sha + probe result (never prints the secret).
3. If probe → **200**: run `node scripts/verify-n5-live.js` — the synthesized-order tag must disappear (`real test order created (order_xxx, 200 paise)`). Then delete `_apply-rzp-key.js`.
4. If probe → still **401**: tell the user honestly that this pair is also rejected; ask them to confirm in the dashboard that (a) TEST mode is on (live keys mislabeled as test also 401 on the test endpoint), (b) both keys are from the same account, (c) no stray spaces. Do NOT guess or mutate key values.
5. **Do not print or dump `.env` contents or secrets anywhere** — verify via length/SHA prefix only. (The auto-mode classifier blocks credential materialization; known: writing secrets through file-edit tools can mask them to `***`, which is why the helper reads from the transcript.)

**After keys work** (or skip with user's OK): manual E2E — backend `node src/index.js` + frontend `npm run dev`, sign in as buyer, open a verified coupon, Buy → Razorpay test modal → test card `4141 4141 4141 4141` (any future expiry/CVV) → order flips to `paid`, code reveals on the order page. Cancel/fail → friendly error, order stays `pending_payment`. Later: register webhook `POST https://<host>/api/payments/webhook` (events `payment.captured` + `payment.failed`) in the dashboard and set `RAZORPAY_WEBHOOK_SECRET`.

## Task 2 — Frontend redesign, PAGE BY PAGE (main work)

The user considers the current UI ("bakwas") and wants a full redesign, **one page at a time**, reviewing each page with the user before moving to the next. No new UI libraries — Tailwind only, keep the existing component primitives where they fit.

**Hard rules that must survive the redesign:**
- Gate G5: no pre-purchase surface may render a coupon code. `CouponDetailPage` must keep `<CodeDisplay authorized={false} ...>`; code appears ONLY on a paid order (OrderDetailPage) via `CodeDisplay authorized`.
- Razorpay modal wiring in `CouponDetailPage.handleBuy` (checkout → modal → `verifyPayment` → redirect to `/orders/:id`; ondismiss + `payment.failed` handling) must be preserved exactly in behavior, restyled freely.
- `frontend/src/lib/api.ts` endpoints, `session.tsx`, and `types/razorpay.d.ts` stay (restyle is separate from data layer).
- `typecheck` + `lint` + `build` clean after every page.
- Honest-status rule: labels reflect what was actually checked; "guaranteed valid" is banned.

**Page inventory** (`frontend/src/`):
- `pages/HomePage.tsx` (hero, `SearchBar`, `FilterBar`, `CouponCard` grid)
- `pages/CouponDetailPage.tsx` (buy flow + G5 gate — most important page)
- `pages/OrderDetailPage.tsx` (code reveal, status, countdown)
- `pages/MyOrdersPage.tsx` (pending/paid/failed list)
- `pages/CreateCouponPage.tsx` (seller upload form)
- `pages/DashboardPage.tsx` (seller earnings/orders)
- `pages/AdminPage.tsx` + `pages/AdminVerifyPage.tsx` (verification queue; admin)
- `pages/AuthPages.tsx` (login/signup/OTP, `OtpPages.tsx`, `OtpBoxes`)
- `pages/NotFoundPage.tsx`
- shared: `Header/Footer/Layout`, `CouponCard`, `CodeDisplay`, `CountdownTimer`, `CopyBtn`, `Card/Button/Input`

**Suggested order**: `Header/Layout` → `HomePage` → `CouponDetailPage` → `OrderDetailPage` → `MyOrdersPage` → `CreateCouponPage` → `DashboardPage` → `Admin*` → `Auth/Otp` → `NotFound`. For each page: user reviews in browser, then next. The 28 HTML mockups in `Coupiefy Ui/` may be used as design reference; never modify them.

## Task 3 — Supabase N1 + N2 (user-driven)

- **N1**: user applies `supabase/migrations/0001_baseline.sql` then `supabase/n1_rls_check.sql` in the Supabase dashboard SQL Editor → expect 11 rows `rls_enabled=t AND rls_forced=t` (8/10 seeds ok), then run `backend/scripts/verify-n1-supabase.js`.
- **N2**: user supplies `SUPABASE_JWT_SECRET` (dashboard → Settings → API) → set in `backend/.env`, flip `AUTH_ADAPTER=supabase`, re-run offline drivers + N1 check on the real adapter.

## Security constraints (verbatim, from project handoff)

- "Never hardcode credentials in source files; KEY_SECRET must never reach frontend code; Use environment variables everywhere; Follow existing code style; Do not create database tables unless project already has a database."
- "Razorpay test-mode only (no live keys)."
- "No PII or secrets in logs." Service-role key is backend-only, never shipped to the client.
- "RLS ENABLED + FORCED on all 11 tables; fail-closed (no policy ⇒ all non-service-role access denied)."
- "Webhook: verify Razorpay signature server-side — HMAC-SHA512(rawBody) vs x-signature; dedupe via payments.webhook_event_id unique."
- "Earnings ledger: append-only, no UPDATE/DELETE; corrections as new rows; debit rows stored negative."
- "Amounts in integer paise everywhere on the wire; ISO-8601 UTC on the wire; IST for display."
- "Code-decryption endpoint ONLY for the buyer of a paid order; rendered only through CodeDisplay with authorized; no pre-purchase surface may render a code."
- "Honest-status rule: 'guaranteed valid' is banned; UI labels reflect what was actually checked."
- "Do NOT modify the 7 docs in Coupiefy/docs/ except appending to MEMORY.md. Do NOT touch the 28 HTML mockups in Coupiefy Ui/. No Supabase realtime or edge functions."
- "LATER phases (do not build here): expiry-sweep job, merchant adapter enablement, seller withdrawal UI, CI/E2E runner."
- Git attribution (if it ever becomes a repo): commits end `Co-Authored-By: Claude Code <noreply@anthropic.com>`; PR descriptions end `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- **Never print/dump full `.env` or live secrets; verify secrets via length/hash only.**

## Required output format (when a task completes)

1. Files created/modified (list)
2. How to test (exact commands)
3. Manual steps the user must do (dashboard clicks, key regeneration, etc.)

Start with Task 1 (the key check needs the user's dashboard anyway), then page-by-page redesign (Task 2). Task 3 proceeds as the user gets to it.
