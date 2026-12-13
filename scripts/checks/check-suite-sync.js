#!/usr/bin/env node
// scripts/checks/check-suite-sync.js — the shared copies of this app still match the suite.
//
// Canonical source: apptonomia/scripts/suite/check-suite-sync.js. sync-whole-files.js copies it to
// scripts/checks/check-suite-sync.js of every app, so each app checks itself in its own CI with no
// dependency on apptonomia.
//
// The suite writes scripts/checks/suite-sync.json (apptonomia/scripts/suite/write-suite-manifest.js):
// one entry per shared copy, with the canonical file it comes from and the sha256 that copy must
// have. Three things are checked, each with its own message:
//   - edited: the copy in this app differs from the manifest (a hand edit, or a sync that was not
//     followed by the manifest);
//   - stale: the canonical file changed but the manifest was not regenerated;
//   - unsynced: the canonical file changed, the copy was not synced, and the manifest was not
//     regenerated: the copy still matches the manifest, so only the canonical shows it.
// The canonical comparison runs when the canonical files are reachable: through SUITE_CANON_DIR (CI
// clones apptonomia and sets it) or through apptonomia sitting next to this app (local `npm run
// lint`). Without either, the manifest is the only reference.
//
// Only the copies listed in the manifest are checked. Block entries are the text between the
// "/* suite:<name>:begin" line and the "suite:<name>:end */" line, both included.
//
// Usage:
//   node scripts/checks/check-suite-sync.js
//
// Node only, no dependencies. Exit code 1 when a copy differs, is missing, or the manifest is absent.

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const APP = path.resolve(__dirname, '..', '..');
const MANIFEST = path.join(__dirname, 'suite-sync.json');
// SUITE_CANON_DIR points at a checkout of apptonomia's scripts/suite (the CI jobs clone it there);
// without it, the apptonomia folder next to this app is used (the local layout).
const CANONICAL_DIR = process.env.SUITE_CANON_DIR
  ? path.resolve(APP, process.env.SUITE_CANON_DIR)
  : path.resolve(APP, '..', 'apptonomia', 'scripts', 'suite');
const HAS_CANONICAL = fs.existsSync(CANONICAL_DIR);

// Line endings and trailing blank lines do not count: the copies are written with the file's own
// line endings (the apps keep CRLF in some files).
function normalize(text) {
  return text.replace(/\r\n/g, '\n').replace(/\s+$/, '') + '\n';
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

// The marked block from the start of its first line to the end of its last line, or null.
function extractBlock(text, name) {
  const begin = text.indexOf('/* suite:' + name + ':begin');
  if (begin === -1) return null;
  const endAt = text.indexOf('suite:' + name + ':end */', begin);
  if (endAt === -1) return null;
  const start = text.lastIndexOf('\n', begin) + 1;
  const lineEnd = text.indexOf('\n', endAt);
  return text.slice(start, lineEnd === -1 ? text.length : lineEnd);
}

// The hash the canonical file gives this copy today, or null when the canonical lacks it.
function canonicalHash(copy) {
  const file = path.join(CANONICAL_DIR, copy.canonical);
  if (!copy.canonical || !fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  if (!copy.block) return sha256(normalize(text));
  const block = extractBlock(text, copy.block);
  return block === null ? null : sha256(normalize(block));
}

function main() {
  if (!fs.existsSync(MANIFEST)) {
    console.log('scripts/checks/suite-sync.json is missing: the suite has not written this app\'s manifest.');
    console.log('Run apptonomia/scripts/suite/write-suite-manifest.js --apply from the suite root.');
    process.exitCode = 1;
    return;
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  let bad = 0;
  console.log(HAS_CANONICAL
    ? 'Checking the copies against the manifest and against the canonical files (' + path.relative(APP, CANONICAL_DIR) + ').'
    : 'No canonical files reachable (no SUITE_CANON_DIR, no ../apptonomia): checking the copies against the manifest only.');

  for (const copy of manifest.copies) {
    const label = copy.file + (copy.block ? '  [' + copy.block + ']' : '');
    const file = path.join(APP, copy.file);
    if (!fs.existsSync(file)) {
      bad += 1;
      console.log('missing  ' + label);
      continue;
    }
    let text = fs.readFileSync(file, 'utf8');
    if (copy.block) {
      text = extractBlock(text, copy.block);
      if (text === null) {
        bad += 1;
        console.log('no block ' + label);
        continue;
      }
    }
    const copyHash = sha256(normalize(text));
    const canonical = HAS_CANONICAL ? canonicalHash(copy) : undefined;

    if (copyHash !== copy.sha256) {
      bad += 1;
      if (canonical !== undefined && canonical === copyHash) {
        console.log('stale    ' + label + '  (the copy is the canonical one: the manifest was not regenerated)');
      } else {
        console.log('edited   ' + label);
      }
      continue;
    }
    if (canonical === null) {
      bad += 1;
      console.log('no canon ' + label + '  (the canonical file no longer has it)');
      continue;
    }
    if (canonical !== undefined && canonical !== copy.sha256) {
      bad += 1;
      console.log('unsynced ' + label + '  (the canonical changed and the copy was not synced)');
      continue;
    }
    console.log('ok       ' + label);
  }

  if (bad > 0) {
    console.log('\n' + bad + ' shared copy(ies) differ from the suite. Do not edit them by hand: copy the');
    console.log('canonical file again from apptonomia/scripts/suite/ with the sync scripts (they also');
    console.log('regenerate the manifest), or run write-suite-manifest.js --apply if only the manifest is stale.');
    process.exitCode = 1;
  } else {
    console.log('\nOK (' + manifest.copies.length + ' shared copies)');
  }
}

main();
