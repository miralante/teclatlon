# Lessons and modes catalogue

Teclatlon is a single-purpose **touch-typing trainer**. The unit of
content is the **lesson** (a fixed sequence of keys, words, or
sentences) and the unit of practice is the **mode** (the screen the
learner opens from the home grid). Lessons and modes are declared
in `data.js`; the runtime is one shared core that knows how to play
any lesson/mode pair.

> The canonical product description (audience, "computer keyboard
> only" rule, the "no tappable mobile keyboard" decision) lives in
> [`SPEC.md`](SPEC.md). The architecture of the data file and the
> runtime is in [`technical.md`](technical.md).

---

## 1. The home grid (the modes)

The home screen shows the practice modes. Each mode opens the practice
session or lesson list that matches it.

| Mode | What it trains | Reference |
|---|---|---|
| **Finger placement** | The home-row anchors and the hand-finger mapping. | [`SPEC.md`](SPEC.md) §4. |
| **Letters** | Letter-by-letter lessons in the fixed order defined in `data.js` (see [`technical.md`](technical.md) §"Lessons"). | [`technical.md`](technical.md) §"Letters mode". |
| **Words** | Word typing with optional custom words (including the learner's own name). | [`technical.md`](technical.md) §"Words mode". |
| **Numbers (number-pad game)** | Number-pad practice with the right-hand home position. | [`technical.md`](technical.md) §"Numbers mode". |
| **All keys** | Mixed practice that exercises the **complete** keyboard of the currently selected layout — every letter, every number when the layout shows them, the space bar, and every punctuation key. | [`SPEC.md`](SPEC.md) §3.7. |
| **Free writing** | Free text + read-aloud of what was typed. | [`technical.md`](technical.md) §"Free writing mode". |
| **Dictation** | Dictates every letter of the keyboard once, in random order, and asks the learner to press each one on the physical keyboard. A progress bar counts the letters done; finishing the whole keyboard gives one star. The on-screen keyboard and hand guide stay hidden; correct and incorrect answers have distinct sounds. The screen explains what the activity is and offers to hear the letter again. | `playDictation()` in `js/dictation.js`. |

Each mode is intentionally short and replayable. There is no
"level completed" gate that locks the next mode — the learner can
pick any mode at any time.

## 2. The lesson sequence

Lessons are declared in `data.js` as an ordered array of keys, words
or sentences. The lesson sequence for the **letters mode** is **fixed**
(`LESSON_ORDER` in `data.js`) and is intentionally independent of
the active language: a Spanish QWERTY learner sees the same first
letters in the same order as an English QWERTY learner, so progress
is comparable across languages.

The lesson sequence covers:

1. **Home row left** (a-s-d-f).
2. **Home row right** (j-k-l-ñ/;).
3. **Top row** (q-w-e-r-t-y-u-i-o-p).
4. **Bottom row** (z-x-c-v-b-n-m).
5. **Numbers** (top-row digits, layout-dependent).
6. **Punctuation and special keys** (period, comma, accent, etc., as
   the layout requires).
7. **Mixed practice** (sentences drawn from the word list and from
   the learner's own saved words).

## 3. The word list

The word list lives in `data.js` and is the **content** of the
**words** mode. It contains:

- **Generic high-frequency words** in each locale.
- **Optional user words** (e.g. the learner's own name) saved in
  `localStorage` and merged into the rotation when present.

The full rules for the word list (length cap, locale handling,
deduplication, custom-name merging) are in
[`technical.md`](technical.md) §"Word list".

## 4. The "all keys" challenge

The "all keys" challenge is a single, fixed practice session, not
a flow of lessons: it picks a passage that uses the **complete**
keyboard of the currently selected layout and asks the learner to
type it through. The passage is short, the feedback is per-key, and
there is no time pressure.

Dictation goes through the whole keyboard. It speaks each letter once,
in random order, accepts the matching physical key, and repeats the
letter after an incorrect press. It includes every letter on the
Spanish keyboard, including ñ. A progress bar counts the letters done,
and finishing the keyboard gives one star.

It is the only mode that asks for a key **by ear**, so its screen has
to cover what the sound does not. Three rules, all of them part of the
mode rather than extras:

1. **The activity explains itself on screen and waits for the person to
   start it.** A panel with the four steps (you hear a letter, you say
   its name, you press its key, if you get it wrong you hear it again)
   stays visible the whole time. It takes the place of the target card,
   which this mode does not use. It carries two buttons: **"▶ Start"** and
   **"🔊 Listen again"**. Until Start is pressed no letter is asked for
   and no key counts, so a key pressed while reading is not read as a
   mistake.
2. **The letter can be heard again.** A "🔊 Listen again" button
   repeats the current letter without moving on. Without it, whoever
   did not catch it the first time has nothing to press.
3. **The keyboard is never locked waiting for a sound.** The pause
   between letters (`game.waiting`) is released when the reading ends,
   but also by a timer, so an utterance that dies silently cannot leave
   the activity mute and stuck.
4. **The letter is always on screen.** This is not a shortcut: **no
   browser can tell whether its own sound is audible.** The voice list
   is no proof (a machine can have voices and read nothing), and
   neither is `onstart` — the engine can start "talking" into muted
   output or the wrong device and produce complete silence while
   firing every event it promises. Both signals were used here as if
   they were proof and both left somebody staring at a screen that said
   nothing. So the sound is what it is: a bonus on top of a letter
   that is always legible.

The panel carries a **"🔊 Listen again"** button that repeats the
current letter without moving on, for anyone who did not catch it the
first time.

## 5. What is **not** an activity here

A few things that look like "activities" in other projects are not
in Teclatlon:

- **No quizzes** — typing practice doesn't have a wrong/right
  response that subtracts anything; only the next key to press.
- **No leaderboards** — there is no server, no scores, no public
  ranking.
- **No tappable mobile keyboard** — Teclatlon is **computer only**
  (see [`SPEC.md`](SPEC.md) §2). A phone/tablet sees a full-screen
  notice explaining why a physical keyboard is needed.

## 6. How to add a new lesson

This is the support / build role's task. The full workflow lives in
[`creating-elements-guide.md`](creating-elements-guide.md). The
short version:

1. **Edit `data.js`** to extend `LESSON_ORDER` (letters mode) or
   the word list (words mode), as appropriate.
2. **Keep the lesson length realistic**: 4–8 keys for letters,
   5–12 words for word lessons, 1 short sentence for sentence
   lessons.
3. **Verify cross-locale parity**: if you add a lesson to the
   Spanish layout, the English (or other) layout needs the same
   structural slot to keep progress comparable.
4. **Validate before opening the PR**: `node scripts/checks/check.js`.

See [`technical.md`](technical.md) §"Lessons" for the data shape
and the constraints.

---

## See also

- Product: [`SPEC.md`](SPEC.md).
- Architecture: [`technical.md`](technical.md).
- Languages: [`I18N.md`](I18N.md).
- How to create new lessons:
  [`creating-elements-guide.md`](creating-elements-guide.md).
