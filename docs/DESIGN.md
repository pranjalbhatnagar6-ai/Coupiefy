# Coupiefy — Design & UI

> **Version:** 1.0 (Draft for review)
> **Date:** 2026-12-25
> **Depends on:** `PRD.md` · `ARCHITECTURE.md` · `TASK/DEVELOPMENT_ROADMAP.md`
> **Uses:** Coupiefy Design System from `Coupiefy Ui/coupiefy_design_system.md` (colors, typography, spacing, motion, components)

> The design system references `components/` — that directory does **not** exist yet in the repo. This document defines the extraction, the component layout, and the 5 new screens required for the marketplace flow.

> **File layout convention:** each component lives at `frontend/src/components/<component-name>.{jsx,tsx}` and is imported from `frontend/src/components/index.js`. Each has a corresponding story/sticker file (`code.html` equivalent) in `frontend/src/components/`.

---

## 0. Design System Recap

The system live in `Coupiefy Ui/coupiefy_design_system.md`. The key tokens that must appear in the frontend `tailwind.config.js` and component layer are:

| Token | Value | Where it appears |
|---|---|---|
| `accent` | `#F21F2B` | savings callouts, brand marks, key indicators |
| `accent-text` | `#D91420` | inverse-accent text (e.g. on verified badge) |
| `accent-tint` | `#FFEDEB` | subtle background behind accent |
| `primary` | `#111111` | ink on light surfaces |
| `on-primary` | `#FFFFFF` | text on primary |
| `surface` | `#FFFFFF` | light card/surface |
| `on-surface` | `#111111` | ink on light surfaces |
| `surface-secondary` | `#F5F5F5` | muted backgrounds |
| `on-surface-muted` | `#666666` | placeholder / subtle text |
| `surface-dark` | `#080808` | dark section anchors |
| `on-surface-dark` | `#FFFFFF` | text on dark surfaces |
| `on-surface-dark-muted` | `#A3A3A3` | muted text on dark |
| `border` | `#EAEAEA` | card borders |
| `border-dark` | `#262626` | dark-section borders |
| `verified-bg` | `#DCFCE7` | verified-badge background |
| `verified-text` | `#15803D` | verified-badge text |
| `gutter-xs` | 4px | micro-padding |
| `gutter-sm` | 8px |
| `gutter-md` | 16px |
| `gutter-lg` | 24px |
| `gutter-xl` | 32px |
| `section` | 64px | section vertical rhythm |
| `page-margin` | 24px | outer page gutter |
| `display-xl` | 64px / 70px / `700` | Plus Jakarta Sans |
| `body-md` | 15px / `400` / `Instrument Sans` |
| `code-md` | 14px / `600` / `Red Hat Mono` |
| `rounded.sm` | 6px | chips, small pill |
| `rounded.DEFAULT` | 12px | buttons, inputs |
| `rounded.lg` | 20px | cards, dark bands |
| `rounded.full` | 9999px | pill buttons, search bars |
| `state-change` | 150ms / `ease-out` | all hover/press transitions |
| `surface-enter` | 220ms / `cubic-bezier(0.2,0,0,1)` | card enter/exit |

All of the above must be extracted from the UI markdown and wired into the Vite+Tailwind frontend.

---

## 1. Existing UI Screens → React Routes

The 28 mockup files in `Coupiefy Ui/stitch_coupiefy_homepage_recreation/` span 5 experience phases. Below maps each to a React route + identifies the mapping status.

| Route | UI source | Status |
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
| `/saved` | `saved_coupons` | existing |
| `/activity` | `my_activity_coupon_history` | existing |
| `/profile` | `my_profile` | existing |
| `/submit-coupon` | `submit_a_coupon` | existing (seller upload) |
| `/about` | `about_us` (Phase 4) | existing |
| `/contact` | `contact_us` (Phase 4) | existing |
| `/faq` | `faq` (Phase 4) | existing |
| `/privacy` | `privacy_policy` (Phase 4) | existing |
| `/terms` | `terms_conditions` (Phase 4) | existing |
| `/partner` | `partner_with_us` (Phase 5) | existing (merchant-portal entry) |

### 1.1 Route component mapping sketch

The **base layout** wraps every page (except auth screens) in a shell:

```
<Layout>
  <Header />
  <main className="container mx-auto p-6">
    {/* route-specific content */}
  </main>
  <Footer />
</Layout>
```

