#!/usr/bin/env node
/*
 * Suite i18n contract. Canonical source: apptonomia/scripts/suite/check-i18n.js
 * (copied to every app and to doc/templates by scripts/suite/sync-whole-files.js).
 *
 * Checks every strings.<locale>.js pair, not just the landing page:
 *   - Spanish and English are present and register a dictionary.
 *   - every locale in a directory has the same dotted keys;
 *   - no key of the engine's dictionary is repeated with the same text in every locale: a strings
 *     file changes a shared text, it does not copy it;
 *   - a blank value is present in all locales or none, and {placeholders}
 *     match between locales.
 *
 *   - the prepaint.js tag of every page has the languages, the default and the storage key of the engine.
 *
 * Pass --html to also check every page that loads the engine:
 *   - each data-i18n* key of the page, and each literal key of the scripts it loads
 *     (App.i18n.t('key'), pick('key'), data-i18n="key" in their markup), is in the engine's
 *     dictionary or in one of the tables those files register;
 *   - a key the scripts build with a fixed start (t('level' + n)) has at least one text that starts so;
 *   - the placeholders a script fills, t('key', { name: … }), are the ones the text has: a renamed
 *     placeholder leaves «{name}» on the screen;
 *   - a script gives those values to t() in the same call, and does not replace a {name} by hand in the text it returns;
 *   - each data-i18n-* attribute is one that the engine, or another script of the page, reads;
 *   - the page has a translatable title: data-i18n-title on <html>, or a script that sets
 *     document.title. A page with a fixed title says so with data-title-fixed on <html>.
 * A key that the same script tests with has('key') is optional. A key assembled in
 * JavaScript cannot be read here: the app's own checks remain the authority for those.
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

const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

// The dictionary that the app declares in its engine file, above the shared block.
let engineDict = null;
function engineDictionary() {
  if (!engineDict) engineDict = readEngineDictionary();
  return engineDict;
}

function readEngineDictionary() {
  const file = path.join(ROOT, 'assets', 'js', 'i18n.js');
  if (!fs.existsSync(file)) return {};
  const source = fs.readFileSync(file, 'utf8');
  const at = source.indexOf('/* suite:i18n-core:begin */');
  if (at < 0) return {};
  const sandbox = {};
  sandbox.window = sandbox;
  try {
    vm.runInNewContext(source.slice(0, at) + '\nwindow.engineDict = DICT; })();', sandbox, { filename: file, timeout: 1000 });
  } catch (error) {
    failures.push('assets/js/i18n.js: could not read DICT (' + error.message + ')');
  }
  return sandbox.engineDict || {};
}

