#!/usr/bin/env node
/* ============================================================
   check-config.js: the configuration surface of a Miralante suite app.

   Canonical source: apptonomia/scripts/suite/check-config.js. Copied byte for
   byte to <app>/scripts/checks/check-config.js and to
   apptonomia/doc/templates/scripts/checks/check-config.js by
   apptonomia/scripts/suite/sync-suite-test-kit.js. Never edit a copy.

   Usage, from the app's root:   node scripts/checks/check-config.js

   The same file runs in every app and in the new-app template, so it gives the
   same verdict everywhere. What an app adds on top of the common rules lives in
   PROFILES, keyed by the folder name. A profile adds checks; it never relaxes a
   common one.

   Common checks:
     1. assets/js/locale-picker-config.js parses and sets
        window.LocalePickerConfig.
     2. Required keys with the right type: storageKey, storagePrefix, path,
        defaultLocale, languageInDrawer.
     3. storageKey starts with storagePrefix (the personal reset clears that prefix).
     4. storageKey is read or written by the app's own JS. A dead key lets the
        dropdown save a language nobody restores.
     5. No leftovers of the removed drawer sublevel (settingsHref, data-settings-href,
        data-settings-more) in code, and no inline <script> that sets the config
        (the production CSP drops it).
     6. Every page that loads the picker loads its config first, and every
        referenced picker or config file exists on disk.
     7. locale-picker.js and locale-picker.css are byte-identical to the template's
        copies (checked when the suite folder is present).
     8. No page keeps the old two-button language switcher.
     9. app.config.json, the suite metadata read by scripts/build/build-head.js and
        scripts/build/build-llms-txt.js, exists with its required keys and
        well-formed values. The template must provide it too.
     10. The deploy files: wrangler.toml serves 404.html for an unknown path, and _headers sends a
        Content-Security-Policy and Strict-Transport-Security on every page.

   Exit code 0 = clean. Otherwise each failure names the file and the rule.
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const common = require('./check-common.js');

const ROOT = path.resolve(__dirname, '..', '..');
const APP = path.basename(ROOT) === 'templates' ? 'template' : path.basename(ROOT);
const report = common.newReport();
const rel = (file) => common.rel(ROOT, file);
const fail = (msg) => report.failures.push(msg);

/* The canonical picker files live in the template. From an app they sit in the
   suite folder next to it; a clone checked on its own skips that comparison. */
const TEMPLATE_ROOT = APP === 'template' ? ROOT : path.resolve(ROOT, '..', 'apptonomia', 'doc', 'templates');

/* What each app adds. The keys are the values the app's config must hold; the
   flags switch on the extra checks. Apps not listed have the common rules only. */
const PROFILES = {
  teclatlon: {
    values: {
      storageKey: 'teclatlon:locale',
      storagePrefix: 'teclatlon:',
      languageInDrawer: true,
      standardRows: false,
      extraRowsId: 'settingsExtra',
      soundSettings: false,
    },
    absolutePath: true,          // nested pages (/celebration/) need an absolute strings path
    personalReset: true,         // the drawer offers "personal data" reset: personalReset() must exist
    // The app's own rows, moved into the drawer by the component. Each must exist in index.html
    // after the #settingsExtra container.
    drawerControls: ['btnHideLegend', 'btnHideNumpad', 'btnDimCelebration', 'btnKeySound',
      'btnErrorSound', 'btnFingerText', 'restMinutesInput', 'restMinutesUp', 'restMinutesDown',
      'btnShowTimer', 'btnHandContrast', 'btnClearAll'],
  },
  template: {
    placeholders: ['{{SLUG}}'],  // the template's keys are renamed by scripts/dev/new-app.js
  },
};
const PROFILE = PROFILES[APP] || {};

/* ---------- locate the picker files ---------- */
const CONFIG_CANDIDATES = ['assets/js/locale-picker-config.js'];
const CSS_CANDIDATES = ['assets/css/locale-picker.css', 'css/locale-picker.css'];

const configPath = CONFIG_CANDIDATES.map((p) => path.join(ROOT, p)).find((f) => fs.existsSync(f));
if (!configPath) {
  fail(`no locale-picker-config.js at ${CONFIG_CANDIDATES.join(' or ')}`);
  common.finish(report);
  process.exit(process.exitCode || 1);
}
const pickerJs = path.join(path.dirname(configPath), 'locale-picker.js');
/* The shared picker and the drawer it loads: byte-identical copies of the template's. */
const SHARED_PICKER_FILES = ['locale-picker.js', 'locale-settings.js'];
const pickerCss = CSS_CANDIDATES.map((p) => path.join(ROOT, p)).find((f) => fs.existsSync(f));

