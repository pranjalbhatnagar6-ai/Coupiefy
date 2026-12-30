-- ============================================================================
-- Coupiefy Phase 3 — user account experience (saved coupons, activity, profile)
--
--   - saved_coupons : explicit buyer opt-in ("add to saved" bookmark), kept
--     separate from activity so the Saved page is a pure list.
--   - activity_events: append-only feed of buyer actions (viewed / copied /
--     redeemed / saved / purchased) shown on the Activity page.
--   - users.phone / users.avatar_url : profile fields surfaced on My Profile.
--
-- Conventions follow 0001: RLS ENABLED + FORCED on every public table,
-- no policies yet (fail-closed; per-feature policies land with their phase),
-- paise integers, ISO-8601 UTC timestamps.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- public.saved_coupons — buyer bookmarks
-- ----------------------------------------------------------------------------
create table public.saved_coupons (
  id bigserial primary key,
  buyer_id uuid not null references public.users (id) on delete cascade,
  coupon_id integer not null references public.coupons (id) on delete cascade,
  saved_at timestamptz not null default now(),
  unique (buyer_id, coupon_id)
);

alter table public.saved_coupons enable row level security;
alter table public.saved_coupons force row level security;

create index idx_saved_coupons_buyer on public.saved_coupons (buyer_id);

-- ----------------------------------------------------------------------------
-- public.activity_events — append-only buyer activity feed
-- ----------------------------------------------------------------------------
create table public.activity_events (
  id bigserial primary key,
  buyer_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('viewed', 'copied', 'redeemed', 'saved', 'purchased')),
  coupon_id integer references public.coupons (id) on delete set null,
  merchant_id integer references public.merchants (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.activity_events enable row level security;
alter table public.activity_events force row level security;

create index idx_activity_events_buyer on public.activity_events (buyer_id, created_at desc);

-- ----------------------------------------------------------------------------
-- public.users — profile additions (My Profile page)
-- ----------------------------------------------------------------------------
alter table public.users add column phone text;
alter table public.users add column avatar_url text;
