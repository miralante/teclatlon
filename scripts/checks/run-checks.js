#!/usr/bin/env node
// run-checks.js — runs the checks of `npm run lint` at the same time, and fails when one of them fails.
//
// Canonical source: apptonomia/scripts/suite/run-checks.js. sync-whole-files.js copies it to
// scripts/checks/run-checks.js of every app. Never edit a copy by hand.
//
// Usage (the "lint" script of package.json holds the list):
//   node scripts/checks/run-checks.js i18n check check-config "i18n --html"
// A name is scripts/checks/<name>.js; a name with a slash is a path from the root of the repository.
// Every check runs, even after a failure, so one run shows everything that is wrong.
// The full output of a check is printed only when it fails (LINT_VERBOSE=1 prints all of it).
// LINT_WORKERS sets how many run at the same time: by default one less than the processors, 4 at most.
//
// Node only, no dependencies. Exit code 1 on any failure.
'use strict';

const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = process.cwd();
const cores = os.availableParallelism ? os.availableParallelism() : os.cpus().length;
const WORKERS = Number(process.env.LINT_WORKERS) || Math.max(1, Math.min(4, cores - 1));
const VERBOSE = process.env.LINT_VERBOSE === '1';

function run(step) {
  const [name, ...args] = step.split(/\s+/);
  const file = name.includes('/') ? name : `scripts/checks/${name}.js`;
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(process.execPath, [path.join(ROOT, file), ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks = [];
    child.stdout.on('data', (data) => chunks.push(data));
    child.stderr.on('data', (data) => chunks.push(data));
    child.on('error', (error) => chunks.push(Buffer.from(String(error))));
    child.on('close', (code) => {
      const ok = code === 0;
      console.log(`${ok ? '✓' : '✗'} ${step} (${((Date.now() - start) / 1000).toFixed(1)} s)`);
      const output = Buffer.concat(chunks).toString('utf8').trim();
      if (output && (!ok || VERBOSE)) console.log(output.replace(/^/gm, '    '));
      resolve(ok);
    });
  });
}

async function main() {
  const steps = process.argv.slice(2);
  if (!steps.length) throw new Error('name the checks to run');
  const start = Date.now();
  const queue = [...steps];
  const failed = [];
  await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, async () => {
    for (let step = queue.shift(); step; step = queue.shift()) if (!(await run(step))) failed.push(step);
  }));
  console.log(`\n${steps.length - failed.length} of ${steps.length} checks passed in ${((Date.now() - start) / 1000).toFixed(1)} s`);
  if (failed.length) {
    console.error(`FAILED: ${failed.join(', ')}`);
    process.exitCode = 1;
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