/* Strips block comments and line comments, so prose such as "No settingsHref: ..."
   is not read as a live option. */
function code(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
}

const md5 = (file) => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');

/* ---------- 1. the config parses and sets the global ---------- */
const configSrc = fs.readFileSync(configPath, 'utf8');
report.checks++;
try {
  execFileSync(process.execPath, ['--check', configPath], { stdio: 'pipe' });
} catch (e) {
  fail(`${rel(configPath)} does not parse: ${e.stderr.toString().split('\n')[0]}`);
}
if (!/window\.LocalePickerConfig\s*=/.test(configSrc)) {
  fail(`${rel(configPath)} never sets window.LocalePickerConfig`);
}

let cfg = null;
try {
  const sandbox = { window: {} };
  vm.runInNewContext(configSrc, sandbox, { filename: configPath, timeout: 2000 });
  cfg = sandbox.window.LocalePickerConfig || null;
} catch (e) {
  fail(`${rel(configPath)} throws when loaded: ${e.message}`);
}

if (cfg) {
  /* ---------- 2. required keys and types ---------- */
  const REQUIRED = {
    storageKey: (v) => typeof v === 'string' && v.length > 0,
    storagePrefix: (v) => typeof v === 'string' && v.length > 0,
    path: (v) => v === null || typeof v === 'string',
    defaultLocale: (v) => typeof v === 'string' && v.length > 0,
    languageInDrawer: (v) => typeof v === 'boolean',
  };
  for (const [key, ok] of Object.entries(REQUIRED)) {
    report.checks++;
    if (!(key in cfg)) fail(`${rel(configPath)}: missing required key "${key}"`);
    else if (!ok(cfg[key])) fail(`${rel(configPath)}: "${key}" has the wrong type (${JSON.stringify(cfg[key])})`);
  }

  /* ---------- 3. the storage key lives under the storage prefix ---------- */
  if (typeof cfg.storageKey === 'string' && typeof cfg.storagePrefix === 'string') {
    report.checks++;
    if (!cfg.storageKey.startsWith(cfg.storagePrefix)) {
      fail(`${rel(configPath)}: storageKey "${cfg.storageKey}" does not start with storagePrefix "${cfg.storagePrefix}" (the personal reset would miss it)`);
    }
  }

  /* ---------- 4. the key is used by the app ---------- */
  if (typeof cfg.storageKey === 'string' && cfg.storageKey) {
    report.checks++;
    const hits = common.walk(ROOT, common.skipDirs('tests', 'scripts', 'doc', 'dev', 'celebration-src'))
      .filter((f) => f.endsWith('.js') && f !== configPath && !SHARED_PICKER_FILES.includes(path.basename(f)))
      .filter((f) => fs.readFileSync(f, 'utf8').includes(cfg.storageKey))
      .map(rel);
    if (!hits.length) fail(`${rel(configPath)}: storageKey "${cfg.storageKey}" is a DEAD key: no app JS reads or writes it`);
  }

  /* ---------- profile values ---------- */
  if (PROFILE.values) {
    for (const [key, want] of Object.entries(PROFILE.values)) {
      report.checks++;
      if (cfg[key] !== want) fail(`${rel(configPath)}: ${APP} expects ${key} = ${JSON.stringify(want)}, found ${JSON.stringify(cfg[key])}`);
    }
  }
  if (PROFILE.absolutePath) {
    report.checks++;
    if (typeof cfg.path !== 'string' || !cfg.path.startsWith('/')) {
      fail(`${rel(configPath)}: path must be absolute ("/strings"), found ${JSON.stringify(cfg.path)}; a relative path 404s on nested pages`);
    }
  }
  if (PROFILE.placeholders) {
    report.checks++;
    if (!PROFILE.placeholders.some((p) => configSrc.includes(p))) {
      fail(`${rel(configPath)}: the template's keys must keep the ${PROFILE.placeholders.join(', ')} placeholder, so new-app.js can rename them`);
    }
  }
}

/* The app's own drawer rows: the container named by extraRowsId exists in index.html,
   and each control listed in the profile sits after it (the component moves them into
   the drawer). */
if (PROFILE.drawerControls) {
  const indexPath = path.join(ROOT, 'index.html');
  const html = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
  const containerId = (cfg && cfg.extraRowsId) || 'settingsExtra';
  const at = html.indexOf(`id="${containerId}"`);
  report.checks++;
  if (at === -1) {
    fail(`index.html: no #${containerId} container, so the drawer has none of the app's own rows`);
  } else {
    for (const id of PROFILE.drawerControls) {
      report.checks++;
      const pos = html.indexOf(`id="${id}"`);
      if (pos === -1) fail(`index.html: drawer control #${id} is missing`);
      else if (pos < at) fail(`index.html: drawer control #${id} sits before #${containerId}`);
    }
  }
}