- **Header**: sticky, contains NavLinks matching the design system: `Verified Coupons`, `Exclusive Deals`, `Safe & Secure`, `Save Effortlessly`, merchant logos (`amazon`, `myntra`, `flipkart`), `Search`, `My Account` (dropdown with role-aware items).
- **Footer**: `Quick Links`, `Support`, `Follow Us`, `Stay Updated`. Copy is from the design system (§1.2 "Voice & Content Strategy").
- **container**: `1240px` center-aligned at desktop, adapts at `1024px`, `768px`, `390px`, `375px`.

> **Note:** the Header and Footer are the *only* two components that ship from day one. Every other screen's core content component is extracted from its mockup and lives in its own file under `frontend/src/pages/`.

---

## 2. Component Library — `components/` Extraction

The design system lists 4 canonical components. None exist in the repo yet — they must be created. Each component has a **sticker HTML file** (for reference and static use) and a **React version** for the SPA.

### 2.1 `button.html` sticker equivalents → React buttons

| Variant | HTML sticker name | React props |
|---|---|---|
| `button-primary` | `button-primary` | `variant="primary"` |
| `button-icon` | `button-icon` | `variant="icon"` + `icon` |
| `button-with-icon` | `button-with-icon` | `variant="with-icon"` + `icon` |
| `button-icon-only` | not listed but follows pill-full rule | `variant="icon-only"` |

All buttons:
- Pill shape (`rounded.full` = 9999px)
- `150ms` transition on `transform`, `opacity`, `background-color`
- Hover: `scale(1.02)` + `accent-bg` for primary
- Disabled: `opacity-50` + no cursor

### 2.2 `card.html` sticker equivalents → React cards

| Variant | HTML sticker name | React props |
|---|---|---|
| `card-elevated` | `card-elevated` | — |
| `card-action` | `card-action` | — |
| `card-interactive` | `card-interactive` | `onClick` handler |
| `card-interactive-2` | `card-interactive-2` | `onMouseEnter/MouseLeave` |

Card styling:
- `1px` `#EAEAEA` border
- `0 8px 24px -4px rgba(17,17,17,0.05)` ambient shadow on light
- Dark sections: solid tonal contrast (`#080808`)
- `150ms` ease-out state transitions

### 2.3 `chip.html` sticker equivalents → React chips

| Variant | HTML sticker name | React props |
|---|---|---|
| `chip-action` | `chip-action` | — |
| `chip-input` | `chip-input` | — |
| `chip-with-icon` | `chip-with-icon` | `icon` prop |

Chip basics:
- Small (`rounded.sm` = 6px) for action tags
- Medium (`rounded.DEFAULT` = 12px) for category badges
- Inline-block with `gutter-sm` (8px) horizontal spacing
- Accent red (`accent: #F21F2B`) for active/selected state

### 2.4 `searchbar.html` sticker equivalents → React search bar

| Variant | HTML sticker name | React props |
|---|---|---|
| `searchbar-standard` | `searchbar-standard` | `placeholder`, `onSearch` |
| `searchbar-with-suggestions` | `searchbar-with-suggestions` | `suggestions` array, `onSelect` |

Search bar:
- `gutter-md` (16px) internal padding
- `4px` (gutter-xs) micro-border radius on inputs
- Placeholder text color: `on-surface-muted`
- Suggestions dropdown: `max-h-60`, `overflow-y-auto`, `z-20`, `mt-2`

### 2.5 Additional components extracted from the mockups

Beyond the four design-system-listed, the following components appear across the 28 mockups and need implementation:

