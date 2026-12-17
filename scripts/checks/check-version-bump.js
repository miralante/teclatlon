#!/usr/bin/env node
/*
 * scripts/checks/check-version-bump.js — the sw.js VERSION gate of the Apptonomia suite.
 *
 * Canonical source: scripts/suite/check-version-bump.js in apptonomia. Copied byte for byte
 * to every suite app and to the new-app template by scripts/suite/sync-whole-files.js.
 * Never edit a copy by hand.
 *
 *   node scripts/checks/check-version-bump.js                  verify HEAD against the live version
 *   node scripts/checks/check-version-bump.js --align          write the VERSION that the work needs
 *   node scripts/checks/check-version-bump.js --align --stage  the same, in the index only (pre-commit hook)
 *   node scripts/checks/check-version-bump.js --quick          verify, without the browser redirect check (pre-push hook)
 *   node scripts/checks/check-version-bump.js --install-hooks  point core.hooksPath at .githooks (once per clone)
 *
 * The live version is origin/main: it is fetched first, so a session sees what the others
 * already published. DIFF_BASE overrides it (CI sets it to the commit before the push).
 * Without a remote the base is HEAD~1; with no previous commit the check is skipped.
 *
 * The rules:
 *   1. The prefix of VERSION (calculia-v, memofun-v, ...) does not change.
 *   2. VERSION is never below the live one: a branch behind origin/main is refused.
 *   3. A change to a cached file needs VERSION above the live one: live + 1.
 *   4. An uncommitted change to a cached file (staged, unstaged or untracked) needs the same
 *      bump in the working copy of sw.js, so the gate sees the work before it is committed.
 *
 * Why, with parallel sessions: each commit takes its number from origin/main at the moment
 * it is made (--align, pre-commit hook), and a push whose VERSION is not above the live one
 * is refused (pre-push hook, CI). Two sessions cannot publish the same number, and a rebase
 * that conflicts on the VERSION line is settled by --align, so no change is lost under an
 * older number. --align writes only the VERSION line: the rest of sw.js, and any work of
 * another session in it, is left as it is, and in the index it stages nothing but sw.js.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const SW = path.join(ROOT, 'sw.js');
const ARGS = process.argv.slice(2);
const ALIGN = ARGS.includes('--align');
const STAGE = ARGS.includes('--stage');
const QUICK = ARGS.includes('--quick');

function git(args, options) {
  return execFileSync('git', args, Object.assign({ cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }, options || {}));
}

function gitOk(args) {
  try {
    git(args);
    return true;
  } catch (e) {
    return false;
  }
}

function lines(text) {
  return String(text).split('\n').filter(Boolean);
}

/* The VERSION, the prefix, the number and the cache manifest of one sw.js text. A folder entry
   ('./tools/x/') covers every file under it; the root entry ('./') covers index.html. */
function parseSw(src) {
  const version = src.match(/var\s+VERSION\s*=\s*['"]([^'"]+)['"]/);
  if (!version) return null;
  const numbered = version[1].match(/^(.*)-v(\d+)$/);
  const list = src.match(/var\s+(?:ARCHIVOS|FILES)\s*=\s*\[([\s\S]*?)\];/);
  const files = list
    ? Array.from(list[1].matchAll(/['"]\.\/([^'"]*)['"]/g), (m) => m[1] || 'index.html')
    : [];
  return {
    version: version[1],
    prefix: numbered ? numbered[1] : null,
    number: numbered ? Number(numbered[2]) : null,
    files: files,
  };
}

function swAt(ref) {
  try {
    return parseSw(git(['show', ref + ':sw.js']));
  } catch (e) {
    return null;
  }
}

function swStaged() {
  try {
    return parseSw(git(['show', ':sw.js']));
  } catch (e) {
    return null;
  }
}

function swWorking() {
  return fs.existsSync(SW) ? parseSw(fs.readFileSync(SW, 'utf8')) : null;
}

function fetchLive() {
  try {
    execFileSync('git', ['fetch', '--quiet', '--no-tags', 'origin', 'main'], {
      cwd: ROOT, stdio: 'ignore', timeout: 20000,
    });
  } catch (e) {
    console.log('~ could not fetch origin/main: the local origin/main ref is used');
  }
}

function resolveBase() {
  const forced = process.env.DIFF_BASE;
  if (forced && gitOk(['cat-file', '-e', forced])) return forced;
  if (!forced) fetchLive();
  for (const ref of ['origin/main', 'HEAD~1']) {
    if (gitOk(['cat-file', '-e', ref])) return ref;
  }
  return null;
}

function covers(entry, file) {
  return entry.endsWith('/') ? file.startsWith(entry) : file === entry;
}

