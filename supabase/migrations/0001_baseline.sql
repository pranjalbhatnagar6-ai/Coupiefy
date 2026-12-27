-- ============================================================================
-- Coupiefy baseline schema (roadmap Phase 0)
--
--   - all application data lives in public.*, with row-level security
--     ENABLED + FORCED on every table (ARCHITECTURE §4 "RLS" locked rule:
--     FORCE ROW LEVEL SECURITY ON all tables; no direct PostgREST writes;
--     the service-role key, which bypasses RLS, is backend-only and is
--     never shipped to the client).
--   - Status enums are TEXT + CHECK constraints (data, not code) so the
--     same files verify locally under pg-mem and apply on Supabase.
--   - Coupons already carry the code-protection columns (code_ciphertext,
--     code_iv, code_hash) per the locked decision: they are created now
--     but unused — AES-256-GCM encryption lands in the upload phase.
--   - No RLS policies are defined in the baseline: with RLS enabled and
--     no policies, every non-service-role access is denied (fail-closed).
--     Per-feature policies land with their phases (buyer order reads,
--     admin audit reads, etc.).
--
-- Money is integer paise everywhere; timestamps are ISO-8601 UTC.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- public.users — application profile extending Supabase Auth identities
-- ----------------------------------------------------------------------------
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  risk_score integer not null default 0,
  status text not null default 'active' check (status in ('active', 'suspended', 'deleted')),
  email_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;
alter table public.users force row level security;

