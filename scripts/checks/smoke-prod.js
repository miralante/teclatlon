#!/usr/bin/env node
/*
 * Teclatlon — production smoke test.
 *
 * Generated from apptonomia/doc/templates/scripts/checks/smoke-prod.js: edit the
 * template, not this copy. It checks the LIVE site, which the source-tree checks
 * cannot see (a deploy can succeed and still serve nothing, or serve a stale file).
 *
 *   1. The home page answers 200 with an HTML document and a <title>.
 *   2. An unknown path answers 404 (the app's own 404.html, not an empty response).
 *   3. (apps with a service worker) sw.js is served and carries its VERSION literal.
 *
 * A network error or a 5xx answer is retried twice, ten seconds apart, so one
 * transient failure does not fail the run.
 *
 * Run: node scripts/checks/smoke-prod.js
 * Another deploy: PROD_URL=https://... node scripts/checks/smoke-prod.js
 */

const PROD_URL = (process.env.PROD_URL || 'https://teclatlon.apptonomia.uk').replace(/\/$/, '');
const RETRIES = 2;
const RETRY_DELAY_MS = 10000;

let failed = false;
function ok(message) { console.log('✓ ' + message); }
function fail(message) { console.error('✗ ' + message); failed = true; }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, init) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, init);
      if (response.status < 500 || attempt === RETRIES) return response;
    } catch (error) {
      if (attempt === RETRIES) throw error;
    }
    await sleep(RETRY_DELAY_MS);
  }
}

async function main() {
  const home = await get(PROD_URL + '/', { redirect: 'follow' });
  const html = await home.text();
  if (home.status === 200 && /<html[\s>]/i.test(html)) ok('home answers 200 with an HTML document');
  else fail('home answered ' + home.status + ' without an HTML document');

  if (/<title>[^<]+<\/title>/i.test(html)) ok('home has a <title>');
  else fail('home has no <title>');

  const missing = await get(PROD_URL + '/__smoke-missing__/', { redirect: 'manual' });
  if (missing.status === 404) ok('an unknown path answers 404');
  else fail('an unknown path answered ' + missing.status + ', expected 404');
  if (/<html[\s>]/i.test(await missing.text())) ok('the 404 answer carries the page of the app');
  else fail('the 404 answer is empty: wrangler.toml needs not_found_handling = "404-page"');
  const sw = await get(PROD_URL + '/sw.js', { redirect: 'manual' });
  const swBody = await sw.text();
  if (sw.status === 200 && /VERSION/.test(swBody)) ok('sw.js is served with its VERSION');
  else fail('sw.js answered ' + sw.status + ' or has no VERSION');
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
  console.error('✗ ' + error.message);
  process.exitCode = 1;
});
