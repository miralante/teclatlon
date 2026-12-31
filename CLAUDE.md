# 0. Project: Teclatlon

This is the working handbook for AI agents in this repository. It holds what every task needs: identity, context, rules, workflows, commands and the verification checklist. Product rules live in the canonical sources listed in §9.

Blocks marked `fixed` have the same text in every app of the suite and are checked against the template. Everything else (the sections marked `slot`) holds this app's own content.

## 1. Overview
Teclatlon is a free, static, dependency-free web app that teaches touch-typing on the physical computer keyboard, finger by finger, in a fixed lesson order. It has a words game, a number-pad game, an "all keys" challenge and a free-writing mode that reads back what was typed. It is computer-only: there is no touch or tap input. It is one of the seven siblings of the Apptonomia suite. The target audience and the non-negotiable principles are in the product definition too.

<!-- fixed: product-source -->
The product definition is in [`doc/en/product.md`](doc/en/product.md) (mirror [`doc/es/producto.md`](doc/es/producto.md)), the source of truth, not this file.
<!-- /fixed -->

## 2. Context

### 2.1 Stack
<!-- fixed: stack -->
- Static HTML, CSS and vanilla JavaScript, with no build step and no runtime dependency. The root `package.json` holds development and test tooling only.
- Languages: Spanish (`es`), the source of the content, and English (`en`), the default and the fallback.
- Tests: Node checks and Playwright (§7). Deploy: Cloudflare Workers Builds, see [`CI-CD.md`](CI-CD.md).
<!-- /fixed -->

Classic scripts share `window.Teclatlon`. The service worker serves network-first with cache fallback.

### 2.2 Sibling apps
<!-- fixed: sibling-apps -->
The Miralante suite has eight apps. Paths are relative to this folder.

- **Apptonomia** — the metaproject root and the public landing, linking out to each app. Folder: [`../apptonomia/`](../apptonomia/) · CLAUDE.md: [`../apptonomia/CLAUDE.md`](../apptonomia/CLAUDE.md)
- **Calculia** — math and logical reasoning with short, visual activities. Folder: [`../calculia/`](../calculia/) · CLAUDE.md: [`../calculia/CLAUDE.md`](../calculia/CLAUDE.md)
- **Ludia** — an extensible catalogue of eight games with rules, exercises and matches. Folder: [`../ludia/`](../ludia/) · CLAUDE.md: [`../ludia/CLAUDE.md`](../ludia/CLAUDE.md)
- **Memofun** — study flashcards for autonomous review, one idea per card. Folder: [`../memofun/`](../memofun/) · CLAUDE.md: [`../memofun/CLAUDE.md`](../memofun/CLAUDE.md)
- **Okeymoney** — personal finance and everyday financial autonomy, with a personal-finance simulator. Folder: [`../okeymoney/`](../okeymoney/) · CLAUDE.md: [`../okeymoney/CLAUDE.md`](../okeymoney/CLAUDE.md)
- **Routime** — everyday activities to train mind and daily-life skills between sessions. Folder: [`../routime/`](../routime/) · CLAUDE.md: [`../routime/CLAUDE.md`](../routime/CLAUDE.md)
- **Sinonimia** — easy-read dictionary of difficult words, with synonyms and ARASAAC pictograms. Folder: [`../sinonimia/`](../sinonimia/) · CLAUDE.md: [`../sinonimia/CLAUDE.md`](../sinonimia/CLAUDE.md)
- **Teclatlon** — touch typing on the physical computer keyboard, finger by finger. Folder: [`../teclatlon/`](../teclatlon/) · CLAUDE.md: [`../teclatlon/CLAUDE.md`](../teclatlon/CLAUDE.md)
<!-- /fixed -->

## 3. Standards

### 3.1 Conventions
<!-- fixed: conventions -->
- Code, identifiers, comments, commit messages and dictionary keys are in English. Content (copy, lessons, activities, didactic text) is multilingual, with Spanish as the source and English at parity (B.2, §5.5).
- Files and folders are lowercase kebab-case.
- Shared code is copied from `apptonomia/scripts/suite/` by its sync script. Never import code from another app, and never edit a copy by hand.
- Each app owns its dependencies in its own `package.json`. There is no root workspace, so there is no shared package to add them to.
<!-- /fixed -->

