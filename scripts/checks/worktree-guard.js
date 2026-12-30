#!/usr/bin/env node
// worktree-guard.js — the main checkout of a suite repository takes no edits and no commits: every session
// works in its own git worktree. It also records who edits what.
//
// Canonical source: apptonomia/scripts/suite/worktree-guard.js. sync-whole-files.js copies it to
// scripts/checks/worktree-guard.js of every app. Never edit a copy by hand.
//
//   node scripts/checks/worktree-guard.js commit                      (pre-commit hook)
//   node scripts/checks/worktree-guard.js hook --agent claude|codex   (PreToolUse hook of an agent, JSON on stdin)
//   node scripts/checks/worktree-guard.js who [--hours 24]            who edited, and where work is uncommitted
//
// "commit" refuses a commit in a main checkout. MIRALANTE_MAIN_CHECKOUT=1 lets the user commit there: an
// agent never sets it without the user's approval.
// "hook" refuses an edit of a versioned path inside a main checkout of the suite (exit code 2) and writes
// every edit inside a suite repository to .git/edit-log.jsonl, which all its worktrees share. It only sees
// the edit tools of the agent: a file written by a script or a shell command passes, and is stopped at
// commit. A hook that cannot read its input lets the edit through: it must never block all the work.
// Node only, no dependencies.

'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const APPS = ['apptonomia', 'calculia', 'ludia', 'memofun', 'okeymoney', 'routime', 'sinonimia', 'teclatlon'];
const LOG = 'edit-log.jsonl';
const LOG_LIMIT = 1024 * 1024;
const OVERRIDE = 'MIRALANTE_MAIN_CHECKOUT';

function git(cwd, args) {
  // A git hook sets GIT_DIR and friends: without them, git answers for the folder asked about.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_(DIR|WORK_TREE|COMMON_DIR|INDEX_FILE|PREFIX)$/.test(name)));
  const res = spawnSync('git', ['--no-optional-locks', ...args], { cwd, env, encoding: 'utf8' });
  return { code: res.status, out: (res.stdout || '').replace(/\s+$/, '') };
}

// The repository that holds a path, found on disk: a `.git` folder is a main checkout, a `.git` file is a
// worktree. Null outside a repository.
function repositoryOf(file) {
  let dir = path.dirname(file);
  for (;;) {
    const dot = path.join(dir, '.git');
    if (fs.existsSync(dot)) {
      if (fs.statSync(dot).isDirectory()) return { root: dir, main: true, common: dot };
      const pointer = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(dot, 'utf8'));
      if (!pointer) return null;
      const gitDir = path.resolve(dir, pointer[1].trim());
      const commonFile = path.join(gitDir, 'commondir');
      if (!fs.existsSync(commonFile)) return null; // a submodule, not a worktree
      return { root: dir, main: false, common: path.resolve(gitDir, fs.readFileSync(commonFile, 'utf8').trim()) };
    }
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

// A suite repository: its main checkout is named as an app and sits beside apptonomia.
function suiteApp(repo) {
  const main = path.dirname(repo.common);
  const name = path.basename(main).toLowerCase();
  return APPS.includes(name) && fs.existsSync(path.join(path.dirname(main), 'apptonomia', '.git')) ? name : null;
}

function commit() {
  const top = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  if (top.code !== 0) return 0;
  const repo = repositoryOf(path.join(path.resolve(top.out), 'x'));
  if (!repo || !repo.main || process.env[OVERRIDE] === '1') return 0;
  console.error('Commit refused: this is the main checkout. Work in your own worktree:');
  console.error('  git worktree add -b <type>-<task> <folder outside OneDrive> origin/main');
  console.error(`The user, and only the user, can set ${OVERRIDE}=1 to commit here. See worktree-guard.js.`);
  return 1;
}

// The files an edit tool is about to write: a path (Claude) or the headers of a patch (Codex apply_patch).
function targetsOf(input, cwd) {
  const data = input.tool_input || {};
  const found = [data.file_path, data.notebook_path].filter(Boolean);
  const patch = typeof data.command === 'string' ? data.command : data.input;
  if (input.tool_name !== 'Bash' && typeof patch === 'string') {
    for (const match of patch.matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+?)\s*$/gm)) found.push(match[1]);
  }
  return found.map((file) => path.resolve(cwd, file));
}

