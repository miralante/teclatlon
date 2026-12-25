#!/usr/bin/env node
// suite-lock.js — the one file lock of the suite: it records, checks and restores every protected file,
// whatever the file is for (code, documents, tests, git hooks).
//
// Canonical source: apptonomia/scripts/suite/suite-lock.js. sync-whole-files.js copies it to
// scripts/checks/suite-lock.js of every app, so each app checks itself in its own lint and CI.
// WHICH files are locked is decided in one place: apptonomia/scripts/suite/suite-lock-files.js.
//
//   From apptonomia (every app):
//     node scripts/suite/suite-lock.js                               check, change nothing
//     node scripts/suite/suite-lock.js --restore [--only <app>]      put the locked content back
//     node scripts/suite/suite-lock.js --lock --only <app>[,<app>]   record the current content as the original
//   From an app (that app only):
//     node scripts/checks/suite-lock.js [--restore]
//   Everywhere: --file <path>[,<path>] limits the run to those files (paths relative to the app).
//
// The record is scripts/checks/suite.lock.json, one entry per file. A key "path#name" is only the marked
// block "suite:<name>" of that file; the rest of the file belongs to the app and is not locked.
//   type "copy"      equals its original in apptonomia ("from")
//   type "rendered"  equals the suite template rendered with the app's values
//   type "reviewed"  the repository owns the content; the record is the last reviewed version
//   id               the git blob id of the content, with LF line endings. It is both the hash that detects
//                    a change and the key that finds the original in git.
//
// What the check reports:
//   edited     the content is not the recorded one: --restore puts it back, or --lock records it if intended
//   missing    the file (or its block) is gone: --restore brings it back
//   stale      the copy equals its original, but the record is old: --lock
//   unsynced   the original changed and the copy did not follow: run the sync script
//   unlocked   the file must be locked and has no entry: --lock
//   unknown    the lock has an entry for a file that is not protected: --lock
//
// Where --restore finds the content, always verified against the recorded id: the original in apptonomia,
// the rendering of the template, the git object with that id, and the versions of the file in git history.
// Nothing is lost: the replaced content is first saved in .git/suite-lock-backup/<time>/ of that repository.
//
// Never edit suite.lock.json by hand, and commit it together with the files it records.
// Node only, no dependencies. Exit code 1 on any problem.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const IN_SUITE = fs.existsSync(path.join(__dirname, 'suite-lock-files.js'));
const APP_ROOT = path.resolve(__dirname, '..', '..');
// The original files. An app finds them through SUITE_CANON_DIR (CI clones apptonomia and sets it) or in
// the apptonomia folder next to it. Without them, the record alone still detects every edit.
const CANON_SCRIPTS = IN_SUITE
  ? __dirname
  : (process.env.SUITE_CANON_DIR
    ? path.resolve(APP_ROOT, process.env.SUITE_CANON_DIR)
    : path.resolve(APP_ROOT, '..', 'apptonomia', 'scripts', 'suite'));
const CANON_ROOT = path.resolve(CANON_SCRIPTS, '..', '..');
const HAS_CANON = fs.existsSync(CANON_SCRIPTS);
const LOCK_REL = 'scripts/checks/suite.lock.json';
const NOTE = 'Written by apptonomia/scripts/suite/suite-lock.js. Do not edit by hand.';
const HISTORY_LIMIT = 200;

// ---------- content ----------

// Line endings do not count in text; a file with a NUL byte is binary and is kept as it is.
function normalize(buffer) {
  if (buffer.includes(0)) return buffer;
  return Buffer.from(buffer.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
}

function blobId(content) {
  return crypto.createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex');
}

function parseKey(key) {
  const at = key.indexOf('#');
  return at === -1 ? { file: key, block: null } : { file: key.slice(0, at), block: key.slice(at + 1) };
}

// Where a marked block starts and ends (whole lines, both markers included), or null.
function locateBlock(text, name) {
  // Code marks a block with /* */ comments; a Markdown document, with <!-- --> ones.
  for (const [open, close] of [['/*', '*/'], ['<!--', '-->']]) {
    const begin = text.indexOf(`${open} suite:${name}:begin`);
    const endAt = begin === -1 ? -1 : text.indexOf(`suite:${name}:end ${close}`, begin);
    if (endAt === -1) continue;
    const lineEnd = text.indexOf('\n', endAt);
    return { start: text.lastIndexOf('\n', begin) + 1, end: lineEnd === -1 ? text.length : lineEnd + 1 };
  }
  return null;
}

// The part of a file an entry protects: the whole file, or its block. Null when the block is not there.
function partOf(buffer, block) {
  const content = normalize(buffer);
  if (!block) return content;
  const text = content.toString('utf8');
  const at = locateBlock(text, block);
  return at ? Buffer.from(`${text.slice(at.start, at.end).replace(/\s+$/, '')}\n`, 'utf8') : null;
}

function readPart(root, key) {
  const { file, block } = parseKey(key);
  const full = path.join(root, file);
  return fs.existsSync(full) ? partOf(fs.readFileSync(full), block) : null;
}

// ---------- the record ----------

function readLock(root) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(root, LOCK_REL), 'utf8'));
    return data && data.files && typeof data.files === 'object' ? data.files : null;
  } catch (err) {
    return null;
  }
}