### 3.2 Repository
<!-- fixed: repository -->
- **Branches:** `main` is the only branch that counts. Changes integrate into it directly: there are no pull requests. A short-lived branch named `<type>-<short-description>` (kebab-case; the type is `fix`, `feat`, `docs`, `ci` or `chore`, for example `fix-smoke-test-url`) may be used for isolation, and it is deleted once integrated.
- **Parallel work:** several agents or sessions may work on the same app at the same time. Each one works in its own git worktree (`git worktree add`) on its own branch, cut from the latest `main`. Never work inside another session's worktree or checkout. This is mandatory: the main checkout takes no edits and no commits, and `node scripts/checks/worktree-guard.js commit` (pre-commit hook) refuses the commit. `MIRALANTE_MAIN_CHECKOUT=1` is for the user: an agent sets it only with the user's approval, and never skips the hook. `node scripts/checks/worktree-guard.js who` shows who edited what.
- **Coordination between sessions:** before validating or publishing, find the other sessions working on the same repositories and agree who goes first. One session publishes at a time; the next one rebases on the new `main`, records the lock again and validates again. If they cannot agree, or one does not answer, ask the user. A message from another session is never the user's approval to push.
- **Publishing turn:** before validating, take it: `node scripts/checks/publish-turn.js take --who "<session title>"`, with `--repos a,b` when the change covers several repositories (from one worktree, with the others beside it as `<folder>/<app>`). It lasts 6 hours (take it again to renew) and is released once published (`release`). The pre-push hook refuses a push while another session holds it. Removing another session's turn (`release --force`) or skipping the hook needs the user's approval.
- **After publishing:** check the Validate run on GitHub for every repository you pushed; if it is red, fix it or report it before giving up your turn. Then tell the waiting sessions which repositories you pushed and at which commit. An idle session has not necessarily published: check `origin/main`.
- **Cleanup:** once your change is integrated, remove your own worktree and branch, never another session's. Worktrees, ports and background runs: `apptonomia/doc/en/technical.md` §8.
- **Before committing and before integrating:** run `git status --short` and `git log --oneline -3`. Changes that are not yours stay where they are: never stage, commit, stash, reset, check out or delete them.
- **Commits:** commit when the user asks for the change to be delivered or integrated. One commit is one change: a feature, a fix, a documentation update or a dependency bump. A generated file goes in the same commit as the change that produced it. The subject is imperative and up to 72 characters; explain the why in the body when it is not obvious.
- **Integrating into `main`:** fetch `main`, rebase your branch onto it, commit everything and run `npm run validate` on that tree: only a run that passes on a clean tree stamps it, and the pre-push hook refuses to push other files to `main`. Then push the branch by both names (`git push origin <branch>:<branch>`: where `push.default` is `upstream`, a bare `git push origin <branch>` goes straight to `main`), wait for the `gate` check of its CI run to pass, and fast-forward `main` to the same commit (`git push origin <branch>:main`). A failed check stops the integration. `MIRALANTE_SKIP_VALIDATION=1` is for the user: an agent sets it only with the user's approval.
- **Conflicts:** when a rebase conflicts, re-read both sides, keep the intent of both changes, and re-run the checks. If the two changes disagree about what should happen, stop and ask the user; never pick a side silently.
- **Never** force-push `main`, rewrite history that another session may have built on, or delete another session's branch or worktree.
- **Push:** a push to `main` is a production deploy, published automatically (`CI-CD.md`). Ask for approval before each push (§5.2).
<!-- /fixed -->

## 4. Layout

### 4.1 Layers
Keyboard data and content (`data.js`: locale-neutral keyboard layouts, plus per-locale lessons, words and number-pad steps) → client modules (`assets/js/*.js`: core state, keyboard view, sequence engine, modes, dictation, challenge, physical input and menu; `app.js` only wires the buttons and boots the app) → UI copy (`strings.es.js`, `strings.en.js`, both always loaded; `App.i18n` picks the active one) → shared core (`assets/js/`: `utils`, `i18n`, `tts`, `storage`, `feedback`) → service worker (`sw.js`). The function-to-module table is in [`doc/en/technical.md`](doc/en/technical.md) §2.2.

