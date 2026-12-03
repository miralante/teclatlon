# Class-name rename map (Spanish → English)

Suite standard (CLAUDE.md §B.2): technical identifiers are English, including
HTML and CSS class names. This table is the record of the one-time rename of
every Spanish class in this repository. It applies only to **class names**:
class attributes, `className`/`classList` strings, CSS selectors, JS selector
strings, test selectors and documentation code blocks. Ids, `data-*` keys,
i18n keys, data-model fields, URLs and file names were not touched.

Target names follow the shared glossary. Where the English target was already
in use, a suffix was added and the clash is noted in the last column.

| Spanish | English | Reason / clash |
|---|---|---|
| `aviso-ruta` | `route-notice` | aviso → notice |
| `ancla-hermana` | `anchor-sibling` | ancla → anchor, hermana → sibling |
| `area-cifra` | `area-count` | cifra (count) in the area list |
| `nota-cifras` | `note-counts` | nota → note, cifras → counts |
| `flecha-externa` | `external-arrow` | flecha → arrow, externa → external |
| `idioma-selector` | `language-selector` | idioma → language |
| `btn-idioma` | `btn-language-switch` | clash: `btn-language` already used in `app.js` |
| `locale-picker-sigla` | `locale-picker-code` | sigla (locale abbreviation) → code |
| `locale-picker-nombre` | `locale-picker-name` | nombre → name |
| `indice` | `index` | índice → index |
| `lista` | `list` | lista → list |
| `pasos` | `steps` | pasos → steps |
| `picto` | `pictogram` | picto → pictogram |
| `pila` | `stack-column` | pila → stack; clash: `stack` already used (`components.css`) |
| `principio` | `principle` | principio → principle |
| `principios-grid` | `principles-grid` | principios → principles |
| `saludo` | `greeting` | saludo → greeting |
| `entradilla` | `intro` | entradilla → intro (lead paragraph) |
| `lema` | `motto` | lema → motto |
| `volver-portada` | `back-to-cover` | volver portada → back to cover |
| `bloqueada` | `blocked` | bloqueada → blocked |
| `btn-entendido` | `btn-got-it` | entendido → got it |
| `btn-peligro` | `btn-danger` | peligro → danger |
| `btn-secundario` | `btn-secondary-plain` | secundario → secondary; clash: `btn-secondary` already used |
| `acierto` | `hit` | acierto → hit |
| `animo` | `encouraged` | ánimo → encouraged |
| `guia` | `guide-card` | guía → guide; clash: `guide` already used |
| `cabecera` | `header` | generic class in the pattern docs; `header` was not used as a class |
| `cabecera-settings` | `header-settings` | cabecera → header |
| `cabecera-{legal\|about}` | `header-{legal\|about}` | cabecera → header (template in pattern docs) |
| `pie-about` | `footer-about` | pie → footer |
| `pie-{legal\|about}` | `footer-{legal\|about}` | pie → footer (template in pattern docs) |
| `btn-carnet` | `btn-notebook` | carnet ("star notebook" in strings) → notebook |
| `carnet-item` | `notebook-item` | carnet → notebook |
| `carnet-list` | `notebook-list` | carnet → notebook |
| `carnet-name` | `notebook-name` | carnet → notebook |
| `carnet-section` | `notebook-section` | carnet → notebook |
| `carnet-section-title` | `notebook-section-title` | carnet → notebook |
| `carnet-stars` | `notebook-stars` | carnet → notebook |
| `carnet-status` | `notebook-status` | carnet → notebook |
| `dictation-step-n` | `dictation-step-number` | n → number |
| `dictation-step-t` | `dictation-step-text` | t → text |
| `detalle` | `sibling-detail` | detalle → detail; clash: `detail` already used (`index.html`) |
| `nombre` | `sibling-name` | nombre → name; clash: `name` already used. Only the sibling card in `about/` |
| `sibling-texto` | `sibling-text` | texto → text |

## Kept as-is (not Spanish, or identical in English)

- `f-lp`, `f-rp`, `f-li`, `f-ri`, `f-lm`, `f-rm`, `f-lr`, `f-rr`, `f-th`, `h-left`, `h-right`: finger/hand codes (left pinky, right index, thumb…); English abbreviations.
- `areas-grid`, `area`, `legal`, `dictation`, `suite-*`, `numpad`, `num`: spelled identically in English.
- `hidden`, `visible`, `open`, `speaking`, `unlocked`, `medium`, `metric`, `active-shift`: English.

## Verification

- `node scripts/checks/check.js`, the Playwright suite (`npm run test:ui`) and the
  smoke scripts were run after the rename; results are recorded in the commit
  message and in the report for this change.
- Remaining Spanish class names in class contexts: none (grep check).
