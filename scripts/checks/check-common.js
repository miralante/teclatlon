'use strict';
/* ============================================================
   check-common.js: shared structural helpers for scripts/checks/check.js
   in every Miralante suite app. Plain Node, no dependencies.

   Canonical source: apptonomia/scripts/suite/check-common.js.
   Copies: <app>/scripts/checks/check-common.js and
   apptonomia/doc/templates/scripts/checks/check-common.js, kept identical by
   apptonomia/scripts/suite/sync-check-common.js. Edit the canonical file, then
   run the sync. Never edit a copy.

   The helpers encode rules the suite already enforces, so the same file
   gets the same verdict in every app:
     - Cloudflare limits. _headers: 100 path rules and 2 000
       characters per line. _redirects: 2 000 static and 100 dynamic, 1 000
       characters per line. Per-file size: warn at 20 MiB, fail at 25 MiB.
     - Inline <script> blocks, which the production CSP silently drops.
     - Quoting of CSP source expressions ('self', not ''self'').
     - The zero-mention rule for disability, occupational therapy and minors.
     - es/en key parity in strings.<locale>.js files.

   Each helper takes a `report` object created by newReport() and records
   into it. finish(report) prints the result and sets the exit code.
   ============================================================ */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const MiB = 1024 * 1024;

const LIMITS = Object.freeze({
  headerRules: 100,            // https://developers.cloudflare.com/pages/configuration/headers/
  headerLineChars: 2000,       // same page: 2,000 characters per line
  staticRedirects: 2000,       // https://developers.cloudflare.com/pages/configuration/redirects/
  dynamicRedirects: 100,
  redirectLineChars: 1000,     // same page: 1,000 characters per declaration
  warnBytes: 20 * MiB,
  failBytes: 25 * MiB,         // per-file limit, Cloudflare
});

/* Directories that are never shipped or never worth scanning. Matched by
   name at any depth. Apps add their own with skipDirs(...). */
const SKIP_DIRS = new Set([
  '.git', '.claude', '.wrangler', '.dev', '.firebase', '.vscode', 'node_modules',
  'graphify-out', 'graphify-out-meta', 'audit-out', 'test-results', 'playwright-report',
]);

const INLINE_DATA_TYPE = /^(application\/ld\+json|application\/json|text\/json|text\/template)\s*$/i;

/* Attributes the runtime reads to translate a node. Each suite app's i18n
   runtime reads a subset of these; a page must only use keys that are
   registered, so the scan covers all of them. */
const I18N_ATTRIBUTES = Object.freeze([
  'data-i18n', 'data-i18n-html', 'data-i18n-placeholder', 'data-i18n-aria',
  'data-i18n-aria-label', 'data-i18n-meta', 'data-i18n-title',
]);

/* Union of the forbidden-term lists the apps used. 'word' matches whole words
   (\b boundaries), 'substring' matches anywhere. Lower case. */
const FORBIDDEN_TERMS = Object.freeze([
  ['discapacidad', 'substring'], ['disabilit', 'substring'],
  ['intelectual', 'substring'], ['intellectual', 'substring'],
  ['terapia ocupacional', 'substring'], ['occupational therap', 'substring'],
  ['dificultades cognitivas', 'substring'], ['cognitive difficult', 'substring'],
  ['necesidades especiales', 'substring'], ['special needs', 'substring'],
  ['capacidades diferentes', 'substring'], ['different abilities', 'substring'],
  ['menor de edad', 'substring'], ['menores de edad', 'substring'],
  ['personas menores', 'substring'], ['menor que', 'substring'], ['menores que', 'substring'],
  ['paciente', 'word'], ['patient', 'word'],
  ['minor', 'word'], ['underage', 'word'], ['children', 'word'],
]);

function newReport() {
  return { checks: 0, failures: [], warnings: [] };
}

function skipDirs(...extra) {
  return new Set([...SKIP_DIRS, ...extra]);
}

function rel(root, file) {
  return path.relative(root, file).split(path.sep).join('/');
}

/* Every file under root, skipping directories whose name is in `skip`. */
function walk(root, skip = SKIP_DIRS) {
  const out = [];
  (function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) visit(full);
      } else if (entry.isFile()) {
        out.push(full);
      }
    }
  })(root);
  return out;
}

