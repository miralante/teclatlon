# Product specification

> Canonical source for product scope, audience and non-negotiable rules.
> Technical architecture lives in [`technical.md`](technical.md).

## 1. What Teclatlon is

A free, static, single-purpose web app that teaches touch-typing on the
**physical computer keyboard**: finger placement, letter-by-letter lessons
in a fixed order, a words game (including the person's own name), a
number-pad game, an "all keys" challenge, a free-writing mode that
reads back what was typed, and a dictation mode that speaks random
letters for the learner to type.

Teclatlon is part of Apptonomia, a broader occupational-therapy
activity suite, where this used to be one activity among many. It keeps
Apptonomia's accessibility-first design language (Easy Reading, no
pressure, high contrast, large touch targets) because that design also
serves anyone learning to type for the first time — not only the
audience Apptonomia was built for.

## 2. Audience

Anyone learning to type on a computer keyboard: children, beginners, and
in particular people who benefit from Easy Reading, no-pressure pacing
and predictable, uncluttered screens. Usable **autonomously**, without a
teacher or family member sitting next to the learner.

**Computer only.** There is no touch/tap input mode. The on-screen
keyboard is always decorative (`pointer-events: none`); the only real
input is a physical keyboard. Do not add a tappable mobile-keyboard mode
back — that scope was deliberately dropped when this project was split
out of Apptonomia. If the page is opened on a phone or tablet, the app
shows a full-screen notice explaining that a physical keyboard is
needed and why the on-screen keyboard cannot be tapped (see
[`technical.md` §2.5](technical.md)).

## 3. Non-negotiable principles

Cognitive accessibility is a guiding principle: every piece of content
follows **easy-read** guidelines and the **UNE 153101:2018 EX**
(Spanish easy-read standard), aligned with Inclusion Europe's European
guidelines. Comprehension outweighs technical accuracy expressed with
difficulty.

1. **Autonomy** — usable without a professional or family member present.
2. **No pressure** — no timers, no negative scoring, no "game over".
   Mistakes get an encouraging message and unlimited retries.
3. **Privacy** — no login, no cookies, no analytics, no server. The only
   persisted data (progress, optional name) lives in this browser's
   `localStorage` and never leaves the device. See [`legal/`](../../legal/index.html).
4. **Easy Reading** — short sentences, one idea per sentence, plain
   language, no clinical or technical jargon in anything the learner reads.
5. **Accessibility** — buttons ≥ 64×64 px, spacing ≥ 16 px, WCAG AA
   contrast, full keyboard navigation, ARIA on icon buttons and feedback
   zones, respects `prefers-reduced-motion`.
6. **Sober technology** — HTML5 + CSS3 + vanilla JavaScript, no
   frameworks, no build step, no npm dependencies, offline-first PWA.