| Component | Appears in mockups | Purpose |
|---|---|---|
| `DealCard` | Phase 1 (explore, category, search, brand/store) | Grid item: merchant logo, title, discount badge, expiry countdown, price; click → `/coupon/:id` |
| `CountdownTimer` | Phase 1 (explore, category, search) | Reads `expires_in_seconds` from API; displays `DD:HH:MM:SS` or `"expires in Xh Ym"`; stops at 0 and shows `"Expired"` |
| `VerifiedBadge` | Phase 1 (homepage) + Phase 5 (admin) | Small pill: `verified-bg`/`verified-text`; shows `"Verified"` or `"Under Review"` or `"Unverified"` (per PRD §4.4 honest status) |
| `NavLink` | Header (all phases) | Styled router link; active state with `accent-text` underline |
| `MerchantBadge` | Phase 1 (homepage category/merchant badges) | Small rounded chip with merchant logo + slug |
| `FooterLinks` | Footer (all phases) | Three-column grid: Quick Links, Support/Follow/Stay Updated; each link underlined on hover |
| `ImageUpload` | `submit_a_coupon` (Phase 4) | Drag-drop or browse, preview, accepts `.png/.jpg/.svg`; stores to Supabase Storage, returns URL |
| `StatusChip` | `my_coupons` (new), `seller dashboard` concepts | Colored status label: `pending`, `verified`, `listed`, `sold`, `expired`, `rejected` — each with its own `accent-tint`/`verified-bg` variant |
| `RazorpayCheckout` | `checkout` (new) | Embedded Razorpay script init + callback; minimal wrapper to keep keys server-side |
| `OrderCodeReveal` | `orders` (new) | Shows the coupon code in `code-md` Red Hat Mono; copy-to-clipboard button |
| `WithdrawRequest` | `earnings` (new) | Modal: amount, OTP resend, request button; communicates with backend for withdrawal request |

> **Important:** all new components must follow the **8px micro-grid** (`gutter-xs: 4px`, `gutter-sm: 8px`, `gutter-md: 16px`, etc.) and the **motion** spec (`150ms` state-change, `220ms` surface-enter) from the design system.

---

## 3. Missing Screens — Design Spec

These 5 screens **do not exist** in the 28 mockups but are required by the MVP. Each gets a design spec below consistent with the existing language (sentence case, direct tone, `#F21F2B` accent, pill buttons, 8px grid).

### 3.1 `/checkout/:couponId` — Buyer Purchase Screen

```
Layout
  Header (role-aware: buyer sees "My Orders", seller sees "My Coupons")
  Hero / order summary
    Merchant badge (Amazon / Swiggy / etc.)
    Coupon title + short description
    Discount badge: "15% OFF" in accent (#F21F2B) on surface-secondary
    Original value: "MRP ₹2,500" (dimmed)
    Sell price: "₹400" in large type
    Note: "Coupiefy commission of ₹20 is included — no extra buyer fees"
  Razorpay Checkout CTA
    button-primary ("Pay ₹400")
  Footer
```

**Interactions:**
- "Pay ₹400" → opens Razorpay modal, disables button, shows spinner
- On success → redirect to `/orders` (or stay and show success state)
- On failure → "Payment failed. Coupon still available. Try again?"
- **Code is never shown here** — it's only revealed in `/orders` after `paid`

### 3.2 `/orders` — My Orders

```
Layout
  Header
  section(p-6)
    h2("My Orders")
    if no orders: p("No purchases yet. Start saving!")
    else: each order as OrderCard
  Footer
```

**OrderCard:**
- Merchant badge + title
- Discount + price paid (e.g. `"15% OFF — ₹400"`)
- Status badge: `verified` (green/accent-tint), `paid`, `refunded`, `expired` — each with its own styling
- Code reveal: `code-md` Red Hat Mono with a "Copy" button (visible only when `paid`)
- "Did this work?" feedback link → inline radio (Yes / No) + submit → `POST /api/orders/:id/feedback`

### 3.3 `/seller/coupons` — Seller My Coupons

```
Layout
  Header (seller nav: "My Coupons", "Earnings", "Withdraw")
  section(p-6)
    h2("My Coupons")
    status chips filter: All / Pending / Verified / Listed / Sold / Expired / Rejected
    each coupon as SellerCouponCard
  Footer
```

**SellerCouponCard:**
- Merchant, title, discount, sell price
- Status chip (colored per design system)
- "Submitted for Review" / "Approved" / "Rejected" / "Sold" label
- Delete/Edit CTA (visible only when `pending`/`rejected`)

### 3.4 `/seller/earnings` — Seller Earnings & Withdrawal

```
Layout
  Header (seller nav)
  section(p-6)
    h2("Earnings")
    summary grid
      Available: ₹XXX
      Pending (unsettled): ₹YYY
      Withdrawn: ₹ZZZ
    ledger table (append-only rows)
      type | amount | note | date
      sale credit | ₹400 | "Buyer paid" | 2026-12-20
      commission debit | ₹20 | "5% Coupiefy fee" | 2026-12-20
      refund reversal | ₹400 | "Refund issued" | 2026-12-21
    withdraw request modal
      input amount (must be ≤ available)
      OTP verify (resend link)
      button-primary ("Request Withdrawal")
  Footer
```

