# CLAUDE.md — AI agent workflow

## File index
This file has the same structure in every app of the suite. Sections marked
*fixed* keep their title, number and order, so an agent finds the same rule in
the same place everywhere. Only the product slots (About this project, the A.1 source table, What this is, Commands and Architecture) and the last section, **Project-specific rules**, hold this app's own content. Every other section has the same text in every app of the suite.

| Order | Section | Kind |
|---|---|---|
| 1 | CI/CD and browser tests | fixed |
| 2 | About this project | product slot: identity in one sentence, pointers to SPEC and technical |
| 3 | Other projects in the Apptonomia suite | fixed |
| 4 | Responsive design contract | fixed |
| 5 | Shared components: one definition (suite-wide) | fixed |
| 6 | Block A — Workflow: A.1 canonical sources, Scripts layout (suite-wide), A.2 mandatory workflow, A.3 external operations, A.4 out of scope, A.5 after every change; the A.1 table is a product slot | fixed |
| 7 | Block B — Suite-wide policies: B.1 to B.7 | fixed; the app adds only its own rules |
| 8 | Project-specific rules | app only, always last |

This file is the operational handbook for AI agents working in this
repository. It is intentionally short and stable; anything that grows
beyond a short rule belongs in the canonical sources listed in §A.1.

The document is split in two blocks:

- **Block A — Workflow** (§A.1 … §A.5): rules that govern *how* an
  agent edits this repo (canonical sources, mandatory workflow,
  external/destructive operations, scope of the file, triggers after every change).
- **Block B — Suite-wide policies** (§B.1 … §B.7): inherited rules
  from the Miralante metaproject that also apply here (service worker
  cache, language policy, accessibility pointer to `spec.md`,
  graphify, GEO/AEO/LLMO).

If two sections disagree, the more specific one wins: per-project
rules in Block A override the suite-wide rules in Block B for the
project at hand, and a rule about a specific topic wins over a
general one on the same block.

## CI/CD and browser tests
Use this repository's configured test commands. See the
[project CI/CD guide](CI-CD.md)
for the full test matrix, release steps, and Cloudflare deployment process.

## About this project
Teclatlon is a **free static web app that teaches touch-typing on the physical computer keyboard**, finger-by-finger, in a fixed lesson order, with a words game, a number-pad game, an "all keys" challenge and a free-writing mode that reads back what was typed. Computer-only — there is no touch or tap input. It is one of the seven siblings of the Apptonomia suite.

## Other projects in the Apptonomia suite

This project is one of seven siblings. The rest of the suite (paths relative to this folder, all under `Miralante/`):

- **Apptonomia** — the metaproject root and the public landing at https://apptonomia.uk/, linking out to each sibling app. Folder: [`../apptonomia/`](../apptonomia/) · CLAUDE.md: [`../apptonomia/CLAUDE.md`](../apptonomia/CLAUDE.md)
- **Calculia** — math and logical reasoning with short, visual activities. Folder: [`../calculia/`](../calculia/) · CLAUDE.md: [`../calculia/CLAUDE.md`](../calculia/CLAUDE.md)
- **Ludia** — an extensible catalogue of eight games with rules, exercises and matches. Folder: [`../ludia/`](../ludia/) · CLAUDE.md: [`../ludia/CLAUDE.md`](../ludia/CLAUDE.md)
- **Memofun** — study flashcards for autonomous review, one idea per card. Folder: [`../memofun/`](../memofun/) · CLAUDE.md: [`../memofun/CLAUDE.md`](../memofun/CLAUDE.md)
- **Okeymoney** — personal finance and everyday financial autonomy, with a personal-finance simulator. Folder: [`../okeymoney/`](../okeymoney/) · CLAUDE.md: [`../okeymoney/CLAUDE.md`](../okeymoney/CLAUDE.md)
- **Routime** — everyday activities to train mind and daily-life skills between sessions. Folder: [`../routime/`](../routime/) · CLAUDE.md: [`../routime/CLAUDE.md`](../routime/CLAUDE.md)
- **Sinonimia** — easy-read dictionary of difficult words, with synonyms and ARASAAC pictograms. Folder: [`../sinonimia/`](../sinonimia/) · CLAUDE.md: [`../sinonimia/CLAUDE.md`](../sinonimia/CLAUDE.md)
- **Teclatlon** *(this project)* — touch typing on the physical computer keyboard, finger by finger. Folder: [`../teclatlon/`](../teclatlon/) · CLAUDE.md: [`../teclatlon/CLAUDE.md`](../teclatlon/CLAUDE.md)