7. **Full-keyboard proficiency** — every activity practices with the
   *complete* keyboard of the currently selected layout (every letter,
   every number when the layout shows them, the space bar, and the
   numpad when it's visible). The goal is for the learner to reach
   genuine touch-typing skill and improve their neuromotor accuracy
   and speed across the whole keyboard, not just the home row or the
   letters introduced in a single lesson. Per-activity design choices
   (placement, step-by-step lessons, words, numbers, all-keys
   challenge, free writing, dictation) must add up to that coverage; a lesson
   that only ever drills the new letters it introduces is incomplete.
   See [`technical.md` §"Sequence-game engine"](technical.md) for
   the runtime hook (`buildLessonReview` in `assets/js/modes.js`) that appends a
   review step at the end of each lesson so the accumulated coverage
   is enforced at play time.
8. **Persuasive communication in service of learning** (closed list
   in §3.7 below) — Teclatlon is a practice tool, not a consumer
   product. The motivation to practice must be **intrinsic** (the
   satisfaction of getting better at typing), never **extrinsic** or
   based on pressure. The market patterns that rely on scarcity,
   comparison or fear of losing **must not** appear anywhere in the
   app. This rule is suite-wide and shared with Apptonomia, Calculia,
   Okeymoney, Sinonimia, Memofun and Routime; the concrete list is
   the same across the seven projects.

### 3.7 The closed list of forbidden patterns

The following patterns are part of the "pressure" Teclatlon disowns
and **must not** appear anywhere in the app:

- **Scarcity**: "Only 1 left!", "Last chance", "Hurry", countdown
  timers, lessons or words that disappear.
- **False urgency**: timers, races, "finish quickly", punishing
  slowness. Connects to principle 2 of §3 ("No pressure") and to §5
  below.
- **Social proof turned into pressure**: leaderboards, ranks,
  "others have already typed this" as social pressure, global
  counters like "1,234 people have completed this lesson".
- **Sunk-cost / FOMO**: "you'll lose your progress if you stop",
  "don't lose your streak", forced retention messages, "we miss
  you" notifications.
- **Manipulative reciprocity / dark patterns**: forced signups,
  pre-checked boxes, hidden costs, fake alerts, deceptive
  confirmations (a "no" button that actually logs the user out or
  wipes their progress).
- **Exploitative loss aversion**: "you had 5 ⭐, you lost 2". Stars
  and progress **only grow**, never shrink as punishment (see
  principle 2 of §3 "No pressure").

The default tone in Teclatlon is **calm and predictable**: the
person practices because the activity is engaging, not because we
are pushing them. When a pattern from this list shows up in a
product or UI proposal, it is rejected by default; any exception is
discussed in a PR with an explicit rationale.

## 4. Mandatory rule: zero mentions in the user-facing product

**No text the end user sees may mention, directly or indirectly,
intellectual disability, occupational therapy, minors, children, or
equivalent expressions** ("cognitive difficulties", "special needs",
"different abilities", "underage", etc.). This includes everything
visible in the interface: `index.html`, `app.js`, `data.js`,
`strings.<locale>.js`, and `legal/`. The reason is exactly the one
from §1 and §2: that nobody who uses the app feels singled out,
inferior, or discriminated against by what the app itself says about
them.

Where it applies and where it doesn't:

- **It applies** to everything the end user sees: titles, meta
  descriptions, buttons, labels, messages, icon alt text, footers.
- **It doesn't apply** to the project's internal documentation (this
  document, `README.md`, `CONTRIBUTING.md`, `CLAUDE.md`): those files
  are read by whoever maintains or contributes to the project, not by
  the end user, and that's exactly where the product's real objective
  must be explained (see §2 and §3).

This rule is checked automatically: `node scripts/checks/check.js` fails if
any of those terms show up in the files the end user sees.

### 4.1 Public-facing wording: "usuario/persona tipo" euphemism

**Interface rule (for agents and people):** the end user has an intellectual disability. The words "discapacidad intelectual" and "intellectual disability" must not appear in any text the user can see or hear: UI, `strings.*.js`, `about/` and `legal/` pages, settings, error messages, visible titles and metadata, alt text, text-to-speech and activity content. Those surfaces use only the euphemism "usuario/persona tipo". Apply this whenever product is created or changed; internal documentation uses the real term.

**Product orientation:** the product is built for people with intellectual disability. Every decision on content, navigation, reading and accessibility is first judged by whether that person can understand and use it autonomously.

When presenting Teclatlon to **the general public** (press, talks,
public READMEs that anyone can read, the metaproject landing at
`apptonomia.uk`, social media copy, marketing material), the term
**"intellectual disability" / "discapacidad intelectual"** must not be
used as a way to describe the audience of the app — even when the
surrounding text would otherwise be public. The accepted euphemism for
that audience in those surfaces is **"usuario/persona tipo"** (plural
"usuarios/personas tipo"), used as a generic profile marker, not as a label
for any real person.

Where the euphemism applies and where it doesn't:

- **Applies** to any text that anyone outside the project can read
  without authentication: `README.md`, `README.es.md`, the portal at
  `apptonomia.uk`, public talks, social media copy, press notes,
  marketing material. In these surfaces, refer to the audience as
  "el usuario/persona tipo" or "los usuarios/personas tipo" of the app.
- **Does NOT apply** to this repo's internal documentation
  (`CLAUDE.md`, `doc/en/spec.md`, `doc/es/spec.md`, `technical.md`,
  [`roles.md`](roles.md), `CONTRIBUTING.md`, `CONTRIBUTING.es.md`) —
  those files are read by maintainers and contributors, and
  "intellectual disability" / "discapacidad intelectual" remains the
  canonical term there, because the project needs an explicit,
  unambiguous explanation of its real objective for whoever maintains
  it.
- **Does NOT apply** to project content that names a clinical concept
  by its real-world name (e.g. a lesson that references a real
  bureaucratic procedure related to disability): that is content, not
  labelling of an audience.
- **Does NOT apply** to the UI of the app itself: §4 above continues
  to forbid **any** mention, including "usuario/persona tipo", in
  `index.html`, `app.js`, `data.js`, `styles.css`,
  `strings.<locale>.js`, `legal/`, and any other user-facing surface.
  The euphemism is for the outside world, not for what the visitor
  reads on the site.

Rationale: presenting the project's real objective in maintainer docs
is useful and necessary; presenting it in marketing or landing
surfaces is neither necessary nor respectful of the audience —
"usuario/persona tipo" lets public material describe what the app is for
(who the typical profile is) without publicly naming a clinical group.

## 5. Accessibility rules (mandatory for any UI change)

1. Easy Reading: short sentences, one idea per sentence.
2. Buttons ≥ 64×64 px, spacing ≥ 16 px.
3. High contrast (WCAG AA minimum, AAA whenever possible) — see
   `apptonomia/doc/en/guia-de-cumplimiento.md` §2 for the AAA criteria
   this project honours and why full AAA conformance is not feasible
   for a web app.
4. Audio only where the activity design calls for it (🔊 button +
   `App.tts.speak()`), not a blanket rule for every text.
5. No pressure: no timers, negative scoring, or "game over".
6. Positive reinforcement on success: `App.feedback.success()`.
7. Respect `prefers-reduced-motion`.
8. Complete keyboard navigation.
9. ARIA on icon buttons and feedback zones.
10. Maximum 4–6 options per screen.
11. Socratic pacing on mistakes: encouragement, never punishment
    (`App.feedback.encourage()`), unlimited retries.
12. Gradual progression: each lesson changes only one variable at a time.

## 5.1 Accessibility & game settings panel (mandatory)

Every configuration lives in `state.options` (localStorage) and is
applied at startup (`applyOptions()` in `assets/js/settings.js`). The help
options are off by default, except key sound and finger text, which start
on: each person decides what helps them.

The panel is a lateral drawer (`#accessibility-settings`), opened from a gear
icon (`.locale-settings-trigger`) in the header — reachable from every screen,
not just at first run. It closes via its own close button, a click on
the backdrop, or <kbd>Escape</kbd>, and traps <kbd>Tab</kbd> focus while
open (see [`technical.md` §2.2](technical.md)).

- **Text size**: `small` (18 px), `normal` (20 px), `large` (24 px),
  `huge` (30 px). Adjusts the `--texto-base` variable.
- **Theme**: `light` (default), `dark`, `contrast` (forced high contrast
  for low vision).
- **Hide the keyboard legend**, **hide the number pad** and **dim the
  celebration**: each one removes one distraction from the screen. Off by
  default; each is a class on `<html>` (`hide-legend`, `hide-numpad`,
  `dim-celebration`), so they can be combined. The visual keyboard with
  the highlighted target key always stays: it is the primary cue of the
  exercise.
- **Key sound** (on by default): a tone on each correct key, panned by
  the column of the key (StereoPannerNode). **Error sound** (off by
  default): a tone on each mistake.
- **Finger text** (on by default): the sentence that names the finger
  under the hand guide. When off, that box is hidden.
- **Rest reminder**: practice minutes between reminders (20 by default,
  from 1 to 240). See [`technical.md` §2.6](technical.md).
- **Show timer**: the practice clock in the header. Off by default.
- **Keyboard view** (simple, normal, extended), **physical keyboard
  layout** (Spanish or English; follows the browser language by default)
  and **hand colours** (hands or fingers).
- **Hand contrast** (off by default): a second palette for the two hand
  colours. The teaching team reported that blue (left hand) and green
  (right hand) are hard to tell apart, so this switch offers deep blue
  and orange, a pair that stays apart even with colour blindness. The
  colours are never the only cue: the legend names the hands, the guide
  says which finger, and the key's place on the keyboard says it too.
  See [`technical.md` §2.10](technical.md).
- **Vibration**: removed. `navigator.vibrate()` only fires on touch
  devices, and Teclatlon is computer-only (see §2).
- **Dyslexia-friendly font**: removed. No font was bundled and the
  toggle fell back silently (Atkinson Hyperlegible is already the
  legible default).
- **Metrics**: not implemented yet. The panel has no setting for it. The
  game already counts hits and misses internally, and the code is kept
  ready for the feature (see [`technical.md` §2.2](technical.md)).

See `legal/index.html` for the exact data items saved.

## 6. Gamification (no pressure)

- **Stars**: one every time a lesson, mode or real text is completed, repeats included. The star notebook (📓, next to the star counter) lists every activity with whether it is done and its stars.
- **Achievement screen**: when a star is earned, a congratulation screen
  appears with the stars the person has (the same number as the header)
  and the next goal. It stays until "Go for more" is pressed; that
  button returns to the list the round was started from, without
  restarting the app or the practice clock. See
  [`technical.md` §2.11](technical.md).
- **Badges**: removed. A table of 7 planned badges existed but was
  never wired to any UI: the "Badges" section on the main menu always
  showed the empty grid and the "No badges yet" notice, contradicting
  the ⭐ stars, which do work. Not part of the product.
- **Avatars**: removed. The avatar picker was not implemented (the
  grid rendered empty) and is not part of the product.

## 7. Language policy

The UI is **multilingual**: by default the app ships in Spanish and
English (`es`/`en`), which form the **base pair** and between which key
parity and translation are maintained on every product change. `es` is
the default and the **source of truth** when a key is missing in another
language. The **i18n architecture (`App.i18n`) is designed to support N
languages** — how to register a new language, the binary `es`/`en`
spots that must be generalized first, and the step-by-step recipe live
in [`i18n.md`](i18n.md), which should be read alongside this `spec.md`
and [`technical.md`](technical.md).

Rules that apply in **every** supported language, not only in `es`/`en`:

- **Multilingual UI**: every user-visible text exists in each supported
  language. Product content changes (lessons, words, UI copy) must ship
  in the base pair `es`/`en` and, if a third language is being
  translated, in that language too — a key is never left without its
  translated equivalent in every activated locale.
- **Technical code is always English**: identifiers, comments, commit
  messages and — **crucially** — the keys of `strings.<locale>.js` are
  in English. Only the values are translatable UI text. This separation
  keeps `App.i18n.t('lessonName')` readable in source code regardless
  of the active language.
- **The Easy Reading and accessibility rules (SPEC §3–§4) apply in every
  language**: each translation is written for the learner, not as a
  literal translation of the Spanish version.
