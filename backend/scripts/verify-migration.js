'use strict';

/**
 * `npm run verify:migration` — gate G2 (local half).
 *
 * This environment has no local Postgres/Supabase CLI, so RLS cannot be
 * exercised against a real engine. What this script proves locally:
 *
 *   1. APPLY — every statement of supabase/migrations/0001_baseline.sql
 *      executes under pg-mem (DDL + FK syntax + seed data all valid),
 *      against a stub `auth.users` table that stands in for the Supabase
 *      Auth schema.
 *   2. RLS (static) — the migration text enables AND forces row-level
 *      security on all 11 public tables. A real RLS check must still run
 *      against Supabase after the project is created (recorded in
 *      docs/MEMORY.md).
 *   3. REVERT — 0001_baseline_down.sql drops every table cleanly.
 *
 * Any failure exits non-zero.
 */

const fs = require('node:fs');
const path = require('node:path');

const { newDb } = require('pg-mem');

const MIG_DIR = path.join(__dirname, '..', '..', 'supabase', 'migrations');
const UP = path.join(MIG_DIR, '0001_baseline.sql');
const DOWN = path.join(MIG_DIR, '0001_baseline_down.sql');

/** All 11 public tables the baseline creates (RLS must be ON+forced). */
const TABLES = [
  'users',
  'categories',
  'merchants',
  'coupons',
  'orders',
  'payments',
  'earnings',
  'withdrawals',
  'audit_log',
  'verification_feedback',
  'otp_codes',
];

let failures = 0;
function check(label, ok, detail) {
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(`  [${mark}] ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures += 1;
}

/** Split a migration into executable statements (this file has no
 *  dollar-quoted bodies or semicolons inside literals). */
function statements(sqlFile) {
  const raw = fs.readFileSync(sqlFile, 'utf8');
  return raw
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** pg-mem's query() returns a pg-shaped result ({rows, rowCount}); this
 *  wrapper yields the plain row array (empty for DDL). */
function rows(pg, sql) {
  return pg.query(sql).rows || [];
}

function runStatements(pg, sqlFile) {
  const results = { ok: 0, skipped: 0, failed: 0, errors: [] };
  for (const stmt of statements(sqlFile)) {
    try {
      pg.query(stmt);
      results.ok += 1;
    } catch (err) {
      // Row-level security has no local engine semantics under pg-mem;
      // its correctness is proven statically below and on Supabase.
      if (/row level security/i.test(stmt)) {
        results.skipped += 1;
      } else {
        results.failed += 1;
        results.errors.push(`${stmt.slice(0, 80)}... -> ${err.message}`);
      }
    }
  }
  return results;
}

function main() {
  const upSql = fs.readFileSync(UP, 'utf8');
  const db = newDb();
  const pg = db.public; // schema handle: .query(), .listTables(), .getTable()

  // ---- Stand in for Supabase Auth (auth.users is a Supabase concept) ----
  pg.query('create schema auth');
  pg.query('create table auth.users (id uuid primary key, email text)');

  // ---- 1. APPLY ---------------------------------------------------------
  console.log('apply: ' + path.relative(process.cwd(), UP));
  const up = runStatements(pg, UP);
  check(
    'up-migration applied',
    up.failed === 0,
    `${up.ok} statements ok, ${up.skipped} RLS alters deferred to Supabase`
  );
  for (const e of up.errors) {
    console.error('    ' + e);
  }

  // ---- Seed data landed --------------------------------------------------
  const cats = rows(pg, 'select count(*) as n from public.categories');
  check(
    'seed: 8 categories (PRD §4.3)',
    cats.length === 1 && Number(cats[0].n) === 8,
    `count=${cats[0] ? cats[0].n : 0}`
  );
  const merch = rows(
    pg,
    'select count(*) as n from public.merchants m join public.categories c on c.id = m.category_id'
  );
  check(
    'seed: 10 merchants, all FK-resolved to categories',
    merch.length === 1 && Number(merch[0].n) === 10,
    `count=${merch[0] ? merch[0].n : 0}`
  );

  // ---- 2. RLS (static) ----------------------------------------------------
  console.log('rls: static check over migration text');
  for (const t of TABLES) {
    const enabled = new RegExp(
      `alter table public\\.${t} enable row level security\\s*;?`,
      'i'
    ).test(upSql);
    const forced = new RegExp(
      `alter table public\\.${t} force row level security\\s*;?`,
      'i'
    ).test(upSql);
    check(`public.${t} RLS enabled+forced (in migration text)`, enabled && forced);
  }

  // ---- 3. REVERT -----------------------------------------------------------
  console.log('revert: ' + path.relative(process.cwd(), DOWN));
  const down = runStatements(pg, DOWN);
  check(
    'down-migration applied',
    down.failed === 0,
    `${down.ok} statements ok, ${down.skipped} RLS alters deferred`
  );
  for (const e of down.errors) {
    console.error('    ' + e);
  }
  const remaining = TABLES.filter(
    (t) => db.public.listTables().some((x) => x.name === t)
  );
  check(
    'all 11 public tables dropped',
    remaining.length === 0,
    remaining.length ? 'still present: ' + remaining.join(', ') : 'none remain'
  );

  // ---- Summary ------------------------------------------------------------
  if (failures > 0) {
    console.error(`\nG2 LOCAL: FAIL (${failures} check(s) failed)`);
    process.exit(1);
  }
  console.log('\nG2 LOCAL: PASS (DDL applies+reverts under pg-mem; RLS text verified ON+FORCED on all 11 tables)');
  console.log(
    'note: actual RLS enforcement must be re-verified on the live Supabase project after creation'
  );
}

main();