/* The config's code, comments removed, for the rules that look at live options. */
const configCode = code(configSrc);
report.checks++;
if (/personalReset\s*:/.test(configCode) === false && PROFILE.personalReset) {
  fail(`${rel(configPath)}: ${APP} must define personalReset(), the drawer's personal-data reset`);
}
if (PROFILE.personalReset && /personalReset\s*:/.test(configCode) && !/personalReset\s*:\s*function/.test(configCode)) {
  fail(`${rel(configPath)}: personalReset must be a function`);
}

/* ---------- 5. leftovers of the removed drawer sublevel, and inline config ---------- */
if (fs.existsSync(pickerJs)) {
  const pickerCode = code(fs.readFileSync(pickerJs, 'utf8'));
  for (const dead of ['SETTINGS_HREF', 'data-settings-more', '_drawerLocaleContainer']) {
    report.checks++;
    if (pickerCode.includes(dead)) fail(`${rel(pickerJs)}: still references ${dead} (the drawer sublevel is gone)`);
  }
}
for (const dead of ['settingsHref', 'data-settings-href']) {
  report.checks++;
  if (new RegExp(dead).test(configCode)) fail(`${rel(configPath)}: still sets ${dead}`);
}

/* ---------- 6 and 8. every page that loads the picker, and the old switcher ---------- */
const OLD_SWITCHERS = ['idioma-selector', 'lang-selector', 'deck-lang', 'btnLangEs', 'btnIdiomaEs', 'data-locale-switch'];
const PICKER_REF = /(?:src|href)="([^"]*locale-picker(?:-config)?\.(?:js|css))(\?v=[^"]*)?"/g;
common.walk(ROOT, common.skipDirs('tests', 'scripts', 'doc', 'dev', 'celebration-src'))
  .filter((f) => /\.html?$/i.test(f))
  .forEach((file) => {
    const html = fs.readFileSync(file, 'utf8');
    const tag = rel(file);
    report.checks++;
    if (/window\.LocalePickerConfig\s*=/.test(html)) {
      fail(`${tag} sets window.LocalePickerConfig in an INLINE <script>; the CSP drops it`);
    }
    for (const old of OLD_SWITCHERS) {
      if (html.includes(old)) { fail(`${tag} still carries the old two-button switcher (${old})`); break; }
    }
    const refs = [...html.matchAll(PICKER_REF)].map((m) => m[1]);
    if (!refs.length) return;
    report.checks++;
    const hasConfig = refs.some((r) => /locale-picker-config\.js$/.test(r));
    const hasPicker = refs.some((r) => /locale-picker\.js$/.test(r));
    if (hasPicker && !hasConfig) fail(`${tag} loads locale-picker.js with NO config (it would fall back to the shared defaults)`);
    /* Order is read from the <script src> tags only: a comment that names the
       file is not a load. */
    const scriptAt = (re) => {
      const tags = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)];
      const hit = tags.find((m) => re.test(m[1]));
      return hit ? hit.index : -1;
    };
    const cfgAt = scriptAt(/locale-picker-config\.js(\?|$)/);
    const pickAt = scriptAt(/locale-picker\.js(\?|$)/);
    if (cfgAt !== -1 && pickAt !== -1 && cfgAt > pickAt) fail(`${tag} loads locale-picker.js BEFORE its config`);
    refs.forEach((ref) => {
      const target = ref.startsWith('/') ? path.join(ROOT, ref) : path.resolve(path.dirname(file), ref.split('?')[0]);
      if (!fs.existsSync(target)) fail(`${tag} references ${ref}, which does not exist at that path`);
    });
  });

/* ---------- 7. the shared picker is the template's copy ---------- */
/* The picker loads the drawer file (locale-settings.js) next to itself, so both
   must match the template. */
for (const name of SHARED_PICKER_FILES) {
  const copy = path.join(path.dirname(configPath), name);
  const canon = path.join(TEMPLATE_ROOT, 'assets', 'js', name);
  if (fs.existsSync(canon) && fs.existsSync(copy)) {
    report.checks++;
    if (md5(copy) !== md5(canon)) {
      fail(`${rel(copy)} differs from the template's copy; copy it from apptonomia/doc/templates/assets/js/`);
    }
  }
}
const templateCss = path.join(TEMPLATE_ROOT, 'assets', 'css', 'locale-picker.css');
if (pickerCss && fs.existsSync(templateCss)) {
  report.checks++;
  if (md5(pickerCss) !== md5(templateCss)) {
    fail(`${rel(pickerCss)} differs from the template's copy; run apptonomia/scripts/suite/sync-suite-test-kit.js --apply`);
  }
}