function writeLock(root, files) {
  const sorted = Object.fromEntries(Object.keys(files).sort().map((key) => [key, files[key]]));
  const text = `${JSON.stringify({ note: NOTE, files: sorted }, null, 2)}\n`;
  const file = path.join(root, LOCK_REL);
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
  return true;
}

// A path of the record must stay inside its repository.
function isInside(file) {
  return file !== '' && !path.isAbsolute(file) && !/^[A-Za-z]:/.test(file) && !file.split(/[\\/]/).includes('..');
}

// ---------- git ----------

function git(root, args, input) {
  const res = spawnSync('git', args, { cwd: root, input, maxBuffer: 64 * 1024 * 1024 });
  return res.status === 0 ? res.stdout : null;
}

// Only the repository of the app itself counts, not one that happens to contain its folder.
function isRepository(root) {
  return fs.existsSync(path.join(root, '.git'));
}

function fromGit(root, key, id) {
  if (!isRepository(root)) return null;
  const { file, block } = parseKey(key);
  if (!block) {
    const blob = git(root, ['cat-file', 'blob', id]);
    if (blob) return blob;
  }
  const log = git(root, ['log', `--max-count=${HISTORY_LIMIT}`, '--format=%H', '--', file]);
  const commits = log ? log.toString('utf8').split('\n').filter(Boolean) : [];
  for (const commit of ['HEAD', ...commits]) {
    const version = git(root, ['show', `${commit}:${file}`]);
    const part = version && partOf(version, block);
    if (part && blobId(part) === id) return part;
  }
  return null;
}

// ---------- check ----------

// What the original says today: a buffer, null when it has gone, or undefined when it cannot be compared here.
function originalOf(key, entry, definition) {
  if (definition) return definition.original ? definition.original() : undefined;
  if (entry.type !== 'copy' || !HAS_CANON) return undefined;
  if (!isInside(entry.from || '')) return null;
  const file = path.join(CANON_ROOT, entry.from);
  return fs.existsSync(file) ? partOf(fs.readFileSync(file), parseKey(key).block) : null;
}

function stateOf(root, key, entry, definition) {
  const current = readPart(root, key);
  const currentId = current ? blobId(current) : null;
  const original = originalOf(key, entry, definition);
  const originalId = original ? blobId(original) : original;
  if (currentId === null) return 'missing';
  if (currentId !== entry.id) return currentId === originalId ? 'stale' : 'edited';
  if (originalId !== undefined && originalId !== entry.id) return 'unsynced';
  return 'ok';
}

// Every problem of one app: [{ key, state }]. `definitions` is what must be locked (only known in apptonomia).
function problemsOf(target, wantedFile) {
  const lock = readLock(target.root);
  if (!lock) return { lock: null, problems: [{ key: LOCK_REL, state: 'unlocked' }] };
  const problems = [];
  const keys = new Set([...Object.keys(lock), ...Object.keys(target.definitions || {})]);
  for (const key of [...keys].sort()) {
    const { file } = parseKey(key);
    if (!wantedFile(file)) continue;
    const definition = target.definitions && target.definitions[key];
    let state;
    if (!isInside(file)) state = 'unknown';
    else if (!(key in lock)) state = 'unlocked';
    else if (target.definitions && !definition) state = 'unknown';
    else state = stateOf(target.root, key, lock[key], definition);
    if (state !== 'ok') problems.push({ key, state });
  }
  return { lock, problems };
}

const HELP = {
  edited: 'not the recorded content (--restore puts it back; --lock records it if the change is intended)',
  missing: 'the file or its marked block is gone (--restore brings it back)',
  stale: 'equals its original, but the record is old (--lock)',
  unsynced: 'its original changed (run the sync script in apptonomia)',
  unlocked: 'must be locked and is not (--lock)',
  unknown: 'recorded, but not a protected file (--lock)',
};

