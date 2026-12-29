#!/usr/bin/env node
// scripts/suite/check-emojis.js — every emoji of the app can be drawn by Windows 10.
//
// Canonical source. sync-whole-files.js copies it to scripts/checks/check-emojis.js of every app, so
// each app checks itself in its own lint. apptonomia runs the original.
//
// Windows 10 no longer receives new emojis. A newer one shows as an empty box, and a newer joined one
// (two emojis with a zero width joiner between them) shows as two pictures. In an activity where the
// picture is the clue, that is a broken exercise, and nobody notices it on a newer system.
//
// The lists below say what Windows 10 (22H2, Segoe UI Emoji and Segoe UI Symbol) draws, so an emoji of
// a future Unicode version fails too. They were read from its fonts: the characters from their tables,
// the joined ones by measuring their width in Chromium.
//
// Pages, scripts, stylesheets and JSON files are read, comments included, and so are emojis written as
// code: \u{1FA99}, \uD83E\uDE99, &#x1FA99; and "\1FA99" in a stylesheet. Tests, scripts and docs are not
// read. Country flags are not checked: Windows draws every one of them as two letters.
//
// Usage:
//   node scripts/checks/check-emojis.js                 # the app this file sits in (copy)
//   node scripts/suite/check-emojis.js --app <dir>      # any app root (canonical)
//
// Node only, no dependencies. Exit code 1 when an emoji cannot be drawn.

'use strict';

const fs = require('fs');
const path = require('path');

const SKIPPED_DIRS = new Set(['node_modules', 'tests', 'test-results', 'playwright-report', 'scripts', 'doc',
  'graphify-out', 'graphify-out-meta', 'coverage', 'dist']);
const EXTENSIONS = /\.(html|js|css|json|webmanifest|svg)$/;

/* The emojis from U+1F000 on that Windows 10 draws. It draws all the ones below U+1F000. */
const FIRST_LISTED = 0x1f000;
const DRAWN = [
  [0x1f004, 0x1f004], [0x1f0cf, 0x1f0cf], [0x1f170, 0x1f19a], [0x1f201, 0x1f202], [0x1f21a, 0x1f23a],
  [0x1f250, 0x1f251], [0x1f300, 0x1f6d5], [0x1f6e0, 0x1f6ec], [0x1f6f0, 0x1f6fa], [0x1f7e0, 0x1f7eb],
  [0x1f90d, 0x1f971], [0x1f973, 0x1f976], [0x1f97a, 0x1f9a2], [0x1f9a5, 0x1f9aa], [0x1f9ae, 0x1f9ca],
  [0x1f9cd, 0x1f9ff], [0x1fa70, 0x1fa73], [0x1fa78, 0x1fa7a], [0x1fa80, 0x1fa82], [0x1fa90, 0x1fa95],
];

/* The joined emojis that Windows 10 draws as one picture, pair by pair. */
const JOB_OR_HAIR = '⚕⚖✈🌾🍳🎓🎤🎨🏫🏭💻💼🔧🔬🚀🚒🦯🦰🦱🦲🦳🦼🦽';
const FAMILY = '👨👩👧👦❤💋🤝';
const AFTER = {
  '👨': JOB_OR_HAIR + FAMILY, '👩': JOB_OR_HAIR + FAMILY, '🧑': '🤝', '🤝': '👨👩🧑',
  '👧': '👧👦', '👦': '👦', '❤': '👨👩💋', '💋': '👨👩',
  '🏳': '🌈', '🏴': '☠', '🐕': '🦺', '👁': '🗨',
};
const NO_GENDER = new Set(['👰', '🤵', '🧔']);

const isDrawn = (code) => code < FIRST_LISTED || DRAWN.some(([first, last]) => code >= first && code <= last);

function isJoined(a, b) {
  if (b === '♀' || b === '♂') return !NO_GENDER.has(a);
  return [...(AFTER[a] || '')].includes(b);
}

/* Emojis written as code become the emoji itself; the line breaks stay, so the line numbers do too. */
function decode(text) {
  const char = (whole, hex) => {
    const code = parseInt(hex, 16);
    return code >= 0x80 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  };
  return text
    .replace(/\\u\{([0-9a-f]{1,6})\}/gi, char)
    .replace(/\\u([0-9a-f]{4})/gi, char)
    .replace(/&#x([0-9a-f]{1,6});/gi, char)
    .replace(/&#([0-9]{3,7});/g, (whole, number) => char(whole, Number(number).toString(16)))
    .replace(/\\(1f[0-9a-f]{3}|200d|fe0f)\s?/gi, char);
}

const EMOJI = /\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]*(?:\u200D[\p{Extended_Pictographic}\u2B1B\u27A1][\u{1F3FB}-\u{1F3FF}\uFE0F]*)*/gu;

/* A text without any of these holds no emoji to report. The search is quick, and the decks are large. */
const MAY_HOLD_ONE = /[\uD83C-\uD83E\u200D]|\\u\{?(?:d83|1f|200d)|\\(?:1f|200d)|&#/i;

/* [{ emoji, line, reason }] for the emojis of a text that Windows 10 cannot draw. */
function problems(text) {
  const found = [];
  if (!MAY_HOLD_ONE.test(text)) return found;
  const decoded = decode(text);
  let line = 1;
  let from = 0;
  for (const match of decoded.matchAll(EMOJI)) {
    const parts = match[0].replace(/[\u{1F3FB}-\u{1F3FF}\uFE0F]/gu, '').split('\u200D');
    let reason = '';
    if (!parts.every((part) => isDrawn(part.codePointAt(0)))) reason = 'has no picture: it shows an empty box';
    else if (!parts.every((part, i) => i === 0 || isJoined(parts[i - 1], part))) reason = 'is split into separate pictures';
    if (!reason) continue;
    line += decoded.slice(from, match.index).split('\n').length - 1;
    from = match.index;
    found.push({ emoji: match[0], line, reason });
  }
  return found;
}

function walk(dir, out) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  // A nested checkout (a worktree or a clone) is another repository.
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name) && !fs.existsSync(path.join(full, '.git'))) walk(full, out);
    } else if (EXTENSIONS.test(entry.name)) out.push(full);
  }
  return out;
}

function main() {
  const at = process.argv.indexOf('--app');
  const root = at === -1 ? path.resolve(__dirname, '..', '..') : path.resolve(process.argv[at + 1]);
  const files = walk(root, []);
  let failed = 0;
  for (const file of files) {
    for (const { emoji, line, reason } of problems(fs.readFileSync(file, 'utf8'))) {
      failed += 1;
      const codes = [...emoji].map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase()}`).join(' ');
      console.error(`✗ ${path.relative(root, file).replace(/\\/g, '/')}:${line}  ${emoji}  (${codes}) ${reason}`);
    }
  }
  if (failed) {
    console.error(`\n${failed} emoji(s) that Windows 10 cannot draw. Use an older emoji with the same meaning.`);
    process.exitCode = 1;
  } else console.log(`✓ check-emojis: Windows 10 draws every emoji (${files.length} files)`);
}

if (require.main === module) main();

module.exports = { problems };