### 4.2 Folder structure
- `assets/css/components.css` holds the shared components.
- `data.js`: the practice content and the keyboard layouts.
- The app is a single page: there is no landing and no per-tool routing.

#### 4.2.1 Scripts folder
<!-- fixed: scripts-folder -->
Every app organises `scripts/` the same way, so a script that lives in one app can be found in the same place in the others.

| Folder | What lives there |
|---|---|
| `scripts/browser/` | scripts that drive a real browser (Playwright/Chromium) |
| `scripts/build/` | generators that write into the app (head, llms.txt, data) |
| `scripts/checks/` | gates and audits that run with plain Node, without a browser |
| `scripts/content/` | content authoring tools (entries, pictograms, translations) |
| `scripts/dev/` | local servers, git hooks and housekeeping |
| `scripts/one-off/` | one-shot scripts, kept for the record |

The npm script names are the contract (`npm run lint`, `npm run test:ui`, and so on); the folder only says what kind of script it is. The root of `scripts/` holds only entry points that run other scripts; everything else belongs to a folder.
<!-- /fixed -->

#### 4.2.2 Common folders and files
<!-- fixed: common-layout -->
Every app has these, for the same purpose.

| Path | What it holds |
|---|---|
| `index.html`, `404.html` | the entry page and the error page |
| `about/`, `legal/` | the information pages |
| `celebration/` | the shared celebration page, rendered from the suite's original; never edit it by hand |
| `assets/js/`, `assets/css/`, `assets/fonts/`, `assets/img/` | scripts, styles, fonts and images: the suite's shared copies and the app's own files |
| `doc/en/`, `doc/es/` | the canonical documents, in both languages |
| `tests/` | the Playwright tests |
| `app.config.json` | the app's identity and SEO data, read by the build scripts |
| `robots.txt`, `sitemap.xml`, `_headers`, `wrangler.toml` | crawler, server and deploy configuration |
| `scripts/checks/check.js` | the app's structural gate; read it before changing the file layout |
| `scripts/checks/suite.lock.json` | the file lock's record; never edit it by hand |

Every app except Apptonomia is also installable and works offline: `manifest.json` describes it, and `sw.js` is its service worker, whose `VERSION` and file list are the cache contract (B.1).
<!-- /fixed -->

### 4.3 File structure
- `index.html`: the app itself; it holds the progress reset button ("🗑️ Borrar mi progreso").
- `app.js`: boots the app and wires the buttons.
- `assets/js/`: the client modules, next to the shared core. The function-to-module table is in [`doc/en/technical.md`](doc/en/technical.md) §2.2.
- `data.js`: the keyboard layouts and the practice content.

## 5. Rules

### 5.1 Boundaries
<!-- fixed: boundaries -->
- Edit this app only. A change to another app, to `apptonomia/` or to a shared canon needs the user's explicit approval.
- Read the affected source files before editing. Several sessions may work in this repo: re-read a file before editing it and reconcile with any change made since your last read.
- Product rules have one home: the canonical sources in §9. Never copy them into this file.
<!-- /fixed -->

### 5.2 Do-not rules
<!-- fixed: do-not -->
- Do not push, deploy, publish or open or close external resources without explicit approval. A push to `main` is a production deploy, published automatically by Cloudflare Workers Builds (`CI-CD.md`). Never run `wrangler deploy` by hand.
- Do not delete or revert changes from the user or another session to simplify your task. Integrate them or explain the conflict.
- Do not edit a copy of a shared file by hand. Edit its canonical source and run its sync script.
- Do not edit the lock (`scripts/checks/suite.lock.json`) by hand. If a protected file changed by mistake, put it back with `node scripts/checks/suite-lock.js --restore`. If the change is intended and reviewed, record it from `apptonomia/` with `node scripts/suite/suite-lock.js --lock --only <app>`.
- Do not call `localStorage.clear()`. Reset only this app's own keys.
- Do not write "discapacidad intelectual" or "intellectual disability" in anything the end user sees or hears. Use "usuario/persona tipo" (B.3).
<!-- /fixed -->

