#!/usr/bin/env node
// validate.js — the local gate before a push: the jobs of validate.yml, run once for each content.
//
// Canonical source: apptonomia/scripts/suite/validate.js. sync-whole-files.js copies it to
// scripts/checks/validate.js of every app. Never edit a copy by hand.
//
//   npm run validate                 lint, the VERSION gate, the checks CI adds to them, and the browser tests
//                                    that are still needed
//   npm run validate -- --all        run every browser test again
//   node <this file> --needs-browser <base>   print true or false: does HEAD change more than documents since <base>? (CI)
//   node <this file> --check-push             pre-push hook: refuse a push to main of files that did not pass
//
// A run that passes on a clean tree stamps the files of HEAD. The pre-push hook refuses to push anything else
// to main. MIRALANTE_SKIP_VALIDATION=1 is for the user: an agent sets it only with the user's approval.
//
// While editing, run `npm run lint` and the test that covers the file. This command is for the end.
//
// A browser test is not repeated when it cannot give another result:
//   - it already passed with these same files (recorded in the .git folder, shared by the worktrees), or
//   - the files are those of origin/main, documents aside.
// So a rebase that changes nothing, a new commit of the same files or a documents-only change costs no browser test.
// The new-app template test of apptonomia is the exception to "documents aside": doc/templates/ is what it tests.
// A failure is never recorded. The lint always runs.
//
// The checks CI adds (secrets in the new commits, suite drift and, in apptonomia, the tool self-tests) always
// run. They cannot be exactly CI's: CI compares with the published main of apptonomia and of the siblings, and
// this command with the folders next to this one. When they are not there, it says what it left out.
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

// What the template test reads: the whole template, its documents included, and whatever the others read.
// Not the lock record of the repository: it changes with every locked document, and no generated app has it.
const isTemplateInput = (file) => file.startsWith('doc/templates/')
  || (!isDocument(file) && file !== 'scripts/checks/suite.lock.json');
const isBrowserInput = (file) => !isDocument(file);

// One hash for the content of the [mode, blob, file] entries a test reads.
function fingerprint(entries, reads) {
  const lines = entries.filter(([, , file]) => reads(file)).map((entry) => entry.join(' ')).sort();
  return crypto.createHash('sha256').update(lines.join('\n')).digest('hex');
}

// The files as they are now, committed or not. A copy of the index is used: the real one is not touched.
function workingFingerprint(reads = isBrowserInput) {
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
    }), reads);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

