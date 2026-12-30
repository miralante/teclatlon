# CI/CD

Same file in every Miralante repository. Canon: `apptonomia/CI-CD.md`; never edit a copy (see [Replication and check](#replication-and-check)). Only suite-specific facts are here. The rest:

| Fact | Where |
|---|---|
| Each app's Worker name, canonical URL, domain | [`CI-CD.app.md`](CI-CD.app.md) |
| Gates, job order | `.github/workflows/validate.yml` |
| Node version | `.node-version` |
| Worker name, live URL, asset and not-found settings | `wrangler.toml` |
| Service worker version, cached files | `sw.js` (`VERSION`, `FILES`), if any |
| Local commands | `package.json` |
| Production smoke check | `.github/workflows/smoke-prod.yml` |

## Flow

1. Integrate directly into `main`; no pull requests except Dependabot's (see "Secrets"). Parallel work: separate worktrees, short-lived branches from the latest `main`.
2. While editing: `npm run lint` + the test that covers the change.
3. Before integrating: fetch (in apptonomia too: `validate` compares with its last fetch), rebase onto `main`, commit and `npm run validate` once on the rebased tree (the pre-push hook takes no other files to `main`), push the branch, wait for its `gate` check, then fast-forward `main`. Never force-push it. In a change of the whole suite, apptonomia goes first: the branch of an app is checked against the published apptonomia.
   - `validate`: lint, VERSION gate, what CI adds (secrets in the new commits, suite drift; in apptonomia also its tool self-tests, `i18n-contract` and the new-app template) and the browser tests. Skips browser tests already passed with the same files, or if only documents differ from `origin/main` (for the new-app template test, `doc/templates/` is not a document); `npm run validate -- --all` runs all.
   - It compares with the folders beside the repository, CI with what is published on `main`, so the two can disagree. It warns when the local apptonomia differs, and says what it left out.
4. Push to `main` = production deploy, even if Validate fails; only the build command stops it (see "Deploy and rollback"). Get the owner's approval before each push.
5. Validate runs on every push to `main` and every pull request; never deploys. Red on `main` = a gate missed locally or a wrong publishing order: fix at once.
6. After Workers Builds finishes, check the change live (route or function touched). If a file in `FILES` changed, confirm `VERSION` was bumped in the same commit. Site broken: roll back first, then fix forward.

**Publishing order: when a shared original changes, push apptonomia first, then the apps.** Each app's CI clones the published `main` of apptonomia: an app pushed earlier fails `suite-drift` or lint, and an app not yet replicated fails on its next run. See `apptonomia/doc/en/shared-blocks.md`.

## Branch protection

- GitHub setting, not a file, so not replicated: no pull request or approving review required, not enforced on administrators, force pushes and deletion of `main` blocked.
- Validate cannot stop a push: validate locally first.
- `validate.yml`: same in every sibling; canon `apptonomia/doc/templates/.github/workflows/validate.yml`. File lock and `sync-whole-files.js` report drift; `sync-whole-files.js --apply` copies the canon. Apptonomia has its own (no service worker).
- Checks: lint (parallel, includes secrets), `sw.js` VERSION bump, Playwright specs (2 parallel jobs), UI crawler (routes over 4 parallel jobs), service worker and app tests, text contrast, suite drift. Browser jobs share `.github/actions/ui-setup`.

## Gates and shared checks

- Gates = jobs of `validate.yml`. Locally: `npm run validate` (after its install steps; see "Flow" for how it differs).
- In the apps' CI a documents-only push skips the browser jobs (apptonomia runs all): green then does not clear an earlier red, which still needs fixing.
- Gates replicated from apptonomia: version bump, protected documents, shared components. Failure = broken rule or hand-edited copy: fix the project, or fix the canon and replicate. Never edit a copy to pass.
- `smoke-prod.yml` does not fail Validate.

## Production smoke

`smoke-prod.yml` checks the live site; not a gate.

- Runs: every push to `main`, every 6 h (minute 17), by hand (Actions, "Smoke test (production)").
- URL: repository variable `PRODUCTION_URL`, else the live URL.
- First `scripts/checks/check-deploy.js` (same in every repository): waits for Cloudflare; fails if the last commit's build failed, live `sw.js` is not `main`'s `VERSION`, `http://` does not redirect to `https://`, or Strict-Transport-Security is missing.
- Then the app's smoke script. The rendered one retries network errors and 5xx twice, 10 s apart. Own scripts (today memofun, sinonimia) must carry the same retry and the same check of the 404 page itself.
- Failure opens the issue "Production smoke failed" or comments on the open one; the next pass closes it. Check issues after a failure; fix or re-run.

## Deploy and rollback

- Automatic (Workers Builds); no manual steps or secrets. Never run `wrangler deploy` or `wrangler pages deploy` by hand.
- Build `npm run lint`, then deploy `npx wrangler deploy`. Lint fails: nothing published, last good version stays. Both set in the dashboard (Worker, Settings, Build), not the repository; the build log shows whether lint ran.
- Browser tests do not run there; they finish after publication.
- Versions in the repository: `.node-version` (Node, CI and build), `wrangler` in `package.json`.
- Worker with static assets: `wrangler.toml` has `[assets]`, no `main` script. Do not convert to classic Pages.
- Rollback: Cloudflare, Workers & Pages, the Worker, Deployments: retry or roll back to the last good version. Then fix forward in a new commit, bumping `VERSION` if there is a service worker.
- Rebuild without a commit: Workers & Pages, the Worker, Create deployment.

## Routing, domains and URLs

- A successful deployment can serve nothing. **No active routes**: attach the app's custom domain to the Worker again (Settings, Domains & Routes). Do not turn `workers.dev` on: every `wrangler.toml` keeps it off. Routes live in the dashboard; no rebuild.
- Custom domains: Workers & Pages, the Worker, Custom domains. Exception: ludia, `routes` in its `wrangler.toml` (a change is a commit).
- `CI-CD.app.md` (each root): domains and dashboard settings (canonical URL, fallback). Rendered from `apptonomia/doc/templates/CI-CD.app.md` + values in `apptonomia/scripts/suite/ci-cd-app-md.js`; each app's `npm run lint` checks it (apptonomia's own: `node scripts/suite/ci-cd-app-md.js`). Do not edit a copy.
- Folder pages use implicit `index.html`. No catch-all rewrite: it matches `/index.html` and Cloudflare reports an infinite loop.
- Unknown paths: `404.html` via `not_found_handling = "404-page"` in `wrangler.toml` (in the apps, `check-config.js` requires it).
- `.assetsignore`: what is not published; same everywhere, copied from `apptonomia/doc/templates/`.
- `http://` to `https://`: zone setting SSL/TLS, Edge Certificates, Always Use HTTPS. `_headers` sends Strict-Transport-Security in every repository (in the apps, `check-config.js` requires it).

## Cache and service worker

Apps with `sw.js` (cache-bump gate enforces it): bump `VERSION` in the same commit as any change to a file in `FILES`; list every new shipped file there. No `?v=` tokens: `_headers` serves assets `no-cache, must-revalidate`.

## Secrets

- No runtime environment variables; no secrets in the repository.
- GitHub-Cloudflare connection: OAuth, revoke at <https://github.com/settings/applications>.
- Every repository: GitHub scans for secrets and blocks a push with one; Dependabot opens a pull request for a vulnerable dependency: apply the change to `main`, close the pull request.

## Replication and check

Run `scripts/suite/` commands in apptonomia.

- Copies: root of each sibling, and `apptonomia/doc/templates/CI-CD.md` (scaffold for new apps).
- `node scripts/suite/sync-ci-cd-doc.js` only reports drift; `--apply` copies the canon and records the copies; `--only <app>` limits it.
- Change this document: edit the canon; sync with `--apply`; `node scripts/suite/suite-lock.js --lock --only apptonomia` (records the canon); in each repository commit `CI-CD.md` + its lock together, with that repository's own change.
- Change an app-owned document (`CLAUDE.md`, README, contributing and i18n guides): edit, review, `node scripts/suite/suite-lock.js --lock --only <app>`. `--lock` records the working tree and prints each file it changes: read the list; do not record others' uncommitted work.
- Never edit a copy or its lock by hand.
- File lock: each repository's `scripts/checks/suite.lock.json` records every protected file (shared code, documents, tests, git hooks). `node scripts/checks/suite-lock.js --restore` puts recorded content back. Details: `apptonomia/doc/en/technical.md` §6.1.1.
- Each app's `npm run lint` (not apptonomia's, which holds the canon) runs `scripts/checks/check-suite-docs.js` (`CI-CD.md` must equal the canon; CI clones it from apptonomia) and `scripts/checks/suite-lock.js` (files must match their record, even without the canon).
- In apptonomia: `npm run lint:suite` checks all repositories; `npm run test:ci-cd-doc` and `npm run test:lock` prove the tools work on a throw-away suite, never the real repositories.
