#!/usr/bin/env node
// suite-branding.js — checks that every page of one suite app takes its branding from the app's
// own stylesheets, starting from the template (apptonomia/doc/templates). Canonical source:
// apptonomia/scripts/suite/suite-branding.js. Copied byte for byte to
// <app>/scripts/checks/suite-branding.js by apptonomia/scripts/suite/sync-suite-chrome.js, so each
// app's CI can run it alone (`node scripts/checks/suite-branding.js`). Never edit a copy by hand.
//
// The contract, per page with a data-suite-kind (the same pages suite-markup.js audits):
//   1. A stylesheet the page links declares the brand colour (--accent) and the ink on it
//      (--color-on-accent). These are the app's own tokens: the suite never supplies a colour.
//   2. A stylesheet the page links declares the suite button: .btn with background var(--accent)
//      and colour var(--color-on-accent). Every button of the suite (the "← Menú" of the flow block,
//      and the screen's own next and "more" buttons) takes the app's look from this rule.
//   3. A button the screen marks for the flow block (data-suite-flow-button) has the class "btn".
//   4. The shared chrome paints no menu button: in the shared stylesheet block (between the
//      "suite:suite-chrome" markers) no rule for .suite-chrome-menu gives it a background, a border
//      or a colour. The look of the menu is the app's .btn.
//
// Usage: node suite-branding.js [appRoot]   (default: the current directory)
// Exit code 1 when any page fails. No dependencies.

'use strict';

const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', '.git', '.wrangler', '.claude', '.github', 'test-results',
  'graphify-out', 'graphify-out-meta', 'doc', 'tests', 'scripts', '.playwright-cli', '.mavis']);

/* Every HTML file of the app, skipping the folders in SKIP_DIRS. */
function htmlFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) htmlFiles(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '');
}

/* The local stylesheets a page links, resolved to files of the app. Remote links are not the app's. */
function linkedStyles(html, file, appRoot) {
  const out = [];
  for (const tag of stripComments(html).match(/<link\b[^>]*>/g) || []) {
    if (!/\brel="stylesheet"/.test(tag)) continue;
    const href = (tag.match(/\bhref="([^"]+)"/) || [])[1];
    if (!href || /^(https?:)?\/\//.test(href)) continue;
    const clean = href.split(/[?#]/)[0];
    const target = clean.startsWith('/') ? path.join(appRoot, clean) : path.resolve(path.dirname(file), clean);
    out.push({ href, target });
  }
  return out;
}

/* Does the stylesheet text declare the suite button: .btn, background var(--accent), colour var(--color-on-accent)? */
function declaresSuiteButton(css) {
  const rule = /(^|[}\s,])\.btn\s*\{([^}]*)\}/g;
  let match;
  while ((match = rule.exec(css))) {
    const body = match[2];
    if (/background(-color)?\s*:\s*var\(--accent[,)]/.test(body) && /(^|[\s;])color\s*:\s*var\(--color-on-accent[,)]/.test(body)) {
      return true;
    }
  }
  return false;
}

/* The shared chrome block of a stylesheet (between its markers), without comments. */
function sharedChromeBlock(css) {
  const begin = css.indexOf('/* suite:suite-chrome:begin');
  if (begin === -1) return '';
  const end = css.indexOf('/* suite:suite-chrome:end */', begin);
  return stripComments(css.slice(begin, end === -1 ? css.length : end));
}

/* A rule of the shared chrome that gives the menu button its own look (a background, a border or a colour). */
function chromePaintsMenu(css) {
  const block = sharedChromeBlock(css);
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = rule.exec(block))) {
    if (!/\.suite-chrome-menu\b/.test(match[1])) continue;
    if (/(^|[\s;{])(background|border|color)(-color)?\s*:/.test(match[2])) return true;
  }
  return false;
}

/* The problems of one suite page, empty when it conforms. null for a page that is not a suite page
   (no data-suite-kind on <body>): it is not audited. */
