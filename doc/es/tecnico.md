# Información técnica

> Documentación para quienes quieran entender, mantener o ampliar Teclatlon.

| Documento | Qué contiene | Cuándo leerlo |
|---|---|---|
| [`doc/es/spec.md`](spec.md) | Alcance de producto, audiencia y reglas no negociables | Cuando cambie qué hace la app o para quién |
| [`doc/es/tecnico.md`](tecnico.md) (este) | Arquitectura, núcleo compartido, contratos y recetas de desarrollo | Cuando modifiques el código |
| [`doc/es/i18n.md`](i18n.md) | Cómo añadir un idioma soportado | Cuando añadas una traducción |
| [`doc/es/spec.md` §2](spec.md) | Regla "solo ordenador", gate de móvil | Cuando toques el teclado en pantalla o el gate |
| `CLAUDE.md` en la raíz del repo | Flujo operativo para agentes de IA | Solo cuando un agente de IA haga el cambio |
| `git log` | Historial del proyecto | Cuando se pregunte "¿por qué?" sobre una decisión pasada |

Cada tema tiene una fuente canónica: producto en `spec.md`, cuestiones técnicas en este documento, i18n en `i18n.md`. La hoja de ruta cerrada del proyecto vive en `git log`. `CLAUDE.md` solo define el flujo para agentes de IA y no redefine estas reglas.

---

## 1. Restricciones técnicas no negociables

- **HTML5 + CSS3 + JavaScript vanilla.** Sin frameworks, bundlers,
  build step, backend ni dependencias npm de ejecución. El
  `package.json` de la raíz es solo para comprobaciones de desarrollo y
  CI; `.assetsignore` lo excluye junto con las herramientas de prueba de
  los assets publicados.
- **Scripts clásicos**, no módulos ES (compatibilidad con `file://` y
  navegadores antiguos). Todo el código compartido se expone en
  `window.App.*`.
- **Sin CDNs de JS.** Las fuentes están autoalojadas en `assets/fonts/`.
- **Persistencia solo en `localStorage`.** Sin login, sin cookies, sin
  datos personales, sin analítica.