### 3.5 `/admin/disputes` — Admin Dispute Management

```
Layout
  Header (admin nav)
  section(p-6)
    h2("Disputes & Refunds")
    each report as DisputeCard
      merchant + coupon title
      buyer note ("Could not redeem")
      status: `pending` / `refunded` / `rejected`
      actions: Refund button, Reject button
  Footer
```

Each `DisputeCard`:
- Shows the coupon code (admin-only view — per audit-log)
- Failed-redemption note from buyer
- One-click Razorpay refund → order → `refunded` + earnings reversal
- "Mark as resolved without refund" → coupon → `listed` (if unexpired) with redemption flag

---

## 4. Code-Protection Discipline (per PRD §4.5 / §4.7)

- The coupon code field is **never** rendered in any component except `OrderCodeReveal` (and the admin audit view).
- `OrderCodeReveal` only renders when `session.user.id === order.buyer.id AND order.status === 'paid'` — enforced in the React route + backend.
- All API response handlers explicitly **omit** code fields (verified via grep in CI, see TEST_PLAN.md).
- The only way a buyer sees the code is: complete Razorpay purchase → land on `/orders/:id` → click "View code" → the component fetches `GET /api/orders/:id/code` (strictly authorized) and shows it in `code-md` with a copy button.

---

## 5. Design Tokens — What `tailwind.config.js` Must Contain

```js
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
    // Design system sticker references (kept for token consistency):
    "./coupiefy_design_system.md",
  ],
  theme: {
    extend: {
      colors: {
        accent: "#F21F2B",
        "accent-text": "#D91420",
        "accent-tint": "#FFEDEB",
        primary: "#111111",
        onPrimary: "#FFFFFF",
        surface: "#FFFFFF",
        onSurface: "#111111",
        "surface-secondary": "#F5F5F5",
        "on-surface-muted": "#666666",
        "surface-dark": "#080808",
        "on-surface-dark": "#FFFFFF",
        "on-surface-dark-muted": "#A3A3A3",
        border: "#EAEAEA",
        "border-dark": "#262626",
        "verified-bg": "#DCFCE7",
        "verified-text": "#15803D",
      },
      fontFamily: {
        display: ["Plus Jakarta Sans", "sans-serif"],
        body: ["Instrument Sans", "sans-serif"],
        mono: ["Red Hat Mono", "monospace"],
      },
      spacing: {
        "gutter-xs": "4px",
        "gutter-sm": "8px",
        "gutter-md": "16px",
        "gutter-lg": "24px",
        "gutter-xl": "32px",
        section: "64px",
        "page-margin": "24px",
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "12px",
        md: "16px",
        lg: "20px",
        full: "9999px",
      },
      transitionProperty: {
        DEFAULT: "color, background-color, border-color, text-decoration-color, opacity, transform",
        height: "height",
        spacing: "margin, padding",
      },
      transitionTimingFunction: {
        DEFAULT: "cubic-bezier(0.4, 0, 0.2, 1)",
        stateChange: "ease-out",
        surfaceEnter: "cubic-bezier(0.2, 0, 0, 1)",
      },
      transitionDuration: {
        stateChange: "150ms",
        surfaceEnter: "220ms",
      },
    },
  },
  plugins: [],
}
```

> Note: the `content` array includes `./coupiefy_design_system.md` as a one-time scan source so Tailwind picks up all the class names used in the sticker HTML files. After the first build, you can remove it if it slows compiles.

---

## 6. Checklist — What's Ready, What's Still Needed

| Item | Status |
|---|---|
| All 28 mockup screens map to routes (Section 1) | ✅ |
| Header + Footer components (shared layout) | ⬜ (write React + Tailwind per tokens) |
| DealCard + CountdownTimer + VerifiedBadge (core listing) | ⬜ |
| Chip, searchbar, button, card (from design system) | ⬜ |
| 5 new screens: checkout, My Orders, seller coupons, earnings, admin disputes | ⬜ (spec above) |
| All components follow 8px micro-grid + 150ms motion | ⬜ |
| No code field renders anywhere except `OrderCodeReveal` + admin audit | ⬜ (enforced by grep test) |
| tailwind.config.js includes design-system tokens | ⬜ |

---

*End of DESIGN.md v1.0 draft.*
