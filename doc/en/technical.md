# Technical information

> Documentation for developers who want to understand, maintain or extend Teclatlon.

| Document | What it contains | When to read it |
|---|---|---|
| [`doc/en/spec.md`](spec.md) | Product scope, audience and non-negotiable rules | When changing what the app does or for whom |
| [`doc/en/technical.md`](technical.md) (this) | Architecture, shared core, contracts and development recipes | When modifying the codebase |
| [`doc/en/i18n.md`](i18n.md) | How to add a new supported language | When adding a translation |
| [`doc/en/spec.md` §2](spec.md) | "Computer only" rule, mobile-blocker gate | When touching the on-screen keyboard or the gate |
| `CLAUDE.md` at the repo root | Operational workflow for AI agents | Only when an AI agent performs a change |
| `git log` | Project history | When asking "why" about a past decision |

Each subject has one canonical source: product in `spec.md`, technical matters in this document, i18n in `i18n.md`. The closed project roadmap lives in `git log`. `CLAUDE.md` only defines the workflow for AI agents and does not redefine these rules.

---

## 1. Non-negotiable technical constraints

- **HTML5 + CSS3 + Vanilla JavaScript.** No frameworks, bundlers, build
  step, backend or runtime npm dependencies. The root `package.json` is
  for development and CI checks only; `.assetsignore` excludes it and the
  test tooling from the published assets.
- **Classic scripts**, not ES modules (compatibility with `file://` and
  old browsers). All shared code is exposed on `window.App.*`.
- **No JS CDNs.** Fonts are self-hosted in `assets/fonts/`.
- **Persistence only in `localStorage`.** No login, no cookies, no
  personal data, no analytics.
- **Offline-first PWA**: `manifest.json` + `sw.js` (network-first with
  cache fallback for the app shell). The full cache contract — what
  each layer caches, when to bump `VERSION`, how to verify — lives in
  [`CI-CD.md` §"Cache contract"](../../CI-CD.md#cache-and-service-worker).
- **En línea el usuario ve la versión nueva automáticamente al recargar.
  No necesitas bumpear `VERSION` para que la actualización llegue.**
  Solo importa bumpearlo para que el usuario offline vea la versión
  actualizada cuando no tenga red.
- **Bump `VERSION` on every committed change to a cached file.**
  Same rule in every PWA sibling of the suite. Online clients fetch the
  server copy, so the impact is offline-only. We keep
  the rule uniform across all projects so the directive is
  one-line and the agent never has to reason about SW strategy per
  project. Cost of bumping: one integer. Cost of skipping it: an
  offline user is stuck on the old version forever, because the
  `activate` handler only purges caches with a name different from
  `VERSION`. Bump liberally.
- **Code style**: ES5-style JS (`var`, classic functions, IIFE with
  `'use strict'`); identifiers, comments and commit messages always in
  English. UI text (`strings.es.js` / `strings.en.js`, lesson/word
  content in `data.js`) stays in the language it represents.
- **Computer keyboard only.** The on-screen keyboard is always
  decorative (`pointer-events: none` in CSS); there is no tappable
  input mode. Don't reintroduce one — see [`spec.md` §2](spec.md).

### 1.1 Hosting and deployment

The app is served as a static site on **Cloudflare Workers (static
assets)** via the Git connector — reachable at
`https://teclatlon.miralante.workers.dev`, not classic Cloudflare
Pages — with no build step (the repo root *is* the build output). The
operational details — why `wrangler.toml` exists (static-assets
binding + 404 handling), how `.assetsignore` excludes test tooling,
and why there are no `_redirects` or `functions/`; the Cloudflare dashboard
configuration; the `sw.js` and SW-redirect note — live in
[`CI-CD.md`](../../CI-CD.md). Three things suffice here:

- `_headers` at the repo root controls cache and security headers
  (every file: `no-cache, must-revalidate`).
- `manifest.json` and `sw.js` must use relative paths (start `./`) so
  the app works on any host without changes.
- `404.html`, `robots.txt` and `sitemap.xml` follow the same pattern
  as the other apps of the suite (Calculia / Sinonimia) (only
  `404.html` is in the `sw.js` `FILES` list, so it keeps working offline).
- A deploy — even to a preview channel — is a network operation: ask
  before running one (see `CLAUDE.md` §5.2).

### 1.2 Cross-browser support

The on-screen keyboard, hand guide and physical `keydown` handling must
work on Chromium, Firefox and WebKit (Safari) on desktop — this is a
desktop-only app, so mobile/touch emulation is out of scope. Verify
manually in a real browser before landing a change to `app.js`,
a `assets/js/` module, `index.html`, or `styles.css`.

---

## 2. Architecture

```
teclatlon/
├── index.html          # The app itself — no separate landing page
├── app.js               # Boot: wires the loose buttons and starts the app (§2.2)
├── data.js               # Locale-neutral keyboard layouts + per-locale
│                          # practice content (lessons, words, numpad steps)
├── strings.es.js         # Spanish UI text
├── strings.en.js         # English UI text
├── styles.css             # App-specific styles
├── assets/
│   ├── css/tokens.css     #   design variables (colors, typography, touch)
│   ├── css/base.css       #   reset, self-hosted fonts, visible focus,
│   │                       #   prefers-reduced-motion
│   ├── css/components.css #   reusable components (.btn, .card, …)
│   ├── js/utils.js        #   window.App.utils
│   ├── js/i18n.js         #   window.App.i18n
│   ├── js/tts.js          #   window.App.tts
│   ├── js/storage.js      #   window.App.storage
│   ├── js/feedback.js     #   window.App.feedback
│   ├── js/core.js           #   shared state, progress, keyboard layout data
│   ├── js/keyboard-view.js  #   on-screen keyboard and hand guide
│   ├── js/settings.js       #   settings drawer, practice clock, rest reminder
│   ├── js/sequence.js       #   sequence engine (guided rounds)
│   ├── js/practice-sets.js  #   word-set selection (pure functions)
│   ├── js/modes.js          #   sequence modes (placement, lessons, …)
│   ├── js/dictation.js      #   dictation
│   ├── js/challenge.js      #   "all keys" challenge
│   ├── js/keyboard-input.js #   physical input (keydown/keyup)
│   ├── js/menu.js           #   menu, lessons, templates, name and free screens
│   ├── fonts/              #   self-hosted woff2 (Atkinson Hyperlegible, Nunito)
│   └── img/logo.svg       #   app icon (also the PWA icon)
├── legal/                 # Data-protection page (linked from the footer)
├── manifest.json           # PWA
├── sw.js                    # Service worker: cache list + VERSION
├── 404.html                  # Friendly fallback for stale paths (matches calculia/sinonimia)
├── robots.txt                # Allows all, points to sitemap.xml
├── sitemap.xml               # Indexable pages (app, legal, doc/{en,es}/spec.md)
├── CONTRIBUTING.es.md         # How to contribute (Spanish, source of truth)
├── CONTRIBUTING.md            # English translation
├── SECURITY.es.md             # Security policy (Spanish, source of truth)
├── SECURITY.md                # English translation
└── _headers                 # Cloudflare cache and security headers
```

Unlike Apptonomia (many activities under `tools/<slug>/`, one shared
landing page), Teclatlon is a **single activity at the repo root**. There
is no `/settings/` hidden route either: progress reset is the inline
"🗑️ Borrar mi progreso" button in `index.html`.

### 2.1 `assets/` — shared core

Loaded in this exact order (see `index.html`): `utils.js` → `i18n.js` →
`tts.js` → `storage.js` → `feedback.js` → `strings.es.js` →
`strings.en.js` → `data.js` → `assets/js/core.js` → `assets/js/keyboard-view.js` →
`assets/js/settings.js` → `assets/js/sequence.js` → `assets/js/practice-sets.js` → `assets/js/modes.js` →
`assets/js/dictation.js` → `assets/js/challenge.js` → `assets/js/keyboard-input.js` →
`assets/js/menu.js` → `app.js`. `i18n.js` must load before
`tts.js`/`feedback.js`, which read the active language.

This core was ported from Apptonomia and **deliberately trimmed** to
what this single activity actually uses:

- `utils.js` keeps `shuffle`, `$`, `$$`, `reducedMotion` and the Wake
  Lock helper. Apptonomia's `esTactil()` (touch-device detection, used
  there to pre-select a tappable mobile keyboard) was dropped — there is
  no mobile mode here.
- `storage.js` keeps only `get`/`set`/`remove`. Apptonomia's
  cross-tool aggregation (`estrellasTotales`, `listaToolIds`, used by a
  multi-tool landing page and a settings screen) doesn't apply to a
  single-activity app and was dropped.
- `i18n.js` keeps `locale`/`setLocale`/`lang`/`register`/`t`/`pick`/
  `apply`. Apptonomia's legacy structured-data-tree merging
  (`data()`/`datos()`/`registerStructure()`) was dropped — unused here.
- `feedback.js` keeps `success`/`encourage`/`celebrate`. Apptonomia's
  `lockUntilAck()` (multiple-choice "reading pause" gate) was dropped —
  this activity has no multiple-choice screens.

Don't re-add any of the above without a concrete need; they were cut on
purpose, not missed.

### 2.2 Client logic: `assets/js/` and `app.js` — classic scripts

The logic lives in ten `assets/js/*.js` modules, loaded with plain
`<script>` tags (no ES modules, so the app still runs from `file://`).
Each module is an IIFE that receives the shared namespace
`window.Teclatlon` (`T`):