/* ---------- 9. app.config.json: the suite metadata ---------- */
const META_KEYS = ['name', 'domain', 'title', 'description', 'author', 'ogAccent', 'ogAccentInk',
  'themeColor', 'colorScheme', 'supportEmail', 'dcRights', 'llmsSummary', 'llmsLicense',
  'llmsWhatItIs', 'llmsWhatItIsNot', 'llmsResources', 'faq'];
const HEX = /^#[0-9A-Fa-f]{6}$/;
const metaPath = path.join(ROOT, 'app.config.json');
report.checks++;
if (!fs.existsSync(metaPath)) {
  fail(`app.config.json is missing: build-head.js and build-llms-txt.js read it${APP === 'template' ? '; the template must provide it so every new app gets it' : ''}`);
} else {
  let meta = null;
  try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) { fail(`app.config.json does not parse: ${e.message}`); }
  if (meta) {
    for (const key of META_KEYS) {
      report.checks++;
      const v = meta[key];
      const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
      if (empty) fail(`app.config.json: missing or empty "${key}"`);
    }
    /* A value that still holds a template placeholder (a double-brace token) is the
       template's: new-app.js fills it when the app is created, and the format rules
       apply to the result. Written without the braces here, so new-app.js does not
       read this comment as an unfilled placeholder. */
    const filled = (v) => typeof v === 'string' && !v.includes('{{');
    report.checks++;
    if (filled(meta.ogAccent) && !HEX.test(meta.ogAccent)) fail(`app.config.json: ogAccent "${meta.ogAccent}" is not a #RRGGBB colour`);
    if (filled(meta.ogAccentInk) && !HEX.test(meta.ogAccentInk)) fail(`app.config.json: ogAccentInk "${meta.ogAccentInk}" is not a #RRGGBB colour`);
    if (filled(meta.themeColor) && !HEX.test(meta.themeColor)) fail(`app.config.json: themeColor "${meta.themeColor}" is not a #RRGGBB colour`);
    report.checks++;
    if (filled(meta.domain) && !/(^|\.)apptonomia\.uk$/.test(meta.domain)) fail(`app.config.json: domain "${meta.domain}" is not under apptonomia.uk`);
    report.checks++;
    if (filled(meta.supportEmail) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(meta.supportEmail)) fail(`app.config.json: supportEmail "${meta.supportEmail}" is not an address`);
    if (Array.isArray(meta.faq)) {
      meta.faq.forEach((item, i) => {
        report.checks++;
        if (!item || typeof item.question !== 'string' || typeof item.answer !== 'string' || !item.question || !item.answer) {
          fail(`app.config.json: faq[${i}] needs a non-empty question and answer`);
        }
      });
    }
    /* The rule of thumb of .assetsignore: a file no visitor needs stays off the deploy.
       app.config.json is build metadata (read by scripts/build/ only), so it is listed in
       .assetsignore in every app and in the template. */
    report.checks++;
    const assetsIgnore = path.join(ROOT, '.assetsignore');
    const hidden = fs.existsSync(assetsIgnore)
      && fs.readFileSync(assetsIgnore, 'utf8').split(/\r?\n/).map((l) => l.trim()).includes('app.config.json');
    if (!hidden) {
      fail('app.config.json is published: add it to .assetsignore (build metadata, no visitor needs it)');
    }
  }
}

/* 10. What Cloudflare publishes. Both faults are silent: the site works and only a wrong address, or an
   attack, shows them. */
{
  report.checks++;
  const wrangler = path.join(ROOT, 'wrangler.toml');
  const toml = fs.existsSync(wrangler) ? fs.readFileSync(wrangler, 'utf8') : '';
  if (!/^\s*not_found_handling\s*=\s*"404-page"/m.test(toml)) {
    fail('wrangler.toml: [assets] needs not_found_handling = "404-page", or an unknown path shows a blank page');
  }
  report.checks++;
  const everyPage = (common.readHeaders(ROOT) || '').split(/\r?\n(?=\S)/).find((block) => /^\/\*\s*$/m.test(block.split(/\r?\n/)[0]));
  if (!everyPage || !/^\s+Content-Security-Policy:/im.test(everyPage)) {
    fail('_headers: the /* rule needs a Content-Security-Policy');
  }
  report.checks++;
  if (!everyPage || !/^\s+Strict-Transport-Security:\s*max-age=[1-9]/im.test(everyPage)) {
    fail('_headers: the /* rule needs Strict-Transport-Security');
  }
}

common.finish(report);
