-- ============================================================================
-- 0004 — Pricing v2: cashback/combined coupon types + cashback benefit fields
-- ============================================================================
-- Extends the pricing engine spec: 4 coupon types (fixed, percent, cashback,
-- combined). The instant-portion value of a 'combined' coupon still lives in
-- discount_value; discount_value_type records which convention applies
-- ('percent' = basis points, 'fixed' = paise) when discount_type is
-- 'combined' (for fixed/percent types the column is null — the type itself
-- is the convention).
--
-- Cashback is a SEPARATE benefit from the instant discount:
--   cashback_value     paise (flat) or basis points (percent), per cashback_type
--   cashback_type      'percent' | 'flat'
--   cashback_conditions required T&C text; the cashback portion counts as
--                      verified only when this is non-empty
--   cashback_max       optional paise cap on the cashback benefit
-- ----------------------------------------------------------------------------

-- 1. Extend discount_type to the 4 supported types.
--    The baseline inline CHECK is auto-named coupons_discount_type_check.
alter table public.coupons drop constraint if exists coupons_discount_type_check;
alter table public.coupons
  add constraint coupons_discount_type_check
  check (discount_type in ('fixed', 'percent', 'cashback', 'combined'));

-- 2. New columns.
alter table public.coupons add column if not exists discount_value_type text
  check (discount_value_type in ('percent', 'fixed'));
alter table public.coupons add column if not exists cashback_value integer;
alter table public.coupons add column if not exists cashback_type text
  check (cashback_type in ('percent', 'flat'));
alter table public.coupons add column if not exists cashback_conditions text;
alter table public.coupons add column if not exists cashback_max integer;