## Responsive design contract
Follow the Apptonomia suite standard: real mobile viewport, fluid container
padding, no horizontal overflow, and flexible grids that collapse to one
column when cards no longer have comfortable reading width. Controls must
fit the viewport, preserve usable touch targets, and avoid fixed heights or
large empty vertical zones. Check 320px, 375px, 768px and desktop before
shipping a layout change.

## Shared components: one definition (suite-wide)
The rule is defined once in [the Shared components section of the Apptonomia CLAUDE.md](../apptonomia/CLAUDE.md#shared-components-one-definition-suite-wide):
a component used by two pages is defined once, in the app's shared stylesheet, and never copied into a page's own stylesheet.
Each app names its own shared stylesheet, if it has one, in its Project-specific rules.

## Block A — Workflow

### A.1 Canonical sources

The canonical source for each topic prevails on that topic. If two
documents conflict, do not turn `CLAUDE.md` into a copy of both:
cross-check the code and fix the outdated doc in its canonical
location.

| Topic | Canonical source |
|---|---|
| Product, audience, accessibility rules, non-negotiable principles | [`doc/en/SPEC.md`](doc/en/SPEC.md) ↔ [`doc/es/SPEC.md`](doc/es/SPEC.md) |
| Project roles (user, support, build) and who reads what first | *((user, support, build) and who reads what first)* [`doc/en/roles.md`](doc/en/roles.md) ↔ [`doc/es/roles.md`](doc/es/roles.md) |
| Architecture, structure, APIs, tests, deploy | *(structure, activity anatomy, APIs, contracts, tests, deploy (Teclatlon: keyboard layout, PWA contract, shared-core trim list))* [`doc/en/technical.md`](doc/en/technical.md) ↔ [`doc/es/tecnico.md`](doc/es/tecnico.md) |
| Internationalization | *(App.i18n core, formatting, recipe to add a third language)* [`doc/en/I18N.md`](doc/en/I18N.md) ↔ [`doc/es/I18N.md`](doc/es/I18N.md) |
| Human contribution flow | [`CONTRIBUTING.md`](CONTRIBUTING.md) ↔ [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) |
| Cloudflare deploy and CI | *(service worker cache contract (network-first with cache fallback))* [`CI-CD.md`](CI-CD.md) |
| AI agent operational flow | `CLAUDE.md` (this file) |

#### What this is

Teclatlon is a static, dependency-free touch-typing trainer for the
physical computer keyboard. It teaches finger placement,
letter-by-letter lessons, a words game, a number-pad game, an "all
keys" challenge and a free-writing mode, with a decorative on-screen
keyboard that mirrors the physical one (never tappable — the real
input is always the physical keyboard). See
[`doc/en/SPEC.md`](doc/en/SPEC.md) (or [`doc/es/SPEC.md`](doc/es/SPEC.md))
for the full product definition — target audience, accessibility
rules and non-negotiable product principles.

Teclatlon was split out of a sibling project, Apptonomia (a broader
occupational-therapy activity suite), where this used to be one
activity among many (including a tappable mobile-keyboard mode). That
mobile mode was deliberately dropped here: **Teclatlon targets the
computer keyboard only.** Do not reintroduce a tappable on-screen
keyboard.

## Scripts layout (suite-wide)

The layout of `scripts/` is defined once, in the [Scripts layout section of the Apptonomia CLAUDE.md](../apptonomia/CLAUDE.md#scripts-layout-suite-wide):
the standard folders, the npm script names, what may stay at the root of `scripts/`, and how the canonical kit is synced.
Change that section, not a copy here.

#### Commands

There is no app build step or runtime dependency. The root `package.json`
contains only development test scripts and Playwright; the app remains
plain HTML/CSS/JS served as static files.

- **Preview**: open `index.html` directly in a browser, or serve the
  folder with any static server (e.g. `npx serve .`). Everything runs
  client-side.
- **Validate everything** (this repo's only "test" step, and what CI
  runs on every PR via `.github/workflows/validate.yml`):
  ```
  node scripts/checks/check.js
  ```
  It checks JS syntax, es/en key parity between `strings.es.js` and
  `strings.en.js` (root app and `legal/`), that every `sw.js` `FILES`
  path exists on disk, and that `manifest.json` icons exist. Read the
  script before changing the file layout — it encodes the invariants
  that layout relies on.

#### Architecture

**See [`doc/en/technical.md`](doc/en/technical.md) for the full
technical reference** — file-by-file breakdown, the keyboard-layout
data shape, the finger/hand color system, and the PWA/service-worker
contract. It also documents the project's language policy (English
for code/comments, Spanish/English for product content, `es` default
and source of truth).

Quick orientation: this is a single-activity app, not a multi-tool
suite like Apptonomia — there is no landing page, no per-tool
routing, and no `/settings/` hidden route (progress reset lives
inline in `index.html`, the "🗑️ Borrar mi progreso" button).
`index.html` is the app itself. The client logic lives in `js/*.js`
(classic scripts sharing `window.Teclatlon`: core state, keyboard view,
sequence engine, modes, dictation, challenge, physical input, menu),
and `app.js` only wires the loose buttons and boots the app; the
function-to-module table is in `technical.md` §2.2. `data.js` holds
locale-neutral keyboard layouts and per-locale practice content
(lessons, words, number-pad steps). `strings.es.js` / `strings.en.js`
are UI copy only, loaded unconditionally (both files always load;
`App.i18n` decides which is active). `assets/js/` is the shared core
(`utils`, `i18n`, `tts`, `storage`, `feedback`), trimmed down from
Apptonomia's version to only what this single activity actually uses
— don't re-add the multi-tool features (progress aggregation across
tools, font-size preference, structured data-tree merging) without a
concrete need; they were cut deliberately, not by oversight.