- **PWA offline-first**: `manifest.json` + `sw.js` (network-first con
  caché de respaldo para la app shell). El contrato completo de
  caché — qué cachea cada capa, cuándo bumpear `VERSION`, cómo
  verificar — vive en [`CI-CD.md` §"Contrato de caché"](../../CI-CD.md#cache-and-service-worker).
- **En línea el usuario ve la versión nueva automáticamente al recargar.
  No necesitas bumpear `VERSION` para que la actualización llegue.**
  Solo importa bumpearlo para que el usuario offline vea la versión
  actualizada cuando no tenga red.
- **Sube `VERSION` en cada commit que toque un archivo cacheado.**
  Misma regla en todos los proyectos PWA del suite. Las personas en línea
  reciben siempre la copia del servidor, así que el impacto es solo offline.
  Mantenemos la regla uniforme en todos los proyectos para que la directriz sea
  de una línea y el agente nunca tenga que razonar caso por caso
  sobre la estrategia del SW. Coste de subir: un entero. Coste de no
  subirlo: el usuario offline queda atrapado en la versión vieja para
  siempre, porque el handler `activate` solo purga cachés con nombre
  distinto de `VERSION`. Sube liberalmente.
- **Estilo de código**: JS estilo ES5 (`var`, funciones clásicas, IIFE
  con `'use strict'`); identificadores, comentarios y mensajes de commit
  siempre en inglés. El texto de interfaz (`strings.es.js` /
  `strings.en.js`, contenido de lecciones/palabras en `data.js`) se
  queda en el idioma que representa.
- **Solo teclado de ordenador.** El teclado en pantalla es siempre
  decorativo (`pointer-events: none` en CSS); no hay modo de entrada
  táctil. No lo reintroduzcas — ver [`spec.md` §2](spec.md).

### 1.1 Alojamiento y despliegue

La app se sirve como sitio estático en **Cloudflare Workers (static
assets)** vía el conector de Git — accesible en
`https://teclatlon.miralante.workers.dev`, no en Cloudflare Pages
clásico — sin paso de build (la raíz del repo *es* la salida del
build). El detalle de operación — por qué existe `wrangler.toml`
(binding de static assets y gestión del 404), cómo `.assetsignore`
excluye las herramientas de prueba y por qué no hay `_redirects` ni
`functions/`; la configuración del dashboard; la nota sobre `sw.js` y
la redirección del SW — vive en [`CI-CD.md`](../../CI-CD.md).
Aquí basta con saber tres cosas:

- `_headers` en la raíz del repo controla la caché y los headers de
  seguridad (todos los ficheros: `no-cache, must-revalidate`).
- `manifest.json` y `sw.js` deben usar rutas relativas (empezar con
  `./`) para que la app funcione en cualquier host sin cambios.
- `404.html`, `robots.txt` y `sitemap.xml` siguen el mismo patrón que
  las otras apps de la suite (Calculia / Sinonimia) (solo
  `404.html` está en la lista `FILES` del `sw.js`, para que siga funcionando offline).
- Un despliegue — incluso a un canal de previsualización — es una
  operación de red: pide confirmación antes de ejecutarlo (ver
  `CLAUDE.md` §5.2).

### 1.2 Soporte multi-navegador

El teclado en pantalla, la guía de manos y la gestión de `keydown` físico
deben funcionar en Chromium, Firefox y WebKit (Safari) en escritorio —
esta es una app solo de escritorio, así que la emulación táctil/móvil
queda fuera de alcance. Verifica manualmente en un navegador real antes
de publicar un cambio en `app.js`, en un módulo de `assets/js/`, en `index.html` o en `styles.css`.

---

## 2. Arquitectura

```
teclatlon/
├── index.html          # La app en sí — sin landing page separada
├── app.js               # Arranque: cablea botones sueltos y arranca la app (§2.2)
├── data.js               # Distribuciones de teclado neutrales al idioma +
│                          # contenido de práctica por idioma (lecciones,
│                          # palabras, pasos del numérico)
├── strings.es.js         # Texto de interfaz en español
├── strings.en.js         # Texto de interfaz en inglés
├── styles.css             # Estilos específicos de la app
├── assets/
│   ├── css/tokens.css     #   variables de diseño (colores, tipografía, táctil)
│   ├── css/base.css       #   reset, fuentes autoalojadas, foco visible,
│   │                       #   prefers-reduced-motion
│   ├── css/components.css #   componentes reutilizables (.btn, .card, …)
│   ├── js/utils.js        #   window.App.utils
│   ├── js/i18n.js         #   window.App.i18n
│   ├── js/tts.js          #   window.App.tts
│   ├── js/storage.js      #   window.App.storage
│   ├── js/feedback.js     #   window.App.feedback
│   ├── js/core.js           #   estado compartido, progreso, datos de teclado
│   ├── js/keyboard-view.js  #   teclado visual y guía de manos
│   ├── js/settings.js       #   panel de ajustes, reloj y aviso de descanso
│   ├── js/sequence.js       #   motor de secuencias (rondas guiadas)
│   ├── js/practice-sets.js  #   selección de palabras (funciones puras)
│   ├── js/modes.js          #   modos de secuencia (colocación, lecciones, …)
│   ├── js/dictation.js      #   dictado
│   ├── js/challenge.js      #   reto «todas las teclas»
│   ├── js/keyboard-input.js #   entrada física (keydown/keyup)
│   ├── js/menu.js           #   menú, lecciones, textos, nombre y libre
│   ├── fonts/              #   woff2 autoalojadas (Atkinson Hyperlegible, Nunito)
│   └── img/logo.svg       #   icono de la app (también icono PWA)
├── legal/                 # Página de protección de datos (enlazada en el pie)
├── manifest.json           # PWA
├── sw.js                    # Service worker: lista de caché + VERSION
├── 404.html                  # Fallback amigable para rutas obsoletas (mismo patrón que calculia/sinonimia)
├── robots.txt                # Permite todo, apunta a sitemap.xml
├── sitemap.xml               # Páginas indexables (app, legal, doc/{en,es}/spec.md)
├── CONTRIBUTING.es.md         # Cómo contribuir (español, fuente de verdad)
├── CONTRIBUTING.md            # Traducción al inglés
├── SECURITY.es.md             # Política de seguridad (español, fuente de verdad)
├── SECURITY.md                # Traducción al inglés
└── _headers                 # Cabeceras de caché y seguridad de Cloudflare
```

A diferencia de Apptonomia (muchas actividades bajo `tools/<slug>/`, una
landing compartida), Teclatlon es **una sola actividad en la raíz del
repo**. Tampoco hay ruta oculta `/settings/`: el reinicio de progreso es
el botón inline "🗑️ Borrar mi progreso" en `index.html`.

### 2.1 `assets/` — núcleo compartido

Se carga en este orden exacto (ver `index.html`): `utils.js` →
`i18n.js` → `tts.js` → `storage.js` → `feedback.js` → `strings.es.js` →
`strings.en.js` → `data.js` → `assets/js/core.js` → `assets/js/keyboard-view.js` →
`assets/js/settings.js` → `assets/js/sequence.js` → `assets/js/practice-sets.js` → `assets/js/modes.js` →
`assets/js/dictation.js` → `assets/js/challenge.js` → `assets/js/keyboard-input.js` →
`assets/js/menu.js` → `app.js`. `i18n.js` debe cargar antes que
`tts.js`/`feedback.js`, que leen el idioma activo.

Este núcleo se migró desde Apptonomia y se **recortó a propósito** a lo
que esta única actividad realmente usa:

- `utils.js` conserva `shuffle`, `$`, `$$`, `reducedMotion` y el ayudante
  de Wake Lock. Se eliminó `esTactil()` de Apptonomia (detección de
  dispositivo táctil, usada allí para preseleccionar un teclado móvil
  tocable) — aquí no hay modo móvil.
- `storage.js` conserva solo `get`/`set`/`remove`. La agregación
  entre herramientas de Apptonomia (`estrellasTotales`, `listaToolIds`,
  usada por una landing multi-herramienta y una pantalla de ajustes) no
  aplica a una app de una sola actividad y se eliminó.
- `i18n.js` conserva `locale`/`setLocale`/`lang`/`register`/`t`/`pick`/
  `apply`. Se eliminó el sistema legado de fusión de árboles de datos
  estructurados de Apptonomia (`data()`/`datos()`/`registerStructure()`)
  — no se usa aquí.
- `feedback.js` conserva `success`/`encourage`/`celebrate`. Se eliminó
  `lockUntilAck()` de Apptonomia (pausa de lectura en preguntas de
  opción múltiple) — esta actividad no tiene pantallas de opción múltiple.

No vuelvas a añadir nada de lo anterior sin una necesidad concreta: se
recortó a propósito, no por descuido.

### 2.2 Lógica de la app: `assets/js/` y `app.js` — scripts clásicos

La lógica vive en `assets/js/*.js`: diez módulos cargados con etiquetas
`<script>` normales (sin ES modules, para que funcione desde `file://`).
Cada módulo es un IIFE que recibe el espacio compartido `window.Teclatlon`
(`T`):

- `T.store` (`S`) guarda el estado mutable: `state`, `game`,
  `doneThisSession` y los temporizadores del dictado. Los módulos lo leen y
  escriben siempre como `S.game`, `S.state`…, para que una reasignación sea
  visible en todos.
- Cada módulo publica en `T` solo lo que usan los demás (`T.save`,
  `T.startSequence`…). Las llamadas entre módulos se resuelven al ejecutarse
  (`T.fn()`), así que el orden de carga solo importa para el código que corre
  al cargar. El orden está en `index.html`; `app.js` se carga el último.
- `app.js` no define lógica de juego: cablea los botones que no pertenecen a
  un modo concreto (nombre, borrar progreso, menú, salir, idioma) y arranca la app.

Dónde vive cada función:

| Módulo | Contenido |
|---|---|
| `core.js` | `SCREENS`, `state` y migración de datos antiguos, `save`/`award`/`achieve`, `showScreen`, `physical`/`physicalRows`/`visibleRows`/`typeableKeys`, `stripAccents`, `lessons()`/`templates()` |
| `keyboard-view.js` | `renderKeyboards`, `renderRows`, `createKey`, `fingerOf`, `panOf`, `keysOf`, `flashKey`, `markTarget`, `handsSVG`, `renderHands` |
| `settings.js` | `applyOptions`, panel de ajustes (`openSettings`/`closeSettings`), reloj de práctica, aviso de descanso |
| `sequence.js` | `startSequence`, `loadStep`, `renderTarget`, `updateGuide`, `updateProgress` (barra de progreso compartida, en todos los modos de secuencia), `gameKey`, `stepCompleted`, `endSequence`, `showReview` (repaso de los textos reales antes del logro), métricas |
| `practice-sets.js` | `seqFitsLayout`, `scoreSeq`, `pickWordSet`: funciones puras, sin DOM ni estado |
| `modes.js` | `playPosition`, `playLesson`, `buildLessonReview`, `keepStepsOnLayout`, `playWords`, `playTemplate`, `playNumbers` |
| `dictation.js` | `playDictation`, `dictationKey`, `speakDictationLetter` |
| `challenge.js` | `playChallenge`, `challengeKey`, `updateChallenge`, `challengeGuide`, `endChallenge` |
| `keyboard-input.js` | `keydown`/`keyup` físicos, `normalizeKey`, botones de teclado, distribución y color |
| `menu.js` | `renderMenu`, `renderLessons` (agrupa las lecciones por `DATA.lessonBlocks`, solo en la vista), `renderTemplates`, `goMenu`/`goLessons`/`goTemplates`/`goName`/`goFree` |
| `app.js` | Nombre, borrar progreso, menú de modos, salir de partida, botones de dictado, texto libre, idioma, arranque y `routeHash` |

El teclado en pantalla solo *refleja* pulsaciones (`flashKey`); no hay ruta
de pulsar-para-escribir. Las funciones citadas en las subsecciones
siguientes viven en el módulo que indica esta tabla.

El panel de ajustes (`#accessibility-settings`, un desplegable lateral que se
abre con el icono de engranaje `.locale-settings-trigger` de la cabecera — ver
spec.md §4.1) se lee de `state.options` y se aplica con
`applyOptions()`, llamada al arrancar y tras cada cambio.
`openSettings()`/`closeSettings()` gestionan la animación de
apertura/cierre, el clic en el fondo oscurecido y el foco (al abrir el
foco pasa al botón de cerrar del desplegable; al cerrar, vuelve a
quien lo abrió); el manejo de `Tab`/`Escape` del desplegable vive al
principio del listener `keydown` físico (ver más abajo), antes de la
lógica de juego, porque el desplegable se puede abrir en mitad de una
partida. Interacciones con el motor:

- `state.metrics` (keys / hits / misses / startMs) se reinicia en cada
  partida y lo actualizan `gameKey`, `challengeKey` y el dictado.
  **No se muestra todavía:** `updateLiveMetrics()` nunca se llama y
  `#liveMetrics` no existe, así que no aparece precisión ni teclas por
  minuto en vivo. Ver *Código en reserva* en §2.9.
- `award(key)` marca un modo como completado: lo anota en
  `state.completed` (persistente; desbloquea la lección siguiente), en
  `state.starsBy[key]` (persistente; suma una estrella en cada
  completado, también en las repeticiones, y es lo que lee el cuaderno)
  y en `doneThisSession` (sessionStorage; sobrevive a una recarga —el
  botón de atrás del navegador y luego adelante, o un refresco— pero no
  al final de la sesión). Son las ⭐ y los contadores «hechas X de Y»
  del menú los que leen `doneThisSession`, así que las estrellas recién
  ganadas siguen en las tarjetas cuando se vuelve a ellas, y a la vez
  cada sesión nueva empieza sin marcas y nadie cree que una actividad
  ya está hecha.
- `feedback.success(zone, detail, pan)` acepta una explicación opcional
  (`detail`) y un paneo estéreo opcional. Lo
  calcula el llamador desde la columna de la tecla
  (`App.utils.columnOf` + `App.utils.panOfColumn`, o `panOf` en
  `assets/js/keyboard-view.js`). El tono pasa por `StereoPannerNode` siempre que
  `state.options.keySound` vale `true`; no hay una opción aparte de sonido
  espacial.
- `state.options.restMinutes` (número de minutos) elige cada cuánto
  tiempo de práctica aparece el aviso de descanso. Vive en
  `feedback.js`, que es quien cuenta y quien muestra la frase
  (`celebrate()` la añade a la celebración cuando toca), y el panel de
  ajustes solo la escribe: `DEFAULT_REST_MINUTES` (20), el rango
  `REST_MIN`/`REST_MAX` y `normaliseRestMinutes()` se exportan desde
  `App.feedback` para que ambos no puedan discrepar. Ver §2.6.
- `state.options.showTimer` (booleano, **`false` por defecto**) pinta esa
  misma cuenta atrás en la cabecera. El número es de `feedback.js`
  (`practiceSeconds()`); el panel solo decide si se ve. Ver §2.6, "Ver el
  contador".

### 2.3 `data.js` — distribuciones de teclado y contenido de práctica

- `DATA.rows` / `DATA.numberRow`: la distribución física del teclado
  español (`{ ch, finger, wide?, bump?, label?, decor? }` por tecla).
  `finger` es mano (`l`/`r`) + dedo (`p` meñique, `r` anular, `m` medio,
  `i` índice), o `th` para los pulgares (espacio).
  `bump`: marca táctil (F, J, el 5 del numérico). `decor`: tecla
  decorativa sin `ch` (Tab, Mayús, Intro, Borrar) — da forma al teclado
  pero nunca es objetivo de un ejercicio.
- `DATA.physical`: las dos distribuciones físicas, `es` (la de arriba) y
  `us` (teclado inglés de EE. UU.: la `Ñ` pasa a ser `;` y el `/` ocupa el
  sitio del `-`). `state.options.layout` elige cuál usa la app. Si no hay
  elección guardada, sigue el idioma del navegador (`en` → `us`). Se cambia
  en Ajustes → «Distribución del teclado». Las pruebas de posición y
  lecciones saltan los pasos que piden una tecla que la distribución activa
  no tiene.
- `DATA.layoutSets` (`{ es, us }`): los teclados visuales de cada distribución;
  `DATA.layouts` es el de `es` por compatibilidad.
- `DATA.layouts`: los teclados visuales seleccionables —
  `simple` (letras y las dos teclas Mayús — necesarias para que
  la lección de mayúsculas tenga una tecla Mayús que señalar incluso en
  esta vista reducida), `normal` (distribución física completa con
  teclas decorativas), `extended` (igual que `normal`, con el numérico
  mostrado aparte). Los tres son distribuciones físicas/decorativas; no
  hay ninguna distribución tocable.
  Los tres botones de la UI se etiquetan, en lenguaje claro para
  principiantes, como "Solo letras" / "Letras y números" /
  "Con números al lado" (ver `btnSimple`/`btnNormal`/`btnExtended` en
  `strings.<locale>.js`); bajo el botón seleccionado se muestra una
  frase de una línea (p. ej. "Solo se ven las letras. Es lo más
  sencillo.") mediante `.keyboard-detail`, de modo que cada opción se
  explica con palabras cotidianas.
- `DATA.placement` / `DATA.lessons` / `DATA.words` / `DATA.wordThemes` / `DATA.numpadSteps` /
  `DATA.templates`: contenido de práctica por idioma
  (`{ es: [...], en: [...] }`), leído con `DATA.<campo>[App.i18n.locale()]`.
- Los nombres de los dedos viven en `strings.<locale>.js` bajo
  `finger.<id>.hand` / `.name`, no en `data.js`.

Para ampliar: añade una lección o palabra a los arrays de **ambos**
idiomas (`es` y `en`).

**Mayúsculas (Shift):** el `seq` de un paso de lección puede contener
una letra en mayúscula (p. ej. `'A'`) para exigir Mayús en esa tecla —
ver la lección `l16`/"Capitals". No existe una tecla
física distinta para la mayúscula; `gameKey(ch, shiftHeld)` compara la
tecla pulsada normalizada (en minúscula) contra `seq[pos].toLowerCase()`
y además exige `shiftHeld` (el `e.shiftKey` del keydown) solo cuando
`seq[pos]` es en sí mayúscula — un paso en minúscula nunca comprueba
el estado de Mayús, así que mantenerla pulsada por accidente no cuenta
como fallo. `oppositeShiftSide(finger)` en `assets/js/keyboard-view.js` codifica la
convención estándar de mecanografía (pulsar Mayús con el meñique del
lado *contrario* al de la mano de la letra); `handsSVG`/`renderHands`
resaltan ese segundo dedo con menor opacidad (`.finger.active-shift`)
junto al dedo principal, y `#guideText` añade una frase que lo nombra.

**Teclas especiales (Inicio/Fin/Re Pág/Av Pág/Supr):** un paso de
lección puede ser `{ specialKey: 'home' }` en vez de `{ seq: '...' }`
— ver la lección `l17`/"Special keys" y
`isSpecialStep(p)` en `assets/js/sequence.js`. Estas teclas no escriben un carácter,
así que el paso se completa de una vez con el keydown correcto en
lugar de recorrer un índice de `seq` — y, como no existe una
convención de dedo consistente para ellas, el resaltado de dedo de la
guía se omite por completo (`renderHands(null, null)`); solo la tecla
correspondiente en pantalla recibe el resaltado `.target`. Solo
`DATA.layouts.extended` dibuja estas teclas (una fila `specialKeyDef(id)`
añadida al principio en `data.js`); llevan un `ch` real (a diferencia
de otras teclas decorativas) para que `markTarget`/`flashKey`
puedan apuntarlas, pero `special: true` las mantiene fuera del reto de
"todas las teclas" (`typeableKeys`/`updateChallenge` omiten
`k.special`). La tabla `SPECIAL_KEY_DOM` de `normalizeKey` es el
único lugar que traduce los valores en bruto de `KeyboardEvent.key`
(`'Home'`, `'PageUp'`, …) a los ids internos usados en todo lo demás
(`data-ch`, `specialKey`, `keyLabel.*`).

**Plantillas extensibles (modo "Textos reales"):**
`DATA.templates.<locale>` es un array de `{ id, title, lines }` — una
tarea de escritura real y completa (un correo, una carta…) en vez de
una sola palabra o frase de práctica. A diferencia de `DATA.lessons`,
estas **no** están encadenadas en un desbloqueo lineal (ver
`renderTemplates()` en `assets/js/menu.js`): cada entrada está siempre abierta,
porque son textos de práctica independientes, no un currículo
graduado. `lines` es el texto dividido en líneas cortas;
`playTemplate(p)` convierte cada línea en un paso del motor de
secuencias (`{ seq: line }`), el mismo mecanismo que ya usa el paso
de texto plano de una lección — no hizo falta código nuevo en el
motor, solo una tarjeta de menú nueva, una pantalla nueva
(`#screenTemplates`, calcada de `#screenLessons`) y esta tabla
de datos. **Para añadir una plantilla nueva:** añade
`{ id, title, lines }` a los arrays de **ambos** idiomas (`es` y `en`)
en `data.js`; mantén `lines` a caracteres que el teclado modela
(letras minúsculas, `ñ`, la puntuación de `DATA.rows`: `,` `.` `-`,
mayúsculas con Shift — ver la lección "Mayúsculas" — y vocales
acentuadas del español á/é/í/ó/ú, que son ortografía correcta y se
esperan en un texto real en español). `expectedBaseChar()` en
`assets/js/sequence.js` quita el acento antes de buscar el dedo/tecla en pantalla,
ya que no hay una tecla `é` aparte — es la `e` compuesta con la tecla
muerta del acento, la misma idea que una mayúscula resolviendo a su
letra base. Evita igualmente `¡`, `¿`, `!` y `?`: a diferencia de los
acentos, esas no tienen ninguna tecla física en `DATA.rows` y se
tragarían la pulsación sin avisar. `id` debe ser único y estable — se
reutiliza como clave de finalización/progreso (`'template_' + id`).

### 2.4 Ancla de aprendizaje significativo: `transferMessage`

La superposición de celebración es corta: cuando se gana una estrella dice
solo «¡Has ganado una estrella!» seguido del elogio de la app («¡Muy
bien!»). La frase `transferMessage` («Esto te ayuda a escribir mensajes
reales a la familia en el ordenador.») ya no se añade a la superposición en
ningún modo; la clave se queda en los `strings.*.js` sin usar, hasta que se
quite o se use en otro sitio. La línea de estrellas (`T.starLine()` en
`assets/js/core.js`, que va como línea de meta de la superposición) se sigue
mostrando en cada finalización: las estrellas que hay y la siguiente meta.

### 2.5 Gate "solo ordenador" y bootstrap pre-paint de i18n

El `<head>` de `index.html` carga `assets/js/prepaint.js` (idioma) y `assets/js/gate.js`, dos scripts externos
pequeños, sin dependencias y síncronos (externos para que la CSP pueda
mantener `script-src 'self'`). Se ejecuta **antes del primer paint** y
hace dos cosas:

1. **Elige el idioma de la interfaz** en `assets/js/prepaint.js`, que carga primero
   (`?lang=`, después la elección guardada, después los idiomas del navegador
   y, por último, `en`) y fija `document.documentElement.lang` antes del primer
   pintado. El atributo `data-locales` de su etiqueta `<script>` lista los idiomas soportados.
2. **Detecta móvil/tablet** combinando UA (`mobile|tablet|android|…`),
   `pointer: coarse`, `maxTouchPoints` y `matchMedia('(max-width: 900px)')`.
   Si dispara, pone `data-app-blocked="mobile"` en `<html>` y cambia el
   `<title>` a "Solo en el ordenador — Teclatlon" (o "Computer only —
   Teclatlon" en inglés) para que la pestaña del navegador también avise.
   Las UA de escritorio (`windows nt|macintosh|x11|cros `) pasan
   aunque tengan pantalla táctil — un Surface, MacBook con Touch Bar o
   Chromebook convertible con teclado físico siguen siendo "ordenador".

Este mismo script también lee `localStorage['teclatlon:keyboard']`
directamente (la misma clave que escribe `assets/js/storage.js`,
envuelta en el mismo patrón try/catch por si el modo privado falla) y
aplica a `<html>`, antes del primer paint, el tema, el tamaño de texto y
los tres indicadores de ocultar/atenuar (`hide-legend`, `hide-numpad`,
`dim-celebration`). Un ajuste `focusMode` antiguo se traduce a esos tres
indicadores. Sin esto, la página parpadearía con el aspecto por defecto un
instante antes de que `assets/js/settings.js#applyOptions()` se ejecute en
`DOMContentLoaded`.

El HTML lleva al inicio del `<body>` un overlay estático
(`#mobileBlock`) con `hidden`, los textos `data-i18n` (`computerOnly`,
`computerOnlyReason`, `computerOnlySuggestion`) y `role="alertdialog"`.
La regla CSS
`html[data-app-blocked="mobile"] .container { display: none }`
oculta la app shell al instante; `app.js` quita el `hidden` del overlay
en el bloque "Boot" y, si está bloqueado, hace `return` antes de
inicializar listeners, contextos de audio o el motor de juego (no
queremos reservar recursos en un dispositivo que no va a usar la app).
Los estilos del overlay (`mobile-block*`) viven al final de `styles.css`
y tienen colores de fallback por si `tokens.css` aún no ha cargado.

### 2.6 Aviso de descanso: tiempo de práctica, no tiempo de reloj

`feedback.celebrate()` añade la frase `core.rest` ("¡Llevas un buen
Cuando se cumple el intervalo elegido en ajustes (`state.options.restMinutes`,
**20 minutos por defecto**), aparece una caja pequeña que no bloquea
(`#rest-notice`) con la frase `core.rest` ("¡Llevas un buen rato! Puedes
descansar si quieres.") y un botón «Seguir» (`core.restContinue`). No para
la actividad: no hay superposición, no se mueve el foco y el teclado sigue
funcionando; el botón solo quita la caja. No se muestra mientras hay una
celebración abierta. Al mostrarse, el contador vuelve a cero, así que el
aviso se repite cada N minutos de práctica. Si el tiempo se cumple dentro
de una celebración, `feedback.celebrate()` sigue añadiendo la frase a esa
superposición como respaldo.

Dos reglas definen qué se cuenta:

- **Cuenta tiempo de práctica, no tiempo de reloj.** El contador solo
  avanza si la pestaña está a la vista (`document.hidden === false`) y
  la persona ha pulsado alguna tecla o hecho clic en el último minuto
  (`IDLE_MS`). Una pestaña abierta en segundo plano, o una lectura larga
  de las instrucciones, no "ganan" un aviso que no hacía falta. La
  actividad se registra con dos listeners en fase `capture` sobre
  `document` (`keydown` y `pointerdown`), que ven el evento antes de que
  el motor de juego pueda pararlo.
- **Nunca se guarda.** El contador es una variable de módulo, no está en
  `localStorage`: cada sesión nueva empieza en cero. Lo único que se
  persiste es el intervalo elegido.

El contador se actualiza en `tick()`, que suma el tiempo transcurrido
desde la última llamada. Un `setInterval` de 15 s (`TICK_MS`) la llama
para que el contador no dependa de cuándo se termina una ronda, y
`restDue()` la llama otra vez antes de decidir, de modo que una
celebración que llega 3 minutos después del último tick sigue viendo el
total correcto.

El contrato vive entero en `feedback.js`: `DEFAULT_REST_MINUTES` (20), el
rango `REST_MIN`/`REST_MAX` (1 a 240 minutos) y el propio aviso. Se
exportan en `App.feedback` junto con `normaliseRestMinutes()`, la única
regla que decide qué es un intervalo válido, y esa función la usan las tres
parties: `assets/js/core.js` al normalizar lo guardado, el panel al confirmar lo
escrito y el propio contador al leerlo. Lo que no vale (campo vacío, valor
a medio escribir, algo de una versión anterior o un `localStorage` tocado a
mano) vuelve al predeterminado; lo que se sale del rango se acerca al
extremo más cercano en vez de descartarse.

En el panel de ajustes el control es una **caja de texto numérica con
flechas**, `<input type="number" id="restMinutesInput">`, no un desplegable:
quien escribe decide cuántos minutos quiere, sin estar limitado a una lista
que no tiene por qué incluir lo que le sirve. Las flechas del navegador
(`step="1"`, un minuto cada vez) y las flechas del teclado hacen lo mismo, y
`min`/`max` reflejan `REST_MIN`/`REST_MAX`. Se lee en `change` y no en
`input`, que es el momento en que el número está terminado: así un "1" a
medias camino del "15" no se guarda ni se recorta bajo los dedos de quien
escribe. `applyOptions()` reescribe el campo con lo que decida el
normalizador, de modo que la caja nunca se queda vacía ni mostrando un
número que el contador no vaya a entender.

Las flechas visibles son dos botones propios (`#restMinutesUp` y
`#restMinutesDown`), no el spinner nativo: Chromium **solo dibuja el spinner
cuando el campo tiene el foco**, así que una caja sin pulsar se quedaba sin
flechas, que es justo lo que hace inútil el "subir/bajar" que se pide. Cada
pulsación es un minuto y se guarda al momento, desde lo que haya en el
campo (o desde el intervalo en uso si está vacío). `applyOptions()` los
desactiva en los extremos del rango, y llevan su propio `color` del token
`--color-text` porque el reset de `base.css` no lo pone. El spinner nativo
no se desactiva: en `dark` y `contrast` se le añade `color-scheme: dark`
porque si no el navegador lo pinta con su gris oscuro, que desaparece sobre
`#1E2230` y sobre el negro puro del alto contraste.

#### Ver el contador: el reloj de la cabecera

El aviso no dice el número que lleva detrás, así que quien quiera saber
cuánto lleva no tiene forma de enterarse. El ajuste `⏱️ Ver el
temporizador` lo pinta: **apagado por defecto**
(`state.options.showTimer`), porque un reloj que nadie ha pedido es un reloj
que la app le ha puesto delante.

Va en la cabecera junto a `#stars`, porque ahí es donde la suite ya enseña
"un dato sobre esta sesión", y en el panel de ajustes **debajo de la fila
del aviso de descanso**, porque es el mismo contador visto del otro lado:
el aviso decide cuándo hablar, el reloj enseña el número sobre el que se
decide. Los dos se reinician a la vez.

Esa posición no sale sola del HTML. El cromo compartido
(`assets/js/suite-chrome.js`) mueve el contador de estrellas (`[data-suite-stars]`)
a su propia fila de controles —a la derecha de la marca y a la izquierda del
engranaje de ajustes—, y el reloj tiene que seguirlo allí. Por eso `app.js` lo
traslada con `placeSessionTimer()` cuando el cromo ya está montado
(`DOMContentLoaded`), **justo antes de las estrellas**. Sin ese traslado el reloj
se queda en la celda propia de la app y aparece en el extremo derecho de la
página, detrás del engranaje: el sitio donde no debe estar. Orden en pantalla,
de izquierda a derecha: **reloj, estrellas, engranaje**.

Deliberadamente **no es un segundo contador**. `App.feedback.practiceSeconds()`
devuelve el mismo `restElapsed` sobre el que espera el aviso, pasando por el
mismo `tick()`, así que los dos heredan gratis las mismas reglas: una
pestaña oculta no lo mueve, un teclado quieto no lo mueve, y cuando el
aviso salta y pone el contador a cero, el reloj vuelve a cero en el mismo
instante. `practiceSeconds()` solo devuelve segundos enteros; quien lo llama
vuelve a leerlo con su propio temporizador.

En `assets/js/settings.js` el reloj son dos funciones que no deben separarse:
`paintSessionTimer()` es dueña de lo que hay en pantalla (y, en la rama de
"apagado", también de quitarlo), y `ensureTimerTicking()` decide si hay
alguien preguntando que cambie. `ensureTimerTicking()` pinta **antes** de
decidir, también cuando el ajuste está apagado: salir antes en ese camino
deja el último número pintado, con la opción y el `aria-pressed` ya diciendo
apagado. Apagar el ajuste además limpia el `setInterval` del todo, en vez
de dejar un reloj corriendo detrás de un elemento oculto.

El elemento es `role="timer"` con `aria-live="off"`: un número que cambia
cada segundo no debe leerse en voz alta en cada cambio (WCAG 4.1.3), pero
sí debe tener nombre, así que `assets/js/settings.js` escribe un `aria-label` desde
`sessionTimerAria` junto al texto visible. Su color es
`--color-text-soft`, no `--color-star`: la estrella es un logro y el reloj
es información, y no debe leerse como un segundo premio en competencia.

### 2.7 Reto "todas las teclas": tres fases, ninguna en pantalla

El reto barre el teclado completo tres veces (`CHALLENGE_PHASES = 3`),
cada una con un orden distinto: fase 0 izquierda→derecha, fase 1
derecha→izquierda, fase 2 barajado. El orden se construye **una vez por
fase** (`challengeSequence()`, cacheado en `game.order`) y
`nextPendingKey()` lo recorre en orden: la tecla que dice la guía y la que
resalta `.target` son siempre la misma que valida `challengeKey()`. Antes
la fase aleatoria sorteaba una tecla nueva en cada consulta, así que la
tecla resaltada casi nunca era la que se aceptaba al pulsar y la fase no
se podía completar.

Las fases son un detalle interno: el texto junto a la mano dice solo qué
tecla pulsar y con qué dedo (`challengeGuide()`), nunca en qué fase está,
y por eso no hay claves `challengePhase*` en `strings.<locale>.js`. Cada
fase completada enciende su estrella en `#challengeStars` —`updateChallengeStars()`,
llamado al instante desde `advanceChallengePhase()`, no 800 ms después— y
el reto sigue; `endChallenge()`, que enciende también la última estrella,
da la ⭐ del modo y el logro `allKeys`, solo se llama tras la tercera.

Si se cambia la vista del teclado a mitad de reto, `reapplyChallenge()`
descarta `game.order` para que se reconstruya sobre el diseño nuevo.

#### La barra de progreso compartida

Una sola barra sirve a todas las actividades: `#gameProgress`, el
`.progress-bar` de `components.css` justo bajo la cabecera, en la pantalla de
juego. Las secuencias (colocación, lecciones, palabras, números, textos
reales) la pintan desde `updateProgress()`, letra a letra. El reto de todas
las teclas la pinta desde `updateChallenge()` con `T.paintProgress()` y su
texto "X de Y" va en `aria-valuetext`. `#challengeZone` ya no tiene barra
propia: solo contiene `.challenge-stars`, bajo la barra, sin meter ninguna
estrella dentro de su pista.

`.progress-bar` es la **barra compacta** de la suite: 6px de alto,
`position: relative`, con un `.progress-fill` pegado a su borde izquierdo.
Es una hoja: nunca envoltorio de otros bloques, porque el alto es justamente
su razón de ser. Las estrellas dentro de ella se recortaban (historial del
defecto: 24px de estrella en una caja de 6px con `overflow: hidden`).
`tests/timer-and-progress.spec.js` comprueba que la barra es la compartida
y que las estrellas están fuera de su pista.

#### Bloques de palabras y sus estrellas

Una ronda larga de palabras (`playWords()` en `modes.js`) se corta en bloques
de unas 13 palabras, y el paso que empieza cada bloque lleva `blockStart`. La
ronda se detiene ahí (`showBlockPause()`, "¡Parte n de total lista!" con
"Seguir"), sin terminar ni celebrar. Cada bloque gana una estrella en
`#challengeStars`, la misma fila y los mismos estilos que las estrellas de
fase de todas las teclas: `paintBlockStars()` en `sequence.js` dibuja una
estrella por bloque (`total` = pasos con `blockStart` + 1), enciende las
terminadas, hace pulsar la que se escribe y enciende la última al acabar la
ronda. Una ronda sin inicio de bloque oculta la fila. Las estrellas se calculan
solo a partir del índice del paso, así que no pueden desincronizarse de la
barra. `tests/words-block-stars.spec.js` las comprueba.

**`data-suite-progress`, para que la barra quede bajo la cabecera.** Ese
atributo es la señal que usa el cromo compartido (`assets/js/suite-chrome.js`)
para **mover** una barra de nivel de página a su propia fila, justo debajo de
la cabecera, y para que esa fila siga a la pantalla a la que pertenece la
barra (oculta con ella, visible con ella). La barra de la pantalla de juego es
de la app y la app conserva su id y sus actualizaciones, pero su sitio es el
compartido: la fila de una barra de nivel de página, bajo la cabecera, como en
toda actividad de la suite. El nodo se mueve, no se copia.

### 2.8 Texto del dedo: se escribe siempre, se oculta la caja

`state.options.showFingerText` (activado por defecto) controla el texto
junto a la imagen de la mano. Tanto `renderHands()` como
`challengeGuide()` **escriben siempre la frase** y lo que cambia es la
clase `hidden` del `<p>`: si al apagarlo se vaciara el `textContent`,
volver a activarlo dejaría una caja vacía hasta la siguiente tecla.
`applyOptions()` sincroniza esa clase en `#guideText` y `#guideTextFree`
al cambiar el ajuste, para que el efecto sea inmediato y no espere a la
siguiente pulsación.

---

### 2.9 Convenciones de código de `assets/js/` y `app.js`

Estas reglas mantienen legible la división en módulos. Salen del código
real: si una deja de cumplirse, corrige la regla o el código, no las dos
cosas a medias.

**Forma de un módulo.** Cada archivo de `assets/js/` empieza con la cabecera de
comentario (propósito, referencia a esta sección, cómo comparte estado) y
es un único IIFE en modo estricto que recibe `window.Teclatlon`:

```js
(function (T) {
  'use strict';
  var S = T.store;
  var $ = App.utils.$;
  var $$ = App.utils.$$;
  // ... funciones del módulo ...
  T.nombrePublico = nombrePublico;   // solo lo que usan otros módulos o app.js
})(window.Teclatlon);
```

Solo `core.js` crea el espacio compartido (`T.store`); los demás lo
reciben. Los alias `S`, `$` y `$$` se declaran únicamente si el módulo
los usa.

**Estilo.** ES5: `var`, `function`, comillas simples; sin `const`, `let`,
funciones flecha ni plantillas de cadena. Es el mismo estilo que el resto
de la base (`assets/js/`). Sin ES modules ni bundler: la app debe funcionar
desde `file://`.

**Estado.**

- Lee y escribe siempre a través de `S` (`S.state`, `S.game`). No guardes
  una referencia a `S.state` en una variable del módulo: una reasignación
  la dejaría obsoleta.
- Reasigna `S.state` solo en dos sitios: la migración de arranque
  (`core.js`) y el reset de «Borrar mi progreso» (`app.js`). En el resto de
  casos, modifica campos.
- Tras cambiar `S.state` llama a `T.save()`. `award` y `achieve` ya guardan
  por su cuenta.
- Si otro módulo debe poder cancelar un temporizador (por ejemplo, salir de
  una partida), guárdalo en `S` (`S.dictationTimer`). Un temporizador que
  solo usa su propio módulo se queda local, como el reloj de práctica
  (`timerIntervalId` en `settings.js`).

**Dependencias entre módulos.**

- Llama a otro módulo como `T.nombre(...)` en el momento de ejecutarse, no
  al cargar. Así el orden de los `<script>` solo importa para el código que
  corre al cargar.
- Todo lo que llame otro módulo tiene que estar exportado en `T`. Antes de
  quitar o renombrar un export, busca `T.nombre` en `assets/js/` y `app.js`.
  `scripts/checks/check.js` no lo comprueba.
- El código que corre al cargar (cablear listeners y botones) puede usar
  `App.*`, `DATA` y los módulos anteriores en el orden de `index.html`.
  `app.js` siempre es el último.
- La entrada del teclado físico es única: solo `keyboard-input.js` escucha
  `keydown`/`keyup` del documento y reenvía cada pulsación a `T.gameKey`,
  `T.challengeKey` o `T.dictationKey`, según el modo activo.

**Textos y DOM.**

- Los textos visibles salen solo de `App.i18n.t('clave')`, con
  `.replace('{n}', valor)` para los placeholders. Cada clave existe en los
  dos `strings.*.js` (§3).
- Las pantallas se cambian con `T.showScreen(id)`. Mostrar u ocultar un
  elemento se hace con la clase `hidden` (`classList.toggle`), no con
  `style.display`.
- `innerHTML` solo recibe marcado fijo o cadenas vacías (las estrellas del
  reto, el SVG de las manos). Nunca texto que venga del usuario: para eso,
  `textContent`.

**Comentarios.** En inglés, igual que el resto del código (§B.2 de
`CLAUDE.md`).

**Código en reserva.** Las métricas en vivo (`startMetrics`,
`updateLiveMetrics`, `state.metrics`) se conservan a propósito para una
función futura. El comentario de `sequence.js` dice qué falta para
activarlas. Antes de quitar código que parezca sin uso, mira si está en esa
lista.

**Añadir un módulo nuevo.**

1. Crea `assets/js/<nombre>.js` con la cabecera y el IIFE de arriba.
2. Añade `<script src="js/<nombre>.js"></script>` en `index.html`, después
   de sus dependencias y antes de `app.js`.
3. Añade la ruta a `FILES` en `sw.js` y sube `VERSION`.
4. Ejecuta `node scripts/checks/check.js`. Comprueba la sintaxis y que la ruta esté
   en `FILES`.
5. Actualiza la tabla de §2.2 y el árbol de §2.

### 2.10 Colores de las manos: dos paletas, un ajuste

El teclado y la guía de manos se colorean por mano (izquierda/derecha) o
por dedo. Los colores viven en `assets/css/tokens.css` como dos familias
de variables:

| Token | Pinta |
|---|---|
| `--color-hand-left` / `--color-hand-left-soft` | la mano izquierda (las teclas del pulgar, el pulgar del dibujo) |
| `--color-hand-right` / `--color-hand-right-soft` | la mano derecha (las teclas de los índices, los índices del dibujo) |
| `--color-finger-ring`, `--color-finger-middle`, `--color-finger-pinky` (+ `-soft`) | los otros tres dedos, en el modo «colores: dedos» |

La mano izquierda tiene su propia pareja aunque empiece con los mismos
valores que `--accent` / `--accent-soft`. El acento es el color de la
*interfaz* (botones, enlaces, foco); la pareja de la mano es el color de
la *mano*. Mantenerlos separados es lo que permite que la segunda paleta
repinte las manos sin repintar todos los botones de la app.

**Dos paletas.** `state.options.handContrast` (apagado por defecto)
elige entre ellas:

- **Por defecto**: mano izquierda azul (`#1B6CA8`), mano derecha verde
  (`#2E7D32`).
- **Alto contraste** (`data-hand-contrast="high"`): mano izquierda azul
  oscuro (`#0A4E8B`), mano derecha naranja vivo (`#C2410C`).

El motivo de la segunda paleta está medido, no es cuestión de gusto. El
azul y el verde por defecto están a una relación de luminancia de
**1.09:1** y sus tonos apenas distan 82°; bajo deuteranopía se
colapsan a **1.16:1**, así que para quien no los distingue las teclas de
la izquierda y las de la derecha son del mismo color. El equipo docente
avisó justo de eso. El par nuevo dista 169° de tono y conserva **3.09:1**
bajo deuteranopía, y azul/naranja es el par clásico a prueba de
daltonismo.

**El dedo anular cambia también.** La mano derecha toma el naranja, así
que el anular (naranja hasta ahora) pasa a verde. Sin ese cambio dos
dedos compartirían color y la leyenda «cada dedo tiene su color» sería
falsa.

**Reglas de accesibilidad que sigue esta paleta.**

- *El color nunca es la única pista* (WCAG 1.4.1): la leyenda bajo el
  teclado nombra las manos («Azul: mano izquierda. Naranja: mano
  derecha.»), la guía bajo el dibujo de las manos dice qué mano y qué
  dedo es, y la posición de la tecla en el teclado también lo dice. El
  texto de la leyenda sigue a la paleta (`legendHands` /
  `legendHandsHigh`); de eso se encarga `updateKeyboardLegend()` en
  `assets/js/keyboard-view.js`.
- *Contraste* (WCAG 1.4.6): cada tinte mantiene el glifo de la tecla en
  AAA (≥ 7:1) contra el color de texto de su tema, y cada color sólido
  supera 4.5:1 contra el fondo sobre el que se dibuja. Cada uno de los
  tres temas tiene su propio juego, porque un color que se lee sobre el
  crema no se lee sobre el casi negro.

**Cómo se activa.** `applyOptions()` (en `assets/js/settings.js`) pone o quita
`data-hand-contrast` en `<html>`; `assets/js/gate.js` también lo hace,
antes del primer pintado, para que el teclado nunca muestre los colores
viejos un momento y luego cambien delante de la persona. El atributo
solo está presente cuando el ajuste está activo: el aspecto por defecto
no cambia.

Como el repintado es solo CSS, el teclado no necesita volver a pintarse
cuando cambia el ajuste — y no debe: repintarlo borraría las marcas de
la partida en curso. Solo se reescribe la frase de la leyenda
(`T.updateKeyboardLegend()`).

**Una corrección que vino con esto.** `.key.target` (la tecla que hay
que pulsar) era blanca con la letra en color de acento. En el tema de
alto contraste forzado el acento es amarillo, y el amarillo sobre
blanco da 1.1:1: la letra que hay que escribir desaparecía. Allí la
tecla es negra, con la letra y el borde amarillos (19.6:1).

### 2.11 La pantalla de logros: las mismas estrellas y sin reiniciar

Dos reglas gobiernan la pantalla que aparece cuando se gana una estrella
(el bloque compartido `suite:celebrate` de `assets/js/feedback.js`).

**Dice las estrellas que tiene la persona.** La línea bajo la
felicitación es «Ya tienes X estrellas · A por las Y estrellas», con X =
las estrellas que tiene ahora y Y = el objetivo siguiente (el múltiplo de
cinco más cercano). `starLine()` en `assets/js/core.js` la construye con el
total real y llama a `ApptonomiaStars.mark(total)` (lo que le avisa a la
celebración de que hay una estrella nueva).

Antes llamaba a `ApptonomiaStars.line()`, que imprime el último
**hito** alcanzado — un múltiplo de diez. Con 12 estrellas la cabecera
decía 12 y la pantalla decía 10: dos números para lo mismo, en pantalla
a la vez. Las demás apps de la suite (calculia, okeymoney) imprimen el
total real, así que esta también. La regla del hito sigue vigente para
los *logros* (`assets/js/achievements.js`): la insignia «Diez estrellas»
se desbloquea con diez, no con doce.

`starsReached` es una entrada en plural (`one` / `other`): «Ya tienes 1 estrella»
cuando el total es exactamente uno, y «Ya tienes {n} estrellas» en el resto de
casos. El código llama a `App.i18n.t("starsReached", { count, n })`.

**«A por más» no reinicia la app.** El comportamiento por defecto del
bloque compartido es salir de la actividad como en una app de varias
páginas: busca un `.back-link` y, cuando no lo hay, recarga la página.
Esta app no tiene back link —es una sola página con sus propias
pantallas—, así que lo que pasaba era la recarga. Toda la app volvía a
arrancar desde la pantalla de nombre y el reloj de práctica se
reiniciaba: ese número vive en memoria, en `feedback.js`
(`restElapsed`), y una recarga lo tira.

Así que la app le pasa su propia acción a `celebrate()`: `cfg.onFinish`,
que es el hub desde el que empezó la ronda (la lista de lecciones, la
lista de plantillas, el menú). El reto ya lo hacía (`T.goMenu`). «A por
más» cierra ahora la celebración y devuelve a la persona a ese hub, en
la misma página y con el reloj sigue contando.

La celebración **no tiene temporizador**: se queda hasta que la persona
pulsa el botón. Los tests lo pulsan como lo hace una persona
(`dismissCelebration()` en `tests/app.spec.js`).

### 2.12 La actividad en la cabecera: un título, un botón

El bloque compartido de la cabecera (`assets/js/suite-chrome.js`) dibuja un
**bloque de actividad** en el centro de la fila de la cabecera —el enlace de
volver y el título de la actividad que está en marcha— y el resto de apps de
la suite lo usan en sus páginas de actividad (calculia: «🧮 Los Números»).
Esta app es una sola página con varias actividades, así que el bloque está
siempre en la cabecera y su contenido cambia con la pantalla.

`index.html` declara el bloque fuera del montaje de la cabecera (el bloque
compartido lo **mueve**, nunca lo copia):

```html
<div class="suite-chrome-activity" data-suite-activity id="suiteActivity" hidden>
  <span data-suite-menu-slot="btnBackToMenu"></span>
</div>
```

Dos reglas:

- **El título se escribe al cambiar de pantalla.** `showScreen()`
  (`assets/js/core.js`) llama a `showActivity(id)`, que escribe el título de esa
  pantalla (`modeLessonsName`, `modeTemplatesName`, `notebookTitle`,
  `modeFreeName`) y muestra el bloque. La pantalla de juego escribe su
  propio título —el modo que se está practicando, con
  `T.setActivityTitle()`, llamado por `assets/js/sequence.js`, `assets/js/challenge.js` y
  `assets/js/dictation.js`—, así que la cabecera dice «Lección: F y J» mientras esa
  lección está en marcha (en el subtítulo bajo la marca, vía
  `App.suiteChrome.setSubtitle` desde `setActivityTitle`). El menú y la pantalla del nombre no son una
  actividad: el bloque se queda oculto.
- **Hay un solo botón de navegación.** Es el propio «← Menú» del bloque
  compartido (`data-suite-menu-slot`), colocado en el bloque de actividad
  junto al título. Sube un nivel a través de `App.backStep()` (`app.js`): de
  un juego a la lista de la que salió, y de cualquier otra pantalla al menú.
  Las pantallas ya no llevan su propia barra superior.
- **La instrucción de la pantalla que está en marcha está en la cabecera, salvo en el juego.** En el juego, con barra de progreso, va bajo la barra: lleva `data-suite-instruction` en `index.html` y `core.js` no la mueve.
  Cada pantalla tiene una instrucción (el texto que dice qué hay que hacer:
  «Mira la tecla F…»). La fila de detalle de la cabecera —la que el bloque
  compartido dibuja bajo la marca, donde vive el saludo de la página
  principal— la lleva: el elemento se **mueve** allí, no se copia, así que
  en pantalla hay un solo texto y se lee siempre en el mismo sitio. El
  saludo (el de la página principal) se queda en la fila pero fuera de la
  vista mientras haya otra pantalla en marcha, de modo que la cabecera de
  una actividad nunca enseña lo que es del menú.

El título es un **h2**, porque el nombre de la app ya es el **h1** de la
página (el montaje de la cabecera tiene `data-suite-heading`): un h1 por
página. El bloque compartido da su aspecto al h1 de una subpágina, así que
`styles.css` declara ese mismo aspecto para este h2 (y el `display:none`
del bloque oculto, al que el `display:flex` compartido ganaría).

## 3. Internacionalización

Arquitectura multilingüe que sale al mercado con el **par base**
`es`/`en` (español, por defecto y fuente de la verdad, e inglés). El
núcleo i18n (`App.i18n`) está diseñado para soportar **N idiomas** —
los puntos que cambian (`SUPPORTED`, el detector pre-paint, `lang()`,
`scripts/checks/check.js`, `sw.js#FILES`, los botones del selector de idioma)
y la receta paso a paso viven en [`i18n.md`](i18n.md), la referencia
canónica para extender la app a idiomas adicionales. Léase junto a
`spec.md` §6 (política de idioma) y esta sección.

Mismo patrón multi-archivo que Apptonomia: `strings.es.js` y
`strings.en.js` registran cada uno un idioma con
`App.i18n.register(dict, 'es' | 'en')`; ambos archivos se cargan siempre
(ver `index.html`), y `App.i18n.locale()` decide cuál está activo.
`scripts/checks/check.js` comprueba la paridad de claves entre ambos archivos
(la app raíz y `legal/`). Los placeholders entre llaves (`'{n} veces'`)
se sustituyen en el código de `assets/js/` y `app.js` con `.replace('{n}', valor)`.

Claves comunes ya registradas en `core.*` en `assets/js/i18n.js` (no las
redefinas en `strings.<locale>.js`): `back`, `understood`, `listen`,
`listenInstructions`, `listenText`, `rest`, `dataProtection`.

El idioma activo sigue eligiéndose por defecto según el navegador
(`i18n.js#detect`, reflejado antes del primer pintado en `index.html`
— ver §2.5), pero se puede cambiar a mano: la fila "Idioma" del panel
de ajustes (`#accessibility-settings`, botones `.btn-language`, cableados en
`app.js`) y el selector explícito de `legal/index.html`
(`#btnLangEs`/`#btnLangEn`) llaman a `App.i18n.setLocale('es' | 'en')`.
`setLocale` guarda la elección en `localStorage` (`teclatlon:locale`,
que `i18n.js#locale()` lee antes de detectar) y recarga la página — no
hay re-render en caliente.

Para añadir un idioma nuevo: ver la receta completa en
[`i18n.md` §9](i18n.md). En resumen, hay que actualizar los dos arrays
`SUPPORTED` (`i18n.js` y el script de `index.html`) más el mapa
interno de `lang()`, `sw.js#FILES` y su `VERSION`, crear
`strings.<locale>.js` y `legal/strings.<locale>.js`, añadir los arrays
por idioma en `data.js`, y añadir un botón `.btn-language` en
`index.html`.

---

## 4. PWA y service worker

- `sw.js` es **network-first con caché de respaldo** (no cache-first:
  esa frase en documentos antiguos es incorrecta). El handler de
  fetch va a la red primero y replica la respuesta en la caché del
  SW, así la última versión del servidor es autoritativa siempre
  que el dispositivo tenga red; la caché solo entra cuando la red
  no responde.
- Contrato al tocar archivos:
  1. Archivo nuevo → añádelo a la lista `FILES`.
  2. Cualquier cambio a un archivo cacheado → sube `VERSION`
     (`teclatlon-vN`), o quienes tengan la PWA instalada no recibirán el cambio.
     `VERSION` es el único mecanismo que purga la caché SW vieja la
     próxima vez que se abra la app; sin bump, un redespliegue
     permanece invisible para los clientes que ya tienen el SW
     instalado.
- `manifest.json` usa un único icono SVG (`sizes: "any"`) — esta es una
  app solo de escritorio, así que no hace falta el conjunto de PNG
  192/512 que necesitaría un destino de pantalla de inicio de iOS.

---

## 5. Verificación

```bash
# Servidor local (cualquiera de los dos sirve; sin paso de compilación)
python -m http.server 8080     # → http://localhost:8080/index.html
npx serve .

# Comprobación estructural y de i18n (no hace falta npm install — solo stdlib)
node scripts/checks/check.js
```

`scripts/checks/check.js` comprueba: que cada archivo `.js` sea válido, que
`strings.es.js` y `strings.en.js` tengan las mismas claves (app raíz y
`legal/`), que cada ruta de `FILES` en `sw.js` exista en disco, que cada módulo de
`assets/js/` esté en `FILES` (si no, funcionaría online y fallaría sin conexión), y
que cada icono de `manifest.json` exista. La CI
(`.github/workflows/validate.yml`) ejecuta el mismo comando en cada
push y pull request.

El contraste de color y los tokens CSS no se comprueban desde este repo. Los
mide la suite Miralante, en su carpeta `contrast/` (fuera de teclatlon) con
`run-all.ps1` y `check-tokens.ps1`, que recorren los 8 proyectos a la vez.
No están en el CI y escriben en `sinonimia/` y liberan el puerto 4173, así que
se ejecutan solo desde la suite, nunca desde `npm`.

Aún no automatizado (comprobación manual antes de publicar un cambio):
recorrido real por el navegador de la pantalla de nombre, cada modo de
juego (lecciones, palabras, numérico, reto de todas las teclas) y la
escritura libre, en `es` y en `en`, verificando el flujo con teclado
físico (sin pulsar-para-escribir), los botones de audio, y que "🗑️
Borrar mi progreso" reinicia realmente el estado. Ver `spec.md`
para la lista completa de comprobación manual y `§1.2` arriba para
la expectativa multi-navegador.

---

## 6. Despliegue

Ver [`CI-CD.md`](../../CI-CD.md) para el detalle de
operación (configuración del dashboard, advertencias de deploy, nota
sobre el SW). Recapitulando: la raíz del repo es la salida del build,
un push a `main` dispara el build vía el conector de Git de
Cloudflare, los pull requests obtienen un canal de previsualización
automático. Un despliegue — incluso a un canal de previsualización —
es una operación de red: pide confirmación antes de ejecutarlo.

---

## 7. Otras apps de la suite: diferencias reales

Teclatlon es una de las apps de la suite Miralante (junto a Apptonomia,
Calculia, Okeymoney, Sinonimia y Memofun), todas con la misma filosofía
de accesibilidad y sin backend, y el mismo despliegue en Cloudflare
Workers (static assets). La guía canónica del grupo vive en el
[`technical.md` de Apptonomia](https://github.com/miralante/apptonomia/blob/main/doc/en/technical.md);
esta sección es el delta específico del proyecto: la tabla de abajo
recoge las **diferencias reales** entre este repo y las otras apps de
la suite, para saber qué se comparte, qué se recorta y qué se hace
intencionadamente distinto.

Las otras apps de la suite:

- **Apptonomia** (la referencia, hub-and-spoke, y además portal de la
  suite): `tools/<slug>/` por actividad (~60),
  `settings/`, `about/`, `content/`, `legal/` compartido.
- **Calculia** (hub-and-spoke, un solo dominio): el más cercano en
  forma a Apptonomia, reducido a 12 actividades de cálculo / lógica
  en dos bloques.
- **Okeymoney** (single-activity, dominio dinero/finanzas personales):
  la app de la suite más cercana a Teclatlon — ambas single-activity,
  ambas con `assets/js/` recortado, ambas comparten la misma forma de
  Cloudflare Workers (static assets) y ambas incluyen un
  `wrangler.toml` con binding `[assets]` (ver la tabla de abajo).
- **Sinonimia** (layout plano antiguo): PWA pre-patrón, usa
  `css/` / `js/` / `img/` planos en raíz en lugar de `assets/`, sin
  `sw.js` ni `manifest.json` (sin contrato PWA), un
  `scripts/validar.js` distinto en lugar de `scripts/checks/check.js`.

### Qué exporta de verdad cada núcleo `assets/js/*`

| Módulo | Teclatlon | Okeymoney | Apptonomia | Calculia | Sinonimia |
|---|---|---|---|---|---|
| `utils.js` (`shuffle, $, $$, reducedMotion`) | ✅ recortado | ✅ completo | ✅ completo | ✅ completo | n/a (plano `js/`) |
| `i18n.js` (`locale, setLocale, lang, register, t, pick, apply`) | ✅ recortado + identificadores en inglés (`SUPPORTED`, `DEFAULT_LOCALE`, `LOCALE_KEY`, `BCP47`, `LABEL`, `FLAG`) | ✅ completo + BCP47/LABEL/FLAG | ✅ completo | ✅ completo | n/a |
| `tts.js` (`App.tts.speak`) | ✅ | ✅ | ✅ | ✅ | n/a |
| `storage.js` (`get/set/remove`) | ✅ recortado (sin agregación multi-herramienta) | ✅ completo + `clearAll` | ✅ completo | ✅ completo | n/a |
| `feedback.js` (`success, encourage, celebrate`) | ✅ recortado (sin `lockUntilAck`) | ✅ completo | ✅ completo | ✅ completo | n/a |
| `dinero.js` / `money.js` (dominio dinero) | ❌ recortado (no se usa aquí) | ✅ `money.js` (fork de `dinero.js`) | ✅ `dinero.js` | ✅ `dinero.js` | n/a |

### Diferencias de layout (Teclatlon vs el resto)

| Archivo / carpeta | Teclatlon | Okeymoney | Apptonomia | Calculia | Sinonimia |
|---|---|---|---|---|---|
| `index.html` en raíz (single-activity) | ✅ | ✅ | ✅ | ✅ | ✅ |
| `tools/<slug>/` por actividad | ❌ recortado | ❌ recortado | ✅ (~60) | ✅ (12) | ❌ |
| Landing en `site/` | ❌ recortado (ninguna) | ❌ recortado | ❌ (ninguna) | ❌ (ninguna) | ❌ |
| `settings/` (ruta oculta) | ❌ recortado (el reset está inline en `index.html`) | ✅ | ✅ | ✅ | ❌ |
| `about/`, `content/` | ❌ recortado (ninguno) | ❌ recortado | ✅ | ❌ | ❌ (solo `about/`) |
| `legal/` (página de protección de datos) | ✅ | ✅ | ✅ | ✅ | ❌ |
| `assets/css/{tokens,base,components}.css` | ✅ | ✅ | ✅ | ✅ | ❌ (plano `css/styles.css`) |
| `assets/fonts/` (Atkinson + Nunito) | ✅ | ✅ | ✅ | ✅ | ❌ |
| `assets/img/logo.svg` | ✅ | ✅ | ✅ | ✅ | ✅ (`assets/img/logo.svg`) |
| `scripts/checks/check.js` (sin deps, Node stdlib) | ✅ N-locales | ✅ N-locales | ✅ amplio (`tools/`, …) | ✅ con catalog-parity lock | ❌ `scripts/validar.js` |
| Idioma de identificadores en `check.js` | inglés | inglés | español (convención antigua) | inglés | español (archivo distinto) |
| `sw.js` (PWA network-first con caché de respaldo) | ✅ | ✅ | ✅ | ✅ | ❌ |
| `manifest.json` (un único icono SVG) | ✅ | ✅ | ✅ (también tenía PNG) | ✅ (solo SVG) | ❌ |
| `_headers` (CSP + Permissions-Policy + CORP + COOP + Upgrade-Insecure-Requests) | ✅ | ✅ | parcial (sin CSP) | ✅ | ✅ (con CSP) |
| `404.html`, `robots.txt`, `sitemap.xml` | ✅ (servido vía `not_found_handling` en `wrangler.toml`; sin él es un 404 vacío, verificado en producción) | ❌ (Okeymoney depende de `not_found_handling` en `wrangler.toml`) | ❌ (`quick-guide.md`) | ✅ | ❌ |
| `wrangler.toml` | ✅ (`[assets] directory = "."`, `not_found_handling = "404-page"`, Workers + static assets, comprometido — añadido tras detectar el hueco del 404 al arreglar el CSP de `_headers`) | ✅ (`[assets] directory = "."`, Workers + static assets, comprometido) | ❌ | ✅ | ✅ (presente a propósito, fija el nombre) |
| `_redirects` | ❌ ausente (no hay SPA en la suite — cada página es su propia URL; ver [§8.5 más abajo](#85-lo-que-está-prohibido-en-toda-la-suite)) | ❌ | ❌ | ❌ | ❌ |
| `package.json` | ✅ herramientas de desarrollo y pruebas | ✅ herramientas de desarrollo y pruebas | ✅ herramientas de desarrollo y pruebas | ✅ herramientas de desarrollo y pruebas | ✅ herramientas de desarrollo y pruebas |

### Dónde se documentan las diferencias

| Decisión | Dónde lo explica Teclatlon |
|---|---|
| "Sin landing, sin routing por herramienta, sin `/settings/`" | Este archivo §2 y `CLAUDE.md` §4.2 |
| "`tools/<slug>/` por actividad se eliminó a propósito" | Este archivo §2 párrafo "Arquitectura" |
| "`assets/js/` recortado a lo que esta única actividad usa" | Este archivo §2.1 "núcleo compartido" y `CLAUDE.md` §5.6 |
| "Por qué existe `wrangler.toml`, sin `_redirects`" | [`CI-CD.md`](../../CI-CD.md) "Why `wrangler.toml`?" y "Why no `_redirects`?" |
| "Bilingüe por defecto (`es` + `en`); cómo añadir un tercer idioma" | [`i18n.md`](i18n.md) |
| "Cero menciones de discapacidad / terapia ocupacional / menores en archivos visibles al usuario" | [`spec.md`](spec.md) §4 y `scripts/checks/check.js` §5 |
| "Patrón transversal de la suite, qué está prohibido en todas las apps" | [§8.5 más abajo](#85-lo-que-está-prohibido-en-toda-la-suite) |
| "Cómo migrar un residuo raro de la fusión SPA si aparece" | [§8.5 más abajo](#85-lo-que-está-prohibido-en-toda-la-suite) |

Si alguno de los elementos "recortado" o "ausente" de arriba te
parece un bug, consulta la fuente citada antes de reintroducirlo: la
mayoría son decisiones documentadas del fork, no descuidos.

---

## 8. Patrón de la suite — cómo se construye cada app de Miralante

> 🌐 **Other language:** [English](../en/technical.md#8-suite-pattern-how-every-app-of-miralante-is-built)

Esta sección es la **guía canónica y transversal** de cómo se
construye y mantiene cada app de la [suite Miralante](https://apptonomia.uk).
Es la fuente de verdad que prevalece sobre el `technical.md`
(tecnico.md) de cualquier repo cuando entran en conflicto,
porque el objetivo es mantener las siete apps hermanas
(Apptonomia, Calculia, Memofun, Okeymoney, Sinonimia, Teclatlon,
Routime) consistentes: misma forma, mismas convenciones,
mismo deploy, mismo i18n, mismo comportamiento offline.

Un cambio en esta sección es un **cambio transversal a la
suite** y debe aplicarse a todos los repos. Un cambio en
otras secciones de este archivo es específico del proyecto y
se queda ahí.

> **Fuente de verdad de las reglas de producto** en este
> repo: [`spec.md`](spec.md).
> **Fuente de verdad del i18n**: [`i18n.md`](i18n.md).
> Esta sección **no** redefine esas; codifica el patrón que
> todas comparten.

### 8.0 El patrón en un párrafo

Cada app de la suite Miralante es una **PWA estática, sin
dependencias y offline-first**, construida a partir del mismo
esqueleto mínimo:

1. Un conjunto pequeño de **páginas HTML standalone** en la
   raíz del repo (una sola actividad) o bajo `tools/<slug>/`
   (hubs multi-actividad).
2. Cada página es una **URL real y navegable** — **no hay
   routing SPA**, ni cambio de vista en la misma página, ni
   `pushState`. Cada página se recarga al entrar; la
   navegación entre páginas es un clic normal en un `<a>`.
3. Las rutas ocultas (`about/`, `legal/`, `config/`)
   comparten la misma forma: `index.html` + `styles.css` + par
   `strings.<locale>.js`, con **interlinking en el pie** para
   que cualquiera de ellas esté a un clic de cualquier otra.
4. Un **service worker** (`sw.js`, network-first) cachea el
   shell (lista `FILES`, `VERSION` bumped) para que la app
   funcione offline.
5. **Sin paso de build de la app ni dependencias npm de ejecución.**
   El `package.json` de la raíz solo contiene herramientas de pruebas
   y queda excluido de los assets publicados. La raíz del repo es el
   output de deploy.

### 8.1 La forma de las páginas standalone

Este es el patrón que siguen todas las rutas ocultas y todas
las rutas públicas. La forma es idéntica en la suite; solo
cambian los contenidos.

#### 8.1.1 El esqueleto de cinco carpetas

Cada app expone las mismas cinco carpetas:

```
<app>/
  index.html              # Entrada pública (la actividad)
  app.js                  # Lógica
  data.js                 # Layouts sin locale + contenido por locale
  strings.es.js           # Textos UI en español (fuente de verdad)
  strings.en.js           # Textos UI en inglés
  styles.css              # Estilos específicos de la app
  assets/
    css/{tokens,base,components}.css
    fonts/                # Atkinson Hyperlegible + Nunito autohospedados
    img/                  # Icono de la app + imágenes decorativas
    js/{utils,i18n,tts,storage,feedback}.js
  about/                  # Ruta oculta: presentación
    index.html
    styles.css
    strings.es.js
    strings.en.js
    index.html
    styles.css
    strings.es.js
    strings.en.js
  legal/                  # Página de protección de datos (enlazada desde el pie)
    index.html
    styles.css
    strings.es.js
    strings.en.js
  config/                 # Ajustes (solo en apps que lo necesitan)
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

Las apps de una sola actividad (Teclatlon, Okeymoney) ponen el
`index.html` en la raíz del repo. Las apps multi-actividad
(Apptonomia, Calculia) ponen `tools/<slug>/index.html` por
actividad ; las cuatro carpetas
ocultas viven en la raíz del repo.

#### 8.1.2 La concha HTML de una página standalone

Cada página standalone abre con el mismo boilerplate. Abajo,
la **plantilla**; las desviaciones se indican donde apliquen.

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
      <!-- El idioma vive dentro del cajon del engranaje, como primera fila: el componente compartido lo mueve alli. En la cabecera solo queda el engranaje. No hay ningun boton de idioma en el HTML. -->
      <div class="suite-controls">
        <div id="locale-picker"></div>
      </div>
      <img src="../assets/img/logo.svg" alt="" width="80" height="80"
           class="logo-{legal|about}">
      <h1>…</h1>
      <p class="motto" data-i18n="tagline">…</p>
      <p class="intro" data-i18n="lead">…</p>
      <nav class="index">…opcional, solo en páginas largas…</nav>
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
  <!-- El desplegable necesita su configuracion ANTES que el
       componente. Los dos van diferidos, y los diferidos se ejecutan
       en orden de documento, con listarlos en ese orden basta. Los recursos se sirven sin caché, así que no hace falta ningún token de versión. -->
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

**Notas:**

- `data-i18n-title="pageTitle"` en `<html>` permite que
  `assets/js/i18n.js` rellene `document.title` durante
  `init()`. El `<title>` hardcoded es el fallback que la
  pestaña del navegador mostraría antes de que i18n.js se
  ejecute (y el fallback de la cache del SW).
- La clase propia de la página en el wrapper
  `<div class="container …">` es bajo la que `styles.css` de
  la página scopea sus reglas (`legal-page`, `about-page`,
  `team-page`). Sin prefijos ancestro `.sp-*` (eran residuo
  de la fusión SPA, retirado en 2026-09; ver `git log`).
- El pie es **siempre** los mismos cinco enlaces (en el mismo
  orden) en `about/` y `legal/`. `config/` tiene un
  pie reducido que solo vuelve a la SPA. La raíz de la app
  (`index.html`) **no** renderiza este pie (tiene su propio
  pie con el botón de reset y el enlace a protección de datos
  — ver §2 arriba).

#### 8.1.3 El par de strings

Cada carpeta standalone trae su propio par `strings.es.js` /
`strings.en.js`. Siguen el patrón **clave plana,
IIFE-register**; `scripts/checks/check.js` extrae el diccionario vía
`vm.createContext` con un stub `App.i18n.register` y verifica
la paridad de claves entre locales.

```javascript
/* legal/strings.es.js — texto de la página (ES). */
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
    /* …más claves… */
    footerActivities: 'Ir a la aplicación',
    footerAbout: 'Sobre este proyecto',
    footerSettings: 'Ajustes'
  }, 'es');
})();
```

Las claves son planas (sin namespacing tipo
`legal.pageTitle`); la página **es** el namespace, porque el
archivo vive en su propia carpeta. Las claves comunes
(`core.back`, `core.listen`, `core.dataProtection`) ya vienen
en `assets/js/i18n.js` y no se redefinen aquí.

#### 8.1.4 La hoja de estilos standalone

Cada carpeta standalone trae su propio `styles.css`. Es **el
antiguo `assets/css/subpages.css` dividido por página**, con
los prefijos ancestro `.sp-legal` / `.sp-about` eliminados
(eran residuo de la fusión SPA). La clase wrapper de la
página (`<div class="legal-page">`, `<div class="about-page">`,
etc.) es la que usa el CSS para scope:

```css
.legal-page { max-width: 880px; }
.legal-page .cabecera-legal { … }
.legal-page .index a { … }
.legal-page section { … }
```

**No** introduzcas nombres de clase por página que colisionen
con los componentes compartidos (`base.css` ya define
`.header`, `.motto`, `.index`, `.btn`, `.card`, `.stack-column`, …).
Cuando la página standalone necesite un aspecto distinto,
scopea la regla bajo la clase de la página — nunca bajo un
`.header` o `.index` genérico.

### 8.2 El núcleo compartido

Cada app de la suite trae los mismos seis ficheros bajo
`assets/js/`, en el mismo orden de carga, con la misma forma
exportada. Adelgazar está permitido; **añadir** funcionalidad
de vuelta está prohibido a menos que sirva a una necesidad
concreta (las notas de adelgazamiento en §2.1 arriba son la
justificación canónica).

| Módulo | Superficie | Requerido por |
|---|---|---|
| `utils.js` | `App.utils.shuffle / $ / $$ / reducedMotion / wakeLock` | cada página |
| `i18n.js` | `App.i18n.{locale, setLocale, lang, register, t, pick, apply, SUPPORTED, DEFAULT_LOCALE, LABEL, FLAG}` | cada página |
| `tts.js` | `App.tts.speak` | solo páginas que leen en voz alta (la mayoría) |
| `storage.js` | `App.storage.{get, set, remove}` | solo páginas que leen o escriben `localStorage` (`index.html`, `config/`) |
| `feedback.js` | `App.feedback.{success, encourage, celebrate}` | solo el código de la actividad (`assets/js/` y `app.js`) |

El orden de carga es `utils.js → i18n.js → tts.js → storage.js →
feedback.js → strings.<locale>.js → data.js → app.js`. `i18n.js`
debe cargar **antes** que `tts.js` y `feedback.js`, que leen
el idioma activo.

Tanto `strings.es.js` como `strings.en.js` cargan siempre (no
están gateados por `locale`); `App.i18n.locale()` decide cuál
está activo. El locale se elige primero de
`localStorage['teclatlon:locale']`, luego de `navigator.language`
(fallback `'es'`).

### 8.3 El contrato de la PWA

El service worker es **network-first, cache-fallback**,
declarado en `sw.js` y commiteado junto a `manifest.json`. El
contrato:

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
  /* una entrada por fichero del shell, incluyendo cada
     index.html / styles.css / par strings.<locale>.js de las
     páginas standalone */
  './legal/index.html',
  './legal/styles.css',
  './legal/strings.es.js',
  './legal/strings.en.js',
  /* …about/, config/ igual… */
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

Dos reglas gobiernan cambios en `FILES`:

1. **Fichero nuevo → añadirlo a `FILES`.** El handler
   `install` mete cada fichero individualmente (nunca
   `cache.addAll`, que aborta en el primer fallo y rompe la
   cache para todos).
2. **Cualquier cambio en un fichero cacheado → bumpear
   `VERSION`** (`'teclatlon-vN'` → `'teclatlon-vN+1'`). Sin el
   bump, un usuario offline queda atascado en la versión
   vieja para siempre, porque el handler `activate` solo
   purga caches con un nombre distinto.

`scripts/checks/check-version-bump.js` aplica (2): hace
`git show HEAD:sw.js` para ver qué `VERSION` había en el
último commit, lo compara contra el `VERSION` actual, y
verifica que `FILES` y el diff contra HEAD coincidan. Si no
coinciden, el script falla y el job `cache-bump` de CI
también falla.

Cada página standalone también ejecuta
`navigator.serviceWorker.register('../sw.js')` desde su
script inline, así una visita directa a `/legal/`,
`/about/` prima el SW para la raíz de la SPA del
mismo modo que hace `index.html`.

### 8.4 Invariantes de i18n

Estas son no negociables en toda la suite. Un cambio de
locale está incompleto hasta que **todos** los ficheros de
esta lista estén actualizados:

1. `assets/js/i18n.js#SUPPORTED` y `#DEFAULT_LOCALE`.
2. `assets/js/i18n.js#BCP47` (para selección de voz en
   `speechSynthesis`).
3. El detector pre-paint en `index.html` (el `<script>`
   inline que elige el locale antes del primer paint — ver
   §2.5 arriba).
4. `strings.<locale>.js` y cada par `strings.<locale>.js`
   por carpeta (`legal/`, `about/`, `config/`).
5. `data.js`: cada array dividido por locale
   (`DATA.lessons.<locale>`, `DATA.words.<locale>`,
   `DATA.templates.<locale>`, `DATA.numpadSteps.<locale>`).
6. `sw.js`: añadir los nuevos `strings.<locale>.js` a
   `FILES` y bumpear `VERSION`.
7. `scripts/checks/check.js`: la verificación de paridad funciona
   en N locales sin cambios de código (los coge todos vía
   `fs.readdirSync`); confirmar que el script sigue pasando
   tras añadir el locale.

La receta paso a paso completa (con código de ejemplo) está
en [`i18n.md`](i18n.md).

### 8.5 Lo que está **prohibido** (en toda la suite)

Estos son antipatrones observados en algún momento y
retirados explícitamente; el historial de commits es la fuente
de verdad de cada retirada. La regla es: "si te ves tentado
de usar uno de estos, para y vuelve a leer esta sección".

- **Sin SPA / sin `pushState` / sin secciones `view-*`.**
  Cada página es su propia URL. No fusionar `legal/`,
  `about/` dentro de `index.html` como secciones
  ocultas, ni siquiera con un redirect shim. Se intentó en
  2026-09 (`spa: merge`) y se revirtió en la misma release;
  ver `git log` para las lecciones aprendidas. La
  navegación entre páginas debe ser siempre un clic real en
  un `<a>`, y cada ruta oculta debe estar a un clic de
  cualquier otra vía el pie compartido.
- **Sin `App.goLegal` / `App.goAbout` / `view-legal` /
  `view-about` / `sp-legal` / `sp-about` / `sp-idioma` /
  `subpages.css`.** Todos pertenecen al modelo de fusión
  SPA retirado.
- **Sin `_redirects` SPA catch-all.** Cloudflare lo
  rechaza como loop; documentado en `CI-CD.md` y en
  la receta de deploy.
- **Sin flash de `data-app-blocked="mobile"`.** El script
  pre-paint es un único `<script>` inline en `<head>`; no
  lo dividas en un `.js` aparte (CSP `script-src 'self'`
  lo permitiría, pero la garantía de timing síncrono solo
  se cumple con scripts inline en la cabeza).
- **Sin dependencias de ejecución.** El `package.json` de la raíz solo
  contiene herramientas de desarrollo y CI. `.assetsignore` excluye los
  manifests, `node_modules/`, las pruebas y los scripts de los assets
  publicados.
- **Sin CDNs de JS.** Todas las fuentes, iconos y JS
  vienen en `assets/`.
- **Sin imports de ES modules** (`<script type="module">`).
  La app debe funcionar desde `file://` para uso offline;
  los ES modules rompen eso.
- **Sin base de datos en tiempo real, sin login, sin
  cookies, sin analítica.** La persistencia es solo
  `localStorage`.
- **Sin teclado en pantalla táctil** en apps que apuntan
  al teclado físico del ordenador (Teclatlon, importes
  tipeados de Okeymoney, palabras tipeadas de Sinonimia).
  El teclado en pantalla es solo decorativo.

### 8.6 Checklist de validación

Ejecutar esto en cada PR que toque cualquiera de los
ficheros de superficie (`*.html`, `*.js`, `*.css`, `sw.js`,
`manifest.json`, `data.js`):

```bash
npm install                         # una vez, para instalar Playwright
npx playwright install chromium     # una vez, para instalar Chromium
npm run test:ui                     # todos los flujos de UI deben pasar
node scripts/checks/check.js               # debe reportar OK (N checks, sin fallos)
node scripts/checks/check-version-bump.js  # debe pasar y confirmar el bump si aplica
```

Estos tres checks son obligatorios antes de hacer `push`.

Después abrir las páginas afectadas en un navegador en
`http://localhost:<puerto>/<ruta>` y recorrer el smoke
manual:

- `index.html` arranca en la pantalla de nombre o en el menú
  según el estado guardado; el roundtrip de `localStorage`
  funciona; el botón "🗑️ Borrar mi progreso" resetea tanto
  los datos como la UI.
- `/legal/` carga con el h1, lema y pie localizados; el
  selector de idioma cambia `lang`, `document.title` y cada
  texto `data-i18n` sin parpadeo de valores antiguos.
- `/about/` igual; sus enlaces del pie navegan
  entre ellos y a `/legal/` y `/config/` sin recargas
  antes de que el SW se prime.
- `/config/` lista el estado guardado y sus dos botones de
  reset funcionan (confirmación en dos pasos).
- Refrescar una vez tras la primera carga y verificar que
  `navigator.serviceWorker.controller` no es null.

Si algo falla, el cambio no encaja con el patrón de la suite
y debe revisarse antes de aterrizarlo.

### 8.7 Diferencias entre repos (lo que esta sección **no** cubre)

Cada app es una variante de una sola actividad del patrón de
arriba. Las diferencias por app — qué se comparte con la
suite, qué se adelgaza, y qué es intencionalmente distinto —
se documentan en el `tecnico.md` § "Other apps of the suite:
real differences" (la "diferencia específica del proyecto")
de cada repo. Usa esa sección para decidir si una
desviación en un repo es intencional antes de copiarla a
otro.

Esta sección canónica vive en el `tecnico.md` /
`technical.md` de **todos los repos** de la suite, mantenida
en sincronía. Si la cambias en un repo, espejéala en los
demás en el mismo PR.

### 8.8 Ver también

- §2 arriba — Recetas y contratos específicos de Teclatlon
  que se construyen sobre este patrón.
- [`i18n.md`](i18n.md) — Cómo añadir un idioma manteniendo
  las invariantes de i18n intactas.
- [`CI-CD.md`](../../CI-CD.md) — Contratos de
  deploy y SW/headers a nivel de Cloudflare Workers.
- [`spec.md`](spec.md) §"Mandatory rule" — Las invariantes
  de accesibilidad y "ninguna mención clínica" que cada
  página debe respetar.

---

## 9. Licencia

GNU AGPL v3.0. Ver [`LICENSE`](../../LICENSE).

## Cabecera compacta de la aplicación

La cabecera principal sigue el modelo de Memofun: icono de 44px (32px por
debajo de 650px), título Nunito de 28px (22px en móvil), atribución a la suite
y controles alineados. Usa un margen interior vertical de 8px y separa las
filas 6px. El texto secundario tiene peso normal y el contador de estrellas
es compacto. El desplegable de idioma, dentro del cajón del engranaje, muestra nombres completos en escritorio
y ES/EN en móvil, con nombres accesibles completos. Teclatlon conserva sus
controles de teclado y ajustes; Enroca conserva navegación y ajustes. Estos
estilos de cabecera no cambian los controles de las actividades.