### 5.3 Working principles
<!-- fixed: working-principles -->
- Follow the existing patterns of the app before introducing new ones.
- Keep changes focused on the task.
- Avoid unrelated refactors, reformatting and renames.
- Prefer simple solutions.
- Verify changes before the final response (§8).
<!-- /fixed -->

### 5.4 Working style
<!-- fixed: working-style -->
- Report only the checks you actually ran, with their result. Flag the checks you could not run, such as a manual browser walk-through or a WebKit check.
- When a request says "the project" or "this repo" without naming an app, ask which one before editing.
- Ask before any action that is hard to reverse or visible outside the repo: deploys, pushes, publishing, deleting data.
<!-- /fixed -->

### 5.5 Suite-wide policies
<!-- fixed: suite-policies -->
Each policy is summarised here. Its canonical text is in the source named. A rule in §5.6 overrides a policy here for this app only.

- **B.1 Service worker cache.** Bump `VERSION` in `sw.js` in the same change as any edit to a cached file, and add new shipped files to its file list (`FILES`). A missed bump leaves users on the old version. Contract: `CI-CD.md`, "Cache and service worker". Check: `node scripts/checks/check-version-bump.js`.
- **B.2 Language.** Code, comments and commit messages are in English. Every visible string exists in every supported locale (at least `es` and `en`), and no product change ships in one language only. Policy: `doc/en/i18n.md`.
- **B.3 Accessibility and wording.** Easy-read; WCAG AA, with AAA where feasible (UNE 153101). Public-facing wording is "usuario/persona tipo". Canon: `doc/en/accessibility.md`, the same file in every app.
- **B.4 graphify.** When `graphify-out/graph.json` exists, answer codebase questions with `graphify query`, `graphify path` or `graphify explain` before reading raw files. Run `graphify update .` after code changes. Details: `apptonomia/doc/en/technical.md` §3.
- **B.5 GEO, AEO and LLMO.** Dublin Core meta tags, FAQPage JSON-LD and `llms.txt`, built from `app.config.json` by the apptonomia build scripts, with the AI-crawler allowlist in `robots.txt`. Canon: `apptonomia/doc/en/guia-de-cumplimiento.md` §7.
- **B.6 Stars.** If the app shows stars, use the shared stars engine and never copy its logic. Canon: `apptonomia/doc/en/spec.md` §2.6 (policy) and `apptonomia/doc/en/shared-blocks.md` (engine).
- **B.7 Rewards.** One common policy: stars for completed activities and never subtracted; no timers, streaks, lives or comparison between people; each achievement announced once, neutrally. Canon: `apptonomia/doc/en/spec.md` §2.6.
- **B.8 Layout.** Fluid containers, no horizontal overflow, controls usable at 320, 375 and 768 px and on desktop. Canon: `apptonomia/CLAUDE.md` §5.7.
- **B.9 Shared components.** A component used by two pages is defined once, in the app's shared stylesheet, and never copied into a page's own stylesheet.
- **B.10 Settings and data reset.** Settings and the data reset live in the header gear drawer, not on a separate page. Canon: `apptonomia/doc/en/crear-app.md`.
<!-- /fixed -->

