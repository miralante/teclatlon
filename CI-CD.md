# CI/CD

This file is identical in every repository of the Miralante suite. Its canonical copy is `apptonomia/CI-CD.md`. Do not edit a copy: change the canon, then replicate it (see [Replication and check](#replication-and-check)).

It states only what is specific to this suite. Everything else is in the repository itself:

| Fact | Where |
|---|---|
| Gates, job order, Node version | `.github/workflows/validate.yml` |
| Worker name, live URL, asset and not-found settings | `wrangler.toml` |
| Service worker version and cached files | `sw.js` (`VERSION`, `FILES`), where the app has one |
| Local commands | `package.json` |
| Production smoke check | `.github/workflows/smoke-prod.yml` |

## Flow

1. There are no pull requests. Changes integrate directly into `main`. When several agents or sessions work on the same repository, each works in its own git worktree on a short-lived branch cut from the latest `main`.
2. Before integrating, run the validate command of the repository (its `npm run lint` and the checks its `CLAUDE.md` lists under §8) on the change. Then fetch `main`, rebase onto it, re-run the checks on the rebased tree, and fast-forward `main`. Never force-push `main`.
3. The **Validate** workflow runs on every push to `main`. It validates and never deploys. Run the checks locally first: a red Validate on `main` is reported after the change has landed, and it is fixed at once.
4. A push to `main` is a production deployment. Cloudflare Workers Builds (the Git connector) publishes it right after the push. Get the owner's approval before pushing.
5. Check the change on the live site: the route or function it touches. If it changed a file in the service worker's `FILES`, confirm `VERSION` was bumped in the same commit.

## Branch protection

Protection on `main` of every repository of the suite does not require a pull request: changes are integrated directly into `main`, as the Flow section describes. Protection still blocks force pushes and deletion of `main`. The Validate checks below run on every push to `main`; they cannot stop a push, so the change is validated locally before it is pushed. Protection is a repository setting in GitHub, not a file, so it is not replicated; this table is its specification. The checks are the jobs of `validate.yml` that are not informative (see [Gates and shared checks](#gates-and-shared-checks)). The names are the check names GitHub reports, which are the job names in `validate.yml`. Protection requires no approving review, does not enforce on administrators, and blocks force pushes and deletion of `main`.

| Repository | Checks run on each push to `main` |
|---|---|
| apptonomia | npm run lint; forbidden-terms scan; secrets scan; new-app template produces a passing app; Playwright UI suite; sw.js VERSION bump check (skipped — portal has no sw.js); Shared suite components and scaffold match canonical sources |
| calculia | npm run lint; sw.js VERSION bump check; Playwright UI and service-worker smoke; Shared suite components and scaffold match canonical sources |
| ludia | check; Playwright UI and service-worker smoke; Shared suite components and scaffold match canonical sources |
| memofun | npm run lint; sw.js VERSION bump check; scan for accidentally committed secrets; Playwright UI and service-worker smoke; Shared suite components and scaffold match canonical sources |
| okeymoney | npm run lint; sw.js VERSION bump check; Playwright UI and service-worker smoke; Shared suite components and scaffold match canonical sources |
| routime | npm run lint; sw.js VERSION bump check; secrets scan; Playwright UI and service-worker smoke; Shared suite components and scaffold match canonical sources |
| teclatlon | npm run lint; sw.js VERSION bump check; Playwright UI tests; Shared suite components and scaffold match canonical sources |

Informative jobs are not listed: memofun's i18n smoke and routime's i18n smoke (both `continue-on-error`).

## Gates and shared checks

The gates are the jobs of `validate.yml`; that file is the list. Run them locally with the commands it names, after its install steps.

Some gates are suite checks whose files are replicated from apptonomia: the version-bump check, the protected documents, the shared components. A failing shared check means either the project broke a rule or a shared copy was edited by hand. Fix the project, or fix the canon and replicate it. Never edit a shared copy to make it pass.

Jobs marked informative, and `smoke-prod.yml`, do not fail the Validate workflow.

## Production smoke

`smoke-prod.yml` checks the published site every six hours and can be started by hand (Actions, "Smoke test (production)"). It reads the repository variable `PRODUCTION_URL` when set, and otherwise the live URL. It reports; it does not gate.

## Deploy and rollback

- Workers Builds runs with an empty build command and the deploy command `npx wrangler deploy`. Never run `wrangler deploy` or `wrangler pages deploy` by hand. No Cloudflare API token, `wrangler login` or GitHub deploy secret is needed.
- The project is a Worker with static assets: `wrangler.toml` sets `[assets]` and has no `main` script. Do not convert it to classic Pages.
- Rollback: Cloudflare, Workers & Pages, the Worker, Deployments. Retry or roll back to the last good version. Then fix forward in a new commit, bumping `VERSION` if the app has a service worker.
- Rebuild without a commit: Workers & Pages, the Worker, Create deployment.

## Routing, domains and URLs

- A successful deployment can serve nothing. If the Worker shows **No active routes**, enable its workers.dev subdomain (Settings, Triggers), or add a `*/*` route on the account's workers.dev zone. Routes live in the dashboard, not in `wrangler.toml`, and need no rebuild.
- Custom domains: Workers & Pages, the Worker, Custom domains.
- Each repository may have a `CI-CD.app.md` at its root with its own domains and dashboard settings (canonical URL, `workers.dev` fallback). It is owned by that app: it is not replicated and not checked, and this file does not repeat its content.
- Folder pages use implicit `index.html` lookup. Do not add a catch-all rewrite: `/index.html` matches it and Cloudflare reports an infinite loop. Unknown paths are served by `404.html` through the not-found setting.

## Cache and service worker

For an app with `sw.js`: bump `VERSION` in the same commit as any change to a file in `FILES`, and list every new shipped file in `FILES`. The cache-bump gate enforces it. `_headers` serves assets as `no-cache, must-revalidate`, so do not add `?v=` tokens.

## Secrets

The apps need no runtime environment variables and no secrets in the repository. The GitHub and Cloudflare connection uses OAuth; revoke it at <https://github.com/settings/applications>.

## Replication and check

- Canon: `apptonomia/CI-CD.md`. Copies: the same file at the root of each sibling repository, and `apptonomia/doc/templates/CI-CD.md`, the scaffold for new apps.
- Replicate from apptonomia: `node scripts/suite/sync-ci-cd-doc.js` reports drift and changes nothing; add `--apply` to copy the canon; `--only <app>` limits the run. Then commit each repository's copy with that repository's own change.
- Check in each app: `npm run lint` runs `scripts/checks/check-suite-docs.js`, which fails unless the app's `CI-CD.md` equals the canon. In CI the canon is cloned from apptonomia.
- Modification lock: each app's `scripts/checks/suite-docs.lock.json` records the sha256 of `CI-CD.md`, the roles documents, `CLAUDE.md`, the README files, the contributing guides and the code of conduct. The app's check fails when a document no longer matches its lock, even without the canon. `CLAUDE.md`, the README files and the contributing guides are locked by hash only, because the app owns their content. The code of conduct (`CODE_OF_CONDUCT.md`, `CODE_OF_CONDUCT.es.md`) is compared with the canon as well, and replicated by `sync-whole-files.js`. An app's engine files are locked the same way: sinonimia's are `js/i18n.js` and `js/bootstrap-i18n.js`.
- Where the locks are controlled, and the full list of them: the header of `apptonomia/scripts/suite/lock-suite-docs.js` (it also covers the i18n guide lock, checked by `npm run lint:i18n-doc`).
- Change flow for this document: edit the canon, run `node scripts/suite/sync-ci-cd-doc.js --apply`, then `node scripts/suite/lock-suite-docs.js --lock` in apptonomia, and commit each repository's `CI-CD.md` and its lock together. After an intended change to an app's `CLAUDE.md` or README, relock that app with `--only <app>`. Never edit a copy or its lock by hand.
- Check all repositories at once: `npm run lint:suite` in apptonomia.
- Prove the tools work: `npm run test:ci-cd-doc` and `npm run test:suite-docs-lock` in apptonomia. It builds a throw-away suite and never touches the real repositories.
