# Technical information

> Documentation for developers who want to understand, maintain or extend Teclatlon.

| Document | What it contains | When to read it |
|---|---|---|
| [`doc/en/spec.md`](spec.md) | Product scope, audience and non-negotiable rules | When changing what the app does or for whom |
| [`doc/en/technical.md`](technical.md) (this) | Architecture, shared core, contracts and development recipes | When modifying the codebase |
| [`doc/en/i18n.md`](i18n.md) | How to add a new supported language | When adding a translation |
| [`doc/en/product.md`](product.md) §2 | "Computer only" rule, mobile-blocker gate | When touching the on-screen keyboard or the gate |
| `CLAUDE.md` at the repo root | Operational workflow for AI agents | Only when an AI agent performs a change |
| `git log` | Project history | When asking "why" about a past decision |

Each subject has one canonical source: product in `spec.md`, technical matters in this document, i18n in `i18n.md`. The closed project roadmap lives in `git log`. `CLAUDE.md` only defines the workflow for AI agents and does not redefine these rules.

---

## 1. Non-negotiable technical constraints

The common ones are in §C. What belongs to this app:

- **ES5 style**: `var`, classic functions and self-invoking functions with `'use strict'`. Identifiers and comments are in
  English; the texts, in their own language.
- **Computer keyboard only.** The one on the screen is decorative ([`product.md`](product.md) §2).

### 1.1 Hosting and deployment

It is in [`CI-CD.md`](../../CI-CD.md): how it is published, the headers and the cache.

### 1.2 Browsers

The on-screen keyboard, the hand guide and `keydown` must work in Chromium, Firefox and WebKit on a desktop. Touch
emulation is out of scope.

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
`.locale-settings-trigger` gear icon in the header — see design.md §1) is read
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

It is in [`i18n.md`](i18n.md): how the language is chosen, which files there are and how to add another one. The numbers in a sentence are replaced in
the code with `.replace('{n}', value)`. The content of `data.js` is split by language.

## 4. PWA and service worker

The contract (`FILES`, `VERSION` and the network-first strategy) is in [`CI-CD.md`](../../CI-CD.md). `manifest.json` has a single SVG icon: the app is for
desktop only.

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

It is in [`CI-CD.md`](../../CI-CD.md): how it is published, the headers and the cache.

## 7. Other apps of the suite: real differences

What Teclatlon does differently is on purpose. The shapes of each app are in `apptonomia/doc/en/app-types.md`.

| Difference | Where it is explained |
|---|---|
| A single purpose: there is no `tools/<slug>/` | §2 |
| `assets/js/` cut down to what this app uses | §2.1 |
| The app is blocked on a phone or a tablet | §2.5 |
| A session counts practice time, not clock time | §2.6 |

<!-- suite:technical:begin -->
## C. Common technique of the suite

This block is the same in every app and is locked: it is changed in
`apptonomia/doc/templates/doc/en/technical.md` and replicated. What an app does differently is in the rest of
this document, with the reason.

### C.1 The shape

- Every app is a **static site**: HTML, CSS and JavaScript with no frameworks and no build step. The root of
  the repository is what gets published.
- **Every page is a real address.** Navigation uses `<a>` links. The inner screens of a single-page app follow
  the contract in `apptonomia/doc/en/single-page-app.md`.
- `about/`, `legal/`, `celebration/` and `404.html` have the same shape in all of them. There is no settings
  page: the settings and the data deletion are in the gear drawer.
- The type of the app is `shape`, in `app.config.json`; `check-shape.js` checks what it requires.

### C.2 The shared code

- A component that two apps use is defined **once** in `apptonomia/scripts/suite/` and copied. The copy is never
  edited by hand: `scripts/checks/suite.lock.json` holds its record and the lint fails if it changes.
- There are two kinds of copy: the whole file, and the block between the `suite:<name>:begin` and
  `suite:<name>:end` markers. What is outside the markers belongs to the app.
- Scripts are classic and hang from `window.App`. The load order is part of the contract: first the core, then
  the texts, then the data and last the logic.

### C.3 Data on the device

- Only `localStorage`, `sessionStorage` or IndexedDB. No server, no accounts and no cookies.
- Every key carries the app's own prefix. The deletion is limited to that prefix;
  `localStorage.clear()` is never used, because it would delete data of others.
- What is saved and what is not is decided in [`spec.md`](spec.md) §2.4.

### C.4 What is not done

| No | Why |
|---|---|
| Run-time dependencies. `package.json` only has test tools | The app has to keep working without maintenance |
| Resources from other domains: CDN, fonts, analytics or APIs | Privacy and offline use |
| ES modules (`<script type="module">`) | The app can be opened from `file://` |
| Merging `about/` or `legal/` into `index.html` | It was tried and withdrawn: it broke the navigation |
| Interface text inside the HTML or the logic | It goes in `strings.<locale>.js` |
| Repeating `i18n.md` or `CI-CD.md` here | Two copies end up saying different things |

### C.5 Browsers

The current versions of Chrome, Edge, Firefox and **Safari, on iPhone and iPad too**. A feature Safari does not
have needs an alternative that does the same.

### C.6 Before calling a change done

`npm run lint` while editing and `npm run validate` before integrating. Then open in the browser what was
touched.
<!-- suite:technical:end -->

## 9. License

GNU AGPL v3.0. See [`LICENSE`](../../LICENSE).