/* Only the files directly inside dir, not recursive. */
function listDir(dir, pattern = /./) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && pattern.test(e.name))
    .map((e) => path.join(dir, e.name));
}

/* Per-file size check: warn at 20 MiB, fail at 25 MiB. */
function checkFileSizes(report, root, files) {
  for (const file of files) {
    report.checks++;
    const bytes = fs.statSync(file).size;
    const mib = (bytes / MiB).toFixed(2);
    if (bytes >= LIMITS.failBytes) {
      report.failures.push(`${rel(root, file)}: ${mib} MiB; Cloudflare rejects files of 25 MiB or more`);
    } else if (bytes >= LIMITS.warnBytes) {
      report.warnings.push(`${rel(root, file)}: ${mib} MiB; still legal, but close to the 25 MiB per-file limit`);
    }
  }
}

/* Returns the _headers text, or null when the app has no _headers file. */
function readHeaders(root) {
  const file = path.join(root, '_headers');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

/* _headers: a rule is a path line at column 0 followed by its indented header
   lines. Only the path lines count toward the 100-rule limit. Header lines are
   indented, so they are not counted. */
function checkHeaders(report, root) {
  const text = readHeaders(root);
  if (text === null) return false;
  report.checks++;
  let rules = 0;
  text.split(/\r?\n/).forEach((line, i) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.charAt(0) === '#') return;
    if (/^\/\S*\s*$/.test(line)) rules++;
    if (line.length > LIMITS.headerLineChars) {
      report.failures.push(`_headers:${i + 1}: line has ${line.length} characters, the limit is ${LIMITS.headerLineChars}`);
    }
  });
  if (rules > LIMITS.headerRules) {
    report.failures.push(`_headers: ${rules} path rules, the limit is ${LIMITS.headerRules} (Cloudflare rejects the file)`);
  }
  return true;
}

/* CSP source expressions must have exactly one quote on each side of the
   keyword: 'self', not ''self'' (browsers drop the token silently). */
function checkCspQuoting(report, root) {
  const text = readHeaders(root);
  if (text === null) return 0;
  let cspLines = 0;
  text.split(/\r?\n/).forEach((line) => {
    if (!/^\s*Content-Security-Policy:/i.test(line)) return;
    cspLines++;
    const value = line.replace(/^\s*Content-Security-Policy:/i, '');
    value.split(';').forEach((directive) => {
      directive.trim().split(/\s+/).filter(Boolean).forEach((token) => {
        const quotes = (token.match(/'/g) || []).length;
        if (quotes === 0) return;
        const wellFormed = quotes === 2 && token[0] === "'" && token[token.length - 1] === "'";
        if (!wellFormed) {
          report.failures.push(`_headers: malformed CSP source expression "${token}" — quotes must wrap the keyword once (e.g. 'self', not ''self'')`);
        }
      });
    });
  });
  return cspLines;
}

/* True when the CSP forbids inline scripts: script-src is present and does not
   allow 'unsafe-inline'. */
function cspBlocksInline(root) {
  const text = readHeaders(root);
  if (text === null) return false;
  const match = text.match(/^\s*Content-Security-Policy:\s*(.+)$/im);
  return Boolean(match) && !/script-src[^;]*'unsafe-inline'/i.test(match[1]);
}

/* _redirects: static and dynamic entries counted separately, each against its
   own limit. Dynamic = a `:name$` placeholder. Static = a redirect code at the end
   of the line, without a placeholder. */
function checkRedirects(report, root) {
  const file = path.join(root, '_redirects');
  if (!fs.existsSync(file)) return false;
  report.checks++;
  let staticCount = 0;
  let dynamicCount = 0;
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.charAt(0) === '#') return;
    if (line.length > LIMITS.redirectLineChars) {
      report.failures.push(`_redirects:${i + 1}: line has ${line.length} characters, the limit is ${LIMITS.redirectLineChars}`);
    }
    const dynamic = /:\w+\$/.test(trimmed);
    const isStatic = !dynamic && /\s(?:200|301|302|303|307|308)\s*$/.test(trimmed);
    if (isStatic) staticCount++;
    else if (dynamic) dynamicCount++;
  });
  if (staticCount > LIMITS.staticRedirects) {
    report.failures.push(`_redirects: ${staticCount} static redirects, the limit is ${LIMITS.staticRedirects} (Cloudflare rejects the file)`);
  }
  if (dynamicCount > LIMITS.dynamicRedirects) {
    report.failures.push(`_redirects: ${dynamicCount} dynamic redirects, the limit is ${LIMITS.dynamicRedirects} (Cloudflare rejects the file)`);
  }
  return true;
}

