# Design — Teclatlon

> What the screens of Teclatlon are like and why. The principles are in [`spec.md`](spec.md); who the design is for
> and the 13 interface rules, in [`accessibility.md`](accessibility.md); what the app does, in
> [`product.md`](product.md).
>
> 🌐 **Other language:** [Español](../es/diseno.md)

<!-- suite:design:begin -->
## C. Common design of the suite

This block is the same in every app and is locked: it is changed in
`apptonomia/doc/templates/doc/en/design.md` and replicated.

### C.1 Every screen

1. **One main action per screen.** A single button stands out; the others are secondary.
2. **The button says what it does.** "See it in real life", not "Next". The screen it leads to keeps the
   promise.
3. **The same pieces, in the same order**: header, instruction, body, button bar and footer. Each piece has
   one shared definition; no app writes it again.
4. **All the content fits.** Nothing is cut off and there is no sideways scrolling at 320, 375, 768 and
   1280 px.
5. **The explanation comes before the practice**, above it on a phone. A screen explains or asks for an
   action, and it is clear which of the two it is.
6. **Nothing appears or disappears by surprise.** No carousels that move on their own and no windows that
   interrupt.

### C.2 Header, title and card

- The header and the footer are shared components. The header is compact to leave the room to the activity:
  brand, title, stars and gear.
- The language, the reading settings and the data deletion are in the gear drawer.
- The title of a page is the name of its card in the menu, and its icon is the icon of that card. The person
  sees the same thing before and after pressing.
- "Menu" and "Exit" always go one level up.

### C.3 Colour, type and size

- **Never a literal colour when there is a variable.** That is what makes the three themes work: light (the
  default), dark and high contrast. If the background changes with the theme, the text on it comes from a
  variable too.
- Each app has its **accent colour**, declared in its `brand.css`. The common look comes from the `--suite-*`
  variables.
- Two typefaces, served by the app itself: **Atkinson Hyperlegible** for reading and **Nunito** for titles. A
  third one is not added.
- The person can change the text size. No screen breaks at the largest size.

### C.4 Motion, sound and response

- One animation at a time, slow (300 ms or more), with no flashes. It is turned off with
  `prefers-reduced-motion`.
- Success, hint and mistake are told apart by shape, icon and text, as well as colour.
- Encouragement uses a warm colour, never an aggressive red.
- The celebration appears inside the page, does not cover it, has no clock and offers to go on or to leave.

### C.5 How it is checked

A screen that has not been opened in the browser is not checked. The code checks do not see an invisible
button.

1. Open the screen and go through it in the three themes and at 320, 375, 768 and 1280 px.
2. `npm run lint` and `npm run test:ui`.
3. From `apptonomia/`, `npm run test:contrast`.

The detail of the shared pieces is in `apptonomia/doc/en/shared-blocks.md`; the order of each kind of page,
in `apptonomia/doc/en/page-structure.md`; the navigation, in `apptonomia/doc/en/navigation-flow.md`.
<!-- suite:design:end -->

## 1. Accessibility and game panel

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

The exact data saved is in [`legal/`](../../legal/index.html).

## 2. The keyboard on the screen

- **The key to press is always lit.** It is the main cue, and no setting removes it.
- **The colour of the hands is never the only cue**: the legend names the hands, the guide says the finger and the place of
  the key says it too.
- The keyboard is seen but not pressed ([`product.md`](product.md) §2).
