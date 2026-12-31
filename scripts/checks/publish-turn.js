#!/usr/bin/env node
// publish-turn.js — one publishing turn per repository, so two sessions do not publish over each other.
//
// Canonical source: apptonomia/scripts/suite/publish-turn.js. sync-whole-files.js copies it to
// scripts/checks/publish-turn.js of every app. Never edit a copy by hand.
//
//   node scripts/checks/publish-turn.js take --who "<session title>" [--repos a,b] [--hours 6]
//   node scripts/checks/publish-turn.js status  [--repos a,b]
//   node scripts/checks/publish-turn.js release [--repos a,b] [--force]
//   node scripts/checks/publish-turn.js check          (pre-push: this repository only)
//
// Without --repos, the repository of the current folder. The turn is a file in the git folder that all the
// worktrees of a repository share (.git/publish-turn.json): it is never committed. The holder is a
// worktree, because each session works in its own. With --repos, the holder in each other repository is
// its worktree beside the current one (<folder>/<repo>), and take needs it to exist. A turn expires, so a session that ended cannot block
// for ever. A free or expired turn blocks nobody: only somebody else's live turn stops a push.
// Node only, no dependencies. Exit code 1 when the turn is not yours or the command is wrong.

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const FILE = 'publish-turn.json';
const DEFAULT_HOURS = 6;

function git(cwd, args) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`${cwd} is not a git repository`);
  return res.stdout.trim();
}

// The same folder must compare equal however it was written (Windows: case and separators).
function same(a, b) {
  const norm = (p) => {
    const real = fs.existsSync(p) ? fs.realpathSync.native(p) : path.resolve(p);
    return process.platform === 'win32' ? real.toLowerCase() : real;
  };
  return norm(a) === norm(b);
}

function here() {
  const cwd = process.cwd();
  const worktree = path.resolve(git(cwd, ['rev-parse', '--show-toplevel']));
  const common = path.resolve(cwd, git(cwd, ['rev-parse', '--git-common-dir']));
  return { worktree, common };
}

// The turn files of the wanted repositories and the worktree that holds each one. Sibling repositories are
// found beside the main checkout, so this works from a worktree anywhere; the session's worktree of a
// sibling is the folder of that name beside the current one. Sorted, so that two sessions always ask in
// the same order.
function targets(current, names) {
  const main = path.dirname(current.common);
  const own = path.basename(main);
  const mine = (repo) => ({ repo, worktree: current.worktree, file: path.join(current.common, FILE) });
  if (!names) return [mine(own)];
  return [...new Set(names)].sort().map((repo) => {
    const dir = path.join(path.dirname(main), repo, '.git');
    if (!/^[\w-]+$/.test(repo) || !fs.existsSync(dir)) throw new Error(`unknown repository: ${repo}`);
    if (repo === own) return mine(repo);
    return { repo, dir, worktree: path.join(path.dirname(current.worktree), repo), file: path.join(dir, FILE) };
  });
}

// A turn held by a folder that is not the session's worktree of that repository would refuse its own push.
function requireWorktrees(list) {
  for (const { repo, dir, worktree } of list) {
    if (!dir) continue;
    let common = null;
    try {
      common = path.resolve(worktree, git(worktree, ['rev-parse', '--git-common-dir']));
    } catch (err) { /* reported below */ }
    if (!common || !same(common, dir)) {
      throw new Error(`no worktree of ${repo} at ${worktree}. Nothing taken. Add it there, or take that turn from your worktree of ${repo}.`);
    }
  }
}

// null when the turn is free. A file that cannot be read counts as taken: better to stop than to overlap.
function read(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
  try {
    const turn = JSON.parse(text);
    if (turn && turn.id && turn.worktree && !Number.isNaN(Date.parse(turn.expires))) return turn;
  } catch (err) { /* reported below */ }
  throw new Error(`${file} is damaged: look at it, then delete it`);
}

const expired = (turn) => Date.parse(turn.expires) <= Date.now();
const describe = (turn) => `"${turn.who}" from ${turn.worktree}, until ${turn.expires}`;

