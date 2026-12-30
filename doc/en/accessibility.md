# Accessibility and the user

> Who the Miralante suite is built for, and what that demands of every screen. This document is **the
> same in every project**: the original is `apptonomia/doc/en/accessibility.md` and the copies are
> locked. Change the original and replicate it; never edit a copy.
> What belongs to one app is in its [`product.md`](product.md) and its [`design.md`](design.md).
>
> 🌐 **Other language:** [Español](../es/accesibilidad.md)

## 1. The user

The suite is built for **people with intellectual disability**. Every decision on content, navigation,
reading and accessibility is first judged by one question: can this person understand it and use it
**on their own**?

The same app serves anyone who prefers clear screens without hurry. That is a consequence of the
design, not a second profile with its own rules. Who supports and who decides is in
[`roles.md`](roles.md).

Almost every rule comes from one of five needs:

| Need | What it demands of the screen |
|---|---|
| **See what can be pressed** | Real buttons, large, spaced and with text. A control that only shows on hover does not exist |
| **Know where they are** | Predictable navigation, always the same header, and buttons that name the next action |
| **Not feel they are failing** | Encouragement instead of punishment, no clock and nothing to lose |
| **Understand without being told** | Little text, one idea at a time, and teaching before asking |
| **Get the information in more than one way** | Shape, icon and text together. Never colour alone and never sound alone |

If a screen needs someone to explain it, the design is wrong.

## 2. Easy read

All the text the person sees follows the Spanish standard **UNE 153101:2018 EX** and Inclusion Europe's
European guidelines. **Understanding comes before technical precision**: a correct sentence that is not
understood is badly written.

- **One idea per sentence.** If a semicolon or a long subordinate clause appears, split it in two.
- **Short sentences.** 12 words as the target and 15 as the ceiling.
- **Everyday words.** No technical, clinical or legal terms when a simpler word exists.
- **Active voice, speaking to the person.** "You can tap the card", not "the user can tap the card".
- **No acronyms** that the same screen has not explained first.
- **No metaphors, irony, double meanings or double negatives.**
- **Little text per screen.** If it does not fit, split it into more screens. Do not repeat in words
  what the picture already says.
- **An adult tone.** Simple does not mean childish.

Each language is written with these rules; it is not translated word for word ([`i18n.md`](i18n.md)).

When a difficult term is the **content** (a dictionary word, a real procedure), it is named as it is and
explained with these same rules.

## 3. Conformance level

The level of the suite is **WCAG AA minimum, AAA whenever possible** (WCAG 2.1). The W3C itself warns
that full AAA conformance is not realistic for a whole website. These are the criteria the suite adopts
beyond the minimum, or applies more strictly:

| Criterion | Level | What is required |
|---|---|---|
| **1.4.6 Contrast (Enhanced)** | AAA | Text at 7:1 or more; large text at 4.5:1 or more. The floor is AA: 4.5:1, and 3:1 for large text |
| **3.1.5 Reading Level** | AAA | The text does not ask for advanced reading ability. Covered by §2 |
| **1.4.1 Use of Color** | A | Colour is never the only signal: it always comes with shape, icon or text |

The contrast reference is Okeymoney: `#F2F4F8` on `#161A21` is 14.6:1 and `#B7BDC9` on `#161A21` is
8.4:1. Contrast is measured against what is behind the text, in the three themes (light, dark and high
contrast).

## 4. The 13 interface rules

They are mandatory in any interface change. **They are cited by number, so the number does not change**:
a new rule is added at the end.

1. **Easy read**: short sentences, one idea per sentence (§2).
2. **Buttons of 64×64 px or more**, 16 px or more apart.
3. **High contrast** (§3).
4. **Audio only when the activity needs it.** The voice never starts by itself, and sound
   is never the only way. Each app says in its `product.md` whether it uses audio and what for.
5. **No pressure**: no timers, negative scoring or "game over".
6. **Immediate positive reinforcement** on a right answer.
7. **Reduced motion**: every animation is turned off with `prefers-reduced-motion`.
8. **Keyboard**: everything can be done with the keyboard, and the focus is always visible.
9. **ARIA** on icon buttons and on the areas where messages appear.
10. **4 to 6 options per screen at most.**
11. **Choice questions: 3 options at most**, always with an explanation.
12. **Socratic pace on a mistake**: first a hint, then the explanation. Every mistake brings a hint
    and the explanation comes with the right answer, with unlimited retries (§5).
13. **Gradual progression**: each level changes one thing only.

An app may be stricter. If it needs an exception, it writes it down with the reason in its `product.md`
or its `design.md`.

## 5. When there is a mistake

1. The response **encourages** and does not say "incorrect", "wrong" or "you failed". The colour of
   encouragement is not an aggressive red.
2. A **hint that does not contain the answer** appears (except when typing, point 4). It says what to
   look at or what to try: "count again slowly", not "it is 7".
3. The person **tries again** with no limit and without losing anything.
4. **Every new mistake brings a hint again.** After a mistake, the app gives neither the answer nor the
   explanation. **Exception: when the answer is typed**, the hint always says what to type. There are no
   options to rule out and it is the only way to be able to solve it.
5. The **explanation** of why the answer is that one comes with the right answer.

The mistake is not saved or counted anywhere the person can see.

## 6. Zero mentions in the product

**Nothing the person can see or hear mentions intellectual disability, occupational therapy, minors or
equivalent expressions** ("cognitive difficulties", "special needs", "different abilities"). Nobody
should feel singled out by what the app says about the people who use it.

- **It applies** to the whole interface: the text in `strings.*.js`, the `about/` and `legal/` pages,
  settings, errors, titles and metadata, alternative text, voice and activity content. "Usuario/persona
  tipo" is not written there either.
- **It does not apply** to internal documentation, which the people who maintain the project read.
- **It does not apply** to content that names something real by its name, such as a disability
  certificate in the dictionary. That explains a word; it does not label the person who looks it up.

## 7. How the person is named in each place

| Where | What is written |
|---|---|
| **Inside the app** (interface, voice, `about/`, `legal/`) | Nothing. It speaks to the person and does not describe who uses it |
| **In public** (README, the `apptonomia.uk` portal, talks, social media, press) | **"usuario/persona tipo"** (in English, "typical user profile"). It is a generic profile, not a label for anyone |
| **Internal documentation** (this document, `spec.md`, `product.md`, `design.md`, `technical.md`, `roles.md`, `CLAUDE.md`, `CONTRIBUTING`) | **"intellectual disability"**, the canonical term |

The people who maintain the project need to know clearly who they work for. In public, there is no need
to name a clinical group to explain what the app does.

## 8. How it is checked

| What | How |
|---|---|
| Forbidden words in the interface | `node scripts/checks/check.js`, part of `npm run lint` |
| Screens in a real browser, keyboard and sizes | `npm run test:ui` |
| Contrast in the three themes | From `apptonomia/`: `npm run test:contrast` |
| Easy read | Read the text aloud. If it sounds like paperwork or a report, rewrite it |
| Autonomy | Go through the screen without instructions. No script measures this |

Passing the automatic checks is necessary, but not enough: they do not see whether the screen is
understood.

## 9. See also

- [`spec.md`](spec.md): the general principles of the suite.
- [`product.md`](product.md): what this app is, and its exceptions.
- [`design.md`](design.md): how these rules become screens.
- [`roles.md`](roles.md): who uses, who supports and who decides.
