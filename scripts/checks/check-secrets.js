#!/usr/bin/env node
// Secret scanner for the Miralante suite. Zero dependencies: plain Node + git.
//
// Usage:
//   node scripts/checks/check-secrets.js              tracked files (git ls-files)
//   node scripts/checks/check-secrets.js --staged     staged content only (pre-commit)
//   node scripts/checks/check-secrets.js --log <args> added lines of `git log -p <args>`
//                                                     (CI: --log origin/main..HEAD)
//
// Exits 1 when a finding is reported. A reviewed false positive can be silenced by
// putting `secret-scan:ignore` on the same line. Output never prints a full secret.
'use strict';

const { execFileSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const MAX_BYTES = 1024 * 1024;
const IGNORE_MARK = 'secret-scan:ignore';

// Paths that are generated, vendored or lock data: never scanned.
const SKIP_PATH = /^(node_modules|test-results|playwright-report|graphify-out|\.wrangler)\//;
const SKIP_FILE = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|check-secrets\.js)$/;

// High-confidence provider formats: a match is a finding on its own.
const PATTERN_RULES = [
  { id: 'private-key', re: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/ },
  { id: 'aws-access-key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: 'github-token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{70,})\b/ },
  { id: 'slack-token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: 'stripe-live-key', re: /\b(?:sk|rk)_live_[0-9A-Za-z]{24,}\b/ },
  // scheme://user:password@host with a real-looking password (not a placeholder).
  { id: 'url-credentials', re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@'"`]+:([^\s@'"`/]{6,})@[^\s'"`]+/i, group: 1 },
];

// Generic `name = "value"` where the name says it holds a credential. The value must
// look random (length, mixed characters, entropy) to keep prose and identifiers out.
const ASSIGNMENT_RE = /\b([A-Za-z0-9_]*(?:api[_-]?key|secret|token|passw(?:or)?d|client[_-]?secret|access[_-]?key)[A-Za-z0-9_]*)\b\s*[:=]\s*["'`]([^"'`\s]{16,})["'`]/i;
const PLACEHOLDER_RE = /example|placeholder|changeme|dummy|redact|your[_-]|xxxx|\$\{|<[^>]+>|process\.env|localhost|127\.0\.0\.1/i;

function entropy(s) {
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) || 0) + 1);
  let bits = 0;
  for (const n of counts.values()) {
    const p = n / s.length;
    bits -= p * Math.log2(p);
  }
  return bits;
}

function looksRandom(value) {
  return (
    value.length >= 16 &&
    /[A-Za-z]/.test(value) &&
    /[0-9]/.test(value) &&
    entropy(value) >= 3.5 &&
    !PLACEHOLDER_RE.test(value)
  );
}

function preview(value) {
  const v = String(value);
  return v.length <= 6 ? '***' : v.slice(0, 4) + '…(' + v.length + ' chars)';
}

function scanLine(line) {
  if (line.includes(IGNORE_MARK)) return [];
  const hits = [];
  for (const rule of PATTERN_RULES) {
    const m = rule.re.exec(line);
    if (!m) continue;
    const value = rule.group ? m[rule.group] : m[0];
    // A placeholder password (e.g. "<password>", "changeme") is not a leak; the host may say "example".
    if (rule.id === 'url-credentials' && PLACEHOLDER_RE.test(value)) continue;
    hits.push({ rule: rule.id, value: rule.id === 'private-key' ? 'PEM' : value });
  }
  const a = ASSIGNMENT_RE.exec(line);
  if (a && looksRandom(a[2])) hits.push({ rule: 'secret-assignment:' + a[1], value: a[2] });
  return hits;
}

function git(args, opts = {}) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  });
}

function isBinary(buf) {
  const head = buf.subarray(0, 8000);
  return head.includes(0);
}

function scanText(label, text, findings) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const hit of scanLine(line)) {
      findings.push({ where: label + ':' + (i + 1), rule: hit.rule, value: hit.value });
    }
  });
}

function scanTrackedFiles(findings) {
  const files = git(['ls-files', '-z']).split('\0').filter(Boolean);
  for (const rel of files) {
    if (SKIP_PATH.test(rel) || SKIP_FILE.test(rel)) continue;
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const stat = fs.statSync(abs);
    if (!stat.isFile() || stat.size > MAX_BYTES) continue;
    const buf = fs.readFileSync(abs);
    if (isBinary(buf)) continue;
    scanText(rel, buf.toString('utf8'), findings);
  }
  return files.length;
}

function scanStaged(findings) {
  const names = git(['diff', '--cached', '--name-only', '--diff-filter=ACM', '-z'])
    .split('\0')
    .filter(Boolean);
  for (const rel of names) {
    if (SKIP_PATH.test(rel) || SKIP_FILE.test(rel)) continue;
    const buf = Buffer.from(git(['show', ':' + rel], { encoding: 'buffer' }));
    if (buf.length > MAX_BYTES || isBinary(buf)) continue;
    scanText(rel + ' (staged)', buf.toString('utf8'), findings);
  }
  return names.length;
}

// Only lines this range adds are scanned: history already reviewed is not re-reported.
// Streamed line by line: a long history's diff is far larger than a buffer can hold.
function scanLog(logArgs, findings) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'git',
      ['log', '-p', '--no-color', '-U0', '--diff-filter=AM', '--format=COMMIT %h', ...logArgs],
      { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let commit = '';
    let file = '';
    let lineNo = 0;
    let pending = '';
    let stderr = '';

    const handle = (raw) => {
      if (raw.startsWith('COMMIT ')) {
        commit = raw.slice(7);
        file = '';
      } else if (raw.startsWith('+++ ')) {
        file = raw.startsWith('+++ b/') ? raw.slice(6) : '';
      } else if (raw.startsWith('@@')) {
        const m = /\+(\d+)/.exec(raw);
        lineNo = m ? Number(m[1]) : 0;
      } else if (raw.startsWith('+') && file && !SKIP_PATH.test(file) && !SKIP_FILE.test(file)) {
        for (const hit of scanLine(raw.slice(1))) {
          findings.push({ where: commit + ' ' + file + ':' + lineNo, rule: hit.rule, value: hit.value });
        }
        lineNo++;
      }
    };

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      const parts = (pending + chunk).split('\n');
      pending = parts.pop();
      parts.forEach((line) => handle(line.replace(/\r$/, '')));
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (pending) handle(pending);
      if (code === 0) resolve();
      else reject(new Error('git log failed (exit ' + code + '): ' + stderr.trim()));
    });
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const findings = [];
  let scope;

  if (argv[0] === '--log') {
    scope = 'git log ' + argv.slice(1).join(' ');
    await scanLog(argv.slice(1), findings);
  } else if (argv.includes('--staged')) {
    scope = 'staged files';
    scanStaged(findings);
  } else {
    scope = 'tracked files';
    scanTrackedFiles(findings);
  }

  if (findings.length === 0) {
    console.log('✓ check-secrets: no secrets found (' + scope + ')');
    return 0;
  }
  console.error('✗ check-secrets: ' + findings.length + ' possible secret(s) in ' + scope + ':');
  for (const f of findings) {
    console.error('  ' + f.where + '  [' + f.rule + ']  ' + preview(f.value));
  }
  console.error('Remove the value, rotate it if it was ever real, or mark a reviewed false positive with `' + IGNORE_MARK + '`.');
  return 1;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    console.error('✗ check-secrets: ' + err.message);
    process.exitCode = 2;
  }
);