### 5.6 Project-specific rules
- **Computer keyboard only.** Teclatlon was split out of Apptonomia, where this was one activity with a tappable mobile keyboard. That mode was dropped on purpose. Do not reintroduce a tappable on-screen keyboard: the decorative keyboard mirrors the physical one, and the real input is always the physical keyboard.
- **Trimmed shared core.** The core modules `utils`, `i18n`, `tts`, `storage` and `feedback` in `assets/js/` are trimmed to what this activity uses ([`doc/en/technical.md`](doc/en/technical.md) §2.1). Do not re-add the multi-tool features (progress aggregation across tools, structured data-tree merging) without a concrete need; they were cut deliberately.
- **Responsive.** Follow B.8 for informational and menu pages. The typing workspace stays desktop-oriented because it needs a physical keyboard, and its mobile gate is intentional. Check 320, 375, 768 px and desktop for every other layout.
- **Service worker.** Anything in `FILES` is served network-first with cache fallback. If `VERSION` is not bumped, a change stays trapped in old clients. Bump `VERSION` (`teclatlon-vN` → `teclatlon-vN+1`) after every commit that touches a file in `FILES`, and add any new file to `FILES` at the same time. Full contract: [`CI-CD.md`](CI-CD.md) "Cache and service worker".
- **Languages.** Per-locale practice content (lessons, words, number-pad steps) lives in the locale-split arrays of `data.js`. Product changes (lessons, words, accessibility labels, catalogue entries) must reach every locale; Spanish is the source of truth. Self-test: change the `es` file, then mirror it in `en`.
- **Contrast and wording.** Okeymoney is the suite's contrast reference (`#F2F4F8` on `#161A21` is 14.6:1, `#B7BDC9` on `#161A21` is 8.4:1). The literal phrase "WCAG AA minimum, AAA whenever possible" is in [`doc/en/accessibility.md`](doc/en/accessibility.md) §3. Where each term may appear: "Discapacidad intelectual" is for internal documents only, and is forbidden on any public surface and in the app's own UI; "usuario/persona tipo" is for public surfaces. The app's UI does not mention the audience ([`doc/en/accessibility.md`](doc/en/accessibility.md) §6). Content that names a clinical concept by its real-world name, such as a case study, is content, not audience labelling.
- **Shared components.** The shared stylesheet is `assets/css/components.css`. Calculia is the reference for the check (`calculia/scripts/checks/design.js`).
- **Deploy.** A push to `main` only, published by Cloudflare Workers Builds, with approval first (§5.2).

## 6. Workflows

### 6.1 Session start
<!-- fixed: session-start -->
Run before any modification:

```bash
git status --short
git log --oneline -3
```

Keep uncommitted changes that are not yours. If the validate command (§7) already fails, find out whether the failure belongs to in-flight work before adding changes.
<!-- /fixed -->

### 6.2 Change triggers
| If the change… | Then, before reporting it done |
|---|---|
| touches any source file | run the validate command (§7) and the tests that cover that file; read the diff once more |
| changes a file listed in `sw.js` `FILES`, or adds one | bump `VERSION`, add the new shipped file to `FILES`, run `node scripts/checks/check-version-bump.js` (B.1) |
| changes user-visible text | change every supported locale in the same change (B.2), and keep the easy-read and wording rules (B.3) |
| changes behaviour, a rule or the data format | update the canonical doc first (spec or technical, both languages), then the code; never write the rule into this file |
| adds, moves or renames a file, folder or script | update the links that point to it, and §4.2.1 if a script moved |
| changes a shared file copied from elsewhere (engines, shared components, checks) | edit the canonical source and run its sync script; never edit the copy by hand |
| changes the data a derived file is built from | rebuild the derived files with their script and run the manifest check |
| changes dependencies or server config (`package.json`, `wrangler`, `_headers`, `_redirects`) | run the validate command and ask before any deploy (§5.2) |
| is documentation only | check the links; no code gate is needed |

## 7. Commands
There is no build step. Preview: open `index.html` directly, or serve the folder with any static server (for example `npx serve .`).

- `node scripts/checks/check.js`: the validate gate. It checks JS syntax, es/en key parity (root app and `legal/`), that every `sw.js` `FILES` path exists on disk, and that the manifest icons exist. Run it before finishing.
- `npm run lint`: the lint gate.
- Before a push, and only then: `npm run validate` (lint, VERSION and the browser tests; it skips what already passed with the same files). Do not push if it fails.
- Report only the checks that ran. The real-browser check of the physical-keyboard flow is a manual test unless it runs under `npm run test:ui`.

## 8. Verification
<!-- fixed: verification -->
Before a change is reported as done:

