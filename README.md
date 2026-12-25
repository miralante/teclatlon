# <img src="assets/img/logo.svg" alt="" height="40"> Teclatlon

> 🌐 **Other languages:** [Español](README.es.md)
>
> 🚀 **Try it live:** [teclatlon.apptonomia.uk](https://teclatlon.apptonomia.uk/)

[![GNU AGPL v3.0 License](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![No dependencies](https://img.shields.io/badge/dependencies-none-success.svg)](#-features)
[![Static site](https://img.shields.io/badge/build-none-informational.svg)](#-features)
[![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8.svg)](manifest.json)
[![i18n](https://img.shields.io/badge/i18n-es%20%7C%20en-yellow.svg)](#-project-documentation-bilingual)
[![CI](https://img.shields.io/badge/CI-node%20scripts%2Fcheck.js-blue.svg)](.github/workflows/validate.yml)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.1-4baaaa.svg)](CODE_OF_CONDUCT.md)

Teclatlon is a free, static, dependency-free touch-typing trainer for the **computer
keyboard**. It teaches finger placement, letter-by-letter lessons, words, the number pad,
free writing and audio dictation. The on-screen keyboard is decorative: the real input is
always the physical keyboard. No accounts, no cookies, no analytics.

- 🌐 **App**: [teclatlon.apptonomia.uk](https://teclatlon.apptonomia.uk/)
- 📦 **Repository**: [github.com/miralante/teclatlon](https://github.com/miralante/teclatlon)
- 💻 **Run locally**: open `index.html` in a browser, or serve the folder with any
  static server (`npx serve .` / `python -m http.server 8080`).

---

## 📖 About

Teclatlon is a **touch-typing trainer for the physical computer keyboard**. It teaches
finger placement one finger at a time, in a fixed lesson order: each key unlocks once the
previous one is mastered. It is computer-only by design, with no touch or tap input. The
product definition is in [`doc/en/product.md`](doc/en/product.md) (§2.2 explains the computer-only rule).

Teclatlon is part of the **Miralante** suite; see [🌐 The Miralante suite](#-the-miralante-suite--projects-in-the-suite) below.

---

## 🎯 Goals

- ⌨️ **Teach the home row first**: finger placement and the colour map by finger and hand.
- 🔤 **Unlock the next key only when the previous one is mastered**.
- 🎮 **Offer several practice modes**: words, number pad, all keys and free writing.
- 🌐 **Stay bilingual**: Spanish is the source of truth, English keeps parity.
- 🔒 **Keep progress on the device**: stars live in `localStorage`, under the `teclatlon:` prefix.
- 📦 **Work offline** as a PWA.
- 🖐️ **Stay physical-keyboard only**: no tappable on-screen keyboard, ever.

Each goal is backed by a section of [`doc/en/spec.md`](doc/en/spec.md).

---

## 👥 Audience & roles

Teclatlon is designed for the **typical user profile** (usuario/persona tipo): anyone who wants to learn touch typing on a real keyboard, at their own pace, with no account and no pressure. The three roles are defined once, in [`doc/en/roles.md`](doc/en/roles.md). For this repository:

| Role | What they do here |
|---|---|
| 👤 **End user** | Types on the physical keyboard in the browser. Nothing else to read. |
| ❤️ **Support** | Family, teacher or therapist who helps set up or follow the lessons. See [`CONTRIBUTING.md`](CONTRIBUTING.md). |
| 💻 **Build** | Maintains the lessons, the games and the CI. Starts with [`CLAUDE.md`](CLAUDE.md). |

---

## ✨ Features

- 🖐️ **Finger placement** with visual home-row guides.
- 📚 **Letter-by-letter lessons** in a fixed scaffolding order.
- 🔤 **Practice modes**: words, number pad, an all-keys challenge, free writing with text-to-speech and audio dictation.
- 🪶 **No runtime dependencies**, offline use once installed, and keyboard and reduced-motion support.

How the app is built: [`doc/en/technical.md`](doc/en/technical.md). The activity list is in [`doc/en/activities.md`](doc/en/activities.md).

---

## 📚 Project documentation (bilingual)

Start from this index and open the document that answers your question.

| I want to… | Read |
|---|---|
| Learn the general principles of the suite | [`doc/en/spec.md`](doc/en/spec.md) |
| Understand what Teclatlon is and who it is for | [`doc/en/product.md`](doc/en/product.md) |
| See the design and the interface | [`doc/en/design.md`](doc/en/design.md) |
| Learn the accessibility rules and who the user is | [`doc/en/accessibility.md`](doc/en/accessibility.md) |
| Know who does what | [`doc/en/roles.md`](doc/en/roles.md) |
| See how the app is built | [`doc/en/technical.md`](doc/en/technical.md) |
| Add or change a lesson | [`doc/en/creating-elements-guide.md`](doc/en/creating-elements-guide.md) |
| Add or change a language | [`doc/en/i18n.md`](doc/en/i18n.md) |
| Know how it is deployed | [`CI-CD.md`](CI-CD.md) |
| Browse every document | [`doc/en/index.md`](doc/en/index.md) |

The Spanish version of every document is in `doc/es/` (index: [`doc/es/indice.md`](doc/es/indice.md)).

### 📄 Other repo documents

| Document | Audience |
|---|---|
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Anyone who wants to contribute |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Contributor Covenant 2.1 |
| [`SECURITY.md`](SECURITY.md) | How to report a security issue privately |
| [`CLAUDE.md`](CLAUDE.md) | AI agents: operational workflow and approvals |

---

## 🛠️ Adding or expanding content

Teclatlon is a single-activity app. Per-locale practice content (lessons, words, number-pad steps) lives in `data.js` as locale-split arrays. Each change must keep the Spanish and English versions in parity. Follow [`doc/en/technical.md`](doc/en/technical.md) for the lesson format and
[`doc/en/i18n.md`](doc/en/i18n.md) before splitting `data.js`. Bump `VERSION` in `sw.js` for every shipped change.

---

## ✅ Validating changes

```bash
node scripts/checks/check.js
```

No `npm install` is needed: the script uses only Node's standard library. It checks the
JavaScript, the language parity, the service-worker file list and the manifest icons.

---

## ☁️ Deploying

This project is a fully static site (HTML/CSS/JS, no build step needed to run it), so it ships directly to **[Cloudflare Workers (static assets)](https://developers.cloudflare.com/workers/static-assets/)** through its built-in GitHub integration. The HTTP security headers live in [`_headers`](_headers), and the project metadata in [`wrangler.toml`](wrangler.toml). See [`CI-CD.md`](CI-CD.md) for the full runbook (rebuild, rollback, custom domain, credential rotation).

---


## 🛡️ Security

This project is a fully client-side static site: no backend, no database, no telemetry, no third-party runtime. The threat model is essentially "what a hostile offline page could do to the same origin", which the browser already sandboxes. See [`SECURITY.md`](SECURITY.md) (or [`SECURITY.es.md`](SECURITY.es.md)) for how to report a suspected issue privately.

---


## 📄 License

GNU AGPL v3.0 — see [`LICENSE`](LICENSE).

---

## 🤝 Contributing

Issues and pull requests are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the workflow (and [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) for the Spanish version). All participants are expected to follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

---


## 🧹 Housekeeping

`node_modules` and build artifacts are git-ignored and never committed. To clear the local PWA cache during development, unregister the service worker from DevTools (`Application → Service workers → Unregister`) and clear site data.

---


## 🌐 The Miralante suite — projects in the suite

This app is one of **seven apps** in the **Miralante** suite. Apptonomia is the portal that introduces the suite; the apps are peers, each with its own repository.

| Project | What it is | Repository |
|---|---|---|
| **Apptonomia** *(portal — landing only, no app)* | Landing page that introduces the Miralante suite | [github.com/miralante/apptonomia](https://github.com/miralante/apptonomia) |
| [Calculia](https://calculia.apptonomia.uk/) | Math and logical reasoning | [github.com/miralante/calculia](https://github.com/miralante/calculia) |
| [Ludia](https://ludia.apptonomia.uk/) | Adapted games with rules, exercises and matches | [github.com/miralante/ludia](https://github.com/miralante/ludia) |
| [Memofun](https://memofun.apptonomia.uk/) | Flashcards built around meaningful learning | [github.com/miralante/memofun](https://github.com/miralante/memofun) |
| [Okeymoney](https://okeymoney.apptonomia.uk/) | Personal finance and everyday autonomy | [github.com/miralante/okeymoney](https://github.com/miralante/okeymoney) |
| [Routime](https://routime.apptonomia.uk/) | Activities for routines and daily-life skills | [github.com/miralante/routime](https://github.com/miralante/routime) |
| [Sinonimia](https://sinonimia.apptonomia.uk/) | Easy-read dictionary | [github.com/miralante/sinonimia](https://github.com/miralante/sinonimia) |
| **Teclatlon** *(this repo)* | Touch-typing with a physical keyboard | [github.com/miralante/teclatlon](https://github.com/miralante/teclatlon) |
