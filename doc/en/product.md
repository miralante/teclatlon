# Product — Teclatlon

> What Teclatlon is, what it offers and what it does not do. The principles of the suite are in
> [`spec.md`](spec.md), and who it is for, in [`accessibility.md`](accessibility.md): here is only what belongs
> to Teclatlon.
>
> 🌐 **Other language:** [Español](../es/producto.md)

## 1. What Teclatlon is

A single-purpose app that teaches touch typing on the **physical computer keyboard**. It includes:

- finger placement;
- letter-by-letter lessons, in a fixed order;
- a words game, which includes the person's name;
- a number-pad game;
- an all-keys challenge;
- free writing, which reads aloud what was typed;
- a dictation, which says random letters for the person to press.

## 2. Computer only

There is no touch input mode. The on-screen keyboard is always decorative (`pointer-events: none`) and the only real input is
a physical keyboard. **A keyboard that can be tapped is not added back**: that scope was removed on purpose.

On a phone or a tablet, the app shows a full-screen notice. It explains that a physical keyboard is needed and why the one on
the screen cannot be pressed ([`technical.md`](technical.md) §2.5).

## 3. The whole keyboard

Each activity practises with the **whole keyboard** of the chosen layout: every letter, the numbers when they are shown, the
space bar and the number pad when it is visible.

The goal is a real typing skill, with accuracy and ease on every key, not only on the home row or on the letters of one
lesson. That is why:

- a lesson that only exercises the new letters is incomplete;
- each lesson ends with a review of what has been learned so far (`buildLessonReview`, in `assets/js/modes.js`);
- each lesson changes only one variable from the one before.

## 4. Rewards

The policy is the one in [`spec.md`](spec.md) §2.6. What belongs to Teclatlon:

- **Stars**: one each time a lesson, a mode or a real text is completed, repeats included.
- **Star notebook** (📓, next to the counter): shows each activity, whether it is done and its stars.
- **End screen**: when a star is earned, it congratulates, says how many there are and what the next goal is. It stays until
  "Go for more" is pressed, which goes back to the list the round started from ([`technical.md`](technical.md) §2.11).

## 5. What Teclatlon does not do

On top of the common limits ([`spec.md`](spec.md) §2):

| No | Why |
|---|---|
| A touch keyboard on the screen | It teaches how to use a physical keyboard (§2) |
| Badges | Removed. The table was never connected to the interface and contradicted the stars |
| Avatars | Removed. The picker was not implemented |
| Vibration | Removed. It only works on touch devices |
| A dyslexia font | Removed. No font was bundled; Atkinson Hyperlegible is already legible |
| Showing metrics | Not implemented. The app counts hits and misses internally, but does not show them ([`technical.md`](technical.md) §2.2) |

The **practice clock** is the only exception to not showing time: it is off at the start and whoever wants it turns it on.

## 6. When a change is right

On top of [`spec.md`](spec.md) §4: the activity adds coverage of the whole keyboard (§3) and can be done entirely without a
mouse.