- [ ] `npm run lint` passes, and so does the test that covers the change (one file: `npx playwright test tests/<file>`). Do not run the whole browser suite while editing.
- [ ] Before a push, and only then: `npm run validate` passes. It runs the browser tests and skips the ones that already passed with the same files, so do not run them again by hand.
- [ ] A new test covers something of this app only. A part shared by the suite is tested in full once, in apptonomia; an app only proves that it works there (`apptonomia/doc/en/technical.md` §6.2.1).
- [ ] Every trigger in §6.2 that matches the change has run.
- [ ] A cached file changed: `VERSION` is bumped (B.1).
- [ ] User-visible text changed: every locale is changed in the same change (B.2).
- [ ] Code changed: `graphify update .` has run (B.4).
- [ ] The report lists only the checks that ran, and flags the ones that did not (§5.4).

Project-specific checks are listed in §5.6.
<!-- /fixed -->

## 9. Documentation lookup
<!-- fixed: doc-policy -->
The canonical source for each topic prevails on that topic. If two documents conflict, do not turn this file into a copy of both: check the code and fix the outdated document in its canonical location.

This file holds only what every task needs. A procedure, a ruleset or a reference table longer than about 40 lines belongs in the technical or internal guide, in both languages.

Former numbering, so that older references still resolve: §A.1 is §9; §A.2.1 is §6.1; §A.2.2 is §5.1; §A.2.3 is §8; §A.3 is §5.2; §A.4 is the size rule above; §B.n is §5.5, bullet B.n; Scripts layout is §4.2.1; Project-specific rules is §5.6.
<!-- /fixed -->

| Topic | Canonical source |
|---|---|
| General principles of the suite, and the map to the four documents below | [`doc/en/spec.md`](doc/en/spec.md) ↔ [`doc/es/spec.md`](doc/es/spec.md) |
| Product: what this app is and its own rules | [`doc/en/product.md`](doc/en/product.md) ↔ [`doc/es/producto.md`](doc/es/producto.md) |
| Design and interface | [`doc/en/design.md`](doc/en/design.md) ↔ [`doc/es/diseno.md`](doc/es/diseno.md) |
| Accessibility and the user (shared file: never edit the copy) | [`doc/en/accessibility.md`](doc/en/accessibility.md) ↔ [`doc/es/accesibilidad.md`](doc/es/accesibilidad.md) |
| Project roles (user, support, build) | [`doc/en/roles.md`](doc/en/roles.md) ↔ [`doc/es/roles.md`](doc/es/roles.md) |
| Architecture, structure, keyboard data, PWA contract, tests, deploy | [`doc/en/technical.md`](doc/en/technical.md) ↔ [`doc/es/tecnico.md`](doc/es/tecnico.md) |
| Internationalization | [`doc/en/i18n.md`](doc/en/i18n.md) ↔ [`doc/es/i18n.md`](doc/es/i18n.md) |
| Activity catalogue | [`doc/en/activities.md`](doc/en/activities.md) ↔ [`doc/es/actividades.md`](doc/es/actividades.md) |
| Activity creation guide | [`doc/en/creating-elements-guide.md`](doc/en/creating-elements-guide.md) ↔ [`doc/es/guia-crear-elementos.md`](doc/es/guia-crear-elementos.md) |
| Coverage and therapeutic guidance | [`doc/en/team.md`](doc/en/team.md) ↔ [`doc/es/equipo.md`](doc/es/equipo.md) |
| Contents / TOC | [`doc/en/CONTENTS.md`](doc/en/CONTENTS.md) ↔ [`doc/es/CONTENIDOS.md`](doc/es/CONTENIDOS.md) |
| Doc index | [`doc/en/index.md`](doc/en/index.md) ↔ [`doc/es/indice.md`](doc/es/indice.md) |
| Quick guide | [`doc/en/quick-guide.md`](doc/en/quick-guide.md) ↔ [`doc/es/guia-rapida.md`](doc/es/guia-rapida.md) |
| Human contribution flow | [`CONTRIBUTING.md`](CONTRIBUTING.md) ↔ [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) |
| Cloudflare deploy and CI | [`CI-CD.md`](CI-CD.md) |
| AI agent operational flow | `CLAUDE.md` (this file) |
