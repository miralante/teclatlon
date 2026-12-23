# CI/CD

This file is identical in every repository of the Miralante suite. Its canonical copy is `apptonomia/CI-CD.md`. Do not edit a copy: change the canon, then replicate it (see [Replication and check](#replication-and-check)).

The facts specific to each app (Worker name, canonical URL, custom domain) are in [`CI-CD.app.md`](CI-CD.app.md), rendered in every repository from the suite template.

It states only what is specific to this suite. Everything else is in the repository itself:

| Fact | Where |
|---|---|
| Gates, job order, Node version | `.github/workflows/validate.yml` |
| Worker name, live URL, asset and not-found settings | `wrangler.toml` |
| Service worker version and cached files | `sw.js` (`VERSION`, `FILES`), where the app has one |
| Local commands | `package.json` |
| Production smoke check | `.github/workflows/smoke-prod.yml` |

## Flow

1. Changes integrate directly into `main`; there are no pull requests, except the security updates of Dependabot (see "Secrets"). Parallel work happens in separate git worktrees on short-lived branches cut from the latest `main`.
2. While editing, run `npm run lint` and the test that covers the change. Before integrating, fetch `main`, rebase onto it, run `npm run validate` once on the rebased tree, and fast-forward `main`. It runs the lint, the VERSION gate and the browser jobs of `validate.yml`, several at a time, and leaves out a browser test that already passed with the same files or a change of documents only (`npm run validate -- --all` runs them all). Never force-push `main`.
3. A push to `main` is a production deployment: Workers Builds publishes it right after the push, whether or not Validate passes. Only the build command stops it (see "Deploy and rollback"). Get the owner's approval before each push.
4. The Validate workflow runs after every push to `main` and on every pull request, and never deploys. A red run on `main` means a gate was missed locally: fix it at once.
5. When Workers Builds finishes, check the change on the live site (the route or function it touches). If it changed a file in the service worker's `FILES`, confirm `VERSION` was bumped in the same commit. If the live site is broken, roll back first (see "Deploy and rollback"), then fix forward.

## Branch protection

Every sibling carries the same `.github/workflows/validate.yml`, so the Validate checks run the same way on every push to `main`: lint (its checks run at the same time, secrets included), the sw.js VERSION bump, the Playwright specs (split over two parallel jobs), the UI crawler (its routes split over four parallel jobs), the service worker, picker and app tests, the text contrast and suite drift. The browser jobs share one setup, `.github/actions/ui-setup`. The canonical file is `apptonomia/doc/templates/.github/workflows/validate.yml`. A copy that differs from it is drift: the file lock and `sync-whole-files.js` report it, and `sync-whole-files.js --apply` copies the canonical file. Apptonomia keeps its own workflow, because the portal has no service worker. Protection is a GitHub setting, not a file, so it is not replicated: it requires no pull request and no approving review, does not enforce on administrators, and blocks force pushes and deletion of `main`. The Validate checks cannot stop a push, so the change is validated locally before it is pushed.

## Gates and shared checks

The gates are the jobs of `validate.yml`; that file is the list. `npm run validate` runs them locally, after its install steps. In CI, a push that changes only documents skips the browser jobs: a green run then says nothing about an earlier red one, which still has to be fixed.

Some gates are suite checks whose files are replicated from apptonomia: the version-bump check, the protected documents, the shared components. A failing shared check means either the project broke a rule or a shared copy was edited by hand. Fix the project, or fix the canon and replicate it. Never edit a shared copy to make it pass.

`smoke-prod.yml` does not fail the Validate workflow.

## Production smoke

`smoke-prod.yml` checks the published site after every push to `main`, every six hours (17 minutes past the hour), and when started by hand (Actions, "Smoke test (production)"). It reads the repository variable `PRODUCTION_URL` when set, and otherwise the live URL. It does not gate. First, `scripts/checks/check-deploy.js` (the same file in every repository) waits until Cloudflare finishes and fails when: the build of the last commit did not succeed, the live `sw.js` is not the `VERSION` of `main`, `http://` does not redirect to `https://`, or Strict-Transport-Security is missing. Then the smoke script of the app runs. The rendered script retries a network error or a 5xx answer twice, ten seconds apart, before it counts as a failure. An app that keeps its own smoke script (today memofun and sinonimia) must carry the same retry and the same check of the 404 page itself.

A failed run opens an issue titled "Production smoke failed", or comments on the one already open; the next passing run closes it. That issue is the signal: check the repository's issues after a failure, and fix or re-run the workflow.

## Deploy and rollback

- Deployment is handled automatically by Workers Builds; no manual steps or secrets required. Workers Builds runs the build command `npm run lint` and then the deploy command `npx wrangler deploy`. If the lint fails, nothing is published and the site keeps the last good version. Both commands are set in the dashboard (the Worker, Settings, Build), not in the repository; the log of a build shows whether the lint ran. The versions are in the repository: `.node-version` for Node, in CI and in the build, and `wrangler` in `package.json`. The browser tests do not run there: they finish after the site is published. Never run `wrangler deploy` or `wrangler pages deploy` by hand.
- The project is a Worker with static assets: `wrangler.toml` sets `[assets]` and has no `main` script. Do not convert it to classic Pages.
- Rollback: Cloudflare, Workers & Pages, the Worker, Deployments. Retry or roll back to the last good version. Then fix forward in a new commit, bumping `VERSION` if the app has a service worker.
- Rebuild without a commit: Workers & Pages, the Worker, Create deployment.

## Routing, domains and URLs

- A successful deployment can serve nothing. If the Worker shows **No active routes**, enable its workers.dev subdomain (Settings, Triggers), or add a `*/*` route on the account's workers.dev zone. Routes live in the dashboard and need no rebuild. The exception is ludia, whose custom domain is the `routes` entry of its `wrangler.toml`: there a change is a commit.
- Custom domains: Workers & Pages, the Worker, Custom domains (ludia: `wrangler.toml`).
- Each repository has a `CI-CD.app.md` at its root with its own domains and dashboard settings (canonical URL, `workers.dev` fallback). It is rendered from `apptonomia/doc/templates/CI-CD.app.md` with the values in `apptonomia/scripts/suite/ci-cd-app-md.js`, and `npm run lint` checks it. Do not edit a copy.
- Folder pages use implicit `index.html` lookup. Do not add a catch-all rewrite: `/index.html` matches it and Cloudflare reports an infinite loop. Unknown paths are served by `404.html` through `not_found_handling = "404-page"` in `wrangler.toml`; `check-config.js` requires it.
- `.assetsignore` lists what is not published. It is the same file in every repository, copied from `apptonomia/doc/templates/`.

- `http://` is redirected to `https://` by a setting of the zone: SSL/TLS, Edge Certificates, Always Use HTTPS. `_headers` sends Strict-Transport-Security in every app, and `check-config.js` requires it.

## Cache and service worker

For an app with `sw.js`: bump `VERSION` in the same commit as any change to a file in `FILES`, and list every new shipped file in `FILES`. The cache-bump gate enforces it. `_headers` serves assets as `no-cache, must-revalidate`, so do not add `?v=` tokens.

## Secrets

The apps need no runtime environment variables and no secrets in the repository. The GitHub and Cloudflare connection uses OAuth; revoke it at <https://github.com/settings/applications>. In every repository, GitHub scans for secrets and blocks a push that carries one, and Dependabot opens a pull request when a dependency has a known vulnerability: apply the change to `main` and close the pull request.

## Replication and check

- Canon: `apptonomia/CI-CD.md`. Copies: the same file at the root of each sibling repository, and `apptonomia/doc/templates/CI-CD.md`, the scaffold for new apps.
- Replicate from apptonomia: `node scripts/suite/sync-ci-cd-doc.js` reports drift and changes nothing; add `--apply` to copy the canon; `--only <app>` limits the run. Then commit each repository's copy with that repository's own change.
- Check in each app: `npm run lint` runs `scripts/checks/check-suite-docs.js`, which fails unless the app's `CI-CD.md` equals the canon. In CI the canon is cloned from apptonomia.
- File lock: each repository's `scripts/checks/suite.lock.json` records every protected file: shared code, documents, tests and git hooks. `npm run lint` runs `scripts/checks/suite-lock.js`, which fails when a file no longer matches its record, even without the canon. `node scripts/checks/suite-lock.js --restore` puts the recorded content back. The full description is in `apptonomia/doc/en/technical.md` §6.1.1.
- Change flow for this document: edit the canon, run `node scripts/suite/sync-ci-cd-doc.js --apply` in apptonomia (it copies the document and records the copies), then record the canon with `node scripts/suite/suite-lock.js --lock --only apptonomia`, and commit each repository's `CI-CD.md` and its lock together.
- Change flow for a document the app owns (`CLAUDE.md`, the README, contributing and i18n guides): edit it, review it, and run `node scripts/suite/suite-lock.js --lock --only <app>` in apptonomia. `--lock` records what is in the working tree and prints each file it changes: read that list, and do not record uncommitted work that is not yours. Never edit a copy or its lock by hand.
- Check all repositories at once: `npm run lint:suite` in apptonomia.
- Prove the tools work: `npm run test:ci-cd-doc` and `npm run test:lock` in apptonomia. They build a throw-away suite and never touch the real repositories.