function check(targets, wantedFile) {
  let count = 0;
  let files = 0;
  for (const target of targets) {
    const { lock, problems } = problemsOf(target, wantedFile);
    files += lock ? Object.keys(lock).length : 0;
    if (!problems.length) console.log(`ok       ${target.app}  (${Object.keys(lock).length} locked)`);
    for (const p of problems) console.log(`${p.state.padEnd(8)} ${target.app}/${p.key}  ${HELP[p.state]}`);
    count += problems.length;
  }
  if (!IN_SUITE && !HAS_CANON) console.log('The originals of apptonomia are not reachable: only the record was checked.');
  console.log(count ? `\nsuite lock: ${count} problem(s).` : `\nOK: ${files} locked files match their record.`);
  return count ? 1 : 0;
}

// ---------- restore ----------

function backupFolder(root) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const inside = isRepository(root) && git(root, ['rev-parse', '--git-path', 'suite-lock-backup']);
  const base = inside
    ? path.resolve(root, inside.toString('utf8').trim())
    : path.join(os.tmpdir(), 'suite-lock-backup', path.basename(root));
  return path.join(base, stamp);
}

function writePart(root, key, content) {
  const { file, block } = parseKey(key);
  const full = path.join(root, file);
  if (!block) {
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
    if (file.startsWith('.githooks/')) fs.chmodSync(full, 0o755);
    return;
  }
  const text = fs.readFileSync(full, 'utf8');
  const at = locateBlock(text, block);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  fs.writeFileSync(full, text.slice(0, at.start) + content.toString('utf8').replace(/\n/g, eol) + text.slice(at.end), 'utf8');
}

function restore(targets, wantedFile) {
  let restored = 0;
  let failed = 0;
  for (const target of targets) {
    const { lock, problems } = problemsOf(target, wantedFile);
    const saved = new Set();
    const folder = backupFolder(target.root);
    for (const { key, state } of problems) {
      const label = `${target.app}/${key}`;
      if (state !== 'edited' && state !== 'missing') {
        console.log(`${state.padEnd(8)} ${label}  ${HELP[state]}`);
        failed += 1;
        continue;
      }
      const { file, block } = parseKey(key);
      const full = path.join(target.root, file);
      const exists = fs.existsSync(full);
      if (block && !(exists && locateBlock(fs.readFileSync(full, 'utf8'), block))) {
        console.log(`failed   ${label}  the file or its "suite:${block}" markers are gone: run the sync script in apptonomia`);
        failed += 1;
        continue;
      }
      const { id } = lock[key];
      const original = originalOf(key, lock[key], target.definitions && target.definitions[key]);
      const content = original && blobId(original) === id ? original : fromGit(target.root, key, id);
      if (!content) {
        console.log(`failed   ${label}  the recorded content is not in apptonomia or in this clone's git history (try: git fetch --unshallow)`);
        failed += 1;
        continue;
      }
      if (exists && !saved.has(file)) {
        const copy = path.join(folder, file);
        fs.mkdirSync(path.dirname(copy), { recursive: true });
        fs.copyFileSync(full, copy);
        saved.add(file);
      }
      writePart(target.root, key, content);
      console.log(`restored ${label}`);
      restored += 1;
    }
    if (saved.size) {
      console.log(`backup   ${folder}`);
      if (fs.existsSync(path.join(target.root, 'sw.js'))) {
        console.log(`note     ${target.app}: if a cached file was restored, run node scripts/checks/check-version-bump.js`);
      }
    }
  }
  console.log(`\n${restored} restored, ${failed} not restored.`);
  return failed ? 1 : 0;
}

// ---------- lock (apptonomia only) ----------

// Records entries of one app. A copy or a rendering is recorded from its original, never from the app's
// file, so an edited copy cannot become the record. Returns { files, notes, problems, reviewed },
// where reviewed holds the new content of the reviewed files.
function record(target, wants) {
  const old = readLock(target.root) || {};
  const files = {};
  const notes = [];
  const problems = [];
  const reviewed = [];
  for (const [key, definition] of Object.entries(target.definitions)) {
    if (!wants(key, definition)) {
      if (key in old) files[key] = old[key];
      continue;
    }
    const current = readPart(target.root, key);
    const content = definition.original ? definition.original() : current;
    if (!content) {
      problems.push(`${target.app}/${key}: ${definition.original ? 'its original is missing' : 'missing'}`);
      continue;
    }
    const entry = { type: definition.type };
    if (definition.from) entry.from = definition.from;
    entry.id = blobId(content);
    if (!current || blobId(current) !== entry.id) {
      problems.push(`${target.app}/${key}: differs from its original (run the sync script, or --restore)`);
    }
    if (!old[key]) notes.push(`added    ${target.app}/${key}`);
    else if (old[key].id !== entry.id) notes.push(`changed  ${target.app}/${key}`);
    files[key] = entry;
    if (definition.type === 'reviewed' && (!old[key] || old[key].id !== entry.id)) reviewed.push(content);
  }
  for (const key of Object.keys(old)) if (!target.definitions[key]) notes.push(`removed  ${target.app}/${key}`);
  return { files, notes, problems, reviewed };
}

