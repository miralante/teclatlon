#!/usr/bin/env node
// check-suite-docs.js — the protected documents still match the template (apptonomia).
//
// Two layouts run the same rules:
//   - in apptonomia (npm run lint:docs, from apptonomia): every sibling folder on disk is checked;
//   - in a sibling app (copied by sync-whole-files.js to scripts/checks/): that app is checked
//     against the canon, found through SUITE_CANON_DIR (CI clones apptonomia and sets it) or through
//     ../apptonomia next to the app (local layout). With no canon reachable the check is skipped.
//
// Protected documents and how each one is compared:
//   - doc/en/roles.md, doc/es/roles.md and CI-CD.md: the whole file must equal apptonomia's copy (the canon).
//   - README.md and README.es.md: their shared sections must match the template (readme-sections.js).
//   - CLAUDE.md: its shared sections must match the template (claude-sections.js).
//   - SECURITY.md and SECURITY.es.md: each must equal the suite template rendered with the app's values (security-md.js).
//   - CI-CD.app.md: must equal the suite template rendered with the app's values (ci-cd-app-md.js).
// Project text outside those shared sections (audience, role descriptions, addenda) is app-owned.
//
// Modification lock (app layout only): scripts/checks/suite-docs.lock.json records the sha256 of each whole-file
// document, of CLAUDE.md and the README files, and of the app's engine files (sinonimia: assets/js/i18n.js)
// as reviewed (written by apptonomia/scripts/suite/lock-suite-docs.js --lock). The check fails
// when a file no longer matches its lock, and it needs no canon for that, so a lone clone is still protected. The
// engine entries are checked because they are in the lock; a dropped entry is caught by lint:suite in apptonomia.
// After an intended change, run --lock again. The full list of the suite's locks, and how to change a locked
// file, is in the header of apptonomia/scripts/suite/lock-suite-docs.js.
//
// Node only, no dependencies. Exit code 1 when any protected document differs or is not locked.

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const IN_SUITE = fs.existsSync(path.join(__dirname, 'lint-suite-sync.js'));
const APP = IN_SUITE ? null : path.resolve(__dirname, '..', '..');
const CANON_SCRIPTS = IN_SUITE
  ? __dirname
  : (process.env.SUITE_CANON_DIR
    ? path.resolve(APP, process.env.SUITE_CANON_DIR)
    : path.resolve(APP, '..', 'apptonomia', 'scripts', 'suite'));
const CANON_ROOT = path.resolve(CANON_SCRIPTS, '..', '..'); // apptonomia
const SUITE_ROOT = path.resolve(CANON_ROOT, '..');
const SIBLINGS = ['calculia', 'ludia', 'memofun', 'okeymoney', 'routime', 'sinonimia', 'teclatlon'];
// Whole-file documents: each must equal the canon. The canon of CI-CD.md is apptonomia/CI-CD.md (its
// replicate tool is sync-ci-cd-doc.js); the roles documents are replicated by sync-whole-files.js.
const WHOLE_FILES = ['doc/en/roles.md', 'doc/es/roles.md', 'CI-CD.md', 'CODE_OF_CONDUCT.md', 'CODE_OF_CONDUCT.es.md', 'AGENTS.md', 'agent.md'];
// Locked by hash only (the app owns their content, so no canon compare): the project documents.
const LOCKED_FILES = [...WHOLE_FILES, 'SECURITY.md', 'SECURITY.es.md', 'CLAUDE.md', 'README.md', 'README.es.md', 'CONTRIBUTING.md', 'CONTRIBUTING.es.md'];
const LOCK_REL = path.join('scripts', 'checks', 'suite-docs.lock.json');

const eolFree = (text) => text.replace(/\r\n/g, '\n');

function sha256(file) {
  return crypto.createHash('sha256').update(eolFree(fs.readFileSync(file, 'utf8')), 'utf8').digest('hex');
}