### A.2 Mandatory workflow
This repo may receive changes from the user and from several parallel
sessions. Read the affected source files before editing; never
overwrite in-flight work — re-read the file and reconcile if it
changed since your last read. Update the canonical source for the
topic, not a copy in `CLAUDE.md`. Keep `i18n` parity per the I18N
docs.

#### A.2.1 Session start

Run before any modification:

```bash
git status --short
git log --oneline -3
npm run lint
```

Keep uncommitted changes that are not yours (A.3 covers destructive
ops). If `npm run lint` already fails, find out whether the failure
belongs to the in-flight work before adding new changes.

#### A.2.2 Before editing

1. Classify the task with the canonical-sources table in §A.1.
2. Read the relevant sections and the affected code files.
3. For UI, content, or activities, always check `SPEC.md` §3–§4 and
   `technical.md` §5.
4. Closed project plan lives in `git log`. The canonical doc to use
   depends on the topic, not on an external roadmap.

#### A.2.3 Before finishing

1. Always run `npm run lint` (and `npm run lint:markup`). The full list of triggers is in §A.5.1.
2. If this project ships a service worker (see §B.1): bump `VERSION`
   in `sw.js` whenever a cached file changes, and add any new file to
   `FILES`. Run `node scripts/checks/check-version-bump.js` to verify the
   bump is consistent.
3. **The CI gate `cache-bump` in `.github/workflows/validate.yml` will
   fail the PR if step 2 is missed** — so step 2 is enforced
   automatically on every push. Do not treat the local
   `node scripts/checks/check-version-bump.js` run as optional: it is the
   only check that runs *before* push and the only one that prints
   the file list you'd be forgetting to bump.
