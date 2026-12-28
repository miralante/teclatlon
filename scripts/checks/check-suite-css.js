#!/usr/bin/env node
// scripts/suite/check-suite-css.js — the stylesheet organisation of the suite.
//
// Canonical source. sync-whole-files.js copies it to scripts/checks/check-suite-css.js of
// every app, so each app checks itself in its own CI with no dependency on apptonomia.
//
// On one app's own files it checks:
//   1. Load order: on every page, assets/css/suite-base.css is the first app stylesheet,
//      and assets/css/brand.css comes right after it (before tokens, styles, components).
//   2. Every stylesheet a page links exists.
//   3. brand.css sets only the brand slots (--accent, --accent-soft, --accent-2,
//      --accent-2-soft, --color-on-accent) and the skin variables of the suite (--suite-*, the ones
//      in the suite-skin block of suite-base.css), with the theme selectors around them. A brand.css
//      with the mark "suite-skin: independent" sets every skin variable.
//   4. The template blocks (suite-skin, answer-round, celebrate, carousel, recall-card, suite-chrome,
//      screen-body) are defined in suite-base.css, never copied into the app's own stylesheet.
//   5. The shared components sheet is named components.css (no componentes.css).
//   6. The service worker precaches suite-base.css and brand.css when the app has them.
//   7. The pages, the scripts and the stylesheets use the same names. A name changed on one side only
//      is valid code everywhere, so nothing else notices it:
//        - a stylesheet uses a variable that nobody sets and gives no fallback;
//        - a script looks up an id that no page or script creates;
//        - a page or its own script uses a class with no style that no script reads;
//        - a stylesheet of the app has a rule for a class or an id that nobody uses.
//      The app's app.config.json may hold "checkNames": { "allow": ["name"], "data": ["assets/js/data."] }:
//      names that must stay, and the start of the paths of scripts that hold content, not code.
//
// Usage:
//   node scripts/checks/check-suite-css.js                 # the app this file sits in (copy)
//   node scripts/suite/check-suite-css.js --app <dir>      # any app root (canonical)
//   node scripts/suite/check-suite-css.js --suite          # suite level: sync lists agree
//
// Node only, no dependencies. Exit code 1 when any gate fails.

'use strict';

const fs = require('fs');
const path = require('path');

const SUITE_ROOT = path.resolve(__dirname, '..', '..', '..');
const DEFAULT_APP_ROOT = path.resolve(__dirname, '..', '..');

const SUITE_BASE = 'assets/css/suite-base.css';
const BRAND = 'assets/css/brand.css';
const BRAND_SLOTS = new Set(['--accent', '--accent-soft', '--accent-2', '--accent-2-soft', '--color-on-accent']);
const INDEPENDENT_MARK = 'suite-skin: independent';
const TEMPLATE_BLOCKS = ['suite-skin', 'answer-round', 'celebrate', 'carousel', 'recall-card', 'suite-chrome', 'screen-body'];
const SUITE_APPS = ['apptonomia', 'calculia', 'memofun', 'routime', 'teclatlon', 'okeymoney', 'ludia', 'sinonimia'];
// Generated output (Playwright's test-results and report) is not part of the app; a nested git checkout
// (a worktree or clone, which has a .git entry) is another checkout and is skipped in walk().
const SKIP_DIRS = new Set(['node_modules', '.git', '.claude', '.wrangler', 'graphify-out', 'graphify-out-meta',
  'test-results', 'playwright-report']);

const failures = [];
const fail = (msg) => failures.push(msg);

