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
//   - doc/en/roles.md, doc/es/roles.md, doc/en/accessibility.md, doc/es/accesibilidad.md and CI-CD.md: the whole file must equal apptonomia's copy (the canon).
//   - README.md and README.es.md: their shared sections must match the template (readme-sections.js).
//   - CLAUDE.md: its shared sections must match the template (claude-sections.js).
//   - SECURITY.md and SECURITY.es.md: each must equal the suite template rendered with the app's values (security-md.js).
//   - CI-CD.app.md: must equal the suite template rendered with the app's values (ci-cd-app-md.js).
// Project text outside those shared sections (audience, role descriptions, addenda) is app-owned.
//
// A change to a document after its review is caught by the suite lock (suite-lock.js), which also restores it.
// This check only compares with the template.
//
// Node only, no dependencies. Exit code 1 when any protected document differs.

'use strict';

const fs = require('fs');
const path = require('path');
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
// replicate tool is sync-ci-cd-doc.js); the roles and accessibility documents are replicated by sync-whole-files.js.
const WHOLE_FILES = ['doc/en/roles.md', 'doc/es/roles.md', 'doc/en/accessibility.md', 'doc/es/accesibilidad.md', 'CI-CD.md', 'CODE_OF_CONDUCT.md', 'CODE_OF_CONDUCT.es.md', 'AGENTS.md', 'agent.md'];

const eolFree = (text) => text.replace(/\r\n/g, '\n');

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
  if (!canonReachable) {
    console.log('skipped: the canonical apptonomia is not reachable (no SUITE_CANON_DIR, no ../apptonomia)');
    return;
  }
  const problems = [];
  for (const t of targets()) {
    checkWhole(t.dir, t.id, problems);
    checkSections('readme-sections.js', t.dir, t.id, problems);
    checkSections('claude-sections.js', t.dir, t.id, problems);
    checkSections('security-md.js', t.dir, t.id, problems);
    checkSections('ci-cd-app-md.js', t.dir, t.id, problems);
  }

  if (problems.length) {
    console.error(`suite docs: ${problems.length} protected document problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('Fix the shared sections from apptonomia/doc/templates/ (the readme/claude scripts with --apply where they can),');
    console.error('render the SECURITY files again (security-md.js --apply), render CI-CD.app.md (ci-cd-app-md.js --apply), and copy the whole-file documents again from apptonomia: roles.md, the accessibility document and the code of conduct (sync-whole-files.js), CI-CD.md (sync-ci-cd-doc.js --apply).');
    console.error('Do not edit the shared parts by hand.');
    process.exitCode = 1;
    return;
  }
  console.log('OK: protected documents match the template (whole files: roles, accessibility, CI-CD, code of conduct; shared sections: README, CLAUDE.md; rendered: SECURITY, CI-CD.app.md)');
}

main();
