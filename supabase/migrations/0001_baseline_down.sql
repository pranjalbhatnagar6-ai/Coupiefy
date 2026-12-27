-- ============================================================================
-- Coupiefy baseline — revert (drop everything created by 0001_baseline.sql)
-- Drops in reverse dependency order.
-- ============================================================================

drop table if exists public.otp_codes;
drop table if exists public.verification_feedback;
drop table if exists public.audit_log;
drop table if exists public.withdrawals;
drop table if exists public.earnings;
drop table if exists public.payments;
drop table if exists public.orders;
drop table if exists public.coupons;
drop table if exists public.merchants;
drop table if exists public.categories;
drop table if exists public.users;
