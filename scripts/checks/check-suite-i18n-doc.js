#!/usr/bin/env node
// check-suite-i18n-doc.js — each app's i18n guide keeps the suite's shared validation paragraph, and
// no guide changes without being recorded.
//
//   npm run lint:i18n-doc          (from apptonomia: every sibling on disk)
//   node scripts/suite/check-suite-i18n-doc.js --lock   (record the current guides as reviewed)
//
// Two layouts run the same rules, as in check-suite-docs.js:
//   - in apptonomia, every sibling folder on disk is checked;
//   - in a sibling app (copied to scripts/checks/), that app is checked against the canon found through
//     SUITE_CANON_DIR (CI clones apptonomia and sets it) or ../apptonomia (local). With no canon the check
//     is skipped.
//
// The rules, per language (en, es), for the file doc/<lang>/i18n.md (any letter case):
//   1. Shared validation. The section "Shared validation" / "Validación compartida" must begin with the
//      canonical paragraph: the first paragraph of the same section in the suite template
//      (doc/templates/doc/<lang>/i18n.md). Paragraphs after it are the app's addendum and are kept.
//   2. Modification lock. scripts/checks/i18n-doc.lock.json records the sha256 of each guide as reviewed.
//      A guide that differs from its record was edited without being recorded: review the change, then run
//      --lock to record it. Line endings do not count.
//
// EXEMPT apps keep the lock but not rule 1 (the reason is written here, not in the file). None today:
// every app runs the shared i18n contract (test:i18n, and scripts/checks/i18n.js in lint).
//
// Node only, no dependencies. Exit code 1 when a rule fails in check mode.

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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
const LANGS = ['en', 'es'];
const HEADING = { en: /^## .*shared validation/i, es: /^## .*validaci[oó]n compartida/i };
const EXEMPT = {};
const LOCK_REL = path.join('scripts', 'checks', 'i18n-doc.lock.json');

const eolFree = (text) => text.replace(/\r\n/g, '\n');
const squash = (text) => text.replace(/\s+/g, ' ').trim();

// The guide of one language inside a root folder: its real file name and text, or null.
function guideOf(root, lang) {
  const dir = path.join(root, 'doc', lang);
  if (!fs.existsSync(dir)) return null;
  const name = fs.readdirSync(dir).find((n) => /^i18n\.md$/i.test(n));
  if (!name) return null;
  const file = path.join(dir, name);
  return { rel: `doc/${lang}/${name}`, file, text: eolFree(fs.readFileSync(file, 'utf8')) };
}

// Lines of the "Shared validation" section, or null when the guide has no such section.
function sectionOf(text, lang) {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => HEADING[lang].test(l));
  if (at < 0) return null;
  let end = at + 1;
  while (end < lines.length && !/^## /.test(lines[end])) end++;
  return lines.slice(at + 1, end);
}

// The first paragraph of a section body, squashed to one line.
function firstParagraph(bodyLines) {
  const paragraph = [];
  let started = false;
  for (const line of bodyLines) {
    if (line.trim() === '') {
      if (started) break;
      continue;
    }
    started = true;
    paragraph.push(line);
  }
  return squash(paragraph.join(' '));
}

// The canonical paragraph is the one in the suite template (doc/templates/doc/<lang>/i18n.md), not in the
// landing's own guide: the template is what every app starts from.
function canonParagraph(lang) {
  const file = path.join(CANON_ROOT, 'doc', 'templates', 'doc', lang, 'i18n.md');
  if (!fs.existsSync(file)) return null;
  const body = sectionOf(eolFree(fs.readFileSync(file, 'utf8')), lang);
  return body ? firstParagraph(body) : null;
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function checkSection(dir, id, lang, canon, problems) {
  if (EXEMPT[id]) return;
  const guide = guideOf(dir, lang);
  if (!guide) return; // reported by the lock rule
  const body = sectionOf(guide.text, lang);
  if (body === null) {
    problems.push(`${id}/${guide.rel}: no "Shared validation" section (the shared paragraph must be there)`);
    return;
  }
  const own = firstParagraph(body);
  if (own !== canon) {
    problems.push(`${id}/${guide.rel}: the shared validation paragraph differs from apptonomia (edit the first paragraph, keep addenda after it)`);
  }
}

function lockOf(dir) {
  const file = path.join(dir, LOCK_REL);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8')).docs;
}

function checkLock(dir, id, problems) {
  const docs = lockOf(dir);
  for (const lang of LANGS) {
    const guide = guideOf(dir, lang);
    if (!guide) {
      problems.push(`${id}/doc/${lang}/i18n.md: missing`);
      continue;
    }
    if (!docs) {
      problems.push(`${id}/${LOCK_REL.split(path.sep).join('/')}: missing (run --lock once the guides are reviewed)`);
      return;
    }
    const recorded = docs[guide.rel];
    if (recorded === undefined) {
      problems.push(`${id}/${guide.rel}: not in the lock (run --lock once the guide is reviewed)`);
    } else if (recorded !== sha256(guide.text)) {
      problems.push(`${id}/${guide.rel}: modified since the lock (review the change, then run --lock)`);
    }
  }
}

function writeLock(dir, id) {
  const docs = {};
  for (const lang of LANGS) {
    const guide = guideOf(dir, lang);
    if (guide) docs[guide.rel] = sha256(guide.text);
  }
  const file = path.join(dir, LOCK_REL);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const body = {
    note: 'Written by apptonomia/scripts/suite/check-suite-i18n-doc.js --lock. Records the i18n guides as reviewed. Do not edit by hand.',
    docs,
  };
  fs.writeFileSync(file, JSON.stringify(body, null, 2) + '\n', 'utf8');
  console.log(`locked   ${id}/${LOCK_REL.split(path.sep).join('/')} (${Object.keys(docs).length} guide(s))`);
}

function targets() {
  if (!IN_SUITE) return [{ dir: APP, id: path.basename(APP) }];
  const list = [{ dir: CANON_ROOT, id: 'apptonomia' }];
  for (const id of SIBLINGS) {
    const dir = path.join(SUITE_ROOT, id);
    if (fs.existsSync(dir)) list.push({ dir, id });
  }
  return list;
}

function main() {
  if (!fs.existsSync(path.join(CANON_SCRIPTS, 'lint-suite-sync.js')) && !IN_SUITE) {
    console.log('skipped: the canonical apptonomia is not reachable (no SUITE_CANON_DIR, no ../apptonomia)');
    return;
  }
  if (process.argv.includes('--lock')) {
    for (const t of targets()) writeLock(t.dir, t.id);
    return;
  }
  const canon = Object.fromEntries(LANGS.map((lang) => [lang, canonParagraph(lang)]));
  if (LANGS.some((lang) => !canon[lang])) {
    console.error('suite i18n doc: apptonomia has no "Shared validation" paragraph to compare with');
    process.exitCode = 1;
    return;
  }
  const problems = [];
  for (const t of targets()) {
    for (const lang of LANGS) checkSection(t.dir, t.id, lang, canon[lang], problems);
    checkLock(t.dir, t.id, problems);
  }
  if (problems.length) {
    console.error(`suite i18n doc: ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('Do not edit the shared paragraph by hand: copy it from apptonomia/doc/templates/doc/{en,es}/i18n.md. After an intended change, run --lock.');
    process.exitCode = 1;
    return;
  }
  console.log('OK: i18n guides keep the shared validation paragraph and match their lock');
}

main();
