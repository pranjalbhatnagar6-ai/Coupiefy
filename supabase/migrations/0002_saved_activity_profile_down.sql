-- ============================================================================
-- Coupiefy Phase 3 — revert (drop everything created by
-- 0002_saved_activity_profile.sql), in reverse dependency order.
-- ============================================================================

drop table if exists public.activity_events;
drop table if exists public.saved_coupons;

alter table public.users drop column avatar_url;
alter table public.users drop column phone;