4. Report only verifications you actually ran; flag remaining manual
   tests (e.g. a real browser walk through a wizard, or a WebKit
   check).

### A.3 External and destructive operations
- A deploy (even to a temporary Cloudflare Pages preview) is a
  network operation: request explicit approval before running it.
  Deploy commands are in the project's technical guide.
- Never publish, push, or open/close external resources without an
  explicit request or authorization.
- Never delete or revert changes from the user or another session to
  simplify your task; integrate them or explain the conflict.

### A.4 Out of scope for this file
Do not add here: product principles, accessibility rules, project
structure, activity anatomy, APIs/recipes, taxonomy, roadmap or
changelogs. Those belong to the §A.1 sources. Detailed change
history lives in Git; `CLAUDE.md` must stay brief, operational,
and stable.

---
**Size and placement.** This file holds what an agent must know on every task: the project's identity, its commands, its non-negotiable rules and pointers to the canonical sources. A procedure, a content ruleset or a reference table longer than about 40 lines does not belong here. It moves to the project's technical or internal guide, in both languages, and this file keeps a pointer plus only the rules that must be seen before every action (for example a hard prohibition). Review the file when a section grows past that size.

### A.5 After every change: triggers and development practices
Every change, however small, runs the triggers that match it before it is
reported as done. Report only the checks you actually ran (§A.2.3).

#### A.5.1 Triggers

| If the change… | Then, before reporting it done |
|---|---|
| touches any source file | run `npm run lint` and the tests that cover that file; read the diff once more |
| changes a file listed in `sw.js` `FILES`, or adds one | bump `VERSION`, add the new shipped file to `FILES`, run `node scripts/checks/check-version-bump.js` (§B.1) |
| changes user-visible text | change every supported locale in the same change and run the i18n check (§B.2); keep the easy-read and public-wording rules (§B.3) |
| changes behaviour, a rule or the data format | update the canonical doc first (SPEC or technical, both languages), then the code; never write the rule into this file |
| adds, moves or renames a file, folder or script | update the links that point to it and the Scripts layout if a script moved |
| changes a shared file copied from elsewhere (engines, shared components, checks) | edit the canonical source and run its sync script; never edit the copy by hand |
| changes the data a derived file is built from | rebuild the derived files with their script and run the manifest check |
| changes dependencies or server config (`package.json`, `wrangler`, `_headers`, `_redirects`) | run the lint and ask before any deploy (§A.3) |
| is documentation only | check the links; no code gate is needed |

#### A.5.2 Development practices

- **Naming.** Identifiers, comments and commit messages are in English
  (§B.2). Files and folders are lowercase kebab-case. A translated mirror keeps
  the stem of its canonical file (the pairs are listed in §A.1). Name things for
  what they are, not for the task that created them.
- **Commits.** Commit only when the user asks. Group the changes into coherent
  commits: one feature, one fix, one documentation update or one dependency
  bump each. Do not mix unrelated changes. A generated file goes in the same
  commit as the source change that produced it. Write the subject in the
  imperative, up to 72 characters, and explain the why in the body when it is
  not obvious.
- **Scope.** Keep each change minimal and on target. No refactors or
  reformatting in code the task does not touch.
- **Gates.** Never skip a hook or a gate (`--no-verify`, a disabled check). If a
  gate fails, fix the cause or report it; do not work around it.
- **Parallel work.** Read a file again before editing it, reconcile with any
  change made since you read it, and never overwrite work that is not yours (§A.2).
- **Secrets.** Never commit credentials, tokens or keys. Use environment
  variables and check `.gitignore` before adding a file.
- **Push and deploy.** Push and deploy only with explicit approval (§A.3).

