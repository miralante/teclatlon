#!/usr/bin/env node
/* ============================================================
   Teclatlon: scripts/checks/check.js
   Structural check with no dependencies (plain Node only).
   Usage: node scripts/checks/check.js

   Shared rules (Cloudflare limits, CSP quoting, inline scripts, the
   zero-mention rule, es/en parity) come from scripts/checks/check-common.js.

   Checks:
   1. Every .js file at the root, in assets/js/, js/, legal/, about/ and
      scripts/ parses (node --check).
   2. strings.<locale>.js key parity across every supported locale: root,
      legal/ and about/ (absent folders are skipped).
   3. sw.js FILES paths exist on disk, and every js/ module is listed.
   4. manifest.json icons exist on disk.
   5. Zero-mention rule: no visible page names disability, occupational
      therapy or minors (doc/en/accessibility.md §6).
   6. _headers has a Content-Security-Policy line with correct quoting.
   7. Usage vs. registration: every data-i18n* attribute and every literal
      App.i18n.t('key') in the root and legal/ pages must be registered for
      EVERY locale, by the built-in DICT (assets/js/i18n.js) or by a
      strings.<locale>.js file. App.i18n.t() shows the raw key on a miss.
   8. _redirects within Cloudflare's per-file limits.
   9. _headers within the 100-rule limit and the line-length limit.
   10. Per-file size: fails at 25 MiB, warns at 20 MiB.
   11. No executable inline <script> (the production CSP drops it).

   Output: list of failures with the exact file. Exit code 1 if there
   are any, "OK (N checks)" otherwise.
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const common = require('./check-common.js');

const ROOT = path.join(__dirname, '..', '..');
const report = common.newReport();
const I18N_ATTR_RE = common.I18N_ATTRIBUTES.join('|');

function listJsRecursive(dir) {
  if (!fs.existsSync(dir)) return [];
  return common.walk(dir).filter((f) => f.endsWith('.js'));
}

/* 1. JS syntax */
const jsFiles = [
  ...common.listDir(ROOT, /\.js$/),
  ...['assets/js', 'legal', 'about', 'scripts'].flatMap((d) => listJsRecursive(path.join(ROOT, d))),
];
jsFiles.forEach((file) => {
  report.checks++;
  const problem = common.syntaxError(file);
  if (problem) report.failures.push(`${common.rel(ROOT, file)}: does not parse (node --check): ${problem.split('\n')[0]}`);
});

/* 2. es/en key parity (root, legal/, about/) */
['', 'legal', 'about'].forEach((d) => {
  common.checkLocaleParity(report, path.join(ROOT, d), d ? `${d}/` : 'strings.<locale>.js');
});

