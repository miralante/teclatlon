# Spec — Teclatlon

> The general principles and the map of the documentation. The block between markers is the same in the
> whole suite; only §1 belongs to this app.
>
> 🌐 **Other language:** [Español](../es/spec.md)

## 1. What Teclatlon is

An app to **learn to type on a computer keyboard**: where each finger goes, letter by letter, and then words, numbers and
the whole keyboard. It needs a physical keyboard.

The full definition is in [`product.md`](product.md).

<!-- suite:spec:begin -->
## 2. General principles

They hold for every app of the Miralante suite. If a task clashes with a principle, the principle wins.
What belongs to one app is decided in its `product.md`, never against this list.

### 2.1 Mistakes never punish

- A mistake takes away no stars, no progress and nothing else the person has earned.
- The response to a mistake is encouragement and a hint, never a telling-off or a mark.
- The person can try again without limit.

### 2.2 No pressure

- There are no timers, countdowns or time limits.
- How long the person takes is not measured or shown. They set the pace.
- They can leave at any moment without losing what they have done.

### 2.3 Easy read always

- Short sentences, one idea per sentence and everyday words, following UNE 153101:2018 EX.
- Understanding comes before technical precision.
- Full rules: [`accessibility.md`](accessibility.md) §2.

### 2.4 Privacy by default

- No sign-up, no cookies, no analytics and no advertising.
- Progress is saved **only on the device** and never leaves it.
- What has been earned is saved. Mistakes, times, comparisons with other people and profiles that
  identify someone are not.
- The person can delete their data from the settings.

### 2.5 Accessibility from the start

- WCAG AA minimum, AAA whenever possible.
- The 13 interface rules are mandatory in any change: [`accessibility.md`](accessibility.md) §4.

### 2.6 Rewards: one common policy

Each app defines only what it rewards and with which milestones. The policy does not change from one app
to another.

1. **Stars.** One is earned on completing an activity, deck or round. They are never subtracted. The
   shared stars engine works out the progress text.
2. **Achievements.** They are milestones worked out from the saved progress. They are not a second
   currency and do not force anyone to do anything extra.
3. **No pressure.** No reward uses timers, day streaks, deadlines, lives or losses.
4. **No comparison.** There are no leaderboards or scores between people.
5. **When they show.** A new achievement is announced once, at the end of the activity that earns it,
   with a neutral notice made of text and an icon. There is no page for chasing
   them, and they do not appear on information pages such as "About the app".
6. **Storage.** Only on the device, with the date of the first time.
7. **Shared engines.** Stars and achievements use the shared engines of the suite; no app copies their
   logic.

### 2.7 Learning something useful

- **Teach before asking**: first what it is for and how it is done, then the practice.
- Examples come from real life and use only what has already been taught.
- At the end, when it helps, one sentence says where the learning is used outside the app.
- The game encourages practice; it never hides or delays what has to be understood.

### 2.8 Honest communication

The app informs and encourages. It does not push. These patterns are **forbidden** in the whole suite,
and the list is closed:

| Pattern | An example that cannot appear |
|---|---|
| **Scarcity** | "Only 1 left", "last chance" |
| **False urgency** | "Hurry up", a countdown |
| **Social proof as pressure** | Leaderboards, "other people have already done it" |
| **Fear of missing out** | "Don't lose your streak", "we miss you" notices |
| **Deception** | Forced sign-up, pre-ticked boxes, hidden costs, false alerts |
| **Fear of losing what was earned** | "You had 5 stars and lost 2" |

The tone is calm and predictable.

### 2.9 Autonomy

- The person uses the app on their own. If someone has to explain it, the design has failed.
- It works without an account, without cost and, in the apps, without a connection.
- The person decides what to do, when to stop and which aids to turn on.

### 2.10 Sober technology

- HTML, CSS and JavaScript with no frameworks, no build step and no dependencies at run time.
- No calls to third parties while it is being used.
- No generative AI or chatbots in the product: the content is fixed and reviewed.

### 2.11 Respect for the person who uses it

- The product says nothing about who uses it: zero mentions of disability, therapy or minors.
- In public, "usuario/persona tipo" is written. Full rules:
  [`accessibility.md`](accessibility.md) §6 and §7.

## 3. The four documents

This document says **which principles are not broken**. The detail is in four documents, and each rule
lives in only one of them:

| Document | The question it answers | Who owns it |
|---|---|---|
| [`product.md`](product.md) | What is this app, what does it offer and what does it not do? | Each app |
| [`design.md`](design.md) | What are its screens and components like? | Each app, with a common block |
| [`technical.md`](technical.md) | How is it built? | Each app, with a common block |
| [`accessibility.md`](accessibility.md) | Who is it for, and what does that demand? | The same in the whole suite |

Two subjects have their own document and are not repeated in the ones above: languages, in
[`i18n.md`](i18n.md), and integration, deployment and cache, in [`CI-CD.md`](../../CI-CD.md).

## 4. When a change is right

1. The person can still use the app on their own.
2. It meets [`accessibility.md`](accessibility.md): level AA and the 13 rules.
3. It adds no pressure, no punishment and none of the patterns in §2.8.
4. It collects no new data that identifies someone.
5. The new text is in every language of the app.
6. What already worked still works, offline too where the app offers it.
7. It also meets what the app's `product.md` asks for.
<!-- suite:spec:end -->
