-- ============================================================================
-- 0003 — Add eligibility, max_discount, terms_conditions to public.coupons
-- ============================================================================
-- Migration for Task 2 seller coupon upload: new columns that support the
-- upload coupon form (eligibility enum, max discount cap, T&C) and ensure
-- the schema stays in sync between memory adapter and Supabase.
-- ----------------------------------------------------------------------------
alter table public.coupons add column if not exists eligibility text
  check (eligibility in ('all_users','new_users','existing_users','first_transaction'));
alter table public.coupons add column if not exists max_discount integer;  -- basis points (0-10000), 7000 = 70%
alter table public.coupons add column if not exists terms_conditions text;