/* 3. sw.js FILES: every path exists, and every assets/js/ module is listed */
report.checks++;
const swText = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const filesMatch = swText.match(/var FILES = \[([\s\S]*?)\];/);
if (!filesMatch) {
  report.failures.push('sw.js: FILES array not found');
} else {
  const body = filesMatch[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const listed = new Set();
  const re = /'([^']+)'/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    listed.add(m[1]);
    if (!fs.existsSync(path.join(ROOT, m[1].replace(/^\.\//, '')))) {
      report.failures.push(`sw.js: FILES lists ${m[1]} but it does not exist on disk`);
    }
  }
  /* An assets/js/ module loaded by index.html but missing from FILES works online and
     breaks offline. */
  const modules = listJsRecursive(path.join(ROOT, 'assets', 'js'));
  /* An empty list means the folder moved and this gate would check nothing. */
  if (!modules.length) report.failures.push('sw.js: no modules found in assets/js/, so FILES cannot be checked');
  modules.forEach((file) => {
    report.checks++;
    const p = './' + common.rel(ROOT, file);
    if (!listed.has(p)) report.failures.push(`sw.js: FILES is missing ${p} (assets/js/ module loaded by index.html)`);
  });
}

/* 4. manifest.json icons exist */
report.checks++;
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
(manifest.icons || []).forEach((icon) => {
  if (!fs.existsSync(path.join(ROOT, icon.src.replace(/^\.\//, '')))) {
    report.failures.push(`manifest.json: icon ${icon.src} does not exist on disk`);
  }
});

/* 5. Zero-mention rule over the visible pages */
const forbiddenTargets = [path.join(ROOT, 'index.html')]
  .concat(common.listDir(path.join(ROOT, 'legal'), /\.(html?|js)$/))
  .filter((f) => fs.existsSync(f));
common.checkForbiddenTerms(report, ROOT, forbiddenTargets);

/* 6. CSP present, with correct source-expression quoting */
report.checks++;
const headers = common.readHeaders(ROOT);
if (headers === null || !/^\s*Content-Security-Policy:/im.test(headers)) {
  report.failures.push('_headers: no Content-Security-Policy line found');
} else {
  common.checkCspQuoting(report, ROOT);
}

/* 7. Usage vs. registration, per locale. Static extraction only: the built-in
   DICT plus each strings.<locale>.js. register() merges at every level,
   so a strings file changes a text of the built-in DICT and keeps the ones beside it. */
function builtinDict() {
  const file = path.join(ROOT, 'assets', 'js', 'i18n.js');
  if (!fs.existsSync(file)) return {};
  const block = common.extractObjectLiteral(fs.readFileSync(file, 'utf8'), 'var DICT = ');
  if (!block) return {};
  try {
    return vm.runInNewContext('(' + block + ')', {}, { filename: file });
  } catch (e) {
    return {};
  }
}

function registeredDictsByLocale(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  fs.readdirSync(dir)
    .filter((name) => /^strings\.[a-zA-Z0-9-]+\.js$/.test(name))
    .forEach((name) => {
      const loc = name.match(/^strings\.([a-zA-Z0-9-]+)\.js$/)[1];
      const dict = common.extractDict(path.join(dir, name));
      if (dict) out[loc] = dict;
    });
  return out;
}

/* Copies `source` into `target` as App.i18n.register() does: branches merge, texts replace. */
function mergeDict(target, source) {
  Object.keys(source || {}).forEach((k) => {
    const value = source[k];
    const branch = value && typeof value === 'object' && !Array.isArray(value);
    target[k] = branch ? mergeDict(target[k] && typeof target[k] === 'object' ? target[k] : {}, value) : value;
  });
  return target;
}

function mergedFlatKeys(builtinForLocale, registeredForLocale) {
  const merged = mergeDict(mergeDict({}, builtinForLocale), registeredForLocale);
  /* A plural entry ({ one, other }) is a key too: t('key', { count }) picks its form. */
  return common.flattenKeys(merged, '').concat(pluralPaths(merged, ''));
}

/* Paths of the plural entries ({ one, other }) in a dictionary. */
function pluralPaths(obj, prefix) {
  let out = [];
  Object.keys(obj || {}).forEach((k) => {
    const v = obj[k];
    if (!v || typeof v !== 'object' || Array.isArray(v)) return;
    const key = prefix ? prefix + '.' + k : k;
    if ('one' in v || 'other' in v) out.push(key);
    out = out.concat(pluralPaths(v, key));
  });
  return out;
}

function extractHtmlKeys(file) {
  if (!fs.existsSync(file)) return [];
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  const re = new RegExp(`\\b(?:${I18N_ATTR_RE})="([^"]+)"`, 'g');
  let m;
  while ((m = re.exec(src)) !== null) out.push({ key: m[1], file: common.rel(ROOT, file) });
  return out;
}

function extractJsI18nCalls(file) {
  if (!fs.existsSync(file)) return [];
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  /* A call with a concatenated key (t('a.' + x)) captures only its literal
     prefix, which ends in '.'; a prefix match below resolves it. */
  const re = /\bApp\.i18n\.t\(\s*(['"])([^'"]+)\1/g;
  let m;
  while ((m = re.exec(src)) !== null) out.push({ key: m[2], file: common.rel(ROOT, file) });
  return out;
}

function checkUsageAgainstRegistration(usedEntries, builtinObj, registeredDicts, label) {
  Object.keys(registeredDicts).forEach((loc) => {
    const validKeys = mergedFlatKeys(builtinObj[loc], registeredDicts[loc]);
    const validSet = new Set(validKeys);
    usedEntries.forEach((entry) => {
      report.checks++;
      if (validSet.has(entry.key)) return;
      /* Only a key ending in '.' can be a dynamic prefix. Anything else must be
         an exact match, or a typo could pass as a prefix of an unrelated key. */
      const prefixMatch = entry.key.slice(-1) === '.' && validKeys.some((k) => k.indexOf(entry.key) === 0);
      if (prefixMatch) return;
      report.failures.push(`[${loc}] ${entry.file}: uses i18n key "${entry.key}" but it is not registered in ${label} for locale "${loc}"`);
    });
  });
}

(function checkUsage() {
  const builtin = builtinDict();
  const registeredRoot = registeredDictsByLocale(ROOT);
  const registeredLegal = registeredDictsByLocale(path.join(ROOT, 'legal'));

  let usedRoot = extractHtmlKeys(path.join(ROOT, 'index.html'))
    .concat(extractJsI18nCalls(path.join(ROOT, 'app.js')))
    .concat(extractJsI18nCalls(path.join(ROOT, 'data.js')));
  listJsRecursive(path.join(ROOT, 'assets', 'js')).forEach((f) => { usedRoot = usedRoot.concat(extractJsI18nCalls(f)); });

  const usedLegal = extractHtmlKeys(path.join(ROOT, 'legal', 'index.html'));

  checkUsageAgainstRegistration(usedRoot, builtin, registeredRoot, 'strings.<locale>.js');
  checkUsageAgainstRegistration(usedLegal, builtin, registeredLegal, 'legal/strings.<locale>.js');
})();

/* 8 and 9. Cloudflare limits for _redirects and _headers */
common.checkRedirects(report, ROOT);
common.checkHeaders(report, ROOT);

/* 10. Per-file size limit */
common.checkFileSizes(report, ROOT, common.walk(ROOT));

/* 11. No executable inline <script>. Teclatlon's CSP forbids them. */
common.checkInlineScripts(report, ROOT, { skip: common.skipDirs('doc', 'test-results'), fatal: true });

common.finish(report);