function cachedTouched(changed, files) {
  return changed.filter((f) => files.some((entry) => covers(entry, f)));
}

/* Three dots: what HEAD changed since it forked from the base. A plain two-dot diff would
   also list what the base gained after the fork (another session's work), and count it here. */
function committedChanges(base) {
  return lines(git(['diff', '--name-only', base + '...HEAD']));
}

/* What the working tree changes against HEAD, staged or not, plus the files git does not track
   yet: the work a commit would take. The verify path reads it so an uncommitted change to a
   cached file is seen before it is committed. */
function worktreeChanges() {
  const tracked = lines(git(['diff', '--name-only', 'HEAD']));
  const untracked = lines(git(['ls-files', '--others', '--exclude-standard']));
  return Array.from(new Set(tracked.concat(untracked)));
}

function replaceVersion(src, next) {
  return src.replace(/(var\s+VERSION\s*=\s*)(['"])[^'"]+\2/, (m, head, quote) => head + quote + next + quote);
}

/* Writes the new VERSION into the index only: the working copy of sw.js, with whatever else
   another session has in it, is not touched and nothing but sw.js is staged. */
function writeIndex(next) {
  const mode = git(['ls-files', '-s', '--', 'sw.js']).split(' ')[0] || '100644';
  const updated = replaceVersion(git(['show', ':sw.js']), next);
  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], {
    cwd: ROOT, input: updated, encoding: 'utf8',
  }).trim();
  execFileSync('git', ['update-index', '--cacheinfo', mode + ',' + blob + ',sw.js'], { cwd: ROOT, stdio: 'inherit' });
}

function writeWorking(next) {
  fs.writeFileSync(SW, replaceVersion(fs.readFileSync(SW, 'utf8'), next));
}

function verify() {
  const base = resolveBase();
  if (!base) {
    console.log('~ skipping VERSION-bump check: no previous commit to diff against');
    return;
  }
  const head = swAt('HEAD');
  if (!head) {
    console.log('~ no sw.js in HEAD, skipping VERSION-bump check (portal-only project)');
    return;
  }
  const live = swAt(base);
  if (!live) {
    console.log('~ no sw.js on ' + base + ', skipping VERSION-bump check');
    return;
  }
  if (!gitOk(['merge-base', base, 'HEAD'])) {
    console.error('✗ HEAD and ' + base + ' have no common history: the live VERSION cannot be compared.');
    console.error('  Rebase the branch onto ' + base + ' (or start it from there) before pushing.');
    process.exitCode = 1;
    return;
  }

  const problems = [];
  if (head.number === null) {
    problems.push('VERSION ' + head.version + ' must end in -v<number>');
  } else if (head.prefix !== live.prefix) {
    problems.push('the VERSION prefix changed: "' + live.prefix + '" -> "' + head.prefix + '"');
  } else if (head.number < live.number) {
    problems.push('VERSION ' + head.version + ' is behind the live ' + live.version + ' (' + base + '): the branch must be rebased onto ' + base);
  }

  const touched = cachedTouched(committedChanges(base), head.files);
  if (touched.length && head.number !== null && head.number <= live.number) {
    problems.push('these sw.js-cached files changed but VERSION ' + head.version + ' is not above the live ' + live.version + ':\n    ' + touched.join('\n    '));
  }

  /* Uncommitted work: the working copy of sw.js is what the next commit takes, so its VERSION
     decides. In CI the tree is the commit, so this adds nothing there. */
  const working = swWorking() || head;
  const pending = cachedTouched(worktreeChanges(), working.files);
  if (pending.length && working.number !== null && working.number <= live.number) {
    problems.push('uncommitted changes to sw.js-cached files but VERSION ' + working.version + ' is not above the live ' + live.version + ':\n    ' + pending.join('\n    '));
  }

  if (problems.length) {
    problems.forEach((p) => console.error('✗ ' + p));
    console.error('  Fix: rebase onto ' + base + ', then run: node scripts/checks/check-version-bump.js --align, and commit sw.js.');
    process.exitCode = 1;
    return;
  }
  console.log('✓ VERSION ' + head.version + (touched.length
    ? ' is above the live ' + live.version + ' for ' + touched.length + ' cached file(s)'
    : ' is aligned with the live ' + live.version + ' (no cached file changed)'));
}

function align() {
  const base = resolveBase();
  if (!base) {
    console.log('~ nothing to align against: no previous commit');
    return;
  }
  const source = STAGE ? swStaged() : swWorking();
  if (!source) {
    console.log('~ no sw.js to align, skipping');
    return;
  }
  if (!gitOk(['merge-base', base, 'HEAD'])) {
    console.log('~ HEAD and ' + base + ' have no common history: nothing to align against');
    return;
  }
  const live = swAt(base);
  if (!live || live.number === null || source.number === null) {
    console.error('✗ cannot align: VERSION must end in -v<number> in sw.js and on ' + base);
    process.exitCode = 1;
    return;
  }
  if (source.prefix !== live.prefix) {
    console.error('✗ cannot align: the VERSION prefix changed ("' + live.prefix + '" -> "' + source.prefix + '")');
    process.exitCode = 1;
    return;
  }

  const changed = new Set(committedChanges(base));
  lines(git(['diff', '--cached', '--name-only'])).forEach((f) => changed.add(f));
  if (!STAGE) lines(git(['diff', '--name-only', 'HEAD'])).forEach((f) => changed.add(f));
  const touched = cachedTouched(Array.from(changed), source.files);
  if (!touched.length) {
    console.log('✓ no cached file changed: VERSION ' + source.version + ' is left as it is');
    return;
  }

  const need = live.number + 1;
  if (source.number >= need) {
    console.log('✓ VERSION ' + source.version + ' is aligned (live ' + live.version + ')');
    return;
  }
  const next = live.prefix + '-v' + need;
  if (STAGE) {
    writeIndex(next);
    /* The working copy keeps the same VERSION as the commit, so it does not show the bump as
       reverted. Only the VERSION line changes, and only while it still holds the old value:
       a different VERSION there is another session's work, and it is left alone. */
    const working = swWorking();
    if (working && working.version === source.version) writeWorking(next);
  } else {
    writeWorking(next);
  }
  console.log('✓ VERSION ' + source.version + ' -> ' + next + ' (live ' + live.version + ', ' +
    touched.length + ' cached file(s) changed)' + (STAGE ? ' — staged in the index' : ' — run git add sw.js'));
}

function installHooks() {
  if (!fs.existsSync(path.join(ROOT, '.githooks', 'pre-commit'))) {
    console.error('✗ .githooks/pre-commit is missing: run scripts/suite/sync-whole-files.js --apply first');
    process.exitCode = 1;
    return;
  }
  git(['config', 'core.hooksPath', '.githooks']);
  console.log('Git hooks enabled from .githooks (pre-commit aligns VERSION, pre-push verifies it)');
}

/* --- Redirect-free links, sanitised service-worker caches -------------
   Third cache-layer check, same slot as the one above. Cloudflare answers
   EVERY "/x.html" URL with a 307 to its extensionless form (verified on all
   eight sites). fetch() follows it before the worker sees it, so the response
   arrives with status 200 AND redirected === true, the Cache API preserves
   that flag across a store/load round trip, and Chrome then refuses to serve
   it to a top-level navigation: "Response served by service worker has
   redirections". Measured: online navigation survives, offline navigation
   (served from the cache) aborts with net::ERR_FAILED.

   This gate fails if a page links to a ".html" URL, or if sw.js can store a
   followed redirect (cache.addAll, or a cache.put without deRedirect).

   Fix links by hand: point each .html link at its extensionless URL (e.g. /about, not /about.html)
   ------------------------------------------------------------------- */
function redirectCheck() {
  const suiteTool = path.join(ROOT, 'scripts', 'check-sw-redirects.js');
  if (!fs.existsSync(suiteTool)) {
    console.log('~ skipping SW-redirect check: ' + suiteTool + ' not found');
    return;
  }
  /* The redirect check drives a browser, so it needs Playwright. The CI job that
     runs this gate (cache-bump) checks the diff only and installs nothing, so
     there the check is skipped instead of failing for a missing dependency; the
     ui-smoke job runs it with the dependencies installed. */
  try {
    require.resolve('playwright', { paths: [ROOT] });
  } catch (e) {
    console.log('~ skipping SW-redirect check: playwright is not installed ' +
      '(the ui-smoke job runs it with the npm dependencies)');
    return;
  }
  try {
    const out = execFileSync(process.execPath, [suiteTool, path.basename(ROOT)], {
      cwd: ROOT, encoding: 'utf8', stdio: 'pipe',
    });
    console.log(String(out).trim());
  } catch (e) {
    console.error(String(e.stdout || e.message).trim());
    console.error('  Fix links by hand: point each .html link at its extensionless URL (e.g. /about, not /about.html)');
    process.exitCode = 1;
  }
}

function main() {
  if (ARGS.includes('--install-hooks')) return installHooks();
  if (!QUICK && !ALIGN) redirectCheck();
  if (ALIGN) return align();
  return verify();
}

let inRepo = true;
try {
  git(['rev-parse', '--is-inside-work-tree']);
} catch (e) {
  inRepo = false;
}
if (!inRepo) {
  console.log('~ skipping VERSION-bump check: not a git repository');
} else {
  main();
}