// Returns { undo } when the turn is now ours, or { holder } when somebody else has it.
function takeOne(file, mine) {
  const text = `${JSON.stringify(mine, null, 2)}\n`;
  try {
    fs.writeFileSync(file, text, { flag: 'wx' });
    return { undo: () => fs.rmSync(file, { force: true }) };
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
  const old = read(file);
  if (!old) return takeOne(file, mine);
  if (same(old.worktree, mine.worktree)) {
    fs.writeFileSync(file, text);
    return { undo: () => fs.writeFileSync(file, `${JSON.stringify(old, null, 2)}\n`) };
  }
  if (!expired(old)) return { holder: old };
  // Two sessions may find the same expired turn: only the one that creates its claim replaces it.
  try {
    fs.writeFileSync(`${file}.${old.id}`, mine.id, { flag: 'wx' });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    return { holder: old };
  }
  fs.writeFileSync(file, text);
  return { undo: () => fs.rmSync(file, { force: true }) };
}

// All the repositories or none: half a turn would leave two sessions waiting for each other.
function take(list, who, hours) {
  requireWorktrees(list);
  const now = Date.now();
  const mine = {
    id: crypto.randomUUID(),
    who,
    since: new Date(now).toISOString(),
    expires: new Date(now + hours * 3600 * 1000).toISOString(),
  };
  const taken = [];
  for (const { repo, file, worktree } of list) {
    const result = takeOne(file, { ...mine, worktree });
    if (result.holder) {
      for (const undo of taken) undo();
      console.error(`publish turn: ${repo} is taken by ${describe(result.holder)}. Nothing taken.`);
      return 1;
    }
    taken.push(result.undo);
  }
  console.log(`taken    ${list.map((t) => t.repo).join(', ')}  until ${mine.expires}`);
  return 0;
}

function status(list) {
  for (const { repo, file } of list) {
    const turn = read(file);
    console.log(`${repo}: ${!turn ? 'free' : `${expired(turn) ? 'expired, was' : 'taken by'} ${describe(turn)}`}`);
  }
  return 0;
}

function release(list, force) {
  let code = 0;
  for (const { repo, file, worktree } of list) {
    const turn = force ? null : read(file);
    if (turn && !same(turn.worktree, worktree) && !expired(turn)) {
      console.error(`publish turn: ${repo} is not yours: ${describe(turn)}`);
      code = 1;
    } else {
      fs.rmSync(file, { force: true });
      console.log(`released ${repo}`);
    }
  }
  return code;
}

function check(list) {
  const { repo, file, worktree } = list[0];
  const turn = read(file);
  if (!turn || expired(turn) || same(turn.worktree, worktree)) return 0;
  console.error(`Push refused: the publishing turn of ${repo} is taken by ${describe(turn)}.`);
  console.error('Wait for that session to release it, or ask the user. See publish-turn.js.');
  return 1;
}

function parse(argv) {
  const [command, ...rest] = argv;
  const options = { command, who: null, repos: null, hours: DEFAULT_HOURS, force: false };
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === '--force' && command === 'release') options.force = true;
    else if (arg === '--who' && command === 'take') options.who = rest[++i];
    else if (arg === '--hours' && command === 'take') options.hours = Number(rest[++i]);
    else if (arg === '--repos' && command !== 'check') options.repos = String(rest[++i] || '').split(',').filter(Boolean);
    else throw new Error(`unknown option ${arg}`);
  }
  if (!['take', 'status', 'release', 'check'].includes(command)) throw new Error('use take, status, release or check');
  if (command === 'take' && !options.who) throw new Error('take needs --who "<session title>"');
  if (!(options.hours > 0 && options.hours <= 24)) throw new Error('--hours goes from 0 to 24');
  if (options.repos && !options.repos.length) throw new Error('--repos needs a value');
  return options;
}

function main() {
  try {
    const options = parse(process.argv.slice(2));
    const current = here();
    const list = targets(current, options.repos);
    if (options.command === 'take') return take(list, options.who, options.hours);
    if (options.command === 'status') return status(list);
    if (options.command === 'release') return release(list, options.force);
    return check(list);
  } catch (err) {
    console.error(`publish turn: ${err.message}`);
    return 1;
  }
}

process.exitCode = main();