- `T.store` (`S`) holds the mutable state: `state`, `game`,
  `doneThisSession` and the dictation timers. Modules always read and
  write it as `S.game`, `S.state`…, so a reassignment is seen everywhere.
- Each module publishes to `T` only what other modules use (`T.save`,
  `T.startSequence`…). Cross-module calls resolve when they run (`T.fn()`),
  so load order only matters for code that runs at load time. The order is
  set in `index.html`; `app.js` loads last.
- `app.js` holds no game logic: it wires the buttons that do not belong to a
  single mode (name, reset progress, menu, leave a round, language) and boots
  the app.

Where each part lives:

| Module | Contents |
|---|---|
| `core.js` | `SCREENS`, `state` and legacy-data migration, `save`/`award`/`achieve`, `showScreen`, `physical`/`physicalRows`/`visibleRows`/`typeableKeys`, `stripAccents`, `lessons()`/`templates()` |
| `keyboard-view.js` | `renderKeyboards`, `renderRows`, `createKey`, `fingerOf`, `panOf`, `keysOf`, `flashKey`, `markTarget`, `handsSVG`, `renderHands` |
| `settings.js` | `applyOptions`, the settings drawer (`openSettings`/`closeSettings`), the practice clock, the rest reminder |
| `sequence.js` | `startSequence`, `loadStep`, `renderTarget`, `updateGuide`, `updateProgress` (the shared progress bar, in every sequence mode), `gameKey`, `stepCompleted`, `endSequence`, `showReview` (the review of the real texts before the achievement), metrics |
| `practice-sets.js` | `seqFitsLayout`, `scoreSeq`, `pickWordSet`: pure functions, no DOM or state |
| `modes.js` | `playPosition`, `playLesson`, `buildLessonReview`, `keepStepsOnLayout`, `playWords`, `playTemplate`, `playNumbers` |
| `dictation.js` | `playDictation`, `dictationKey`, `speakDictationLetter` |
| `challenge.js` | `playChallenge`, `challengeKey`, `updateChallenge`, `challengeGuide`, `endChallenge` |
| `keyboard-input.js` | physical `keydown`/`keyup`, `normalizeKey`, keyboard, layout and colour buttons |
| `menu.js` | `renderMenu`, `renderLessons` (groups the lessons by `DATA.lessonBlocks`, display only), `renderTemplates`, `goMenu`/`goLessons`/`goTemplates`/`goName`/`goFree` |
| `app.js` | Name, reset progress, mode menu, leave a round, dictation buttons, free writing, language, boot and `routeHash` |

The on-screen keyboard only ever *reflects* key presses (`flashKey`);
there is no click-to-type path. The functions named in the sections
below live in the module this table lists.

The settings panel (`#accessibility-settings`, a lateral drawer opened from the
`.locale-settings-trigger` gear icon in the header — see spec.md §4.1) is read
from `state.options` and applied by `applyOptions()`, called at
boot and after every toggle. `openSettings()`/`closeSettings()` handle
the open/close animation, backdrop click and focus management
(focus moves to the drawer's close button on open, back to whatever
triggered it on close); the drawer's `Tab`/`Escape` handling lives at
the top of the physical `keydown` listener (see below), ahead of the
game-input handling, since the drawer can be opened mid-game.
Interactions with the engine:

- `state.metrics` (keys / hits / misses / startMs) is initialised on every
  game start and updated by `gameKey`, `challengeKey` and dictation.
  **Not shown yet:** `updateLiveMetrics()` is never called and `#liveMetrics`
  does not exist, so no live accuracy or keys-per-minute appears. See
  *Kept-for-later code* in §2.9.
- `award(key)` marks a mode as completed: it records the id in
  `state.completed` (persistent; unlocks the next lesson), in
  `state.starsBy[key]` (persistent; adds one star on every completion,
  repeats included, and is what the star notebook reads) and in
  `doneThisSession` (sessionStorage; survives a reload — the browser's
  back button and forward, or a refresh — but not the end of the
  session). The menu's ⭐ marks and "done X of Y" counts read
  `doneThisSession`, so the stars a person has just earned are still on
  the cards when they come back to them, while every new session starts
  with a clean board and nobody thinks an activity is already finished.
- `feedback.success(zone, detail, pan)` accepts an optional explanation
  (`detail`) and an optional stereo pan. The
  caller computes it from the column of the key
  (`App.utils.columnOf` + `App.utils.panOfColumn`, or `panOf` in
  `assets/js/keyboard-view.js`). The tone is routed through `StereoPannerNode`
  whenever `state.options.keySound` is true; there is no separate
  spatial-sound option.
- `state.options.restMinutes` (a number of minutes) sets how often the
  rest reminder appears after that much practice. It lives in
  `feedback.js`, which owns both the countdown and the phrase
  (`celebrate()` appends it to the celebration when it is due), and the
  settings panel only writes it: `DEFAULT_REST_MINUTES` (20), the
  `REST_MIN`/`REST_MAX` range and `normaliseRestMinutes()` are exported
  from `App.feedback` so the two can't disagree. See §2.6.
- `state.options.showTimer` (a boolean, **false** by default) paints that
  same countdown in the header. `feedback.js` owns the number
  (`practiceSeconds()`), the panel only decides whether to show it. See
  §2.6, "Showing the counter".

### 2.3 `data.js` — keyboard layouts and practice content

- `DATA.physical`: the two physical layouts, `es` (the one below) and `us`
  (US English keyboard: the `Ñ` key becomes `;` and `/` takes the place of
  `-`). `state.options.layout` picks which one the app uses. With no saved
  choice it follows the browser language (`en` → `us`). It is changed in
  Settings → "Keyboard layout". The placement and lesson steps skip any step
  that needs a key the active layout does not have.
- `DATA.layoutSets` (`{ es, us }`): the visual keyboards of each layout;
  `DATA.layouts` is the `es` one, kept for compatibility.
- `DATA.rows` / `DATA.numberRow`: the physical Spanish keyboard layout
  (`{ ch, finger, wide?, bump?, label?, decor? }` per key). `finger` is
  hand (`l`/`r`) + finger (`p` pinky, `r` ring, `m` middle, `i` index),
  or `th` for the thumbs (space bar).
  `bump`: tactile marker (F, J, numpad 5). `decor`: decorative key with
  no `ch` (Tab, Shift, Enter, Backspace) — shapes the keyboard but is
  never a game target.