function mainFingerprint(reads = isBrowserInput) {
  try {
    return fingerprint(git(['ls-tree', '-r', '-z', 'origin/main']).split('\0').filter(Boolean).map((line) => {
      const [info, file] = line.split('\t');
      const [mode, , blob] = info.split(' ');
      return [mode, blob, file];
    }), reads);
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

// The main checkout of this repository, also when this is one of its worktrees.
const mainCheckout = () => path.dirname(path.resolve(ROOT, git(['rev-parse', '--git-common-dir']).trim()));

// Says when the apptonomia next to the app is not the one CI will clone.
function canonNote(canonRoot) {
  const read = (...args) => git(['-C', canonRoot, ...args]).trim();
  try {
    const [behind, ahead] = read('rev-list', '--left-right', '--count', 'origin/main...HEAD').split(/\s+/).map(Number);
    const dirty = read('status', '--porcelain') !== '';
    if (behind || ahead || dirty) {
      console.log(`! suite drift uses ${canonRoot}, which is not the published apptonomia (as of its last fetch): `
        + `${ahead} ahead, ${behind} behind${dirty ? ', uncommitted changes' : ''}; CI may answer otherwise`);
    }
  } catch {
    console.log(`! suite drift uses ${canonRoot}: could not compare it with the published apptonomia`);
  }
}

// The jobs of validate.yml that neither the lint nor the browser tests cover: [label, script and arguments].
function ciSteps(scripts) {
  const steps = [];
  const inApptonomia = fs.existsSync(path.join(ROOT, 'scripts/suite/check-drift.js'));
  const secrets = inApptonomia ? 'scripts/suite/check-secrets.js' : 'scripts/checks/check-secrets.js';
  try {
    git(['rev-parse', '--verify', 'origin/main']);
    if (fs.existsSync(path.join(ROOT, secrets))) steps.push(['secrets in new commits', [secrets, '--log', 'origin/main..HEAD']]);
  } catch {
    console.log('! no origin/main: the secrets scan of the new commits is left out');
  }

  if (inApptonomia) {
    for (const name of ['lint:i18n-doc', 'test:i18n-doc', 'test:ci-cd-doc', 'test:lock', 'test:drift',
      'test:security-md', 'test:i18n-engine', 'test:i18n-check', 'test:check-emojis', 'test:ci-cd-app-md', 'test:i18n-contract']) {
      if (scripts[name]) steps.push([name, ['npm', name]]);
    }
    const own = ['--app', '.', '--app-id', 'apptonomia'];
    steps.push(['readme-sections', ['scripts/suite/readme-sections.js', '--check', ...own]]);
    steps.push(['claude-sections', ['scripts/suite/claude-sections.js', '--check', ...own]]);
    steps.push(['suite drift', ['scripts/suite/check-drift.js', '--app', '.', '--project', 'apptonomia']]);
    steps.push(['template drift', ['scripts/suite/check-drift.js', '--app', 'doc/templates', '--project', 'template']]);
    return steps;
  }

  const id = path.basename(mainCheckout());
  const canon = [process.env.SUITE_CANON_DIR && path.resolve(ROOT, process.env.SUITE_CANON_DIR),
    path.resolve(ROOT, '..', 'apptonomia', 'scripts', 'suite'),
    path.resolve(mainCheckout(), '..', 'apptonomia', 'scripts', 'suite')]
    .find((dir) => dir && fs.existsSync(path.join(dir, 'check-drift.js')));
  if (!canon) {
    console.log('! no apptonomia next to this app: the suite drift checks are left out (CI runs them)');
    return steps;
  }
  canonNote(path.resolve(canon, '..', '..'));
  const at = (name) => path.join(canon, name);
  const own = ['--app', '.', '--app-id', id];
  steps.push(['suite drift', [at('check-drift.js'), '--app', '.', '--project', id]]);
  steps.push(['smoke files', [at('sync-ci-cd.js'), ...own]]);
  steps.push(['readme-sections', [at('readme-sections.js'), '--check', ...own]]);
  steps.push(['claude-sections', [at('claude-sections.js'), '--check', ...own]]);
  return steps;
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

// The id of the files of HEAD when nothing is uncommitted, else null.
function cleanTree() {
  return git(['status', '--porcelain']).trim() ? null : git(['rev-parse', 'HEAD^{tree}']).trim();
}

// Git gives the hook one line per ref: <local ref> <local id> <remote ref> <remote id>.
function checkPush(lines) {
  if (process.env.MIRALANTE_SKIP_VALIDATION === '1') return true;
  const stamped = readRecord().validated || [];
  for (const line of lines.split('\n')) {
    const [, local, remote] = line.trim().split(/\s+/);
    if (remote !== 'refs/heads/main' || /^0+$/.test(local)) continue;
    if (!stamped.includes(git(['rev-parse', `${local}^{tree}`]).trim())) {
      console.error('Push refused: these files did not pass `npm run validate`. Commit, rebase onto origin/main,');
      console.error('validate and push again. Only the user can set MIRALANTE_SKIP_VALIDATION=1. See validate.js.');
      return false;
    }
  }
  return true;
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--needs-browser') {
    console.log(String(needsBrowser(args[1])));
    return;
  }
  if (args[0] === '--check-push') {
    if (!checkPush(fs.readFileSync(0, 'utf8'))) process.exitCode = 1;
    return;
  }
  const all = args.includes('--all');
  const startTree = cleanTree();
  const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts;
  const failed = [];
  const step = async (label, ...rest) => { const ok = await run(label, ...rest); if (!ok) failed.push(label); return ok; };

  // The quick gates first: a browser test is not worth starting when one of them fails.
  const quick = [step('lint', 'npm', ['run', 'lint'])];
  if (fs.existsSync(path.join(ROOT, 'scripts/checks/check-version-bump.js'))) {
    quick.push(step('sw.js VERSION', process.execPath, ['scripts/checks/check-version-bump.js']));
  }
  if (scripts['test:ingest-eol']) quick.push(step('test:ingest-eol', 'npm', ['run', 'test:ingest-eol']));
  await Promise.all(quick);

  const extra = ciSteps(scripts);
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let next = extra.shift(); next; next = extra.shift()) {
      const [label, [first, ...rest]] = next;
      if (first === 'npm') await step(label, 'npm', ['run', ...rest]);
      else await step(label, process.execPath, [first, ...rest]);
    }
  }));

  if (!failed.length) {
    const print = workingFingerprint();
    const sameAsMain = !all && print === mainFingerprint();
    const record = readRecord();
    const queue = [];
    // apptonomia only: the new-app template, which builds an app and drives it in a browser.
    const template = fs.existsSync(path.join(ROOT, 'scripts/checks/check-template.js'))
      ? [{ name: 'template', args: ['scripts/checks/check-template.js', '--ui'], reads: isTemplateInput }] : [];
    for (const job of [...BROWSER.filter((one) => scripts[one.name]), ...template]) {
      const id = job.name + (job.part ? ` ${job.part}` : '');
      const own = job.reads ? workingFingerprint(job.reads) : print;
      const unchanged = job.reads ? !all && own === mainFingerprint(job.reads) : sameAsMain;
      if (unchanged) console.log(`- ${id}: not needed, only documents differ from origin/main`);
      else if (!all && (record[id] || []).includes(own)) console.log(`- ${id}: already passed with these files`);
      else queue.push({ ...job, id, print: own });
    }
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const env = { SMOKE_QUIET: '1', ...(job.part ? { UI_SMOKE_SHARD: job.part } : {}) };
        // A file edited meanwhile was not the one tested, so nothing is recorded.
        const [command, args] = job.args ? [process.execPath, job.args] : ['npm', ['run', job.name]];
        if (await step(job.id, command, args, env) && workingFingerprint(job.reads) === job.print) remember(job.id, job.print);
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
    if (startTree && cleanTree() === startTree) remember('validated', startTree);
    else console.log('Not stamped for push: commit the changes, then run it again.');
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