## Block B — Suite-wide policies
> These rules apply to every app of the Miralante suite. The full
> canonical version lives in the metaproject's
> [`apptonomia/CLAUDE.md`](../apptonomia/CLAUDE.md) and
> [`apptonomia/doc/en/guia-de-cumplimiento.md`](../apptonomia/doc/en/guia-de-cumplimiento.md).
> Mirror only the bullets that are non-obvious or that a new
> contributor would otherwise miss.

### B.1 Service worker cache
This project ships a service worker. **Behavior**: `sw.js` is **network-first for every file in `FILES`** (a deploy reaches readers on their next visit). The cache answers only when the network is unreachable, so the app still works offline.

**The cache is silent and persistent**. The developer sees a
change on a hard refresh, but users with the PWA installed keep
seeing the old version until either the SW itself is refreshed or
the cache is purged. The only reliable way to refresh the
deployed app after a new deploy is to bump `VERSION` in `sw.js`:
the browser installs a new worker only when `sw.js` changes, the
new `VERSION` is a new cache filled from the network
(`cache: 'reload'`), and `activate` deletes the old caches.

**Rule — bump `VERSION` on every commit that touches any cached
file** (i.e. anything in `FILES` / `ARCHIVOS`, or a new file that
should be cached):

- Edit `sw.js` and increment the `VERSION` literal (for example `app-v3` → `app-v4`).
- Add any new file to `FILES` / `ARCHIVOS` at the same time.
- Run `node scripts/checks/check-version-bump.js` to verify the bump is
  consistent with the changes.

Bump liberally rather than conservatively. The cost of bumping is
one integer; the cost of not bumping is "the deployed app keeps
serving the old version after a deploy". Full contract:
[`CI-CD.md`](CI-CD.md) § "Cache contract".

### B.2 Language policy

- **Project language: English (`en`).** Code, identifiers, comments, commit messages and dictionary keys are in English. `en` is also the default UI language and the fallback when a key is missing or the detected locale is unsupported.
- **Content language: Spanish (`es`).** Spanish is the source of truth for the content (copy, lessons, activities, didactic text). The English version exists because the project is multilingual, and it must keep parity with Spanish.
- **UI**: multilingual. Every visible string must exist in both `es` and `en`; UI text lives in `strings.<locale>.js` (or the equivalent locale files) and is never hardcoded in `app.js` or `index.html`.
- **Product changes apply to all locales by default**: any change to product content must be applied to every supported locale, at minimum `es` and `en`. Never ship a product change that exists only in one language.
- Full policy (App.i18n core, number/time formatting, recipe to add a locale): [`doc/en/I18N.md`](doc/en/I18N.md) ↔ [`doc/es/I18N.md`](doc/es/I18N.md) and [`doc/en/technical.md`](doc/en/technical.md) §6.

### B.3 Accessibility and public-facing wording
**Interface rule (agents):** never write "discapacidad intelectual" or "intellectual disability" in anything the end user sees or hears: UI, strings, about and legal pages, voice, alt text, activity content. Use only the euphemism "usuario/persona tipo" there. The full term may appear in internal documents.

The canonical source for UNE 153101 / easy-read, WCAG AA + AAA
baseline, and the public-facing "usuario/persona tipo" euphemism is
[`doc/en/spec.md`](doc/en/spec.md) §3.3 / §3.4 / §3.6 / §5 (mirror
[`doc/es/spec.md`](doc/es/spec.md)). Per `§A.1`, those are the
authoritative documents for product, audience and accessibility
rules — `CLAUDE.md` does not duplicate them here. The cross-project
compliance checklist lives in
[`../apptonomia/doc/en/guia-de-cumplimiento.md`](../apptonomia/doc/en/guia-de-cumplimiento.md) ↔
[`../apptonomia/doc/es/guia-de-cumplimiento.md`](../apptonomia/doc/es/guia-de-cumplimiento.md).

### B.4 graphify
This project has a knowledge graph at `graphify-out/` with god nodes,
community structure, and cross-file relationships.