/* Inline <script> blocks that the CSP drops. Comments are blanked first, so
   prose that mentions <script> is not a tag. External scripts and data blocks
   (application/ld+json and similar) are allowed. Returns hit messages. */
function findInlineScripts(root, skip = SKIP_DIRS) {
  const hits = [];
  walk(root, skip).filter((f) => /\.html?$/i.test(f)).forEach((file) => {
    const src = fs.readFileSync(file, 'utf8');
    const scannable = src.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
    const tag = /<script\b([^>]*)>/gi;
    let m;
    while ((m = tag.exec(scannable)) !== null) {
      const attrs = m[1];
      if (/\ssrc\s*=/i.test(attrs)) continue;
      const typeMatch = attrs.match(/\stype\s*=\s*["']?([^"'\s>]+)/i);
      const type = typeMatch ? typeMatch[1] : '';
      if (type && INLINE_DATA_TYPE.test(type)) continue;
      const line = scannable.slice(0, m.index).split('\n').length;
      hits.push(`${rel(root, file)}:${line}  <script>${type ? ` type="${type}"` : ''} is inline and will not run under script-src 'self' - move it to an external .js file`);
    }
  });
  return hits;
}

/* Inline-script check. Fatal when the app's CSP blocks inline scripts (the
   block would silently stop running in production), otherwise a warning. */
function checkInlineScripts(report, root, { skip = SKIP_DIRS, fatal = cspBlocksInline(root) } = {}) {
  const hits = findInlineScripts(root, skip);
  report.checks += hits.length;
  (fatal ? report.failures : report.warnings).push(...hits);
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* Forbidden terms found in one text. Returns the matched terms. A word term is
   not matched after '.', so the DOM property `node.children` in code is not
   read as the word "children". */
function forbiddenHits(text) {
  const content = text.toLowerCase();
  return FORBIDDEN_TERMS
    .filter(([term, match]) => (match === 'word'
      ? new RegExp('(?<![\\w.])' + escapeRe(term) + '\\b').test(content)
      : content.includes(term)))
    .map(([term]) => term);
}

/* Zero-mention rule: none of `files` may name disability, occupational
   therapy or minors. The caller picks the files; they are the user-facing set. */
function checkForbiddenTerms(report, root, files) {
  files.forEach((file) => {
    report.checks++;
    forbiddenHits(fs.readFileSync(file, 'utf8')).forEach((term) => {
      report.failures.push(`${rel(root, file)}: contains "${term}" — no user-facing file may mention disability, occupational therapy or minors (see doc/en/accessibility.md)`);
    });
  });
}

/* A stub that accepts any property access, call or construction, so page
   scripts that touch document, fetch or localStorage run to completion in the
   sandbox without throwing. Promises it returns never settle, which keeps
   unhandled rejections out of the check. */
const STUB = new Proxy(function () {}, {
  get: (_t, key) => (typeof key === 'symbol' ? undefined : STUB),
  apply: () => STUB,
  construct: () => STUB,
  set: () => true,
});

/* Runs a file in a sandbox with a fake App.i18n.register and browser-global
   stubs. Returns { registered: [{ dict, locale }] }. Sync errors are caught and
   reported in `error`; the register calls made before an error are kept. */
function runWithRegister(file) {
  const registered = [];
  const sandbox = {
    App: { i18n: { register(dict, locale) { registered.push({ dict, locale }); } } },
    document: STUB, fetch: STUB, localStorage: STUB, sessionStorage: STUB,
    navigator: STUB, location: STUB, console: { log() {}, warn() {}, error() {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    addEventListener() {}, requestAnimationFrame() {},
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  let error = null;
  try {
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file, timeout: 2000 });
  } catch (e) {
    error = e;
  }
  return { registered, error };
}

/* The dictionary a strings.<locale>.js file registers (last string locale). */
function extractDict(file) {
  const { registered } = runWithRegister(file);
  let captured = null;
  registered.forEach(({ dict, locale }) => {
    if (typeof locale === 'string') captured = dict;
  });
  return captured;
}

/* The object literal that follows `marker` in src (e.g. 'var DICT = '),
   found by counting braces outside strings. Survives reformatting, unlike a
   regex over the whole file. Returns null when absent. */
function extractObjectLiteral(src, marker) {
  const start = src.indexOf(marker);
  if (start === -1) return null;
  const open = src.indexOf('{', start);
  if (open === -1) return null;
  let depth = 0;
  let inStr = null;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (ch === '\\') { i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return src.slice(open, i + 1);
    }
  }
  return null;
}

function flattenKeys(obj, prefix = '') {
  let out = [];
  Object.keys(obj || {}).forEach((k) => {
    const key = prefix ? `${prefix}.${k}` : k;
    const value = obj[k];
    if (value && typeof value === 'object' && !Array.isArray(value)) out = out.concat(flattenKeys(value, key));
    else out.push(key);
  });
  return out;
}

/* es/en key parity across every strings.<locale>.js in dir. Skips silently
   when the directory is absent or holds fewer than two locale files. */
function checkLocaleParity(report, dir, label) {
  if (!fs.existsSync(dir)) return;
  const names = fs.readdirSync(dir).filter((n) => /^strings\.[a-zA-Z0-9-]+\.js$/.test(n));
  if (names.length < 2) return;
  report.checks++;
  const keys = {};
  for (const name of names) {
    const dict = extractDict(path.join(dir, name));
    if (!dict) {
      report.failures.push(`${label}: could not extract the dictionary from ${name}`);
      return;
    }
    keys[name] = flattenKeys(dict).sort();
  }
  const [reference, ...others] = names;
  others.forEach((name) => {
    const onlyRef = keys[reference].filter((k) => !keys[name].includes(k));
    const onlyOther = keys[name].filter((k) => !keys[reference].includes(k));
    const detail = [];
    if (onlyRef.length) detail.push(`only in ${reference}: ${onlyRef.join(', ')}`);
    if (onlyOther.length) detail.push(`only in ${name}: ${onlyOther.join(', ')}`);
    if (detail.length) report.failures.push(`${label}: ${detail.join('; ')}`);
  });
}

/* Prints the report and sets the exit code. */
/* The syntax error of a .js file, or null when it parses. The file is parsed in this process, which takes
   milliseconds; starting `node --check` for each file took most of the time of the lint. A file that does
   not parse as a plain script (a module, a top-level return) gets the verdict of `node --check`. */
function syntaxError(file) {
  try {
    new vm.Script(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''), { filename: file });
    return null;
  } catch {
    try {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
      return null;
    } catch (error) {
      return error.stderr ? error.stderr.toString().trim() : error.message;
    }
  }
}

function finish(report) {
  if (report.warnings.length) {
    console.log(`WARNINGS (${report.warnings.length}), non-blocking:`);
    report.warnings.forEach((w) => console.log(`  - ${w}`));
    console.log('');
  }
  if (report.failures.length) {
    console.log(`FAILURES (${report.failures.length}):`);
    report.failures.forEach((f) => console.log(`  - ${f}`));
    process.exitCode = 1;
  } else {
    console.log(`OK (${report.checks} checks)`);
  }
}

module.exports = {
  LIMITS, SKIP_DIRS, I18N_ATTRIBUTES, FORBIDDEN_TERMS, STUB,
  newReport, skipDirs, rel, walk, listDir, readHeaders,
  checkFileSizes, checkHeaders, checkCspQuoting, cspBlocksInline, checkRedirects,
  findInlineScripts, checkInlineScripts, forbiddenHits, checkForbiddenTerms,
  runWithRegister, extractDict, extractObjectLiteral, flattenKeys, checkLocaleParity, syntaxError, finish,
};
