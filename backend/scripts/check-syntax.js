'use strict';

/**
 * `npm run lint` — no external linter in this phase; run `node --check`
 * over every JS file under src/ and scripts/ and fail on the first error.
 */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const roots = ['src', 'scripts'].map((d) => path.join(__dirname, '..', d));

const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) files.push(full);
  }
}
for (const root of roots) walk(root);

let failed = 0;
for (const file of files) {
  const res = spawnSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  if (res.status !== 0) {
    failed += 1;
    console.error(`[lint] SYNTAX ERROR: ${path.relative(process.cwd(), file)}`);
    process.stderr.write(res.stderr.toString());
  }
}

if (failed > 0) {
  console.error(`[lint] ${failed}/${files.length} file(s) failed syntax check`);
  process.exit(1);
}
console.log(`[lint] ${files.length} file(s) passed syntax check`);