// Modification lock of one app: every whole-file document must be locked, and must match its lock.
function checkLock(dir, id, problems) {
  const lockFile = path.join(dir, LOCK_REL);
  const lockName = `${id}/${LOCK_REL.split(path.sep).join('/')}`;
  let lock = null;
  try {
    lock = fs.existsSync(lockFile) ? JSON.parse(fs.readFileSync(lockFile, 'utf8')) : null;
  } catch (err) {
    lock = null;
  }
  if (!lock || typeof lock.docs !== 'object') {
    problems.push(`${lockName}: unlocked (missing or unreadable; run lock-suite-docs.js --lock in apptonomia)`);
    return;
  }
  for (const rel of LOCKED_FILES) {
    if (!(rel in lock.docs)) problems.push(`${id}/${rel}: unlocked (not in ${lockName})`);
  }
  // Every entry of the lock is checked, so the engine files listed by the lock are verified too.
  for (const rel of Object.keys(lock.docs)) {
    if (path.isAbsolute(rel) || rel.split(/[\\/]/).includes('..')) {
      problems.push(`${id}/${rel}: not a document path (${lockName})`);
      continue;
    }
    const file = path.join(dir, rel);
    if (!fs.existsSync(file)) problems.push(`${id}/${rel}: missing (a locked document must exist)`);
    else if (lock.docs[rel] !== sha256(file)) problems.push(`${id}/${rel}: modified since it was reviewed (hash differs from ${lockName})`);
  }
}

function checkWhole(dir, id, problems) {
  for (const rel of WHOLE_FILES) {
    const canonFile = path.join(CANON_ROOT, rel);
    if (!fs.existsSync(canonFile)) {
      problems.push(`canonical missing: apptonomia/${rel}`);
      continue;
    }
    const canon = eolFree(fs.readFileSync(canonFile, 'utf8'));
    const file = path.join(dir, rel);
    if (!fs.existsSync(file)) {
      problems.push(`${id}/${rel}: missing (whole file must equal apptonomia/${rel})`);
    } else if (eolFree(fs.readFileSync(file, 'utf8')) !== canon) {
      problems.push(`${id}/${rel}: differs from apptonomia/${rel} (whole file)`);
    }
  }
}

// Runs a section checker from the canon against one app and keeps the DRIFT lines it reports.
function checkSections(script, dir, id, problems) {
  const res = spawnSync(process.execPath, [path.join(CANON_SCRIPTS, script), '--check', '--app', dir, '--app-id', id], { encoding: 'utf8' });
  if (res.status === 0) return;
  const out = `${res.stdout || ''}${res.stderr || ''}`.split('\n');
  const drift = out.filter((line) => line.startsWith('DRIFT'));
  if (drift.length) problems.push(...drift.map((line) => line.replace(/^DRIFT\s*/, '')));
  else problems.push(`${id}: ${script} exited with ${res.status}`);
}

function targets() {
  if (!IN_SUITE) return [{ dir: APP, id: path.basename(APP) }];
  return SIBLINGS
    .filter((id) => fs.existsSync(path.join(SUITE_ROOT, id)))
    .map((id) => ({ dir: path.join(SUITE_ROOT, id), id }));
}

function main() {
  const canonReachable = fs.existsSync(path.join(CANON_SCRIPTS, 'readme-sections.js'));
  if (!canonReachable && IN_SUITE) {
    console.log('skipped: the canonical apptonomia is not reachable (no SUITE_CANON_DIR, no ../apptonomia)');
    return;
  }
  const problems = [];
  if (!canonReachable) {
    console.log('canon comparison skipped: the canonical apptonomia is not reachable; the modification lock is still checked');
  }
  for (const t of targets()) {
    if (canonReachable) {
      checkWhole(t.dir, t.id, problems);
      checkSections('readme-sections.js', t.dir, t.id, problems);
      checkSections('claude-sections.js', t.dir, t.id, problems);
      checkSections('security-md.js', t.dir, t.id, problems);
      checkSections('ci-cd-app-md.js', t.dir, t.id, problems);
    }
    if (!IN_SUITE) checkLock(t.dir, t.id, problems);
  }

  if (problems.length) {
    console.error(`suite docs: ${problems.length} protected document problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('Fix the shared sections from apptonomia/doc/templates/ (the readme/claude scripts with --apply where they can),');
    console.error('render the SECURITY files again (security-md.js --apply), render CI-CD.app.md (ci-cd-app-md.js --apply), and copy the whole-file documents again from apptonomia: roles.md and the code of conduct (sync-whole-files.js), CI-CD.md (sync-ci-cd-doc.js --apply).');
    console.error('Do not edit the shared parts by hand.');
    process.exitCode = 1;
    return;
  }
  if (!canonReachable) {
    console.log('OK: protected documents match their modification lock (canon not reachable: template comparison not run)');
    return;
  }
  console.log('OK: protected documents match the template (whole files: roles, CI-CD, code of conduct; shared sections: README, CLAUDE.md; rendered: SECURITY, CI-CD.app.md)');
}

main();
