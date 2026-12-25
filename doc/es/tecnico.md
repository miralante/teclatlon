# Información técnica

> Documentación para quienes quieran entender, mantener o ampliar Teclatlon.

| Documento | Qué contiene | Cuándo leerlo |
|---|---|---|
| [`doc/es/spec.md`](spec.md) | Alcance de producto, audiencia y reglas no negociables | Cuando cambie qué hace la app o para quién |
| [`doc/es/tecnico.md`](tecnico.md) (este) | Arquitectura, núcleo compartido, contratos y recetas de desarrollo | Cuando modifiques el código |
| [`doc/es/i18n.md`](i18n.md) | Cómo añadir un idioma soportado | Cuando añadas una traducción |
| [`doc/es/producto.md`](producto.md) §2 | Regla "solo ordenador", gate de móvil | Cuando toques el teclado en pantalla o el gate |
| `CLAUDE.md` en la raíz del repo | Flujo operativo para agentes de IA | Solo cuando un agente de IA haga el cambio |
| `git log` | Historial del proyecto | Cuando se pregunte "¿por qué?" sobre una decisión pasada |

Cada tema tiene una fuente canónica: producto en `spec.md`, cuestiones técnicas en este documento, i18n en `i18n.md`. La hoja de ruta cerrada del proyecto vive en `git log`. `CLAUDE.md` solo define el flujo para agentes de IA y no redefine estas reglas.

---

## 1. Restricciones técnicas no negociables

Las comunes están en §C. Lo propio:

- **Estilo ES5**: `var`, funciones clásicas y funciones autoejecutadas con `'use strict'`. Los identificadores y los
  comentarios van en inglés; los textos, en su idioma.
- **Solo teclado de ordenador.** El de la pantalla es decorativo ([`producto.md`](producto.md) §2).

### 1.1 Alojamiento y despliegue

Está en [`CI-CD.md`](../../CI-CD.md): cómo se publica, las cabeceras y la caché.

### 1.2 Navegadores

El teclado en pantalla, la guía de manos y `keydown` deben funcionar en Chromium, Firefox y WebKit de escritorio. La
emulación táctil queda fuera de alcance.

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
diseno.md §1) se lee de `state.options` y se aplica con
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

Está en [`i18n.md`](i18n.md): cómo se elige el idioma, qué archivos hay y cómo se añade otro. Los números de una frase se cambian en el
código con `.replace('{n}', valor)`. El contenido de `data.js` va dividido por idioma.

## 4. PWA y service worker

El contrato (`FILES`, `VERSION` y la estrategia de red primero) está en [`CI-CD.md`](../../CI-CD.md). El `manifest.json` lleva un único icono SVG: la app es solo de
escritorio.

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
Borrar mi progreso" reinicia realmente el estado. Ver `accesibilidad.md` §8
para lo que se comprueba a mano y `§1.2` arriba para
la expectativa multi-navegador.

---

## 6. Despliegue

Está en [`CI-CD.md`](../../CI-CD.md): cómo se publica, las cabeceras y la caché.

## 7. Otras apps de la suite: diferencias reales

Lo que Teclatlon hace de otra manera es a propósito. Las formas de cada app están en `apptonomia/doc/es/tipos-de-app.md`.

| Diferencia | Dónde se explica |
|---|---|
| Un solo propósito: no hay `tools/<slug>/` | §2 |
| `assets/js/` recortado a lo que usa esta app | §2.1 |
| La app se bloquea en un móvil o una tableta | §2.5 |
| Una sesión cuenta tiempo de práctica, no de reloj | §2.6 |

<!-- suite:technical:begin -->
## C. Técnica común de la suite

Este bloque es el mismo en todas las apps y está bloqueado: se cambia en
`apptonomia/doc/templates/doc/es/tecnico.md` y se replica. Lo que una app hace de otra manera está en el resto
de este documento, con su motivo.

### C.1 La forma

- Cada app es un **sitio estático**: HTML, CSS y JavaScript sin frameworks y sin paso de build. La raíz del
  repositorio es lo que se publica.
- **Cada página es una dirección real.** Se navega con enlaces `<a>`. Las pantallas internas de una app de una
  sola página siguen el contrato de `apptonomia/doc/es/app-una-pagina.md`.
- `about/`, `legal/`, `celebration/` y `404.html` tienen la misma forma en todas. No hay página de ajustes: los
  ajustes y el borrado de datos están en el cajón del engranaje.
- El tipo de la app está en `shape`, dentro de `app.config.json`; `check-shape.js` comprueba lo que exige.

### C.2 El código compartido

- Un componente que usan dos apps se define **una vez** en `apptonomia/scripts/suite/` y se copia. La copia
  nunca se edita a mano: `scripts/checks/suite.lock.json` guarda su registro y el lint falla si cambia.
- Hay dos tipos de copia: el fichero entero y el bloque entre las marcas `suite:<nombre>:begin` y
  `suite:<nombre>:end`. Lo que queda fuera de las marcas es de la app.
- Los scripts son clásicos y cuelgan de `window.App`. El orden de carga es parte del contrato: primero el
  núcleo, luego los textos, luego los datos y al final la lógica.

### C.3 Datos en el dispositivo

- Solo `localStorage`, `sessionStorage` o IndexedDB. Sin servidor, sin cuentas y sin cookies.
- Todas las claves llevan el prefijo propio de la app. El borrado se limita a ese prefijo; nunca se usa
  `localStorage.clear()`, porque borraría datos de otras.
- Qué se guarda y qué no lo decide [`spec.md`](spec.md) §2.4.

### C.4 Qué no se hace

| No | Por qué |
|---|---|
| Dependencias de ejecución. `package.json` solo tiene herramientas de prueba | La app tiene que seguir funcionando sin mantenimiento |
| Recursos de otros dominios: CDN, letras, analítica o API | Privacidad y uso sin conexión |
| Módulos ES (`<script type="module">`) | La app se puede abrir desde `file://` |
| Fundir `about/` o `legal/` dentro de `index.html` | Se probó y se retiró: rompía la navegación |
| Textos de interfaz dentro del HTML o de la lógica | Van en `strings.<idioma>.js` |
| Repetir aquí `i18n.md` o `CI-CD.md` | Dos copias acaban diciendo cosas distintas |

### C.5 Navegadores

Las versiones actuales de Chrome, Edge, Firefox y **Safari, también en iPhone y iPad**. Una función que
Safari no tenga necesita una alternativa que haga lo mismo.

### C.6 Antes de dar un cambio por bueno

`npm run lint` mientras se edita y `npm run validate` antes de integrar. Después se abre en el navegador lo que
se ha tocado.
<!-- suite:technical:end -->

## 9. Licencia

GNU AGPL v3.0. Ver [`LICENSE`](../../LICENSE).
