#!/usr/bin/env node
// scripts/suite/check-achievement.js — the achievement screen carries the short congratulation only.
//
// Canonical source. sync-whole-files.js copies it to scripts/checks/check-achievement.js of every
// app that has the achievement screen (assets/js/feedback.js, assets/js/feedback.js), so each app checks
// itself in its own lint with no dependency on apptonomia.
//
// The suite standard (the celebrate block, scripts/suite/celebrate.js): App.feedback.celebrate(
// message, after, goal) shows a congratulation, the progress line and "A por más". The explanation
// and its list belong on the page, never in the achievement message.
//
// For every App.feedback.celebrate(...) call in the app's code it reads the first argument. When
// that argument is a plain variable, it reads the last value assigned to the variable in the same
// file. A value that names an explanation (explain…, a list, sorted, rowText) is a failure.
// Tests, scripts and docs are not app code and are not read.
//
// Usage:
//   node scripts/checks/check-achievement.js                 # the app this file sits in (copy)
//   node scripts/suite/check-achievement.js --app <dir>      # any app root (canonical)
//
// Node only, no dependencies. Exit code 1 when any call carries the explanation.

'use strict';

const fs = require('fs');
const path = require('path');

/* Folders that are not app code. */
const SKIPPED_DIRS = new Set([
  'node_modules', 'tests', 'test-results', 'scripts', 'doc', 'graphify-out', 'coverage', 'dist',
]);

/* Names that carry an explanation, not a congratulation. */
const EXPLANATION = /explain|\blist\b|\bsorted\b|rowText/i;

function walkJs(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) walkJs(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

/* The first argument of the call whose arguments start at `open` (the index just after its
   "("). Stops at the first comma or closing bracket outside any nested bracket. */
function firstArgument(src, open) {
  let depth = 0;
  let i = open;
  for (; i < src.length; i += 1) {
    const c = src[i];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) break;
      depth -= 1;
    } else if (c === ',' && depth === 0) break;
  }
  return src.slice(open, i).trim();
}

/* The value last assigned to `name` in this file (`name = value;`), or '' when none. */
function lastAssignment(src, name) {
  const re = new RegExp(`(?:^|[^\\w$.])${name}\\s*=(?!=)\\s*([^;]+);`, 'g');
  let value = '';
  let m;
  while ((m = re.exec(src)) !== null) value = m[1];
  return value;
}

function checkApp(root) {
  const failures = [];
  let checks = 0;
  for (const file of walkJs(root, [])) {
    checks += 1;
    const src = fs.readFileSync(file, 'utf8');
    const call = /\bcelebrate\(/g;
    let m;
    while ((m = call.exec(src)) !== null) {
      const arg = firstArgument(src, m.index + m[0].length);
      const message = /^[A-Za-z_$][\w$]*$/.test(arg) ? (lastAssignment(src, arg) || arg) : arg;
      if (EXPLANATION.test(message)) {
        const line = src.slice(0, m.index).split('\n').length;
        const rel = path.relative(root, file).split(path.sep).join('/');
        failures.push(`${rel}:${line}: the achievement message (celebrate) carries the explanation; `
          + 'only the short congratulation goes there (feedback.success, core.roundComplete…). '
          + 'The explanation stays on the page.');
      }
    }
  }
  return { checks, failures };
}

function main(argv) {
  const appIndex = argv.indexOf('--app');
  let root;
  if (appIndex !== -1) {
    root = path.resolve(argv[appIndex + 1]);
  } else {
    /* The copy sits in <app>/scripts/checks; the canonical sits in apptonomia/scripts/suite and
       needs --app. */
    if (path.basename(__dirname) === 'suite') {
      console.error('check-achievement: the canonical file needs --app <dir>');
      return 1;
    }
    root = path.resolve(__dirname, '..', '..');
  }
  const { checks, failures } = checkApp(root);
  if (failures.length) {
    failures.forEach((f) => console.log(`FAIL ${f}`));
    console.log(`\n${failures.length} failure(s) in ${checks} files`);
    return 1;
  }
  console.log(`OK (${checks} checks)`);
  return 0;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { checkApp, firstArgument, lastAssignment };