- `DATA.layouts`: the selectable visual keyboards —
  `simple` (letters plus both Shift keys — needed so the
  capitals lesson has a Shift key to point at even in this
  stripped-down view), `normal` (full physical layout with decorative
  keys), `extended` (same as `normal`, plus the number pad shown
  alongside). All three are physical/decorative layouts; there is no
  touchable layout.
  The three buttons in the UI are labeled, in plain language for
  beginners, "Letters only" / "Letters and numbers" / "With numbers
  on the side" (see `btnSimple`/`btnNormal`/`btnExtended` in
  `strings.<locale>.js`); under the selected button a one-line
  description (e.g. "You only see the letters. It is the simplest
  view.") is shown via `.keyboard-detail` so each option explains
  itself in everyday words.
- `DATA.placement` / `DATA.lessons` / `DATA.words` / `DATA.wordThemes` / `DATA.numpadSteps` /
  `DATA.templates`: per-locale practice content (`{ es: [...], en: [...] }`),
  read via `DATA.<field>[App.i18n.locale()]`.
- Finger display names live in `strings.<locale>.js` under
  `finger.<id>.hand` / `.name`, not in `data.js`.

To extend: add a lesson or word to **both** `es` and `en` arrays.

**Capital letters (Shift):** a lesson step's `seq` may contain an
uppercase letter (e.g. `'A'`) to require Shift for that character —
see the `l16`/"Capitals" lesson. There is no separate
physical key for the capital; `gameKey(ch, shiftHeld)` compares the
normalized (lowercase) pressed key against `seq[pos].toLowerCase()`
and additionally requires `shiftHeld` (the keydown's `e.shiftKey`) only
when `seq[pos]` is itself uppercase — a lowercase step never checks
Shift state, so accidentally holding it doesn't count as a mistake.
`oppositeShiftSide(finger)` in `assets/js/keyboard-view.js` encodes the standard
touch-typing convention (hold Shift with the pinky on the side
*opposite* the letter's hand); `handsSVG`/`renderHands` highlight that
second finger at reduced opacity (`.finger.active-shift`) alongside the
primary finger, and `#guideText` appends a sentence naming it.

**Special keys (Home/End/Page Up/Page Down/Delete):** a lesson step
can be `{ specialKey: 'home' }` instead of `{ seq: '...' }` — see the
`l17`/"Special keys" lesson and
`isSpecialStep(p)` in `assets/js/sequence.js`. These keys don't type a character, so
the step completes in one shot on the right keydown instead of walking
a `seq` index, and — since no consistent finger convention exists for
them — the hand-guide finger highlight is skipped entirely
(`renderHands(null, null)`); only the matching on-screen key gets the
`.target` highlight. Only `DATA.layouts.extended` draws these keys
(a `specialKeyDef(id)` row prepended in `data.js`); they carry a real
`ch` (unlike other decorative keys) so `markTarget`/`flashKey`
can target them, but `special: true` keeps them out of the "all keys"
challenge (`typeableKeys`/`updateChallenge` both skip `k.special`).
`normalizeKey`'s `SPECIAL_KEY_DOM` table is the only place that
maps the raw `KeyboardEvent.key` values (`'Home'`, `'PageUp'`, …) to
the internal ids used everywhere else (`data-ch`, `specialKey`,
`keyLabel.*`).

**Extensible templates ("Real texts" mode):**
`DATA.templates.<locale>` is an array of `{ id, title, lines }` — a
full real-world writing task (an email, a letter…) instead of a single
word or drill sentence. Unlike `DATA.lessons`, these are **not**
gated behind a linear unlock chain (see `renderTemplates()` in
`assets/js/menu.js`): every entry is always open, since they're independent
practice texts, not a graded curriculum. `lines` is the text split
into short lines; `playTemplate(p)` turns each line into one
sequence-engine step (`{ seq: line }`), the same mechanism a lesson's
plain-string step already uses — no new engine code was needed for
this, only a new menu card, a new screen (`#screenTemplates`,
modeled on `#screenLessons`) and this data table. **To add a new
template:** append `{ id, title, lines }` to *both* the `es` and `en`
arrays in `data.js`; keep `lines` to characters the layout models
(lowercase letters, `ñ`, the punctuation in `DATA.rows`: `,` `.` `-`,
uppercase letters via Shift — see lesson "Capitals" — and Spanish
accented vowels á/é/í/ó/ú, which are correct orthography and expected
in real Spanish writing). `expectedBaseChar()` in `assets/js/sequence.js` strips the
accent before looking up the finger/on-screen key, since there's no
separate `é` key — just `e` composed with the dead accent key, the
same idea as a capital resolving to its base letter. Still avoid `¡`,
`¿`, `!` and `?`: unlike accents, those have no physical key at all in
`DATA.rows` and would silently swallow the keystroke. `id` must be
unique and stable — it's reused as the completion/progress key
(`'template_' + id`).

### 2.4 Meaningful-learning anchor: `transferMessage`

The celebration overlay is kept short: when a star is won it says only
"You have earned a star!" followed by the app's praise ("Well done!"). The
`transferMessage` line ("This helps you write real messages to family on the
computer.") is no longer appended to the overlay in any mode; the key stays
in the `strings.*.js` files, unused, until it is removed or used elsewhere.
The star line (`T.starLine()` in `assets/js/core.js`, passed as the overlay's goal
line) is still shown on every completion: the stars so far and the next goal.

### 2.5 Computer-only gate and pre-paint i18n bootstrap

The `<head>` of `index.html` loads `assets/js/prepaint.js` (locale) and `assets/js/gate.js`, small external
scripts with no dependencies and synchronous (external so the CSP can keep
`script-src 'self'`). It runs **before the first paint** and does two things:

1. **Picks the UI language** in `assets/js/prepaint.js`, which loads first
   (`?lang=`, then the stored choice, then the browser languages, then `en`)
   and sets `document.documentElement.lang` before the first paint. The
   `data-locales` attribute of its `<script>` tag lists the supported locales.
2. **Detects mobile/tablet** by combining UA
   (`mobile|tablet|android|…`), `pointer: coarse`, `maxTouchPoints` and
   `matchMedia('(max-width: 900px)')`. If it triggers, it sets
   `data-app-blocked="mobile"` on `<html>` and rewrites `<title>` to
   "Solo en el ordenador — Teclatlon" / "Computer only — Teclatlon" so
   the browser tab also warns. Desktop UAs
   (`windows nt|macintosh|x11|cros `) pass even with a touch screen —
   a Surface, MacBook with Touch Bar, or a convertible Chromebook
   with a physical keyboard are still "computer".

The same script also reads `localStorage['teclatlon:keyboard']`
directly (same key `assets/js/storage.js` writes, wrapped in the same
try/catch pattern for private-mode safety) and applies the theme, the text
size and the three hide/dim flags (`hide-legend`, `hide-numpad`,
`dim-celebration`) to `<html>` before first paint. A legacy `focusMode`
setting is mapped to those three flags. Without this the page would flash
the default look for a moment before `assets/js/settings.js#applyOptions()` runs
on `DOMContentLoaded`.

The HTML carries a static overlay at the top of `<body>`
(`#mobileBlock`) with `hidden`, the `data-i18n` keys
(`computerOnly`, `computerOnlyReason`, `computerOnlySuggestion`) and
`role="alertdialog"`. The CSS rule
`html[data-app-blocked="mobile"] .container { display: none }` hides
the app shell instantly; `app.js` removes the overlay's `hidden` in
the "Boot" block and, when blocked, `return`s before wiring up
listeners, audio contexts or the game engine (no point reserving
resources on a device that won't use the app). The overlay styles
(`mobile-block*`) live at the bottom of `styles.css` with fallback
colors in case `tokens.css` hasn't loaded yet.

### 2.6 Rest reminder: practice time, not wall-clock time

Once the interval chosen in settings (`state.options.restMinutes`, **20
minutes by default**) has elapsed, a small non-blocking box
(`#rest-notice`) shows the `core.rest` phrase ("You have been playing a
while! You can rest if you want.") with a "Keep going" button
(`core.restContinue`). It does not stop the activity: no overlay, no
focus moved, the keyboard keeps working; the button only removes the box.
It is not shown while a celebration is open. Showing it resets the
counter, so the reminder comes back every N minutes of practice. If the
time falls due inside a celebration, `feedback.celebrate()` still appends
the phrase to that overlay as a fallback.

Two rules decide what gets counted:

- **It counts practice time, not wall-clock time.** The counter only
  advances while the tab is in front of the person
  (`document.hidden === false`) and they pressed a key or clicked in the
  last minute (`IDLE_MS`). A tab left open in the background, or a long
  read of the instructions, doesn't "earn" a reminder it never needed.
  Activity is tracked by two capture-phase listeners on `document`
  (`keydown` and `pointerdown`), which see the event before the game
  engine can stop it.
- **It is never saved.** The counter is a module variable, not a
  `localStorage` entry: every new session starts at zero. The only thing
  persisted is the chosen interval.

The counter advances in `tick()`, which adds the time elapsed since its
last call. A 15 s `setInterval` (`TICK_MS`) calls it so the counter
doesn't depend on when a round happened to finish, and `restDue()`
calls it once more before deciding, so a celebration that lands 3
minutes after the last tick still sees the right total.

The whole contract lives in `feedback.js`: `DEFAULT_REST_MINUTES` (20), the
`REST_MIN`/`REST_MAX` range (1 to 240 minutes) and the reminder itself. They
are exported on `App.feedback` together with `normaliseRestMinutes()`, the
single rule for what counts as a valid interval, and all three parties use
that function: `assets/js/core.js` when normalising what was saved, the panel when
committing what was typed, and the counter when reading it. Anything
unusable (an empty field, a half-typed value, something from an older
version, a hand-edited `localStorage`) falls back to the default, and
anything out of range is pulled to the nearest end instead of being thrown
away.

In the settings panel the control is a **text box with a number and
arrows**, `<input type="number" id="restMinutesInput">`, not a dropdown:
the person typing decides how many minutes they want, without being limited
to a list that has no reason to include the number that suits them. The
browser's own arrows (`step="1"`, one minute at a time) and the keyboard
arrows do the same thing, and `min`/`max` mirror `REST_MIN`/`REST_MAX`. It
is read on `change` and not on `input`, which is the moment the number is
finished: that way a "1" on its way to being "15" is never saved and never
clamped under the typist's fingers. `applyOptions()` writes back whatever
the normaliser decided, so the box is never left empty or showing a number
the counter would not understand.

The visible arrows are two buttons of our own (`#restMinutesUp` and
`#restMinutesDown`), not the native stepper: Chromium **only paints the
stepper while the field has the focus**, so a box nobody had clicked yet had
no arrows at all, which is exactly what makes the "pick up/down" useless.
Each press is one minute and is saved straight away, starting from what is
in the field (or from the interval in use when the field is empty).
`applyOptions()` disables them at the ends of the range, and each carries
its own `color` from the `--color-text` token because the `base.css` reset
does not set one. The native stepper is not switched off; in `dark` and
`contrast` it gets `color-scheme: dark`, because otherwise the browser paints
it with its own dark grey, which disappears on `#1E2230` and on the pure
black of high contrast.

#### Showing the counter: the header clock

The reminder is silent about the number behind it, so somebody who wants to
know how long they have been going has no way to find out. The
`⏱️ Ver el temporizador` setting paints it: **off by default** (`state.options.showTimer`),
because a clock nobody asked for is a clock the app put in front of them.

It sits in the header next to `#stars`, because that is where the suite
already shows "one fact about this session", and in the settings drawer
**under the rest-reminder row**, because it is the same counter seen from
the other side: the reminder decides when to speak, the clock shows the
number that decision is made on. Both restart together.

That position does not come from the HTML on its own. The shared chrome
(`assets/js/suite-chrome.js`) moves the star counter (`[data-suite-stars]`)
into its own controls row — to the right of the brand, to the left of the
settings gear — and the clock has to follow it there. That is why `app.js`
moves it with `placeSessionTimer()` once the chrome is mounted
(`DOMContentLoaded`), **right before the stars**. Without that move the clock
stays in the app's own header cell and shows up at the far right of the
page, after the gear: the one place it must not be. On screen, left to
right: **clock, stars, gear**.

It is deliberately **not a second counter**. `App.feedback.practiceSeconds()`
returns the very same `restElapsed` the reminder waits on, through the very
same `tick()`, so the two inherit the same rules for free — a hidden tab
does not move it, an idle keyboard does not move it, and when the reminder
fires and zeroes the counter, the clock is back at zero in the same instant.
`practiceSeconds()` only ever returns whole seconds; the caller re-reads it
on a timer of its own.

In `assets/js/settings.js` the clock is two functions that must not drift apart:
`paintSessionTimer()` owns what is on screen (and, on the "off" branch,
takes it off again), and `ensureTimerTicking()` decides whether anything is
asking for it to change. `ensureTimerTicking()` paints **before** it decides,
including when the setting is off — returning early on that path leaves the
last number painted, with the option and `aria-pressed` already saying off.
Turning the setting off also clears the `setInterval` outright, rather than
leaving a clock running behind a hidden element.

The element is `role="timer"` with `aria-live="off"`: a number that moves
every second must not be read out on every change (WCAG 4.1.3), but it must
still carry a name, so `assets/js/settings.js` writes an `aria-label` from
`sessionTimerAria` alongside the visible text. Its colour is
`--color-text-soft`, not `--color-star`: the star is an achievement and the
clock is information, and it should not read as a second, competing reward.

### 2.7 The "all keys" challenge: three phases, none of them on screen

The challenge sweeps the complete keyboard three times
(`CHALLENGE_PHASES = 3`), each in a different order: phase 0
left→right, phase 1 right→left, phase 2 shuffled. The order is built
**once per phase** (`challengeSequence()`, cached in `game.order`) and
`nextPendingKey()` walks it in order, so the key the guide names and the
one carrying `.target` are always the key `challengeKey()` accepts. The
random phase used to draw a fresh key on every lookup, which meant the
highlighted key was almost never the accepted one and the phase could
not be finished.

The phases are an internal detail: the guide next to the hand only says
which key to press and with which finger (`challengeGuide()`), never
which phase it is, which is why there are no `challengePhase*` keys in
`strings.<locale>.js`. Each completed phase lights its star in
`#challengeStars` — `updateChallengeStars()`, called straight from
`advanceChallengePhase()`, not 800 ms later — and the challenge carries
on; `endChallenge()`, which lights the last star too, awards the mode's ⭐
and the `allKeys` achievement, only runs after the third one.

If the keyboard view changes mid-challenge, `reapplyChallenge()` drops
`game.order` so it is rebuilt on the new layout.

#### The shared progress bar

One bar serves every activity: `#gameProgress`, the `.progress-bar` from
`components.css` right under the header on the game screen, above its instruction. The sequences
(placement, lessons, words, numbers, real texts) paint it from
`updateProgress()`, letter by letter. The all-keys challenge paints it from
`updateChallenge()` through `T.paintProgress()`, and its "X of Y" text goes
into `aria-valuetext`. `#challengeZone` no longer has a bar of its own: it
holds only `.challenge-stars`, under the bar, with no star inside its track.

`.progress-bar` is the suite's **compact progress track**: 6px tall,
`position: relative`, with a `.progress-fill` pinned to its left edge. It is
a leaf: never a wrapper for other blocks, because the height is the whole
point of it. Stars inside it were clipped (history of the defect: 24px stars
in a 6px box with `overflow: hidden`).
`tests/timer-and-progress.spec.js` checks that the bar is the shared one and
that the stars sit outside its track.

#### Words blocks and their stars

A long words round (`playWords()` in `modes.js`) is cut into blocks of about
13 words, and the step that starts each new block carries `blockStart`. The
round stops there (`showBlockPause()`, "Part n of total done!" with "Keep
going"), without ending or celebrating. Each block earns one star in
`#challengeStars`, the same row and styles as the all-keys phase stars:
`paintBlockStars()` in `sequence.js` draws one star per block (`total` =
`blockStart` steps + 1), lights the finished ones, pulses the one being
typed, and lights the last one when the round ends. A round with no block
start hides the row. Stars are drawn from the step index only, so they
cannot drift from the bar. `tests/words-block-stars.spec.js` checks them.

**`data-suite-progress`, so the bar sits under the header.** That attribute
is the signal the shared chrome (`assets/js/suite-chrome.js`) uses to **move**
a page-level bar into its own row right under the header, and to make that
row follow the screen the bar belongs to (hidden with it, shown with it).
The game-screen bar is the app's bar and the app keeps its id and its
updates, but its place is the shared one: the row of a page-level bar, under
the header, in every activity of the suite. The node is moved, not copied.

### 2.8 Finger text: always written, the box is what hides

`state.options.showFingerText` (on by default) controls the text next to
the hand image. Both `renderHands()` and `challengeGuide()` **always
write the sentence**; what changes is the `hidden` class on the `<p>`.
Clearing the `textContent` when the option is off would leave an empty
box when it is turned back on, until the next keystroke. `applyOptions()`
syncs that class on `#guideText` and `#guideTextFree` when the setting
changes, so the effect is immediate instead of waiting for the next key.

---

### 2.9 Coding conventions for `assets/js/` and `app.js`

These rules keep the module split readable. They come from the code as it
is: if one stops holding, fix the rule or the code, not both halfway.

**Shape of a module.** Every file in `assets/js/` starts with a header comment
(purpose, a pointer to this section, how it shares state) and is a single
strict-mode IIFE that receives `window.Teclatlon`:

```js
(function (T) {
  'use strict';
  var S = T.store;
  var $ = App.utils.$;
  var $$ = App.utils.$$;
  // ... module functions ...
  T.publicName = publicName;   // only what other modules or app.js use
})(window.Teclatlon);
```

Only `core.js` creates the shared space (`T.store`); the others receive it.
The `S`, `$` and `$$` aliases are declared only when the module uses them.

**Style.** ES5: `var`, `function`, single quotes; no `const`, `let`, arrow
functions or template strings. This is the same style as the rest of the
shared base (`assets/js/`). No ES modules and no bundler: the app must work
from `file://`.

**State.**

- Always read and write through `S` (`S.state`, `S.game`). Do not keep a
  reference to `S.state` in a module variable: a reassignment would leave
  it stale.
- Reassign `S.state` in only two places: the boot migration (`core.js`) and
  the "Clear my progress" reset (`app.js`). Everywhere else, change fields.
- After changing `S.state`, call `T.save()`. `award` and `achieve` already
  save on their own.
- If another module must be able to cancel a timer (for example, when
  leaving a round), store it on `S` (`S.dictationTimer`). A timer used only
  by its own module stays local, like the practice clock (`timerIntervalId`
  in `settings.js`).

**Dependencies between modules.**

- Call another module as `T.name(...)` at run time, never at load time.
  That way the `<script>` order only matters for code that runs on load.
- Anything one module calls on another must be exported on `T`. Before you
  remove or rename an export, search for `T.name` in `assets/js/` and `app.js`.
  `scripts/checks/check.js` does not check this.
- Code that runs on load (wiring listeners and buttons) may use `App.*`,
  `DATA` and the modules before it in `index.html`. `app.js` is always last.
- There is one entry point for the physical keyboard: only
  `keyboard-input.js` listens to the document's `keydown`/`keyup`, and it
  forwards each press to `T.gameKey`, `T.challengeKey` or `T.dictationKey`,
  depending on the active mode.

**Text and DOM.**

- Visible text comes only from `App.i18n.t('key')`, with
  `.replace('{n}', value)` for placeholders. Every key exists in both
  `strings.*.js` files (§3).
- Screens change through `T.showScreen(id)`. Showing or hiding an element
  uses the `hidden` class (`classList.toggle`), not `style.display`.
- `innerHTML` receives only fixed markup or empty strings (the challenge
  stars, the hands SVG). Never user-supplied text: use `textContent` for
  that.

**Comments.** In English, like the rest of the code (`CLAUDE.md` §B.2).

**Kept-for-later code.** Live metrics (`startMetrics`, `updateLiveMetrics`,
`state.metrics`) are kept on purpose for a future feature. The comment in
`sequence.js` lists what is still needed to switch them on. Before you
remove code that looks unused, check whether it is on that list.

**Adding a new module.**

1. Create `assets/js/<name>.js` with the header and IIFE above.
2. Add `<script src="js/<name>.js"></script>` in `index.html`, after its
   dependencies and before `app.js`.
3. Add the path to `FILES` in `sw.js` and bump `VERSION`.
4. Run `node scripts/checks/check.js`. It checks the syntax and that the path is in
   `FILES`.
5. Update the §2.2 table and the §2 tree.

### 2.10 Hand colours: two palettes, one setting

The keyboard and the hand guide are coloured by hand (left/right) or by
finger. The colours live in `assets/css/tokens.css` as two families of
custom properties:

| Token | Paints |
|---|---|
| `--color-hand-left` / `--color-hand-left-soft` | the left hand (the thumb's keys, the thumb of the hand picture) |
| `--color-hand-right` / `--color-hand-right-soft` | the right hand (the index fingers' keys, the index fingers of the hand picture) |
| `--color-finger-ring`, `--color-finger-middle`, `--color-finger-pinky` (+ `-soft`) | the other three fingers, in "colours: fingers" mode |

The left hand has its own pair even though it starts out with the same
values as `--accent` / `--accent-soft`. The accent is the colour of the
*interface* (buttons, links, focus); the hand pair is the colour of the
*hand*. Keeping them apart is what lets the second palette repaint the
hands without repainting every button in the app.

**Two palettes.** `state.options.handContrast` (off by default) picks
between them:

- **Default**: left hand blue (`#1B6CA8`), right hand green (`#2E7D32`).
- **High contrast** (`data-hand-contrast="high"`): left hand deep blue
  (`#0A4E8B`), right hand vivid orange (`#C2410C`).

The reason for the second palette is measured, not a matter of taste.
The default blue and green sit at a luminance ratio of **1.09:1** and
their hues are only 82° apart; under deuteranopia they collapse to
**1.16:1**, so for a person who cannot separate them the left-hand and
right-hand keys are the same colour. The teaching team reported exactly
this. The new pair is 169° apart in hue and keeps **3.09:1** under
deuteranopia, and blue/orange is the classic colour-blind-safe pair.

**The ring finger changes too.** The right hand takes the orange, so the
ring finger (orange until now) moves to green. Without the swap, two
fingers would share a colour and the "each finger has its own colour"
legend would be false.

**Accessibility rules this palette follows.**

- *Colour is never the only channel* (WCAG 1.4.1): the legend under the
  keyboard names the hands ("Blue: left hand. Orange: right hand."), the
  guide under the hand picture names the hand and the finger, and the
  key's physical position on the keyboard says it too. The legend text
  follows the palette (`legendHands` / `legendHandsHigh`), so it is
  `updateKeyboardLegend()` in `assets/js/keyboard-view.js` that keeps it true.
- *Contrast* (WCAG 1.4.6): every tint keeps the key glyph at AAA (≥ 7:1)
  against the text colour of its theme, and every solid colour clears
  4.5:1 against the background it is drawn on. The three themes each
  have their own set, because a colour that reads on cream does not
  read on near-black.

**How it switches.** `applyOptions()` (in `assets/js/settings.js`) sets or
removes `data-hand-contrast` on `<html>`; `assets/js/gate.js` sets it
too, before the first paint, so the keyboard never shows the old colours
for a moment and then changes under the person's eyes. The attribute is
only present when the setting is on: the default look does not change.

Because the repaint is pure CSS, the keyboard does not need a re-render
when the setting changes — and it must not have one: a re-render would
wipe the marks of the round in progress. Only the legend sentence is
rewritten (`T.updateKeyboardLegend()`).

**One fix that came with it.** `.key.target` (the key to type) was white
with an accent-coloured letter. In the forced-contrast theme the accent
is yellow, and yellow on white is 1.1:1: the letter the person is asked
to type disappeared. There the key is black with the yellow letter and
border instead (19.6:1).

### 2.11 The achievement screen: the same stars, and no restart

Two rules govern the screen that appears when a star is earned (the
shared block `suite:celebrate` in `assets/js/feedback.js`).

**It says the stars the person has.** The line under the congratulation
is "Ya tienes X estrellas · A por las Y estrellas", with X = the stars
the person has now and Y = the next goal (the nearest multiple of five).
`starLine()` in `assets/js/core.js` builds it with the real total and calls
`ApptonomiaStars.mark(total)` (what tells the celebration that a new
star appeared).

It used to call `ApptonomiaStars.line()`, which prints the last
**milestone** reached — a multiple of ten. With 12 stars the header said
12 and the screen said 10: two numbers for the same thing, on screen at
the same time. The suite's other apps (calculia, okeymoney) print the
real total, so this one does too. The milestone rule still applies to
the *achievements* (`assets/js/achievements.js`): the badge "Diez
estrellas" is unlocked at ten, not at twelve.

`starsReached` is a plural entry (`one` / `other`): "Ya tienes 1 estrella" when
the total is exactly one, and "Ya tienes {n} estrellas" otherwise. The code calls
`App.i18n.t("starsReached", { count, n })`.

**"A por más" does not restart the app.** The shared block's default
leaves the activity the way a multi-page app does: it looks for a
`.back-link` and, when there is none, reloads the page. This app has no
back link — it is a single page with its own screens — so the reload was
what happened. The whole app restarted from the name screen and the
practice clock went back to zero: that number lives in memory, in
`feedback.js` (`restElapsed`), and a reload throws it away.

So the app passes its own action to `celebrate()`: `cfg.onFinish`, which
is the hub the round was started from (the lesson list, the template
list, the menu). The challenge already did this (`T.goMenu`). "A por
más" now closes the celebration and brings the person back to that hub,
in the page, with the clock still counting.

The celebration has **no timer**: it stays until the person presses the
button. The tests press it the way a person does
(`dismissCelebration()` in `tests/app.spec.js`).

### 2.12 The activity in the header: one title, one button

The shared header (`assets/js/suite-chrome.js`) draws an **activity
block** in the middle of the header row — the back link and the title of
the activity that is on — and the other apps of the suite use it on
their activity pages (calculia: "🧮 Los Números"). This app is a single
page with several activities, so the block is always in the header and
its content changes with the screen.

`index.html` declares the block outside the header mount (the shared
block **moves** it, it never copies it):

```html
<div class="suite-chrome-activity" data-suite-activity id="suiteActivity" hidden>
  <span data-suite-menu-slot="btnBackToMenu"></span>
</div>
```

Two rules:

- **The title is written when the screen changes.** `showScreen()`
  (`assets/js/core.js`) calls `showActivity(id)`, which writes the title of that
  screen (`modeLessonsName`, `modeTemplatesName`, `notebookTitle`,
  `modeFreeName`) and shows the block. The game screen writes its own
  title — the mode being practised, through `T.setActivityTitle()`,
  called by `assets/js/sequence.js`, `assets/js/challenge.js` and `assets/js/dictation.js` —
  so the subtitle under the brand says "Lección: F y J" while that lesson is on
  (`App.suiteChrome.setSubtitle`, through `setActivityTitle`). The menu
  and the name screen are not an activity: the block stays hidden.
- **There is one navigation button.** It is the shared block's own
  "← Menú" (`data-suite-menu-slot`), placed in the activity block next to
  the title. It goes up one level through `App.backStep()` (`app.js`): out
  of a game to the list it came from, and out of any other screen to the
  menu. The screens no longer carry a top bar of their own.
- **The instruction of the screen that is on is in the header, except on the game screen.** On the game screen, which has the progress bar, it sits under the bar: it carries `data-suite-instruction` in `index.html`, and `core.js` does not move it. Every
  screen has an instruction (the prompt that says what to do: "Mira la
  tecla F…"). The header's details row — the row the shared chrome draws
  under the brand, where the home page's greeting lives — carries it: the
  element is **moved** there, not copied, so there is one text on the
  screen and the person reads it in the same place every time. The
  greeting (the home page's) stays in the row but out of sight while
  another screen is on, so the header of an activity never shows what
  belongs to the menu.

The title is an **h2**, because the app's name is already the page's
**h1** (the header mount has `data-suite-heading`): one h1 per page. The
shared block styles the h1 of a subpage, so `styles.css` states the same
look for this h2 (and the `display:none` of the hidden block, which the
shared `display:flex` would otherwise beat).

## 3. Internationalization

Multilingual architecture shipped today with the **base pair**
`es`/`en` (Spanish, default and source of truth, and English). The
i18n runtime (`App.i18n`) is designed to support **N languages** — the
shapes that would change (`SUPPORTED`, the pre-paint detector,
`lang()`, `scripts/checks/check.js`, `sw.js#FILES`, the language selector
buttons) and the full step-by-step recipe live in [`i18n.md`](i18n.md),
which is the canonical reference for extending the app to additional
languages. Read it together with `spec.md` §6 (language policy) and
this section.

Same multi-file pattern as Apptonomia: `strings.es.js` and
`strings.en.js` each register one language via
`App.i18n.register(dict, 'es' | 'en')`; both files always load (see
`index.html`), and `App.i18n.locale()` decides which is active.
`scripts/checks/check.js` checks key parity between the two files (root app and
`legal/`). Brace placeholders (`'{n} times'`) are substituted in the `assets/js/` modules and `app.js`
with `.replace('{n}', value)`.

Common keys already registered in `core.*` in `assets/js/i18n.js` (don't
redefine them in `strings.<locale>.js`): `back`, `understood`, `listen`,
`listenInstructions`, `listenText`, `rest`, `dataProtection`.

The active language still defaults to the browser-detected one
(`i18n.js#detect`, mirrored pre-paint in `index.html` — see §2.5), but
it can be overridden manually: the "Idioma" row in the settings panel
(`#accessibility-settings`, `.btn-language` buttons, wired in `app.js`) and the
explicit selector in `legal/index.html` (`#btnLangEs`/`#btnLangEn`)
call `App.i18n.setLocale('es' | 'en')`. `setLocale` persists the choice
to `localStorage` (`teclatlon:locale`, read by `i18n.js#locale()` ahead
of detection) and reloads the page — there is no in-place re-render.

To add a new language: see [`i18n.md` §9](i18n.md) for the full
recipe. At a glance it means updating both `SUPPORTED` arrays
(`i18n.js` and the `index.html` pre-paint script) plus the internal
`lang()` map, `sw.js#FILES` and `VERSION`, adding `strings.<locale>.js`
and `legal/strings.<locale>.js`, adding the per-locale arrays in
`data.js`, and adding a `.btn-language` button in `index.html`.

---

## 4. PWA and service worker

- `sw.js` is **network-first with cache fallback** (not cache-first:
  that wording in older docs is wrong). The fetch handler hits the
  network first and mirrors the response into the SW cache, so the
  latest server version is authoritative whenever the device is
  online; the cache only kicks in when the network is unreachable.
- Contract when touching files:
  1. New file → add it to the `FILES` list.
  2. Any change to a cached file → bump `VERSION` (`teclatlon-vN`),
     otherwise users with the installed PWA won't receive the change.
     `VERSION` is the only knob that purges the old SW cache on next
     app open; without a bump, a redeploy stays invisible to clients
     that already have the SW installed.
- `manifest.json` uses a single SVG icon (`sizes: "any"`) — this is a
  desktop-only app, so there's no need for the 192/512 PNG set an
  iOS-home-screen target would require.

---

## 5. Verification

```bash
# Local server (either works; no build step)
python -m http.server 8080     # → http://localhost:8080/index.html
npx serve .

# Structural + i18n check (no npm install needed — stdlib only)
node scripts/checks/check.js
```

`scripts/checks/check.js` checks: every `.js` file parses, `strings.es.js` /
`strings.en.js` have matching keys (root app and `legal/`), every path
in `sw.js`'s `FILES` exists on disk, every `assets/js/` module is listed in `FILES`
(otherwise the app would work online and fail offline), and every `manifest.json`
icon exists. CI (`.github/workflows/validate.yml`) runs the same
command on every push and pull request.

Colour contrast and CSS tokens are not checked from this repo. The Miralante
suite measures them from its `contrast/` folder (outside teclatlon) with
`run-all.ps1` and `check-tokens.ps1`, which cover all 8 projects at once.
They are not in CI, they write into `sinonimia/` and free port 4173, so run
them only from the suite, never through `npm`.

Not yet automated (manual before shipping a change): a real-browser
walk through the name screen, each game mode (lessons, words, number
pad, all-keys challenge) and free writing, in both `es` and `en`,
verifying the physical-keyboard flow (no click-to-type), audio
buttons, and that "🗑️ Borrar mi progreso" actually resets state. See
`spec.md` for the full manual checklist and `§1.2` above for the
cross-browser expectation.

---

## 6. Deployment

See [`CI-CD.md`](../../CI-CD.md) for the operational
details (dashboard configuration, deploy warnings, SW note). TL;DR:
the repo root is the build output, a push to `main` triggers the
build via the Cloudflare Git connector, pull requests get an
automatic preview channel. A deploy — even to a preview channel — is
a network operation: ask before running one.

---

## 7. Other apps of the suite: real differences

Teclatlon is one of the apps of the Miralante suite (alongside
Apptonomia, Calculia, Okeymoney, Sinonimia and Memofun), all sharing
the accessibility-first / no-backend philosophy and the same Cloudflare
Workers (static assets) deploy. The canonical guide for the group lives in
[Apptonomia's `technical.md`](https://github.com/miralante/apptonomia/blob/main/doc/en/technical.md);
this section is the project-specific delta — the table below records
the **real** differences between this repo and the other apps of the
suite so you know what is shared, what is trimmed, and what is
intentionally different.

The other apps of the suite:

- **Apptonomia** (the reference, hub-and-spoke): `tools/<slug>/` per
  activity (~60), `settings/`, `about/`,
  `content/`, `legals/` shared.
- **Calculia** (hub-and-spoke, single domain): the closest in shape to
  Apptonomia, just narrowed to 12 math/logic activities in two
  sections.
- **Okeymoney*app of the suite to Teclatlon — both single-activity,
  both the closest app of the suite to Teclatlon — both single-activity, both
  trimmed `assets/js/`, both share the same Cloudflare Workers
  (static assets) shape, both commit a `wrangler.toml` with an
  `[assets]` binding (see the file-layout table below).
- **Sinonimia** (legacy flat layout): pre-pattern PWA, uses flat
  `css/` / `js/` / `img/` at the repo root instead of `assets/`, no
  `sw.js` / `manifest.json` (no PWA contract), a different
  `scripts/validar.js` instead of `scripts/checks/check.js`.

### What the four `assets/js/*` cores actually export

| Module | Teclatlon | Okeymoney | Apptonomia | Calculia | Sinonimia |
|---|---|---|---|---|---|
| `utils.js` (`shuffle, $, $$, reducedMotion`) | ✅ trimmed | ✅ full | ✅ full | ✅ full | n/a (flat `js/`) |
| `i18n.js` (`locale, setLocale, lang, register, t, pick, apply`) | ✅ trimmed + English identifiers (`SUPPORTED`, `DEFAULT_LOCALE`, `LOCALE_KEY`, `BCP47`, `LABEL`, `FLAG`) | ✅ full + BCP47/LABEL/FLAG | ✅ full | ✅ full | n/a |
| `tts.js` (`App.tts.speak`) | ✅ | ✅ | ✅ | ✅ | n/a |
| `storage.js` (`get/set/remove`) | ✅ trimmed (no multi-tool aggregation) | ✅ full + `clearAll` | ✅ full | ✅ full | n/a |
| `feedback.js` (`success, encourage, celebrate`) | ✅ trimmed (no `lockUntilAck`) | ✅ full | ✅ full | ✅ full | n/a |
| `dinero.js` / `money.js` (money domain) | ❌ trimmed (not used here) | ✅ `money.js` (fork of `dinero.js`) | ✅ `dinero.js` | ✅ `dinero.js` | n/a |

### File-layout differences (Teclatlon vs the rest)

| File / folder | Teclatlon | Okeymoney | Apptonomia | Calculia | Sinonimia |
|---|---|---|---|---|---|
| `index.html` at repo root (single-activity) | ✅ | ✅ | ✅ | ✅ | ✅ |
| `tools/<slug>/` per activity | ❌ trimmed | ❌ trimmed | ✅ (~60) | ✅ (12) | ❌ |
| `site/` landing | ❌ trimmed (none) | ❌ trimmed | ❌ (none) | ❌ (none) | ❌ |
| `settings/` (hidden route) | ❌ trimmed (reset is inline in `index.html`) | ✅ | ✅ | ✅ | ❌ |
| `about/`, `content/` | ❌ trimmed (none) | ❌ trimmed | ✅ | ❌ | ❌ (`about/` only) |
| `legal/` (data-protection page) | ✅ | ✅ | ✅ | ✅ | ❌ |
| `assets/css/{tokens,base,components}.css` | ✅ | ✅ | ✅ | ✅ | ❌ (flat `css/styles.css`) |
| `assets/fonts/` (Atkinson + Nunito) | ✅ | ✅ | ✅ | ✅ | ❌ |
| `assets/img/logo.svg` | ✅ | ✅ | ✅ | ✅ | ✅ (`assets/img/logo.svg`) |
| `scripts/checks/check.js` (no deps, Node stdlib) | ✅ N-locales | ✅ N-locales | ✅ sprawling (`tools/`, …) | ✅ with catalog-parity lock | ❌ `scripts/validar.js` |
| `scripts/checks/check.js` identifier language | English | English | Spanish (older convention) | English | Spanish (different file) |
| `sw.js` (network-first PWA with cache fallback) | ✅ | ✅ | ✅ | ✅ | ❌ |
| `manifest.json` (single SVG icon) | ✅ | ✅ | ✅ (also had PNG raster) | ✅ (SVG only) | ❌ |
| `_headers` (CSP + Permissions-Policy + CORP + COOP + Upgrade-Insecure-Requests) | ✅ | ✅ | partial (no CSP) | ✅ | ✅ (with CSP) |
| `404.html`, `robots.txt`, `sitemap.xml` | ✅ (served via `wrangler.toml`'s `not_found_handling`; a bare 404 with no `wrangler.toml`, verified in prod) | ❌ (Okeymoney depends on `wrangler.toml`'s `not_found_handling`) | ❌ (`quick-guide.md`) | ✅ | ❌ |
| `wrangler.toml` | ✅ (`[assets] directory = "."`, `not_found_handling = "404-page"`, Workers + static assets, committed — added after `_headers`' CSP fix surfaced the missing-404 gap) | ✅ (`[assets] directory = "."`, Workers + static assets, committed) | ❌ | ✅ | ✅ (kept on purpose, Pinned name) |
| `_redirects` | ❌ absent (no SPA in the suite — every page is its own URL; see [§8.5](#85-what-is-forbidden-across-the-suite) below) | ❌ | ❌ | ❌ | ❌ |
| `package.json` | ✅ dev/test tooling | ✅ dev/test tooling | ✅ dev/test tooling | ✅ dev/test tooling | ✅ dev/test tooling |

### Where the differences are documented

| Decision | Where Teclatlon explains it |
|---|---|
| "No landing page, no per-tool routing, no `/settings/`" | This file §2 and `CLAUDE.md` §4.2 |
| "`tools/<slug>/` per activity was deliberately dropped" | This file §2 "Architecture" paragraph |
| "`assets/js/` trimmed to what this single activity actually uses" | This file §2.1 "shared core" and `CLAUDE.md` §5.6 |
| "Why `wrangler.toml` exists, no `_redirects`" | [`CI-CD.md`](../../CI-CD.md) "Why `wrangler.toml`?" and "Why no `_redirects`?" |
| "Cross-repo suite pattern, what is forbidden across all apps" | [§8.5 below](#85-what-is-forbidden-across-the-suite) |
| "How to migrate the rare SPA-merge leftover if it shows up" | [§8.5 below](#85-what-is-forbidden-across-the-suite) |
| "Bilingual by default (`es` + `en`); how to add a third language" | [`i18n.md`](i18n.md) |
| "Zero mentions of disability / occupational therapy / minors in user-facing files" | [`spec.md`](spec.md) §4 and `scripts/checks/check.js` §5 |

If any of those "trimmed" or "absent" items above looks like a bug to
you, check the cited source before re-adding it: most are
documented fork decisions, not oversights.

---

## 8. Suite pattern — how every app of Miralante is built

> 🌐 **Other language:** [Spanish](../es/tecnico.md#8-patrón-de-la-suite-cómo-se-construye-cada-app-de-miralante)

This section is the **canonical, cross-project guide** for how
every app of the [Miralante suite](https://apptonomia.uk) is
built and maintained. It is the source of truth that overrides
any single repo's `technical.md` / `tecnico.md` when they
disagree, because the goal is to keep the seven sibling apps
(Apptonomia, Calculia, Memofun, Okeymoney, Sinonimia, Teclatlon,
Routime) consistent: same shape, same conventions, same
deploy, same i18n, same offline behaviour.

A change to this section is a **suite-wide change** and must be
applied to every repo. A change to a project's other sections
in this file is project-specific and stays there.

> **Source of truth for product rules** in this repo:
> [`spec.md`](spec.md).
> **Source of truth for i18n**: [`i18n.md`](i18n.md).
> This section does **not** redefine those; it codifies the
> pattern they all share.

### 8.0 The pattern in one paragraph

Every app of the Miralante suite is a **static, dependency-free,
offline-first PWA** built from the same minimal skeleton:

1. A small set of **standalone HTML pages** at the repo root
   (one activity) or under `tools/<slug>/` (multi-activity hubs).
2. Every page is a **real, navigable URL** — there is **no SPA
   routing**, no in-page view switching, no `pushState`. Each
   page reloads on entry; navigation between pages is a normal
   `<a>` click.
3. Hidden routes (`about/`, `legal/`, `config/`) share
   the same shape: `index.html` + `styles.css` + `strings.<locale>.js`
   pair, with **interlinking in the footer** so any of them is
   one click away from any other.
4. A **service worker** (`sw.js`, network-first) caches the shell
   (`FILES` list, bumped `VERSION`) so the app works offline.
5. **No app build step or runtime package dependencies.** The root
   `package.json` contains only development test tooling and is excluded
   from published assets. The repo root is the deploy output.

### 8.1 The standalone-page shape

This is the pattern every hidden route and every public route
follows. The shape is identical across the suite; only the
contents change.

#### 8.1.1 The five-folder skeleton

Every app exposes the same five folders:

```
<app>/
  index.html              # Public entry point (the activity)
  app.js                  # Logic
  data.js                 # Locale-neutral layouts + per-locale content
  strings.es.js           # Spanish UI text (source of truth)
  strings.en.js           # English UI text
  styles.css              # App-specific styles
  assets/
    css/{tokens,base,components}.css
    fonts/                # Self-hosted Atkinson Hyperlegible + Nunito
    img/                  # App icon + decorative imagery
    js/{utils,i18n,tts,storage,feedback}.js
  about/                  # Hidden route: presentation
    index.html
    styles.css
    strings.es.js
    strings.en.js
    index.html
    styles.css
    strings.es.js
    strings.en.js
  legal/                  # Data-protection page (linked from the footer)
    index.html
    styles.css
    strings.es.js
    strings.en.js
  config/                 # Settings (only on apps that need it)
    index.html
    app.js
    styles.css
    strings.es.js
    strings.en.js
  manifest.json
  sw.js
  _headers
  404.html
  robots.txt
  sitemap.xml
```

Single-activity apps (Teclatlon, Okeymoney) put `index.html` at
the repo root. Multi-activity apps (Apptonomia, Calculia) put
`tools/<slug>/index.html` per activity; the four hidden folders live at the repo root.

#### 8.1.2 The HTML shell of a standalone page

Every standalone page opens with the same boilerplate. Below,
the **template**; deviations are called out where they apply.

```html
<!DOCTYPE html>
<html lang="es" data-i18n-title="pageTitle">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Teclatlon — Sobre este proyecto</title>
  <!-- Hidden route: not linked from the main menu and should not be
       indexed. Aimed at anyone who wants to know what Teclatlon is:
       families, professionals, journalists, funders, contributors. -->
  <meta name="robots" content="noindex, nofollow">
  <meta name="description" content="…">
  <meta name="theme-color" content="#FAF7F2">
  <link rel="stylesheet" href="../assets/css/tokens.css">
  <link rel="stylesheet" href="../assets/css/base.css">
  <link rel="stylesheet" href="../assets/css/components.css">
  <link rel="stylesheet" href="styles.css">
  <link rel="stylesheet" href="../assets/css/locale-picker.css">
</head>
<body>
  <div class="container {legal|about}">
    <header class="header-{legal|about}">
      <!-- Language is a first-level control in the header, not a
           sub-item of the settings drawer: the shared component mounts
           inside .suite-controls and the gear is inserted on its own,
           right behind it. There is no language button in the HTML. -->
      <div class="suite-controls">
        <div id="locale-picker"></div>
      </div>
      <img src="../assets/img/logo.svg" alt="" width="80" height="80"
           class="logo-{legal|about}">
      <h1>…</h1>
      <p class="motto" data-i18n="tagline">…</p>
      <p class="intro" data-i18n="lead">…</p>
      <nav class="index">…optional, only on long pages…</nav>
    </header>

    <main class="stack-column">
      <section class="card">…</section>
    </main>

    <footer class="footer-{legal|about}">
      <a class="btn btn-secondary-plain" href="../"
         data-i18n="footerActivities">Ir a la aplicación</a>
      <a class="btn btn-secondary-plain" href="../legal/"
         data-i18n="footerDataProtection">Protección de datos</a>
      <a class="btn btn-secondary-plain" href="../about/"
         data-i18n="footerAbout">Sobre este proyecto</a>
      <a class="btn btn-secondary-plain" href="../config/"
         data-i18n="footerSettings">Ajustes</a>
    </footer>
  </div>

  <script src="../assets/js/utils.js"></script>
  <script src="../assets/js/i18n.js"></script>
  <script src="strings.es.js"></script>
  <script src="strings.en.js"></script>
  <!-- The dropdown needs its config BEFORE the component. Both
       are deferred, and deferred scripts run in document order, so
       listing them in that order is enough. Assets are served no-cache, so no version token is needed. -->
  <script src="../assets/js/locale-picker-config.js"></script>
  <script src="../assets/js/locale-picker.js" defer></script>
  <script>
    /* Register the SW from this entry point so it is active for any
       later navigation, matching what the main index.html and the
       other standalone pages already do. */
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('../sw.js').catch(function () {});
    }
  </script>
</body>
</html>
```

**Notes:**

- `data-i18n-title="pageTitle"` on `<html>` lets `assets/js/i18n.js`
  fill `document.title` during `init()`. The hardcoded `<title>`
  is the fallback the browser tab would show before i18n.js
  executes (and the SW cache fallback).
- The page's own class on the `<div class="container …">` wrapper
  is what the page-specific `styles.css` scopes its rules under
  (`legal-page`, `about-page`, `team-page`). No more `.sp-*`
  ancestor prefixes (those were a SPA-merge leftover, retired in
  2026-09; see `git log`).
- The footer is **always** the same five links (in the same
  order) on `about/` and `legal/`. `config/` gets a
  stripped footer that only returns to the SPA. The app root
  (`index.html`) does **not** render this footer (it has its own
  footer with the reset button and the data-protection link —
  see §2 above).

#### 8.1.3 The strings pair

Each standalone folder ships its own `strings.es.js` /
`strings.en.js`. They follow the **flat-key, IIFE-register**
pattern; `scripts/checks/check.js` extracts the dictionary via
`vm.createContext` with a stub `App.i18n.register` and enforces
key parity between locales.

```javascript
/* legal/strings.es.js — page text (ES). */
(function () {
  'use strict';
  App.i18n.register({
    pageTitle: 'Protección de datos',
    pageDescription: 'Teclatlon: qué datos guarda, dónde y por qué. …',
    routeNotice: 'Esta página no se enlaza desde la aplicación. …',
    tagline: 'Sin registro. Sin cookies. Sin analítica.',
    lead: 'Teclatlon no pide tus datos personales. …',
    navResponsible: 'Quién trata tus datos',
    navData: 'Qué guardamos',
    /* …more keys… */
    footerActivities: 'Ir a la aplicación',
    footerAbout: 'Sobre este proyecto',
    footerSettings: 'Ajustes'
  }, 'es');
})();
```

Keys are flat (no `legal.pageTitle` style namespacing); the page
**is** the namespace, because the file lives in its own folder.
Common keys (`core.back`, `core.listen`, `core.dataProtection`)
already ship in `assets/js/i18n.js` and are not redefined here.

#### 8.1.4 The standalone stylesheet

Each standalone folder ships its own `styles.css`. It is **the
old `assets/css/subpages.css` split per page**, with the
`.sp-legal` / `.sp-about` ancestor prefixes dropped (they were
a SPA-merge leftover). The page wrapper class
(`<div class="legal-page">`, `<div class="about-page">`, etc.)
is what the CSS scopes under:

```css
.legal-page { max-width: 880px; }
.legal-page .cabecera-legal { … }
.legal-page .index a { … }
.legal-page section { … }
```

Do **not** introduce per-page classnames that collide with the
shared components (`base.css` already defines `.header`,
`.motto`, `.index`, `.btn`, `.card`, `.stack-column`, …). When the
standalone page needs a different look, scope the rule under
the page class — never under a generic `.header` or `.index`.

### 8.2 The shared core

Every app of the suite ships the same six files under
`assets/js/`, in the same load order, with the same exported
shape. Trimming is allowed; **adding** functionality back is
forbidden unless it serves a concrete need (the trimming notes
in §2.1 above are the canonical rationale).

| Module | Surface | Required by |
|---|---|---|
| `utils.js` | `App.utils.shuffle / $ / $$ / reducedMotion / wakeLock` | every page |
| `i18n.js` | `App.i18n.{locale, setLocale, lang, register, t, pick, apply, SUPPORTED, DEFAULT_LOCALE, LABEL, FLAG}` | every page |
| `tts.js` | `App.tts.speak` | only pages that read aloud (most do) |
| `storage.js` | `App.storage.{get, set, remove}` | only pages that read or write `localStorage` (`index.html`, `config/`) |
| `feedback.js` | `App.feedback.{success, encourage, celebrate}` | only the activity's code (`assets/js/` and `app.js`) |

The load order is `utils.js → i18n.js → tts.js → storage.js →
feedback.js → strings.<locale>.js → data.js → app.js`. `i18n.js`
must load **before** `tts.js` and `feedback.js`, which read the
active language.

Both `strings.es.js` and `strings.en.js` always load (they're
not gated by `locale`); `App.i18n.locale()` decides which one
is active. The locale picks itself from
`localStorage['teclatlon:locale']` first, then
`navigator.language` (`'es'` fallback).

### 8.3 The PWA contract

The service worker is **network-first, cache-fallback**, declared
in `sw.js` and committed next to `manifest.json`. The contract:

```javascript
var VERSION = 'teclatlon-vN';
var FILES = [
  './index.html',
  './404.html',
  './manifest.json',
  './app.js',
  './data.js',
  './strings.es.js',
  './strings.en.js',
  './styles.css',
  /* one entry per file in the app shell, including every
     standalone page's index.html, styles.css and
     strings.<locale>.js pair */
  './legal/index.html',
  './legal/styles.css',
  './legal/strings.es.js',
  './legal/strings.en.js',
  /* …about/, config/ likewise… */
  './assets/css/tokens.css',
  './assets/css/base.css',
  './assets/css/components.css',
  './assets/fonts/…woff2',
  './assets/js/utils.js',
  './assets/js/i18n.js',
  './assets/js/tts.js',
  './assets/js/storage.js',
  './assets/js/feedback.js',
  './assets/img/logo.svg'
];
```

Two rules govern changes to `FILES`:

1. **New file → add it to `FILES`.** The `install` handler
   puts each file individually (never `cache.addAll`, which
   aborts on the first failure and bricks the cache for
   everyone).
2. **Any change to a cached file → bump `VERSION`**
   (`'teclatlon-vN'` → `'teclatlon-vN+1'`). Without the bump,
   an offline user is stuck on the old version forever,
   because the `activate` handler only purges caches with a
   different name.

`scripts/checks/check-version-bump.js` enforces (2): it
`git show HEAD:sw.js` to see what `VERSION` was at the last
commit, compares against the current `VERSION`, and checks
that `FILES` and the diff against HEAD agree. If they don't,
the script fails and the `cache-bump` CI job fails too.

Every standalone page also runs
`navigator.serviceWorker.register('../sw.js')` from its inline
script, so a direct visit to `/legal/` or `/about/`
primes the SW for the SPA root the same way `index.html` does.

### 8.4 i18n invariants

These are non-negotiable across the suite. A locale change is
incomplete until **every** file in this list is updated:

1. `assets/js/i18n.js#SUPPORTED` and `#DEFAULT_LOCALE`.
2. `assets/js/i18n.js#BCP47` mapping (for `speechSynthesis`
   voice selection).
3. The pre-paint detector in `index.html` (the inline
   `<script>` that picks the locale before first paint — see
   §2.5 above).
4. `strings.<locale>.js` and every per-folder
   `strings.<locale>.js` pair (`legal/`, `about/`,
   `config/`).
5. `data.js`: every locale-split array
   (`DATA.lessons.<locale>`, `DATA.words.<locale>`,
   `DATA.templates.<locale>`, `DATA.numpadSteps.<locale>`).
6. `sw.js`: add the new `strings.<locale>.js` files to
   `FILES` and bump `VERSION`.
7. `scripts/checks/check.js`: the parity check works in N locales
   with no code change (it picks up every
   `strings.<locale>.js` pair via `fs.readdirSync`); confirm
   the script still passes after the locale is added.

The full step-by-step recipe (with example code) is in
[`i18n.md`](i18n.md).

### 8.5 What is **forbidden** (across the suite)

These are anti-patterns observed at some point and explicitly
retired; the commit history is the source of truth for each
retirement. The rule is "if you find yourself reaching for one
of these, stop and re-read this section".

- **No SPA / no `pushState` / no `view-*` sections.** Every
  page is its own URL. Do not merge `legal/`, `about/` into `index.html` as hidden sections, even with a
  redirect shim. This was tried in 2026-09 (`spa: merge`) and
  reverted in the same release; see `git log` for the lessons
  learned. Navigation between pages must always be a real
  `<a>` click, and every hidden route must be one click away
  from any other via the shared footer.
- **No `App.goLegal` / `App.goAbout` / `view-legal` /
  `view-about` / `sp-legal` / `sp-about` / `sp-idioma` /
  `subpages.css`.** These all belong to the retired SPA-merge
  model.
- **No `_redirects` SPA catch-all.** Cloudflare rejects it
  as a loop; documented in `CI-CD.md` and in the deploy
  recipe.
- **No `data-app-blocked="mobile"` flash.** The pre-paint
  script is a single inline `<script>` in `<head>`; do not
  split it into a separate `.js` (CSP `script-src 'self'`
  would still allow it, but the synchronous timing guarantee
  only holds for inline scripts in the head).
- **No app runtime dependencies.** The root `package.json` contains
  development and CI test tooling only. `.assetsignore` excludes the
  package manifests, `node_modules/`, tests and scripts from uploaded
  assets.
- **No JS CDNs.** All fonts, icons and JS ship in `assets/`.
- **No ES module imports** (`<script type="module">`). The
  app must work from `file://` for offline use; ES modules
  break that.
- **No real-time database, no login, no cookies, no
  analytics.** Persistence is `localStorage` only.
- **No tappable on-screen keyboard** in apps that target the
  physical computer keyboard (Teclatlon, Okeymoney's typed
  amounts, Sinonimia's typed words). The on-screen keyboard
  is decorative only.

### 8.6 Validation checklist

Run this on every PR that touches any of the surface files
(`*.html`, `*.js`, `*.css`, `sw.js`, `manifest.json`, `data.js`):

```bash
npm install                         # once, to install Playwright
npx playwright install chromium     # once, to install Chromium
npm run test:ui                     # all UI flows must pass
node scripts/checks/check.js               # must report OK (N checks, no failures)
node scripts/checks/check-version-bump.js  # must pass and confirm the bump when needed
```

These three checks are mandatory before pushing.

Then open the affected pages in a browser at
`http://localhost:<port>/<route>` and walk through the manual
smoke:

- `index.html` boots into the name screen or the menu depending
  on saved state; `localStorage` roundtrip works; the "🗑️
  Borrar mi progreso" button resets both the data and the UI.
- `/legal/` loads with the localized h1, tagline and footer;
  the language switcher toggles `lang`, `document.title` and
  every `data-i18n` text without a stale flash.
- `/about/` likewise; their footer links navigate
  to each other and to `/legal/` and `/config/` without reloads
  before the SW primes.
- `/config/` lists the saved state and its two reset buttons
  work (two-step confirm).
- Refresh once after first load and verify
  `navigator.serviceWorker.controller` is non-null.

If any of the above fails, the change does not match the suite
pattern and must be revised before landing.

### 8.7 Cross-repo differences (what this section does **not** cover)

Every app is a single-activity variant of the pattern above.
The per-app differences — what is shared with the suite, what
is trimmed, and what is intentionally different — are
documented in each repo's `technical.md` § "Other apps of the
suite: real differences" (the project-specific delta). Use
that section to decide whether a deviation in one repo is
intentional before copying it to another.

This canonical section lives in **every repo's**
`technical.md` / `tecnico.md`, kept in sync. If you change it
in one repo, mirror it across the others in the same PR.

### 8.8 See also

- §2 above — Teclatlon-specific recipes and contracts that
  build on this pattern.
- [`i18n.md`](i18n.md) — how to add a new language while keeping
  the i18n invariants intact.
- [`CI-CD.md`](../../CI-CD.md) — deploy and SW/header
  contracts at the Cloudflare Workers level.
- [`spec.md`](spec.md) §"Mandatory rule" — the accessibility and
  no-clinical-mention invariants every page must respect.

---

## 9. License

GNU AGPL v3.0. See [`LICENSE`](../../LICENSE).

## Compact application header

The main header follows Memofun: a 44px app icon (32px below 650px),
a Nunito brand title at 28px (22px on mobile), suite attribution and aligned
utility controls. It uses an 8px vertical inset and a 6px row gap. Supporting
copy uses regular weight; any star counter stays compact. Header language buttons, where present,
show full names on desktop and ES/EN on mobile, with full accessible names.
Teclatlon keeps its keyboard controls and settings; Enroca keeps its navigation
and settings. These header styles do not change activity controls.
