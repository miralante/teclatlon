#!/usr/bin/env node
/*
 * Suite i18n contract. Canonical source: apptonomia/scripts/suite/check-i18n.js
 * (copied to every app and to doc/templates by scripts/suite/sync-whole-files.js).
 *
 * Checks every strings.<locale>.js pair, not just the landing page:
 *   - Spanish and English are present and register a dictionary.
 *   - every locale in a directory has the same dotted keys;
 *   - a blank value is present in all locales or none, and {placeholders}
 *     match between locales.
 *
 *   - the prepaint.js tag of every page has the languages, the default and the storage key of the engine.
 *
 * Pass --html to also verify static data-i18n* keys on pages that load a
 * discoverable strings.<locale>.js file. App-specific checkers remain the
 * authority for richer runtime dictionaries and keys assembled in JavaScript.
 *
 * App-specific checks remain in scripts/checks/check.js (for dynamic JavaScript
 * keys, catalogues and domain data). This file is intentionally dependency
 * free so the same gate runs locally, in CI and in a new app scaffold.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../..');
const SKIP = new Set([
  '.git', '.claude', '.mavis', '.playwright-cli', '.wrangler',
  'node_modules', 'coverage', 'dist', 'build', 'test-results',
  'playwright-report', 'graphify-out', 'graphify-out-meta',
]);
const failures = [];
let checks = 0;

function walk(dir, out) {
  out = out || [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink() || (entry.isDirectory() && SKIP.has(entry.name))) continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, out);
    else out.push(file);
  }
  return out;
}

function relative(file) { return path.relative(ROOT, file).split(path.sep).join('/'); }

function flatten(value, prefix, out) {
  out = out || {};
  prefix = prefix || '';
  for (const [name, child] of Object.entries(value || {})) {
    const key = prefix ? prefix + '.' + name : name;
    if (child && typeof child === 'object' && !Array.isArray(child)) flatten(child, key, out);
    else out[key] = child;
  }
  return out;
}

function readDictionary(file, locale) {
  let captured = null;
  // A file may call register() several times: the engine merges the calls, so all of them count.
  const app = { i18n: { register(dictionary, target) {
    if (typeof target === 'string' && target !== locale) {
      failures.push(relative(file) + ": registers '" + target + "' texts in the '" + locale + "' file");
    }
    captured = Object.assign(captured || {}, flatten(dictionary));
  } } };
  const sandbox = { App: app, console: { warn() {} } };
  sandbox.window = sandbox;
  sandbox.I18N = {};
  sandbox.__i18n_strings__ = {};
  try {
    vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file, timeout: 1000 });
  } catch (error) {
    failures.push(relative(file) + ': could not load dictionary (' + error.message + ')');
    return null;
  }
  if (!captured && sandbox.I18N) captured = sandbox.I18N[locale];
  if (!captured && sandbox.__i18n_strings__) captured = sandbox.__i18n_strings__[locale];
  if (!captured || typeof captured !== 'object') {
    failures.push(relative(file) + ': does not register a dictionary with App.i18n.register()');
    return null;
  }
  return flatten(captured);
}

function placeholders(value) {
  return [...new Set([...String(value).matchAll(/\{(\w+)\}/g)]
    .filter((match) => match.index === 0 || String(value)[match.index - 1] !== '{')
    .filter((match) => String(value)[match.index + match[0].length] !== '}')
    .map((match) => match[1]))].sort().join('|');
}

function isSharedRuntimeKey(key) {
  // These branches may be supplied or overridden by a shared runtime; their
  // app-specific completeness is checked by the existing domain checker.
  return /^(?:core|feedback|ui)\./.test(key);
}

function discoverPairs(files) {
  const pairs = new Map();
  const re = /^strings\.([a-zA-Z0-9-]+)\.js$/;
  for (const file of files) {
    const match = path.basename(file).match(re);
    if (!match) continue;
    const dir = path.dirname(file);
    if (!pairs.has(dir)) pairs.set(dir, new Map());
    pairs.get(dir).set(match[1], file);
  }
  return pairs;
}

// Each page repeats three constants of the engine in its prepaint.js tag, because that script runs before the
// engine loads. A page left behind when a language is added would paint in the wrong one.
function checkPrepaint(htmlFiles) {
  const engine = path.join(ROOT, 'assets', 'js', 'i18n.js');
  if (!fs.existsSync(engine)) return;
  const source = fs.readFileSync(engine, 'utf8');
  const constant = (name) => (new RegExp('\\bvar\\s+' + name + '\\s*=\\s*([^;]+);').exec(source) || [])[1] || '';
  const strings = (text) => [...text.matchAll(/["']([^"']+)["']/g)].map((match) => match[1]).join(',');
  const expected = {
    'data-locales': strings(constant('SUPPORTED_LOCALES')),
    'data-default': strings(constant('DEFAULT_LOCALE')),
    'data-storage-key': strings(constant('STORAGE_KEY')),
  };
  for (const file of htmlFiles) {
    const tag = /<script\b[^>]*\bprepaint\.js[^>]*>/i.exec(fs.readFileSync(file, 'utf8'));
    if (!tag) continue;
    for (const [name, value] of Object.entries(expected)) {
      if (!value) continue;
      checks++;
      const found = (new RegExp(name + '\\s*=\\s*(["\'])(.*?)\\1').exec(tag[0]) || [])[2];
      if ((found || '').replace(/\s+/g, '') !== value) {
        failures.push(relative(file) + ': ' + name + '="' + (found || '') + '" on prepaint.js, and assets/js/i18n.js says "' + value + '"');
      }
    }
  }
}

function main() {
  const files = walk(ROOT);
  const pairs = discoverPairs(files);
  const dictionaries = new Map();
  const checkHtmlUsage = process.argv.includes('--html');

  for (const [dir, locales] of pairs) {
    const label = relative(dir) || '.';
    checks++;
    if (!locales.has('es') || !locales.has('en')) {
      failures.push(label + ': strings.es.js and strings.en.js are both required');
      continue;
    }

    const byLocale = new Map();
    for (const [locale, file] of locales) {
      const dict = readDictionary(file, locale);
      if (dict) byLocale.set(locale, dict);
    }
    dictionaries.set(dir, byLocale);
    if (byLocale.size !== locales.size) continue;

    const localeNames = [...byLocale.keys()].sort();
    const baseLocale = localeNames.includes('es') ? 'es' : localeNames[0];
    const base = byLocale.get(baseLocale);
    for (const locale of localeNames) {
      if (locale === baseLocale) continue;
      checks++;
      const other = byLocale.get(locale);
      const baseKeys = Object.keys(base).filter((key) => !isSharedRuntimeKey(key)).sort();
      const otherKeys = Object.keys(other).filter((key) => !isSharedRuntimeKey(key)).sort();
      const missing = baseKeys.filter((key) => !Object.prototype.hasOwnProperty.call(other, key));
      const extra = otherKeys.filter((key) => !Object.prototype.hasOwnProperty.call(base, key));
      if (missing.length || extra.length) {
        failures.push(label + ': key parity ' + baseLocale + '/' + locale +
          (missing.length ? '; missing in ' + locale + ': ' + missing.join(', ') : '') +
          (extra.length ? '; missing in ' + baseLocale + ': ' + extra.join(', ') : ''));
      }
      for (const key of baseKeys) {
        if (!Object.prototype.hasOwnProperty.call(other, key)) continue;
        const baseEmpty = String(base[key]).trim() === '';
        const otherEmpty = String(other[key]).trim() === '';
        if (baseEmpty !== otherEmpty) {
          failures.push(label + ': blank value differs for ' + key + ' (' + baseLocale + '/' + locale + ')');
        }
        if (!baseEmpty && !otherEmpty && placeholders(base[key]) !== placeholders(other[key])) {
          failures.push(label + ': placeholder mismatch for ' + key + ' (' + baseLocale + '/' + locale + ')');
        }
      }
    }
  }

  // Optional static HTML-key check for apps whose own checker does not already
  // cover usage. Existing app checkers remain responsible for keys assembled
  // in JS, dynamic data, and built-in runtime dictionaries.
  const htmlFiles = files.filter((file) => file.endsWith('.html') &&
    !/(^|[\\/])(doc|tests|scripts|test-results|playwright-report)([\\/]|$)/.test(file));
  checkPrepaint(htmlFiles);
  const scriptSrcRe = /\bsrc\s*=\s*(["'])(.*?)\1/gi;
  const attrRe = /\bdata-i18n(?:-[\w-]+)?\s*=\s*(["'])(.*?)\1/gi;
  for (const file of checkHtmlUsage ? htmlFiles : []) {
    const source = fs.readFileSync(file, 'utf8');
    const loadedDirs = new Set();
    let scriptMatch;
    while ((scriptMatch = scriptSrcRe.exec(source))) {
      const src = scriptMatch[2].split('?')[0];
      if (!/strings\.[a-zA-Z0-9-]+\.js$/.test(src) || /^(?:https?:)?\/\//i.test(src)) continue;
      const target = src.startsWith('/')
        ? path.resolve(ROOT, '.' + src)
        : path.resolve(path.dirname(file), src);
      const dir = path.dirname(target);
      if (dictionaries.has(dir)) loadedDirs.add(dir);
    }
    if (!loadedDirs.size) continue;

    const available = new Set();
    for (const dir of loadedDirs) {
      const locales = dictionaries.get(dir);
      const dictionary = locales && (locales.get('es') || locales.values().next().value);
      if (dictionary) Object.keys(dictionary).forEach((key) => available.add(key));
    }
    let attrMatch;
    while ((attrMatch = attrRe.exec(source))) {
      const key = attrMatch[2].trim();
      if (isSharedRuntimeKey(key)) continue;
      checks++;
      if (!available.has(key)) failures.push(relative(file) + ': unregistered data-i18n key "' + key + '"');
    }
  }

  if (failures.length) {
    console.error('i18n contract: ' + failures.length + ' failure(s) across ' + checks + ' checks');
    failures.forEach((failure) => console.error('  - ' + failure));
    process.exitCode = 1;
  } else {
    console.log('i18n contract: OK (' + checks + ' checks; ' + pairs.size + ' dictionary location(s))');
  }
}

main();