function pageProblems(file, appRoot) {
  const html = fs.readFileSync(file, 'utf8');
  if (!/<body\b[^>]*\bdata-suite-kind="[^"]+"/.test(html)) return null;
  const out = [];
  const css = [];
  for (const sheet of linkedStyles(html, file, appRoot)) {
    if (!fs.existsSync(sheet.target)) {
      out.push(`stylesheet ${sheet.href} is not in the app`);
      continue;
    }
    css.push(fs.readFileSync(sheet.target, 'utf8'));
  }
  const all = css.join('\n');
  if (!/--accent\s*:/.test(all) || !/--color-on-accent\s*:/.test(all)) {
    out.push('no stylesheet the page links declares the brand colour and its ink (--accent, --color-on-accent): the app has no branding here');
  }
  if (!css.some(declaresSuiteButton)) {
    out.push('no stylesheet the page links declares the suite button (.btn with background var(--accent) and colour var(--color-on-accent))');
  }
  for (const tag of stripComments(html).match(/<(a|button)\b[^>]*\bdata-suite-flow-button\b[^>]*>/g) || []) {
    const classes = ((tag.match(/\sclass="([^"]*)"/) || [])[1] || '').split(/\s+/);
    if (!classes.includes('btn')) {
      out.push('a flow button (data-suite-flow-button) has no class "btn": the button takes the look of the app from .btn');
      break;
    }
  }
  if (css.some(chromePaintsMenu)) {
    out.push('the shared chrome paints the menu button (.suite-chrome-menu): its look is the app\'s .btn, so the shared stylesheet gives it no background, border or colour');
  }
  return out;
}

/* The scripts that may create a <button> themselves: the locale picker (its own control, with its own
   sheet), the locale settings drawer (its own trigger, added by the 2026-12-19 locale-picker fix) and
   the shared chrome (the header and footer, which exist before any app script runs). Every
   other script asks App.buttons.create (the shared block scripts/suite/buttons.js), so all the suite's
   buttons carry the class "btn" and take the app's branding from there. */
const BUTTON_OWNERS = new Set(['locale-picker.js', 'locale-settings.js', 'suite-chrome.js']);

function jsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) jsFiles(full, out);
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

// The app's scripts that create a <button> outside the shared block. Empty when every button comes from App.buttons.
function scriptProblems(appRoot) {
  const found = [];
  for (const dir of ['assets/js', 'js']) {
    const abs = path.join(appRoot, dir);
    if (!fs.existsSync(abs)) continue;
    for (const file of jsFiles(abs)) {
      if (BUTTON_OWNERS.has(path.basename(file))) continue;
      const src = fs.readFileSync(file, 'utf8').replace(/\/\* suite:buttons:begin[\s\S]*?suite:buttons:end \*\//, '');
      if (/createElement\(\s*['"]button['"]\s*\)/.test(src)) found.push(path.relative(appRoot, file).split(path.sep).join('/'));
    }
  }
  return found;
}

function main() {
  const appRoot = path.resolve(process.argv[2] || '.');
  const files = htmlFiles(appRoot);
  let pages = 0;
  const failures = [];
  for (const rel of scriptProblems(appRoot)) {
    failures.push(`✗ ${rel}: creates a button itself; call App.buttons.create (scripts/suite/buttons.js) instead`);
  }
  for (const file of files) {
    const problems = pageProblems(file, appRoot);
    if (problems === null) continue;
    pages += 1;
    const rel = path.relative(appRoot, file).split(path.sep).join('/');
    for (const problem of problems) failures.push(`✗ ${rel}: ${problem}`);
  }
  if (failures.length) {
    failures.forEach((line) => console.log(line));
    console.log(`\n${failures.length} problem(s) in the branding of ${pages} page(s). The app's branding comes from its own stylesheets: see the contract at the top of this file.`);
    process.exitCode = 1;
    return;
  }
  console.log(`ok       branding: ${pages} page(s) take their branding from the app's own stylesheets`);
}

if (require.main === module) main();

module.exports = { pageProblems, declaresSuiteButton, chromePaintsMenu };