function record(repo, entry) {
  const log = path.join(repo.common, LOG);
  try {
    if (fs.existsSync(log) && fs.statSync(log).size > LOG_LIMIT) {
      const lines = fs.readFileSync(log, 'utf8').split('\n');
      fs.writeFileSync(log, lines.slice(Math.floor(lines.length / 2)).join('\n'));
    }
    fs.appendFileSync(log, `${JSON.stringify(entry)}\n`);
  } catch (err) {
    console.error(`worktree guard: the edit was not recorded (${err.message})`);
  }
}

function hook(agent, text) {
  let input;
  let files;
  try {
    input = JSON.parse(text);
    files = targetsOf(input, input.cwd || process.cwd());
  } catch (err) {
    console.error(`worktree guard: unreadable hook input (${err.message})`);
    return 0;
  }
  const denied = [];
  for (const file of files) {
    const repo = repositoryOf(file);
    const app = repo && suiteApp(repo);
    if (!app) continue;
    const relative = path.relative(repo.root, file);
    // Ignored files (dependencies, local settings, generated graphs) are nobody's work.
    const refused = repo.main && git(repo.root, ['check-ignore', '-q', '--', relative]).code !== 0;
    record(repo, {
      time: new Date().toISOString(), agent, session: input.session_id || '', worktree: repo.root,
      file: relative.split(path.sep).join('/'), denied: refused,
    });
    if (refused) denied.push(`${app}/${relative.split(path.sep).join('/')}`);
  }
  if (!denied.length) return 0;
  console.error(`Edit refused, main checkout: ${denied.join(', ')}. Work in your own git worktree outside OneDrive`);
  console.error('(git worktree add -b <type>-<task> <folder> origin/main), and never inside another session\'s one.');
  return 2;
}

function who(hours) {
  const suite = path.dirname(path.dirname(repositoryOf(__filename).common));
  const since = Date.now() - hours * 3600 * 1000;
  for (const app of APPS) {
    const root = path.join(suite, app);
    if (!fs.existsSync(path.join(root, '.git'))) continue;
    const sessions = new Map();
    const log = path.join(root, '.git', LOG);
    for (const line of fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n') : []) {
      let e;
      try { e = JSON.parse(line); } catch (err) { continue; }
      if (Date.parse(e.time) < since) continue;
      const key = `${e.agent} ${e.session} ${e.worktree}${e.denied ? ' (refused)' : ''}`;
      const seen = sessions.get(key) || { files: new Set(), last: '' };
      seen.files.add(e.file);
      seen.last = e.time;
      sessions.set(key, seen);
    }
    const trees = git(root, ['worktree', 'list', '--porcelain']).out.split('\n')
      .filter((l) => l.startsWith('worktree ')).map((l) => path.resolve(l.slice(9)));
    const dirty = trees.map((tree) => ({ tree, count: git(tree, ['status', '--porcelain']).out.split('\n').filter(Boolean).length }))
      .filter((t) => t.count);
    if (!sessions.size && !dirty.length) continue;
    console.log(app);
    for (const t of dirty) console.log(`  uncommitted  ${t.count} file(s) in ${t.tree}`);
    for (const [key, seen] of sessions) console.log(`  edited       ${key}: ${seen.files.size} file(s), last ${seen.last}`);
  }
  return 0;
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  const option = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : null);
  if (command === 'commit') return commit();
  if (command === 'hook') return hook(option('--agent') || 'unknown', fs.readFileSync(0, 'utf8'));
  if (command === 'who') return who(Number(option('--hours')) || 24);
  console.error('worktree guard: use commit, hook or who');
  return 1;
}

process.exitCode = main();
