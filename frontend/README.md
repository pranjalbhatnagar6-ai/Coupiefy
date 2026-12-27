# Coupiefy — Frontend (Phase 1)

Vite + React 19 + TypeScript + Tailwind CSS v3 frontend for Coupiefy. Phase 1 is
frontend setup: design tokens, base components, and the full route structure —
no backend, no payments, no auth logic.

## Scripts

| Command               | What it does                              |
| --------------------- | ----------------------------------------- |
| `npm run dev`         | Start the Vite dev server (gate G1)       |
| `npm run build`       | Type-check (`tsc -b`) then production build |
| `npm run typecheck`   | Type-check only (`tsc -b`, gate G8)       |
| `npm run lint`        | Run oxlint (gate G7)                      |
| `npm run preview`     | Preview the production build locally      |

## Routes

All routes live under one `Layout` (dark pill header + footer + `max-w-container` main):

- `/` — homepage: hero + search, value props, filter chips, coupon-card grid, "How It Works"
- `/login`, `/signup` — auth page structure only (no auth logic yet)
- `/dashboard` — placeholder: saved coupons / my activity / profile
- `/coupons/create` — seller upload form (PRD §4.2 fields, structure only)
- `/coupons/:id` — coupon detail; code is **hidden** pre-purchase, "Buy" button is a placeholder
- `/my-orders` — current (mock session) user's orders; codes revealed only for paid, buyer-owned orders
- `/orders/:id` — order detail; code revealed **only** when the order belongs to the mock session user and is `paid`; 403 state otherwise
- `/admin`, `/admin/coupons/:id/verify` — placeholders
- `*` — 404

## Code-security model (gate G5)

Coupon codes exist only as mock values in `src/lib/mockData.ts` (they simulate the
encrypted, server-side codes). No pre-purchase surface renders a code — cards and the
coupon detail page show the masked `CodeDisplay` placeholder. The real code path is
buyer-owned + paid order pages, gated on `order.buyer.id === MOCK_SESSION_USER_ID`
(see `MyOrdersPage` / `OrderDetailPage`, TEST_PLAN T8.1).

## Design tokens

`tailwind.config.js` holds the Coupiefy design system (see `coupiefy_design_system.md`
in `Coupiefy/docs/`): accent `#F21F2B`, gray surface set, Plus Jakarta Sans /
Instrument Sans / Red Hat Mono, 8px-grid `gutter-*`/`section` spacing, and a 1240px
`max-w-container`.

## What's intentionally missing (later phases)

- No API calls, Supabase, or real auth — the mock session user stands in for it
- No Razorpay / payment flow — the "Buy" button is inert
- No state management beyond plain React state
- No backend of any kind (this repo is frontend-only)