- For codebase questions, first run `graphify query "<question>"`
  when `graphify-out/graph.json` exists. Use `graphify path "<A>"
  "<B>"` for relationships and `graphify explain "<concept>"` for
  focused concepts. These return a scoped subgraph, usually much
  smaller than `GRAPH_REPORT.md` or raw grep output.
- If `graphify-out/wiki/index.md` exists, use it for broad
  navigation instead of raw source browsing.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture
  review or when `query`/`path`/`explain` do not surface enough
  context.
- After modifying code, run `graphify update .` to keep the graph
  current (AST-only, no API cost).

### B.5 GEO, AEO and LLMO (suite-wide reference)
This project follows the suite-wide GEO/AEO/LLMO layers defined in
[`../apptonomia/doc/en/guia-de-cumplimiento.md` §7](../apptonomia/doc/en/guia-de-cumplimiento.md#7-geo-aeo-and-llmo-search--answer-engine--and-llm-visibility)
↔ [`../apptonomia/doc/es/guia-de-cumplimiento.md` §7](../apptonomia/doc/es/guia-de-cumplimiento.md#7-geo-aeo-y-llmo-presencia-en-buscadores-answer-engines-y-llms)
and summarised in [`../apptonomia/CLAUDE.md` §B.5](../apptonomia/CLAUDE.md#b5-geo-aeo-and-llmo-search--answer-engine--and-llm-visibility):

- **GEO** — six `<meta name="DC.*">` rendered by `apptonomia/scripts/build/build-head.js`
  from `app.config.json > dc*` (geography-agnostic, Dublin Core).
- **AEO** — `FAQPage` JSON-LD injected into the existing `@graph` by
  `apptonomia/scripts/build/build-head.js`, with 3–5 `{question, answer}` pairs sourced
  from `app.config.json > faq[]`. No visible FAQ block on the landing.
- **LLMO** — `/llms.txt` at the project root, linked from `<head>`
  via `<link rel="alternate" type="text/markdown">`, generated by
  `apptonomia/scripts/build/build-llms-txt.js` from `app.config.json > llms*`. Plus a
  known-AI-crawler allowlist (GPTBot, ClaudeBot, CCBot, Google-Extended,
  Applebot-Extended, PerplexityBot, anthropic-ai, cohere-ai, Claude-Web)
  in `robots.txt`.

When the app adopts `app.config.json` + `apptonomia/scripts/build/build-head.js`, add
the four gates (Dublin Core count, `FAQPage` node, `llms.txt`
existence, AI-crawler UA list) to `scripts/checks/check.js`: the scaffold's
check.js does not carry them yet, because a new app has no SEO head. The
canonical source for the policy is the metaproject's guide §7.

### B.6 Stars (shared engine)
If the app shows stars, use the shared engine `assets/js/stars-engine.js` (`window.ApptonomiaStars`). Its rules are the same in every app: an achievement at every multiple of 10, and the next goal is the nearest multiple of 5 above the total. Do not copy the logic. The file is identical in every app and the metaproject maintains it: `node apptonomia/scripts/suite/sync-stars-engine.js --apply`.

Keep the phrases in the app's locale strings and render the goal line with `ApptonomiaStars.goal(el, total, strings)`. Where the app keeps its last celebrated total, pass that storage key to `ApptonomiaStars.useStorageKey(key)` so the ⚙️ drawer's reset clears it too. Add a `.stars-goal` class (display block, slightly smaller) to the app's shared stylesheet.

The achievement screen uses the phrase `core.starEarned` ("You earned a star!") as its congratulation. Define it in the locale strings.

### B.7 Rewards (common policy)
If the app gives rewards, it follows this policy. An app without rewards says so in its Project-specific rules.

Every app follows the same general rewards policy; only what is rewarded and the milestones differ. The full policy is in [`apptonomia/doc/en/spec.md` §2.6](../apptonomia/doc/en/spec.md#26-rewards-one-common-policy-per-app-particularities). In short:

- Stars for completed activities. Stars are never subtracted (engine, B.6).
- Achievements are milestones calculated from saved progress, from the app's own catalogue passed to `ApptonomiaAchievements.create`.
- No pressure: no timers, day streaks, deadlines, lives or losses.
- No comparison between people.
- A new achievement is announced once, when the activity ends, with a neutral notice. There is no page to chase them.
- Saved only on the device, with the date of the first time.
- Shared engine: `assets/js/achievements-engine.js` (`window.ApptonomiaAchievements`), a byte-identical copy of `apptonomia/scripts/suite/achievements-engine.js`. Keep the copies in sync with `node apptonomia/scripts/suite/sync-achievements-engine.js --apply`.

## Project-specific rules

### Other canonical sources (this app)

| Topic | Canonical source |
|---|---|
| Activity catalog | [`doc/en/activities.md`](doc/en/activities.md) ↔ [`doc/es/actividades.md`](doc/es/actividades.md) |
| Activity creation guide | [`doc/en/creating-elements-guide.md`](doc/en/creating-elements-guide.md) ↔ [`doc/es/guia-crear-elementos.md`](doc/es/guia-crear-elementos.md) |
| Coverage and therapeutic guidance | [`doc/en/team.md`](doc/en/team.md) ↔ [`doc/es/equipo.md`](doc/es/equipo.md) |
| Roadmap and closed product decisions | Git only: every PR leaves a message; reconstruct with `git log`. |
| Contents / TOC | [`doc/en/CONTENTS.md`](doc/en/CONTENTS.md) ↔ [`doc/es/CONTENIDOS.md`](doc/es/CONTENIDOS.md) |
| Doc index | [`doc/en/index.md`](doc/en/index.md) ↔ [`doc/es/indice.md`](doc/es/indice.md) |
| Quick guide | [`doc/en/quick-guide.md`](doc/en/quick-guide.md) ↔ [`doc/es/guia-rapida.md`](doc/es/guia-rapida.md) |

Rules that only this app has. Keep them short: a long procedure or ruleset moves to the technical or internal guide, in both languages (§A.4).

### Responsive layout (this app)

Follow the Apptonomia suite standard for all informational and menu pages. The typing workspace may remain desktop-oriented because Teclatlon requires a physical keyboard; its mobile gate is intentional. Check 320px, 375px, 768px and desktop for every other layout.

### Shared components (this app)

This app keeps its shared stylesheet in `assets/css/components.css`. Calculia is the reference for the check that guards the shared-components rule (`calculia/scripts/checks/design.js`).

### Scripts layout notes

This app has no folders outside the standard set.

### Working rules specific to Teclatlon

This repo may receive changes from the user and from several parallel sessions. For activity changes, follow `technical.md` §9 **and read [`creating-elements-guide.md`](doc/en/creating-elements-guide.md) first** (didactic, gamification, persuasion and neuromarketing techniques for our audience). If a guide rule conflicts with `technical.md`, `technical.md` wins. Update the catalogs and guides it names.

Keep uncommitted changes that are not yours (A.3 covers destructive ops). If `check.js` already fails, find out whether the failure belongs to the in-flight work before adding new changes.

Before finishing:

1. Always run `node scripts/checks/check.js`.
2. If you touched `index.html`, `styles.css`, `sw.js`, `app.js`, `data.js`, the `strings.*.js` or `assets/js/*` files, or added assets, bump `VERSION` in `sw.js` (see §B.1).
3. **Before pushing**, run the complete local gate and do not push if any command fails: `npm run test:ui`, `node scripts/checks/check.js` and `node scripts/checks/check-version-bump.js`. The Playwright suite must pass the real-browser UI flows, the structural checks must report `OK`, and the VERSION check must confirm the service-worker bump when cached files changed.
4. Report only verifications you actually ran; flag remaining manual tests (for example a real browser check of the physical-keyboard flow).

Deploy commands: `technical.md` §12.5.

### Service worker (this app)

Anything in `FILES` is served network-first with cache fallback. The cache becomes the source of truth only if `VERSION` is not bumped, in which case a change stays trapped in old clients. Full contract: `CI-CD.md` §"Cache contract".

Bump `VERSION` in `sw.js` after every commit that touches a file in `FILES`, and add any new file to `FILES` at the same time. The version literal is `teclatlon-vN` (`teclatlon-vN` → `teclatlon-vN+1`). The `cache-bump` job in CI runs the same check as `check-version-bump.js`, so run it locally before pushing.

### Languages (this app)

- **UI**: multilingual. Default locales are **Spanish (`es`)** and **English (`en`)**; `en` is the default and fallback when a key is missing or the detected locale is unsupported (`assets/js/i18n.js`). UI text lives in `strings.<locale>.js` files (root app and `legal/`).
- **Per-locale practice content** (lessons, words, number-pad steps) lives in `data.js` locale-split arrays.
- **Product changes** (lessons, words, accessibility labels, catalog entries) must reach every supported locale. Spanish (`es`) is the source of truth for the content.
- **Self-test**: change the `es` file, then mirror in the `en` file before opening the PR. `scripts/checks/check.js` enforces key parity but not translation quality, so proofread both.
- Full reference (App.i18n core, number/time formatting, recipe to add a third language): [`doc/en/I18N.md`](doc/en/I18N.md) · [`doc/es/I18N.md`](doc/es/I18N.md).

### Contrast and public-facing wording (this app)

- **1.4.6 Contrast (Enhanced)**: Okeymoney is the suite's verified reference for this criterion (`#F2F4F8` on `#161A21` = 14.6:1, `#B7BDC9` on `#161A21` = 8.4:1).
- **1.4.1 Use of Color**: `App.feedback.success/encourage/lockUntilAck` already combine shape, icon, text and sound.
- The literal phrase **"WCAG AA minimum, AAA whenever possible"** lives in `doc/en/SPEC.md` §3.6 / §5 (mirror in `doc/es/SPEC.md`).
- The canonical source for UNE 153101 / easy-read, the WCAG baseline and the "usuario/persona tipo" euphemism is [`doc/en/SPEC.md`](doc/en/SPEC.md) §3.3 / §3.4 / §3.6 / §5 (mirror [`doc/es/SPEC.md`](doc/es/SPEC.md)).

Where each term is allowed:

- **"Discapacidad intelectual"** / **"intellectual disability"**: internal docs only (`CLAUDE.md`, `doc/<lang>/SPEC.md`, `technical.md` / `tecnico.md`, `roles.md`, `CONTRIBUTING.md`, `CONTRIBUTING.es.md`, `scripts/`). Forbidden in any public-facing surface, README, talk, press note or marketing material.
- **"Usuario/persona tipo"**: public surfaces only (`README.md`, `README.es.md`, talks, social copy, press notes, marketing, and contributor-facing docs that double as public description, such as `CONTRIBUTING.md`).
- The euphemism does **not** apply to the app's own UI. The zero-mention rule (`doc/en/SPEC.md` §3.4 / `doc/es/SPEC.md` §3.4) forbids any mention, including "usuario/persona tipo", in `index.html`, `app.js`, `strings.<locale>.js`, `assets/js/i18n.js`, `legal/*.html`, and so on.
- It does **not** apply to content that names a clinical concept by its real-world name (for example an activity case study). That is content, not audience labelling.

Rationale: maintainer docs describe the project's real purpose so contributors can serve it. Public surfaces describe the audience generically via "usuario/persona tipo" without publicly naming a clinical group.

### GEO, AEO and LLMO (this app)

Beyond the classic SEO carried by `app.config.json` (title, description, Open Graph, sitemap, robots.txt), the suite adds three layers, defined in [`../apptonomia/doc/en/guia-de-cumplimiento.md` §7](../apptonomia/doc/en/guia-de-cumplimiento.md#7-geo-aeo-and-llmo-search--answer-engine--and-llm-visibility). This site ships `llms.txt` at its root.
