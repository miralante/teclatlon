#!/usr/bin/env node
// validate.js — the local gate before a push: the jobs of validate.yml, run once for each content.
//
// Canonical source: apptonomia/scripts/suite/validate.js. sync-whole-files.js copies it to
// scripts/checks/validate.js of every app. Never edit a copy by hand.
//
//   npm run validate                 lint, the VERSION gate, and the browser tests that are still needed
//   npm run validate -- --all        run every browser test again
//   node <this file> --needs-browser <base>   print true or false: does HEAD change more than documents since <base>? (CI)
//
// While editing, run `npm run lint` and the test that covers the file. This command is for the end.
//
// A browser test is not repeated when it cannot give another result:
//   - it already passed with these same files (recorded in the .git folder, shared by the worktrees), or
//   - the files are those of origin/main, documents aside.
// So a rebase that changes nothing, a new commit of the same files or a documents-only change costs a lint.
// A failure is never recorded. The lint always runs.
//
// VALIDATE_WORKERS sets how many browser tests run at the same time (2 by default).
// Node only, no dependencies. Exit code 1 on any failure.
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const WORKERS = Number(process.env.VALIDATE_WORKERS) || 2;
const KEEP = 30;

// The browser jobs, longest first. One the app does not define in package.json is left out.
const BROWSER = [
  { name: 'test:ui' },
  { name: 'test:crawl', part: '1/2' },
  { name: 'test:crawl', part: '2/2' },
  { name: 'test:activities' },
  { name: 'test:contrast' },
  { name: 'test:progress-bars' },
  { name: 'test:picker' },
  { name: 'test:offline' },
  { name: 'test:sw-redirects' },
  { name: 'test:sw' },
];

// No page and no test reads these.
const isDocument = (file) => /\.md$/i.test(file) || /^(doc|graphify-out|graphify-out-meta|\.claude|\.vscode)\//.test(file) || file === 'LICENSE';

function git(args, env) {
  return execFileSync('git', args, {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env },
  });
}

// One hash for the content of a list of [mode, blob, file], documents aside.
function fingerprint(entries) {
  const lines = entries.filter(([, , file]) => !isDocument(file)).map((entry) => entry.join(' ')).sort();
  return crypto.createHash('sha256').update(lines.join('\n')).digest('hex');
}

// The files as they are now, committed or not. A copy of the index is used: the real one is not touched.
function workingFingerprint() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-'));
  const index = path.join(folder, 'index');
  try {
    const real = path.resolve(ROOT, git(['rev-parse', '--git-path', 'index']).trim());
    if (fs.existsSync(real)) fs.copyFileSync(real, index);
    git(['add', '-A'], { GIT_INDEX_FILE: index });
    return fingerprint(git(['ls-files', '-s', '-z'], { GIT_INDEX_FILE: index }).split('\0').filter(Boolean).map((line) => {
      const [info, file] = line.split('\t');
      const [mode, blob] = info.split(' ');
      return [mode, blob, file];
    }));
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

function mainFingerprint() {
  try {
    return fingerprint(git(['ls-tree', '-r', '-z', 'origin/main']).split('\0').filter(Boolean).map((line) => {
      const [info, file] = line.split('\t');
      const [mode, , blob] = info.split(' ');
      return [mode, blob, file];
    }));
  } catch {
    return null;
  }
}

const recordFile = () => path.resolve(ROOT, git(['rev-parse', '--git-common-dir']).trim(), 'suite-validate.json');

function readRecord() {
  try { return JSON.parse(fs.readFileSync(recordFile(), 'utf8')); } catch { return {}; }
}

function remember(id, print) {
  const record = readRecord();
  record[id] = [print, ...(record[id] || []).filter((other) => other !== print)].slice(0, KEEP);
  fs.writeFileSync(recordFile(), JSON.stringify(record, null, 1));
}

function run(label, command, args, env = {}) {
  return new Promise((resolve) => {
    const start = Date.now();
    // npm is a .cmd file on Windows, which only a shell can start. Every argument here is a constant.
    const shell = command === 'npm' && process.platform === 'win32';
    const child = spawn(shell ? [command, ...args].join(' ') : command, shell ? [] : args, {
      cwd: ROOT, shell, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env },
    });
    const chunks = [];
    child.stdout.on('data', (data) => chunks.push(data));
    child.stderr.on('data', (data) => chunks.push(data));
    child.on('error', (error) => chunks.push(Buffer.from(String(error))));
    child.on('close', (code) => {
      console.log(`${code === 0 ? '✓' : '✗'} ${label} (${Math.round((Date.now() - start) / 1000)} s)`);
      if (code !== 0) console.log(Buffer.concat(chunks).toString('utf8').trim().split('\n').slice(-60).join('\n').replace(/^/gm, '    '));
      resolve(code === 0);
    });
  });
}

// CI: is there anything for a browser in this push? Without a usable base the answer is yes.
function needsBrowser(base) {
  if (!base || /^0+$/.test(base)) return true;
  try {
    return git(['diff', '--name-only', '-z', base, 'HEAD']).split('\0').filter(Boolean).some((file) => !isDocument(file));
  } catch {
    return true;
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--needs-browser') {
    console.log(String(needsBrowser(args[1])));
    return;
  }
  const all = args.includes('--all');
  const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts;
  const failed = [];
  const step = async (label, ...rest) => { const ok = await run(label, ...rest); if (!ok) failed.push(label); return ok; };

  // The quick gates first: a browser test is not worth starting when one of them fails.
  const quick = [step('lint', 'npm', ['run', 'lint'])];
  if (fs.existsSync(path.join(ROOT, 'scripts/checks/check-version-bump.js'))) {
    quick.push(step('sw.js VERSION', process.execPath, ['scripts/checks/check-version-bump.js', '--quick']));
  }
  if (scripts['test:ingest-eol']) quick.push(step('test:ingest-eol', 'npm', ['run', 'test:ingest-eol']));
  await Promise.all(quick);

  if (!failed.length) {
    const print = workingFingerprint();
    const sameAsMain = !all && print === mainFingerprint();
    const record = readRecord();
    const queue = [];
    for (const job of BROWSER.filter((one) => scripts[one.name])) {
      const id = job.name + (job.part ? ` ${job.part}` : '');
      if (sameAsMain) console.log(`- ${id}: not needed, only documents differ from origin/main`);
      else if (!all && (record[id] || []).includes(print)) console.log(`- ${id}: already passed with these files`);
      else queue.push({ ...job, id });
    }
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const env = { SMOKE_QUIET: '1', ...(job.part ? { UI_SMOKE_SHARD: job.part } : {}) };
        // A file edited meanwhile was not the one tested, so nothing is recorded.
        if (await step(job.id, 'npm', ['run', job.name], env) && workingFingerprint() === print) remember(job.id, print);
      }
    }));
    if (!failed.length && workingFingerprint() !== print) {
      console.error('The files changed while the tests ran: run it again.');
      process.exitCode = 1;
      return;
    }
  }
  if (failed.length) {
    console.error(`\nFAILED: ${failed.join(', ')}. Do not push.`);
    process.exitCode = 1;
  } else {
    console.log('\nValidated.');
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