function walk(dir, ext, out, root) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) && !fs.existsSync(path.join(full, '.git'))) walk(full, ext, out, root);
    } else if (e.name.endsWith(ext)) {
      out.push(path.relative(root, full).split(path.sep).join('/'));
    }
  }
  return out;
}

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Local stylesheet hrefs of one page, in document order, as root-relative posix paths.
function pageStylesheets(root, pageRel, html) {
  const pageDir = path.posix.dirname(pageRel);
  const hrefs = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    if (!/\brel=["']stylesheet["']/i.test(tag)) continue;
    const m = tag.match(/\bhref=["']([^"']+)["']/i);
    if (!m || /^(https?:)?\/\//i.test(m[1])) continue;
    const clean = m[1].split(/[?#]/)[0];
    const rel = clean.startsWith('/')
      ? clean.slice(1)
      : path.posix.normalize(path.posix.join(pageDir, clean));
    hrefs.push(rel);
  }
  return hrefs;
}

function checkPages(root, pages) {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    const sheets = pageStylesheets(root, page, html);
    for (const rel of sheets) {
      if (!fs.existsSync(path.join(root, rel))) fail(`${page}: links ${rel}, which does not exist`);
    }
    const idx = (name) => sheets.indexOf(name);
    const base = idx(SUITE_BASE);
    const brand = idx(BRAND);
    if (base > 0) {
      fail(`${page}: ${SUITE_BASE} must be the first app stylesheet`);
    }
    if (brand !== -1) {
      const before = sheets.slice(0, brand).filter((s) => s !== SUITE_BASE);
      if (before.length > 0) fail(`${page}: ${BRAND} must come before ${before.join(', ')}`);
    }
  }
}

// The variables of the suite-skin block of a stylesheet, name -> value. Empty when it has no block.
function skinVariables(css) {
  const begin = css.indexOf('/* suite:suite-skin:begin');
  const end = css.indexOf('/* suite:suite-skin:end */', begin);
  const out = new Map();
  if (begin === -1 || end === -1) return out;
  for (const m of stripComments(css.slice(begin, end)).matchAll(/(--suite-[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1], m[2].trim());
  return out;
}

const isIndependent = (css) => css.includes(INDEPENDENT_MARK);

// The skin variables a brand sheet sets for every theme (in a plain :root rule).
function declaredVariables(css) {
  const out = new Set();
  for (const rule of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (rule[1].trim() !== ':root') continue;
    for (const m of rule[2].matchAll(/(--suite-[\w-]+)\s*:/g)) out.add(m[1]);
  }
  return out;
}

function checkBrand(root) {
  const file = path.join(root, BRAND);
  if (!fs.existsSync(file)) return;
  const source = fs.readFileSync(file, 'utf8');
  const base = path.join(root, SUITE_BASE);
  const skin = fs.existsSync(base) ? skinVariables(fs.readFileSync(base, 'utf8')) : new Map();
  if (isIndependent(source)) {
    const declared = declaredVariables(source);
    const missing = [...skin.keys()].filter((name) => !declared.has(name));
    if (missing.length > 0) fail(`${BRAND}: its skin is independent and does not set ${missing.join(', ')}`);
  }
  const css = stripComments(source);
  for (const body of css.match(/\{[^{}]*\}/g) || []) {
    for (const decl of body.slice(1, -1).split(';')) {
      const colon = decl.indexOf(':');
      if (colon === -1) continue;
      const prop = decl.slice(0, colon).trim();
      if (!prop) continue;
      if (!BRAND_SLOTS.has(prop) && !skin.has(prop)) fail(`${BRAND}: sets ${prop}, which is not a brand slot or a skin variable`);
    }
  }
}

function checkTemplateBlocks(root, cssFiles) {
  if (!fs.existsSync(path.join(root, SUITE_BASE))) return;
  for (const rel of cssFiles) {
    if (rel === SUITE_BASE) continue;
    const css = fs.readFileSync(path.join(root, rel), 'utf8');
    for (const name of TEMPLATE_BLOCKS) {
      if (css.includes(`suite:${name}:begin`)) {
        fail(`${rel}: defines the ${name} block, which belongs in ${SUITE_BASE} (one definition)`);
      }
    }
  }
}

function checkComponentsName(root) {
  if (fs.existsSync(path.join(root, 'assets/css/componentes.css'))) {
    fail('assets/css/componentes.css: the shared components sheet is called components.css');
  }
}

function checkServiceWorker(root) {
  const file = path.join(root, 'sw.js');
  if (!fs.existsSync(file)) return;
  const sw = fs.readFileSync(file, 'utf8');
  for (const rel of [SUITE_BASE, BRAND]) {
    if (fs.existsSync(path.join(root, rel)) && !sw.includes(rel)) {
      fail(`sw.js: ${rel} exists but is not precached`);
    }
  }
}

// Shared stylesheets: an app does not have to use every block of them.
const SHARED_SHEETS = new Set([SUITE_BASE, 'assets/css/locale-picker.css', 'about/styles.css']);
// The site itself: no tooling, tests or documents, and not the service worker, which only lists files.
const NOT_SITE = /^(?:(?:scripts|tests|doc)\/|sw\.js$|playwright\.config\.js$)/;

const matches = (text, re, group = 1) => [...text.matchAll(re)].map((m) => m[group]);
const stripScript = (js) => js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
// The selectors of a stylesheet, without the declarations (a colour is not an id).
const selectorsOf = (css) => matches(css, /([^{};]+)\{/g).join('\n');
const namesIn = (selectors, mark) => new Set(matches(selectors, new RegExp(`\\${mark}(-?[a-zA-Z_][\\w-]*)`, 'g')));

// The classes a page or a script puts on an element. A name joined to a variable ('level-' + n) is left out.
function classesUsed(text) {
  const lists = [
    ...matches(text, /\bclass=\\?"([^"<>{}$'+]*)"/g),
    ...matches(text, /className\s*=\s*(['"])([^'"]*)\1\s*[;,)\n]/g, 2),
    ...matches(text, /classList\.(?:add|toggle)\(\s*(['"])([\w-]+)\1\s*[,)]/g, 2),
  ];
  return new Set(lists.flatMap((list) => list.split(/\s+/)).filter((name) => /^[a-zA-Z][\w-]*$/.test(name) && !name.endsWith('-')));
}

function checkNames(root, pages, cssFiles) {
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const config = path.join(root, 'app.config.json');
  const own = fs.existsSync(config) ? JSON.parse(fs.readFileSync(config, 'utf8')).checkNames || {} : {};
  const allowed = new Set(own.allow || []);
  const isData = (rel) => (own.data || []).some((start) => rel.startsWith(start));
  const css = new Map(cssFiles.map((rel) => [rel, stripComments(read(rel))]));
  const js = new Map(walk(root, '.js', [], root).filter((rel) => !NOT_SITE.test(rel) && !isData(rel)).map((rel) => [rel, stripScript(read(rel))]));
  const html = new Map(pages.map((rel) => [rel, read(rel).replace(/<!--[\s\S]*?-->/g, '')]));
  const code = [...js.values(), ...html.values()];
  const everywhere = (re, group) => new Set(code.flatMap((text) => matches(text, re, group)));
  const list = (names) => [...names].filter((name) => !allowed.has(name.replace(/^[.#]/, ''))).sort();

  // Variables.
  const set = new Set([...css.values()].flatMap((text) => matches(text, /(--[\w-]+)\s*:/g)));
  for (const name of everywhere(/(--[a-zA-Z][\w-]*)(?:\s*:|['"]\s*[,\]])/g)) set.add(name);
  for (const [rel, text] of css) {
    const unset = list(new Set(matches(text, /var\(\s*(--[\w-]+)\s*\)/g).filter((name) => !set.has(name))));
    if (unset.length) fail(`${rel}: uses variables that nobody sets: ${unset.join(', ')}`);
  }

  // Ids. An id counts as created when it is written anywhere but in a lookup (id="x", el.id = 'x', a helper's argument).
  const lookup = /(?:getElementById\(\s*["']|(?:\$|querySelector)\(\s*["']#)([\w-]+)["']\s*\)/g;
  const written = code.map((text) => text.replace(lookup, ' '));
  const ids = new Set(written.flatMap((text) => matches(text, /["']([\w-]+)\\?["']/g)));
  const idPrefixes = written.flatMap((text) => matches(text, /\bid\s*=\s*\\?["']([\w-]+)["']\s*\+/g));
  for (const [rel, text] of js) {
    const absent = list(new Set(matches(text, lookup).filter((id) => !ids.has(id) && !idPrefixes.some((p) => id.startsWith(p)))));
    if (absent.length) fail(`${rel}: looks up ids that no page or script creates: ${absent.join(', ')}`);
  }

  // Classes without a style. A class that a script reads by name is a hook, not a missing style.
  const styled = new Set([...css.values()].flatMap((text) => [...namesIn(selectorsOf(text), '.')]));
  const hooks = everywhere(/["'`\s,>(]\.([a-zA-Z][\w-]*)/g);
  // The tests read names too.
  for (const dir of ['tests', 'scripts/browser']) {
    for (const rel of walk(path.join(root, dir), '.js', [], root)) for (const name of matches(read(rel), /\.([a-zA-Z][\w-]*)/g)) hooks.add(name);
  }
  for (const name of everywhere(/classList\.contains\(\s*["']([\w-]+)/g)) hooks.add(name);
  const inline = [...html.values()].flatMap((text) => matches(text, /<style[^>]*>([\s\S]*?)<\/style>/g)).join('\n');
  for (const name of namesIn(inline, '.')) styled.add(name);
  for (const [rel, text] of [...html, ...js]) {
    const bare = list([...classesUsed(text)].filter((name) => !styled.has(name) && !hooks.has(name)));
    if (bare.length) fail(`${rel}: uses classes with no style: ${bare.join(', ')}`);
  }

  // Rules for names that nobody uses.
  const words = everywhere(/([a-zA-Z_][\w-]*)/g);
  // A name may be joined from parts, by its start ('level-' + n) or by its end (kind + '-strip').
  const prefixes = [...everywhere(/(?<![\w-])([a-zA-Z][\w-]*-)(?=["'`]|\$\{)/g)];
  const endings = [...everywhere(/(?:\+\s*["']|\})(-[a-zA-Z][\w-]*)/g)];
  for (const [rel, text] of css) {
    if (SHARED_SHEETS.has(rel)) continue;
    // Nor of the shared blocks inside its own sheets.
    const selectors = selectorsOf(stripComments(read(rel).replace(/\/\* suite:([\w-]+):begin[\s\S]*?\/\* suite:\1:end \*\//g, '')));
    const unused = ['.', '#'].flatMap((mark) => [...namesIn(selectors, mark)]
      .filter((name) => !words.has(name) && !prefixes.some((p) => name.startsWith(p)) && !endings.some((e) => name.endsWith(e))).map((name) => mark + name));
    if (list(unused).length) fail(`${rel}: has rules for names that nobody uses: ${list(unused).join(', ')}`);
    if (text.split('{').length !== text.split('}').length) fail(`${rel}: braces do not match`);
  }
}

function checkApp(root) {
  // scripts/ holds tooling pages (downloads, one-off generators), not the served site;
  // doc/ of apptonomia holds the templates, which are checked in the apps that copy them.
  const served = (rel) => !NOT_SITE.test(rel);
  const pages = walk(root, '.html', [], root).filter(served);
  const cssFiles = walk(root, '.css', [], root).filter(served);
  checkPages(root, pages);
  checkBrand(root);
  checkTemplateBlocks(root, cssFiles);
  checkComponentsName(root);
  checkServiceWorker(root);
  checkNames(root, pages, cssFiles);
}

// Suite level (apptonomia): the two sync lists must name the same adopters, and each
// adopter must carry its suite-base.css.
function checkSuite() {
  const readList = (file, name) => {
    const text = fs.readFileSync(path.join(__dirname, file), 'utf8');
    const m = text.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`));
    if (!m) { fail(`${file}: ${name} not found`); return null; }
    return m[1].split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean).sort();
  };
  const targets = readList('sync-suite-base.js', 'TARGETS');
  const owns = readList('sync-suite-blocks.js', 'TEMPLATE_OWNS');
  if (targets && owns && targets.join() !== owns.join()) {
    fail(`sync lists disagree: TARGETS (${targets.join(', ')}) vs TEMPLATE_OWNS (${owns.join(', ')})`);
  }
  for (const app of SUITE_APPS) {
    const hasBase = fs.existsSync(path.join(SUITE_ROOT, app, SUITE_BASE));
    const inTargets = targets && targets.includes(app);
    if (hasBase && !inTargets) fail(`${app}: has ${SUITE_BASE} but is not in TARGETS`);
    if (!hasBase && inTargets) fail(`${app}: is in TARGETS but has no ${SUITE_BASE}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--suite')) {
    checkSuite();
    report('suite (sync lists)', failures);
    return;
  }
  const at = args.indexOf('--app');
  const root = at !== -1 ? path.resolve(args[at + 1]) : DEFAULT_APP_ROOT;
  checkApp(root);
  report(path.basename(root), failures);
}

function report(label, list) {
  if (list.length === 0) {
    console.log(`✓ ${label}: stylesheet organisation and names OK`);
    process.exitCode = 0;
    return;
  }
  for (const msg of list) console.log(`✗ ${label}: ${msg}`);
  console.log(`${list.length} problem(s) found in ${label}.`);
  process.exitCode = 1;
}

module.exports = { skinVariables, isIndependent, declaredVariables, INDEPENDENT_MARK };

if (require.main === module) main();