-- ----------------------------------------------------------------------------
-- public.categories — PRD §4.3 (data, not code; extensible by admins)
-- ----------------------------------------------------------------------------
create table public.categories (
  id bigserial primary key,
  name text not null unique,
  slug text not null unique,
  description text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;
alter table public.categories force row level security;

-- ----------------------------------------------------------------------------
-- public.merchants — PRD §4.3 (data, not code; extensible by admins)
-- ----------------------------------------------------------------------------
create table public.merchants (
  id bigserial primary key,
  name text not null,
  slug text not null unique,
  category_id integer not null references public.categories (id) on delete restrict,
  logo_url text,
  verification_methods text[] not null default array['rule_based','manual'],
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.merchants enable row level security;
alter table public.merchants force row level security;

-- ----------------------------------------------------------------------------
-- public.coupons — seller-submitted deals
--
-- Code protection (TEST_PLAN T8.1 / SECURITY): the plaintext coupon code
-- exists in exactly two places — the GET /orders/:id/code handler and the
-- admin audit view. The wire/DB only ever holds ciphertext columns:
--   code_ciphertext / code_iv / code_hash
-- which are created NOW (locked decision) and left unused until the
-- upload phase ships AES-256-GCM. Nothing in listings, logs or APIs may
-- return a code.
-- ----------------------------------------------------------------------------
create table public.coupons (
  id bigserial primary key,
  seller_id uuid not null references public.users (id) on delete restrict,
  merchant_id integer not null references public.merchants (id) on delete restrict,
  code_encrypted bytea,
  code_ciphertext text,
  code_iv text,
  code_hash text,
  title text not null,
  description text,
  discount_type text not null check (discount_type in ('fixed', 'percent')),
  discount_value integer not null,             -- paise (fixed) or basis points (percent)
  original_value integer,                     -- paise, where applicable
  min_purchase integer,                       -- paise, where applicable
  restrictions text,
  applicable_to text,
  expiry_at timestamptz not null,
  sell_price integer not null check (sell_price > 0),   -- paise
  evidence_image_url text,
  status text not null default 'pending'
    check (status in ('pending','verified','under_review','rejected','listed','sold','expired','refunded')),
  verification_status jsonb not null default '{}'::jsonb,
  fraud_flags jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.coupons enable row level security;
alter table public.coupons force row level security;

-- ----------------------------------------------------------------------------
-- public.orders — buyer purchases
-- ----------------------------------------------------------------------------
create table public.orders (
  id bigserial primary key,
  buyer_id uuid not null references public.users (id) on delete restrict,
  coupon_id integer not null references public.coupons (id) on delete restrict,
  seller_id uuid not null references public.users (id) on delete restrict,
  amount integer not null check (amount > 0),   -- paise
  commission integer not null check (commission >= 0),  -- paise (5% of sell_price)
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','refunded','cancelled','payment_failed')),
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_signature text,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;
alter table public.orders force row level security;

-- ----------------------------------------------------------------------------
-- public.payments — webhook evidence (idempotency via webhook_event_id)
-- ----------------------------------------------------------------------------
create table public.payments (
  id bigserial primary key,
  order_id integer not null references public.orders (id) on delete restrict,
  webhook_event_id text not null unique,
  amount integer not null,
  status text not null default 'received',
  raw jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;
alter table public.payments force row level security;

-- ----------------------------------------------------------------------------
-- public.earnings — append-only seller ledger (corrections are new rows)
-- ----------------------------------------------------------------------------
create table public.earnings (
  id bigserial primary key,
  seller_id uuid not null references public.users (id) on delete restrict,
  order_id integer references public.orders (id) on delete set null,
  type text not null
    check (type in ('sale_credit','commission_debit','refund_reversal','withdrawal_debit','adjustment')),
  amount integer not null,   -- paise; debit rows stored negative
  note text,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.earnings enable row level security;
alter table public.earnings force row level security;

-- ----------------------------------------------------------------------------
-- public.withdrawals — seller payouts
-- ----------------------------------------------------------------------------
create table public.withdrawals (
  id bigserial primary key,
  seller_id uuid not null references public.users (id) on delete restrict,
  amount integer not null check (amount > 0),   -- paise
  status text not null default 'requested'
    check (status in ('requested','approved','settled','rejected')),
  requested_at timestamptz not null default now()
);

alter table public.withdrawals enable row level security;
alter table public.withdrawals force row level security;

-- ----------------------------------------------------------------------------
-- public.audit_log — append-only; completeness per SECURITY D
-- ----------------------------------------------------------------------------
create table public.audit_log (
  id bigserial primary key,
  actor_id uuid,
  action text not null,
  target_type text,
  target_id text,
  payload jsonb,
  ip text,
  created_at timestamptz not null default now()
);

alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;

-- ----------------------------------------------------------------------------
-- public.verification_feedback — buyer redemption reports
-- ----------------------------------------------------------------------------
create table public.verification_feedback (
  id bigserial primary key,
  order_id integer not null references public.orders (id) on delete restrict,
  buyer_id uuid not null references public.users (id) on delete restrict,
  result text not null check (result in ('success','failure')),
  note text,
  created_at timestamptz not null default now()
);

alter table public.verification_feedback enable row level security;
alter table public.verification_feedback force row level security;

-- ----------------------------------------------------------------------------
-- public.otp_codes — short-TTL email OTPs (signup + password reset)
--
-- No PII at rest: keyed on an email hash and the OTP's SHA-256 hash.
-- Policy (SECURITY A): 6 digits, single-use, 10-minute TTL, max 3
-- attempts; expired rows are swept by the otpExpiry job (Phase 1 jobs).
-- ----------------------------------------------------------------------------
create table public.otp_codes (
  id bigserial primary key,
  user_id uuid references public.users (id) on delete cascade,
  email_hash text not null,
  code_hash text not null,
  kind text not null default 'signup' check (kind in ('signup', 'reset')),
  attempts integer not null default 0 check (attempts <= 3),
  used_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.otp_codes enable row level security;
alter table public.otp_codes force row level security;

create index idx_otp_codes_lookup
  on public.otp_codes (email_hash, kind, expires_at);

-- ============================================================================
-- Seed data (PRD §4.3) — categories and the initial merchant catalogue.
-- Migrations run exactly once; plain inserts are safe.
-- ============================================================================

insert into public.categories (name, slug, description, sort_order) values
  ('Payments',       'payments',       'Wallets, UPI and payment apps',           1),
  ('Food',           'food',           'Food delivery and restaurants',           2),
  ('Transportation', 'transportation', 'Ride-hailing and travel transport',      3),
  ('Shopping',       'shopping',       'Retail and marketplaces',                4),
  ('Travel',         'travel',         'Flights, rail, hotels and cabs',         5),
  ('Movies',         'movies',         'Cinema and streaming',                   6),
  ('Entertainment',  'entertainment',  'Events, games and experiences',          7),
  ('Other',          'other',          'Anything that does not fit above',       8);

insert into public.merchants (name, slug, category_id, verification_methods)
select 'GPay',     'gpay',     id, array['api','rule_based','manual'] from public.categories where slug = 'payments';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Paytm',    'paytm',    id, array['rule_based','manual']          from public.categories where slug = 'payments';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Zomato',   'zomato',   id, array['api','rule_based','manual']    from public.categories where slug = 'food';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Swiggy',   'swiggy',   id, array['api','rule_based','manual']    from public.categories where slug = 'food';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Ola',      'ola',      id, array['rule_based','manual']          from public.categories where slug = 'transportation';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Uber',     'uber',     id, array['rule_based','manual']          from public.categories where slug = 'transportation';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Amazon',   'amazon',   id, array['rule_based','manual']          from public.categories where slug = 'shopping';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Flipkart', 'flipkart', id, array['rule_based','manual']          from public.categories where slug = 'shopping';
-- Two "Other" catalogue examples (PRD §4.3 extensibility)
insert into public.merchants (name, slug, category_id, verification_methods)
select 'BookMyShow',  'bookmyshow',  id, array['rule_based','manual']    from public.categories where slug = 'entertainment';
insert into public.merchants (name, slug, category_id, verification_methods)
select 'Cleartrip',   'cleartrip',   id, array['api','rule_based','manual'] from public.categories where slug = 'travel';