// The reviewed content goes to git at --lock, so it can be restored even before it is committed.
function storeInGit(root, contents) {
  if (!contents.length || !isRepository(root)) return;
  const ids = contents.map((content) => blobId(content));
  const known = git(root, ['cat-file', '--batch-check'], `${ids.join('\n')}\n`);
  const lines = known ? known.toString('utf8').split('\n') : [];
  contents.forEach((content, i) => {
    if (!/ blob \d+$/.test(lines[i] || '')) git(root, ['hash-object', '-w', '--stdin'], content);
  });
}

function lock(targets, wantedFile) {
  const plans = targets.map((target) => ({ target, ...record(target, (key) => wantedFile(parseKey(key).file)) }));
  const problems = plans.flatMap((plan) => plan.problems);
  if (problems.length) {
    console.error(`suite lock: refused, nothing written. ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  for (const { target, files, notes, reviewed } of plans) {
    storeInGit(target.root, reviewed);
    for (const note of notes) console.log(note);
    console.log(`${writeLock(target.root, files) ? 'locked  ' : 'ok      '} ${target.app}  (${Object.keys(files).length} files)`);
  }
  return 0;
}

// After a sync --apply: the records of the copies and renderings follow their originals. The reviewed
// entries are never touched here: they change only with an explicit --lock. Returns the number of errors.
function refreshCopies() {
  let errors = 0;
  for (const target of suiteTargets().filter((t) => readLock(t.root)).map(withDefinitions)) {
    const { files, problems } = record(target, (key, definition) => Boolean(definition.original));
    const gone = problems.filter((p) => p.endsWith('original is missing'));
    for (const p of gone) console.log(`error    ${p}`);
    errors += gone.length;
    if (!gone.length && writeLock(target.root, files)) console.log(`updated  ${target.app}/${LOCK_REL}`);
  }
  return errors;
}

// ---------- command line ----------

function suiteTargets() {
  return require('./suite-lock-files.js').APPS
    .map((app) => ({ app, root: app === 'apptonomia' ? CANON_ROOT : path.resolve(CANON_ROOT, '..', app) }))
    .filter((target) => fs.existsSync(target.root));
}

function withDefinitions(target) {
  return { ...target, definitions: require('./suite-lock-files.js').definitionsFor(target.app, target.root) };
}

function listArg(name) {
  const at = process.argv.indexOf(name);
  if (at === -1) return null;
  return String(process.argv[at + 1] || '').split(',').filter(Boolean).map((v) => v.replace(/\\/g, '/'));
}

function main() {
  const args = process.argv.slice(2);
  const known = ['--lock', '--restore', '--only', '--file'];
  const bad = args.filter((arg) => arg.startsWith('--') && !known.includes(arg));
  const only = listArg('--only');
  const file = listArg('--file');
  const fail = (message) => { console.error(`suite lock: ${message}`); return 1; };
  if (bad.length) return fail(`unknown option ${bad.join(', ')}`);
  if (args.includes('--lock') && args.includes('--restore')) return fail('use --lock or --restore, not both');
  if ((only && !only.length) || (file && !file.length)) return fail('--only and --file need a value');

  let targets = IN_SUITE ? suiteTargets() : [{ app: path.basename(APP_ROOT), root: APP_ROOT, definitions: null }];
  if (only) {
    const unknown = only.filter((app) => !targets.some((target) => target.app === app));
    if (unknown.length) return fail(`unknown app or folder not found: ${unknown.join(', ')}`);
    targets = targets.filter((target) => only.includes(target.app));
  }
  if (IN_SUITE) targets = targets.map(withDefinitions);
  if (file) {
    const all = targets.flatMap((t) => [...Object.keys(t.definitions || {}), ...Object.keys(readLock(t.root) || {})]);
    const unknown = file.filter((rel) => !all.some((key) => parseKey(key).file === rel));
    if (unknown.length) return fail(`not a locked file: ${unknown.join(', ')}`);
  }
  const wantedFile = (rel) => !file || file.includes(rel);

  if (args.includes('--lock')) {
    if (!IN_SUITE) return fail('--lock runs from apptonomia: node scripts/suite/suite-lock.js --lock --only <app>');
    // Recording an app blesses its current content, so the apps are always named.
    if (!only) return fail('--lock needs --only <app>[,<app>]: name the apps whose changes you have reviewed');
    return lock(targets, wantedFile);
  }
  return args.includes('--restore') ? restore(targets, wantedFile) : check(targets, wantedFile);
}

// The exports come first: suite-lock-files.js reads them while main() runs.
module.exports = { LOCK_REL, partOf, blobId, readLock, refreshCopies };

if (require.main === module) process.exitCode = main();