// The object literals that a script passes to App.i18n.register(): [{ table, locale }]. A call whose
// argument is not a literal is left out.
function registeredTables(source) {
  const tables = [];
  const re = /i18n\.register\(\s*(?=\{)/g;
  while (re.exec(source)) {
    const start = re.lastIndex;
    // The literal ends at the first closing brace that makes it valid.
    for (let end = source.indexOf('}', start); end >= 0; end = source.indexOf('}', end + 1)) {
      const rest = /^\}\s*(?:,\s*['"]([\w-]+)['"]\s*)?\)/.exec(source.slice(end, end + 80));
      if (!rest) continue;
      try {
        tables.push({ table: vm.runInNewContext('(' + source.slice(start, end + 1) + ')', {}, { timeout: 1000 }), locale: rest[1] });
        break;
      } catch { /* a brace inside a text, or a value that is not a literal: try the next one */ }
    }
  }
  return tables;
}

// Every name a key can be read by: the texts, and the branches above them (a plural entry is an object).
function addNames(names, table) {
  for (const key of Object.keys(flatten(table))) {
    const parts = key.split('.');
    for (let i = 1; i <= parts.length; i++) names.add(parts.slice(0, i).join('.'));
  }
}

// Every text of a dotted key, in whatever locale or table it is: { 'a.b': ['…', '…'] }.
function addTexts(texts, table) {
  for (const [key, value] of Object.entries(flatten(table))) {
    if (typeof value === 'string') texts.set(key, (texts.get(key) || []).concat(value));
  }
}

// The names of an object literal that starts at `start`, or null when it cannot be read (a spread).
function literalNames(code, start) {
  const names = [];
  let depth = 0;
  let expectName = false;
  for (let i = start; i < code.length; i++) {
    const char = code[i];
    if (char === "'" || char === '"' || char === '`') {
      const from = i;
      for (i++; i < code.length && code[i] !== char; i++) if (code[i] === '\\') i++;
      if (expectName) { names.push(code.slice(from + 1, i)); expectName = false; }
    } else if ('{(['.includes(char)) {
      depth++;
      if (depth === 1) expectName = true;
    } else if ('})]'.includes(char)) {
      if (--depth === 0) return { names, end: i + 1 };
    } else if (depth === 1 && char === ',') {
      expectName = true;
    } else if (expectName && /\S/.test(char)) {
      const name = /^[\w$]+/.exec(code.slice(i, i + 80));
      if (!name) return null;
      names.push(name[0]);
      i += name[0].length - 1;
      expectName = false;
    }
  }
  return null;
}

// The placeholders a script gives to each literal key: { key, names }.
function placeholderUses(code) {
  const uses = [];
  for (const match of code.matchAll(/(?:\bi18n\.|(?<![\w$.]))t\(\s*(['"])([\w-]+(?:\.[\w-]+)*)\1\s*,\s*(?=\{)/g)) {
    const literal = literalNames(code, match.index + match[0].length);
    if (literal && /^\s*\)/.test(code.slice(literal.end, literal.end + 40))) uses.push({ key: match[2], names: literal.names });
  }
  for (const match of code.matchAll(/(?:\bi18n\.|(?<![\w$.]))t\(\s*(['"])([\w-]+(?:\.[\w-]+)*)\1\s*\)/g)) uses.push({ key: match[2], names: [] });
  return uses;
}

// Where the call whose bracket opens at `open` ends. No call of t() is longer than the limit: a quote
// inside a regular expression would otherwise read to the end of the file.
function callEnd(code, open) {
  const limit = Math.min(code.length, open + 3000);
  let depth = 0;
  for (let i = open; i < limit; i++) {
    const char = code[i];
    if (char === "'" || char === '"' || char === '`') {
      for (i++; i < code.length && code[i] !== char; i++) if (code[i] === '\\') i++;
    } else if ('{(['.includes(char)) depth++;
    else if ('})]'.includes(char) && --depth === 0) return i + 1;
  }
  return limit;
}

// The texts of t(), or of a helper named like it (groupsT), whose {name} is replaced by hand, and
// the helpers that replace any name: text.split('{' + name + '}') or text.replace(/\{(\w+)\}/g, …).
function handFilled(code) {
  const found = [...code.matchAll(/\.(?:split|replace|replaceAll)\(\s*(['"`])\{\1\s*\+[^)]*\)/g),
    ...code.matchAll(/\.replace\(\s*\/\\\{\(\[?\\w[^/]*\/g?/g)].map((match) => match[0]);
  for (const match of code.matchAll(/(?:\bi18n\.t|(?<![\w$.])(?:t|\w+T))\(/g)) {
    const end = callEnd(code, match.index + match[0].length - 1);
    if (/^[\s)]*\.(?:replace|split)\(\s*(?:['"`]\{\w+\}|\/\\\{)/.test(code.slice(end, end + 200))) {
      found.push(code.slice(match.index, end).replace(/\s+/g, ' ').slice(0, 80));
    }
  }
  return found;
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

// What a script says about its keys. Each file is read once.
const scripts = new Map();
function scriptFacts(file) {
  if (scripts.has(file)) return scripts.get(file);
  const facts = { keys: [], starts: [], placeholders: [], handFilled: [], tables: [], attributes: [], setsTitle: false };
  scripts.set(file, facts);
  if (!fs.existsSync(file)) return facts;
  const source = fs.readFileSync(file, 'utf8');
  if (!/i18n|document\.title/.test(source)) return facts; // the large data files say nothing here
  const code = withoutComments(source);
  const optional = new Set([...code.matchAll(/\bhas\(\s*(['"])([\w.-]+)\1\s*\)/g)].map((match) => match[2]));
  const used = [
    ...code.matchAll(/\bi18n\.(?:t|pick)\([^()'"]*\|\|\s*(['"])([\w-]+(?:\.[\w-]+)*)\1\s*[,)]/g), // t(given || 'default')
    ...code.matchAll(/\bi18n\.(?:t|pick)\(\s*(['"])([\w-]+(?:\.[\w-]+)*)\1\s*[,)]/g),
    ...code.matchAll(/\bdata-i18n(?:-[\w-]+)?=(["'])([\w-]+(?:\.[\w-]+)*)\1/g),
  ].map((match) => match[2]);
  facts.keys = [...new Set(used)].filter((key) => !optional.has(key));
  facts.starts = [...new Set([...code.matchAll(/\bi18n\.t\(\s*(['"])([\w.-]+)\1\s*\+/g)].map((match) => match[2]))];
  facts.placeholders = placeholderUses(code);
  facts.handFilled = handFilled(code);
  facts.tables = registeredTables(code);
  facts.attributes = [...code.matchAll(/\[(data-i18n-[\w-]+)\]/g)].map((match) => match[1]);
  facts.setsTitle = /\bdocument\.title\s*=[^=]/.test(code);
  return facts;
}

// The pages: their keys, their attributes and their title. See the head of this file.
function checkPages(htmlFiles, dictionaries) {
  const engineFile = path.join(ROOT, 'assets', 'js', 'i18n.js');
  const shared = new Set();
  const sharedTexts = new Map();
  Object.values(engineDictionary()).forEach((table) => { addNames(shared, table); addTexts(sharedTexts, table); });
  const anywhere = new Set(shared);
  for (const locales of dictionaries.values()) for (const dictionary of locales.values()) addNames(anywhere, dictionary);
  for (const file of htmlFiles) {
    const source = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const loaded = [...source.matchAll(/<script\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi)].map((match) => match[2].split('?')[0])
      .filter((src) => !/^(?:https?:)?\/\//i.test(src))
      .map((src) => (src.startsWith('/') ? path.resolve(ROOT, '.' + src) : path.resolve(path.dirname(file), src)));
    const names = new Set(shared);
    const texts = new Map(sharedTexts);
    let hasStrings = false;
    for (const script of loaded) {
      if (/^strings\.[a-zA-Z0-9-]+\.js$/.test(path.basename(script))) {
        const locales = dictionaries.get(path.dirname(script));
        if (locales) { hasStrings = true; for (const dictionary of locales.values()) { addNames(names, dictionary); addTexts(texts, dictionary); } }
        continue;
      }
      for (const { table, locale } of scriptFacts(script).tables) {
        (locale ? [table] : Object.values(table)).forEach((each) => { addNames(names, each); addTexts(texts, each); });
      }
    }
    const usesEngine = loaded.includes(engineFile);
    const isRead = (attribute) => loaded.some((script) => scriptFacts(script).attributes.includes(attribute));
    if (!usesEngine && !hasStrings) continue;

    for (const match of source.matchAll(/\s(data-i18n(?:-[\w-]+)?)\s*=\s*(["'])(.*?)\2/gi)) {
      const [, attribute, , key] = match;
      checks++;
      if (!names.has(key.trim())) failures.push(relative(file) + ': unregistered data-i18n key "' + key.trim() + '"');
      if (usesEngine && attribute !== 'data-i18n' && attribute !== 'data-i18n-title' && !isRead(attribute)) {
        failures.push(relative(file) + ': nothing reads the attribute ' + attribute);
      }
    }
    if (!usesEngine) continue;
    for (const script of loaded) {
      for (const key of scriptFacts(script).keys) {
        checks++;
        if (!names.has(key)) failures.push(relative(file) + ': ' + relative(script) + ' uses the unregistered key "' + key + '"');
      }
      for (const start of scriptFacts(script).starts) {
        checks++;
        // A shared module may build a key for another page: any text of the app will do.
        const known = path.dirname(script) === path.dirname(file) ? names : anywhere;
        if (![...known].some((name) => name.startsWith(start))) {
          failures.push(relative(file) + ': ' + relative(script) + ' builds a key that starts with "' + start + '", and no text does');
        }
      }
      for (const { key, names: given } of scriptFacts(script).placeholders) {
        const inText = new Set((texts.get(key) || []).flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((mark) => mark[1])));
        if (!texts.has(key)) continue;
        checks++;
        const unknown = given.filter((name) => name !== 'count' && !inText.has(name)); // count also chooses the plural
        const empty = [...inText].filter((name) => !given.includes(name));
        if (unknown.length) failures.push(relative(file) + ': ' + relative(script) + ' fills {' + unknown.join('}, {') + '}, which the text of "' + key + '" does not have');
        if (empty.length) failures.push(relative(file) + ': ' + relative(script) + ' leaves {' + empty.join('}, {') + '} of "' + key + '" unfilled');
      }
      for (const call of script === engineFile ? [] : scriptFacts(script).handFilled) { // the engine is the one that fills them
        checks++;
        failures.push(relative(file) + ': ' + relative(script) + ' replaces a placeholder by hand, give it to t() as a parameter: ' + call);
      }
    }
    checks++;
    const root = (/<html\b[^>]*>/i.exec(source) || [''])[0];
    const titled = /\sdata-(?:i18n-title|title-fixed)\b/.test(root) ||
      loaded.some((script) => script !== engineFile && path.basename(script) !== 'prepaint.js' && scriptFacts(script).setsTitle);
    if (!titled) failures.push(relative(file) + ': the title is not translatable (data-i18n-title on <html>, or data-title-fixed)');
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
    const engine = new Map(localeNames.map((locale) => [locale, flatten(engineDictionary()[locale] || {})]));
    const copied = Object.keys(byLocale.get(localeNames[0])).filter((key) => localeNames.every((locale) =>
      key in engine.get(locale) && key in byLocale.get(locale) && String(engine.get(locale)[key]) === String(byLocale.get(locale)[key])));
    checks++;
    if (copied.length) failures.push(label + ': repeats the text of the engine, delete it here: ' + copied.join(', '));

    const baseLocale = localeNames.includes('es') ? 'es' : localeNames[0];
    const base = byLocale.get(baseLocale);
    for (const locale of localeNames) {
      if (locale === baseLocale) continue;
      checks++;
      const other = byLocale.get(locale);
      const baseKeys = Object.keys(base).sort();
      const otherKeys = Object.keys(other).sort();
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

  const htmlFiles = files.filter((file) => file.endsWith('.html') &&
    !/^(doc|tests|scripts|test-results|playwright-report)\//.test(relative(file)));
  checkPrepaint(htmlFiles);
  if (checkHtmlUsage) checkPages(htmlFiles, dictionaries);

  if (failures.length) {
    console.error('i18n contract: ' + failures.length + ' failure(s) across ' + checks + ' checks');
    failures.forEach((failure) => console.error('  - ' + failure));
    process.exitCode = 1;
  } else {
    console.log('i18n contract: OK (' + checks + ' checks; ' + pairs.size + ' dictionary location(s))');
  }
}

main();
