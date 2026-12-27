-- N1 dashboard check — run in Supabase SQL Editor AFTER applying
-- supabase/migrations/0001_baseline.sql to the live project.
--
-- Expected: 11 rows, ALL rls_enabled = t AND rls_forced = t
select c.relname
     , c.relrowsecurity    as rls_enabled
     , c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;

-- Seed sanity (expected: 8 categories, 10 merchants)
select 'categories' as tbl, count(*) from public.categories
union all
select 'merchants',  count(*) from public.merchants;
