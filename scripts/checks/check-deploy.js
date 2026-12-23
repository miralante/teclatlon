#!/usr/bin/env node
/*
 * Is the last commit of main what visitors get? The same file in every repository of the suite: the
 * original is apptonomia/scripts/suite/check-deploy.js (copied by sync-whole-files.js).
 *
 * Cloudflare keeps the last good version when a build fails, so the site keeps working and nobody
 * notices. This check does:
 *
 *   1. Cloudflare reported a successful build for the commit (the "Workers Builds" check on GitHub).
 *      It waits for a build that has not finished.
 *   2. The live sw.js carries the VERSION of this checkout (apps with a service worker).
 *   3. http:// answers with a redirect to https://.
 *   4. The https answer carries Strict-Transport-Security.
 *
 * smoke-prod.yml runs it after every push to main and every six hours. Step 1 needs GITHUB_REPOSITORY and
 * GITHUB_SHA, which GitHub sets, and is skipped without them.
 *
 * Run: PROD_URL=https://<app>.apptonomia.uk node scripts/checks/check-deploy.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const PROD_URL = (process.env.PROD_URL || '').replace(/\/+$/, '');
const API = (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/+$/, '');
const { GITHUB_REPOSITORY: REPOSITORY, GITHUB_SHA: SHA, GH_TOKEN: TOKEN } = process.env;
const BUILD_WAIT_MS = Number(process.env.BUILD_WAIT_MS || 20 * 60 * 1000);
const LIVE_WAIT_MS = Number(process.env.LIVE_WAIT_MS || 2 * 60 * 1000);
const POLL_MS = Number(process.env.POLL_MS || 15 * 1000);

let failed = false;
function ok(message) { console.log('✓ ' + message); }
function fail(message) { console.error('✗ ' + message); failed = true; }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Asks until `done` accepts the answer or the time is over. A network error counts as "not yet".
async function until(wait, ask, done) {
  const end = Date.now() + wait;
  for (;;) {
    let answer;
    try { answer = await ask(); } catch (error) { answer = { error: error.message }; }
    if (done(answer) || Date.now() + POLL_MS > end) return answer;
    await sleep(POLL_MS);
  }
}

async function cloudflareBuild() {
  const headers = { accept: 'application/vnd.github+json' };
  if (TOKEN) headers.authorization = 'Bearer ' + TOKEN;
  const response = await fetch(API + '/repos/' + REPOSITORY + '/commits/' + SHA + '/check-runs?per_page=100', { headers });
  if (!response.ok) return { error: 'GitHub answered ' + response.status };
  const runs = (await response.json()).check_runs.filter((run) => /^Workers Builds/.test(run.name));
  // A build repeated from the dashboard adds a second run: the newest one counts.
  return runs.sort((a, b) => b.id - a.id)[0] || { error: 'Cloudflare has not reported a build' };
}

async function checkBuild() {
  if (!REPOSITORY || !SHA) { console.log('~ no GitHub commit to look up: build check skipped'); return; }
  const build = await until(BUILD_WAIT_MS, cloudflareBuild, (run) => run.status === 'completed');
  const commit = SHA.slice(0, 7);
  if (build.conclusion === 'success') ok('Cloudflare published ' + commit);
  else fail('Cloudflare did not publish ' + commit + ': ' + (build.error || build.conclusion || build.status)
    + (build.details_url ? ' — ' + build.details_url : ''));
}

const versionOf = (source) => (/\bVERSION\s*=\s*["']([^"']+)["']/.exec(source) || [])[1];

async function checkVersion() {
  const file = path.join(process.cwd(), 'sw.js');
  if (!fs.existsSync(file)) return;
  const expected = versionOf(fs.readFileSync(file, 'utf8'));
  if (!expected) { fail('sw.js has no VERSION'); return; }
  const live = await until(LIVE_WAIT_MS, async () => {
    const response = await fetch(PROD_URL + '/sw.js', { cache: 'no-store' });
    return { version: versionOf(await response.text()), status: response.status };
  }, (answer) => answer.version === expected);
  if (live.version === expected) ok('the live site is ' + expected);
  else fail('the live site is ' + (live.version || live.error || 'HTTP ' + live.status) + ', and main is ' + expected);
}

async function checkHttps() {
  const https = new URL(PROD_URL + '/');
  const plain = await until(POLL_MS * 2, async () => {
    const response = await fetch('http://' + https.host + '/', { redirect: 'manual' });
    return { status: response.status, location: response.headers.get('location') || '' };
  }, (answer) => !answer.error && answer.status < 500);
  if ([301, 308].includes(plain.status) && plain.location.startsWith('https://' + https.host)) ok('http:// redirects to https://');
  else fail('http:// answers ' + (plain.error || plain.status) + ' instead of a redirect to https:// (Cloudflare: SSL/TLS, Edge Certificates, Always Use HTTPS)');

  // A new _headers file reaches Cloudflare's edge some seconds after the build ends, so wait for it.
  const sent = (answer) => /max-age=[1-9]/.test(answer.hsts || '');
  const secure = await until(LIVE_WAIT_MS, async () => {
    const response = await fetch(https, { redirect: 'manual' });
    return { hsts: response.headers.get('strict-transport-security') };
  }, sent);
  if (sent(secure)) ok('Strict-Transport-Security is sent');
  else fail('no Strict-Transport-Security: check the /* rule of _headers');
}

async function main() {
  if (!/^https:\/\//.test(PROD_URL)) throw new Error('set PROD_URL to the https address of the site');
  await checkBuild();
  await checkVersion();
  await checkHttps();
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
  console.error('✗ ' + error.message);
  process.exitCode = 1;
});
