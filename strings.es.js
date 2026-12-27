/* ============================================================
   Teclatlon — Texts (ES)
   Language-specific file. Loaded conditionally from index.html
   depending on App.i18n.locale().
   ============================================================ */
(function () {
  'use strict';

  App.i18n.register({
    docTitle: 'Mecanografía con el teclado del ordenador, a tu ritmo',
    core: {
      chrome: {
        about: 'Sobre la app',
        legal: 'Protección de datos',
        byline: 'Una app de',
        menu: 'Salir',
        menuAria: 'Salir',
        skip: 'Ir al contenido'
      }
    },
    suiteBy: 'Una app de',
    "title": "⌨️ Teclatlon",
    "nameScreenText": "¡Hola! ¿Cómo te llamas? Escribe tu nombre con el teclado.",
    "nameInputAria": "Escribe tu nombre",
    "btnSaveName": "✅ Listo",
    "btnSkipName": "Ahora no",
    "keyboardViewAria": "Vista del teclado",
    "colorModeLabel": "Colores del teclado",
    "btnSimple": "🔤 Solo letras",
    "btnNormal": "⌨️ Letras y números",
    "btnExtended": "🔢 Con números al lado",
    "btnColorsHands": "🎨 Colores: manos",
    "btnColorsFingers": "🎨 Colores: dedos",
    "legendFingers": "Cada dedo tiene un color.",
    "legendHands": "Azul: mano izquierda. Verde: mano derecha.",
    "legendHandsHigh": "Azul: mano izquierda. Naranja: mano derecha.",
    "handContrastLabel": "🎨 Contraste de manos",
    "handContrastLabelAria": "Activar o desactivar el contraste alto entre los colores de las manos",
    "handContrastLabelOn": "✅ Contraste de manos: activado",
    "handContrastLabelOff": "⬜ Contraste de manos: desactivado",
    "handContrastHelp": "Los dos colores de las manos se distinguen mejor. La mano izquierda es azul. La mano derecha es naranja.",
    "btnClearProgress": "🗑️ Borrar mi progreso",
    "confirmClear": "¿Seguro? Toca otra vez para borrar.",
    "clearedNotice": "Todo borrado. Empiezas de nuevo.",
    "greetingHello": "¡Hola! ¿Qué quieres hacer hoy?",
    "greetingWithName": "Hola {name}, ¿qué quieres hacer hoy?",
    "modePlacementName": "Coloca los dedos",
    "modePlacementDetail": "Cada dedo tiene su tecla.",
    "modeLessonsName": "Paso a paso",
    "modeLessonsDetail": "Aprende las letras en orden.",
    "modeWordsName": "Palabras",
    "modeWordsDetail": "Escribe palabras y tu nombre.",
    "modeAllKeysName": "Todas las teclas",
    "modeAllKeysDetail": "Enciende todas las teclas.",
    "modeNumbersName": "Números",
    "modeNumbersDetail": "Usa el teclado de números.",
    "modeDictationName": "Dictado",
    "modeDictationDetail": "Escucha una letra y púlsala.",
    "dictationInstruction": "Escucha la letra y pulsa su tecla.",
    "dictationLetterNames": {"a":"a","b":"be","c":"ce","d":"de","e":"e","f":"efe","g":"ge","h":"hache","i":"i","j":"jota","k":"ka","l":"ele","m":"eme","n":"ene","ñ":"eñe","o":"o","p":"pe","q":"cu","r":"erre","s":"ese","t":"te","u":"u","v":"uve","w":"uve doble","x":"equis","y":"i griega","z":"zeta"},
    /* Dictation: what the activity is, and how to get the letter again.
       UNE 153101 easy read — one short sentence per step, everyday words. */
    "dictationWhatTitle": "¿Qué haces aquí?",
    "dictationStepListen": "Oyes una letra.",
    "dictationStepSay": "Dices su nombre en voz alta.",
    "dictationStepPress": "Pulsas su tecla en el teclado.",
    "dictationStepRetry": "Si te equivocas, la oyes otra vez.",
    "dictationStart": "▶ Empezar",
    "dictationAgain": "🔊 Escuchar otra vez",
    "dictationProgress": "{done} de {total} letras",
    "dictationLetterNote": "La letra también está escrita aquí, por si no la oyes.",
    "modeFreeName": "Escribe libre",
    "modeFreeDetail": "Escribe y escucha tu texto.",
    "modeTemplatesName": "Textos reales",
    "modeTemplatesDetail": "Practica con un correo o una carta.",
    "changeNameAria": "Cambiar mi nombre",
    "notebookOpenAria": "Mi cuaderno de estrellas",
    "notebookTitle": "Mi cuaderno de estrellas",
    "notebookInstruction": "Esto es lo que llevas hecho hasta ahora.",
    "notebookStarsLabel": "Estrellas ganadas",
    "notebookDoneLabel": "Actividades hechas",
    "notebookDoneOf": "de {total}",
    "notebookProgressAria": "{done} de {total} actividades hechas",
    "notebookDone": "Hecha",
    "notebookPending": "Pendiente",
    "lessonsInstruction": "Termina una lección para abrir la siguiente.",
    "lessonLockedAria": "Lección {n} cerrada. Termina la anterior.",
    "templatesInstruction": "Elige un texto para practicar.",
    "templateInstruction": "Escribe la siguiente línea.",
    "gameTitleDefault": "Juego",
    "listenTextButton": "🔊 Escuchar mi texto",
    "listenTextAria": "Escuchar mi texto",
    "clearTextAria": "Borrar el texto",
    "freeInstruction": "Escribe lo que quieras y escucha tu texto.",
    "freeAreaAria": "Escribe aquí lo que quieras",
    "freeAreaPlaceholder": "Escribe aquí...",
    "wellDone": "¡Muy bien!",
    "wordsBlockDone": "¡Parte {n} de {total} lista!",
    "wordsBlockContinue": "Seguir",
    "starsReached": { one: "Ya tienes {n} estrella", other: "Ya tienes {n} estrellas" },
    "starsGoal": "A por las {n} estrellas",
    "starEarned": "¡Has ganado una estrella!",
    "wellDoneWithName": "¡Muy bien, {name}!",
    "typeYourName": "Escribe tu nombre.",
    "typeTheWord": "Escribe la palabra.",
    "allKeysTitle": "Todas las teclas",
    "allKeysInstruction": "Pulsa todas las teclas de tu teclado. Cada tecla se enciende en la pantalla.",
    /* El reto "todas las teclas" tiene tres fases (izquierda→derecha,
       derecha→izquierda y aleatoria), pero son un detalle interno: la
       persona ve qué tecla pulsar y con qué dedo, nunca en qué fase
       está. No hay claves de fase porque no se muestran. */
    "challengeNextKey": "Pulsa la tecla {key} con el dedo {finger} de la mano {hand}.",
    "challengeNextKeyThumb": "Pulsa la tecla {key} con el pulgar.",
    "doneOfTotal": "{done} de {total}",
    "typeAria": "Escribe: {seq}",
    "pressKeyAria": "Pulsa: {key}",
    "thumbText": "Pulgar. La tecla de espacio.",
    "handFingerText": "Mano {hand}. Dedo {finger}.",
    "shiftText": "También mantén pulsada Mayús con el meñique de la mano {hand}.",
    "findKey": "Busca la tecla en tu teclado.",
    "lessonTitle": "Lección: {title}",
    "lessonReview": "Repaso: pulsa todas las teclas que has aprendido hasta ahora, en el orden del teclado.",
    "reviewTitle": "Esto es lo que has escrito",
    "reviewIntro": "Mira todo lo que has escrito. Si quieres practicarlo otra vez, repítelo.",
    "reviewRepeat": "🔁 Repetir este texto",
    "reviewDone": "⭐ Ver mi logro",
    "reviewMissed": "Fallos: {n}",
    "gameProgressAria": "Avance de la actividad",
    "leftLabel": "Izquierda",
    "rightLabel": "Derecha",
    "finger": {"lp":{"hand":"izquierda","name":"meñique"},"lr":{"hand":"izquierda","name":"anular"},"lm":{"hand":"izquierda","name":"medio"},"li":{"hand":"izquierda","name":"índice"},"ri":{"hand":"derecha","name":"índice"},"rm":{"hand":"derecha","name":"medio"},"rr":{"hand":"derecha","name":"anular"},"rp":{"hand":"derecha","name":"meñique"},"th":{"hand":"las dos","name":"pulgar"}},
    "keyLabel": {"space":"espacio","tab":"Tab","shift":"Mayús","enter":"Intro","backspace":"Borrar","home":"Inicio","end":"Fin","pageUp":"Re Pág","pageDown":"Av Pág","delete":"Supr"},
    "transferMessage": "Esto te ayuda a escribir mensajes reales a la familia en el ordenador.",
    "languageLabel": "🌐 Idioma",
    "languageLabelAria": "Elegir idioma",
    "hideLegendLabel": "🧘 Ocultar leyenda",
    "hideLegendLabelAria": "Ocultar o mostrar la leyenda del tipo de teclado",
    "hideLegendLabelOn": "✅ Leyenda oculta",
    "hideLegendLabelOff": "⬜ Leyenda visible",
    "hideNumpadLabel": "🔢 Ocultar numpad",
    "hideNumpadLabelAria": "Ocultar o mostrar el teclado numérico inline",
    "hideNumpadLabelOn": "✅ Numpad oculto",
    "hideNumpadLabelOff": "⬜ Numpad visible",
    "dimCelebrationLabel": "🎯 Atenuar celebración",
    "dimCelebrationLabelAria": "Atenuar o no la pantalla de celebración al final",
    "dimCelebrationLabelOn": "✅ Celebración atenuada",
    "dimCelebrationLabelOff": "⬜ Celebración normal",
    "textSizeA": "A−",
    "textSizeAria": "Tamaño del texto",
    "textSizeAdjustAria": "Aumentar o reducir el tamaño del texto",
    "themeLabel": "🌗 Tema",
    "themeLabelAria": "Cambiar el tema claro, oscuro o alto contraste",
    "themeLabelLight": "Tema: claro",
    "themeLabelDark": "Tema: oscuro",
    "themeLabelContrast": "Tema: alto contraste",

    /* Sonido espacial: el tono de acierto suena por el lado (izquierda
       o derecha) de la tecla pulsada, para reforzar la posición de la
       mano sin depender de la vista. */
    "keySoundLabel": "Sonido de acierto",
    "keySoundLabelAria": "Activar o desactivar el sonido de acierto",
    "keySoundLabelOn": "✅ Sonido de acierto: activado",
    "keySoundLabelOff": "⬜ Sonido de acierto: desactivado",

    "openSettingsAria": "Abrir ajustes",
    "closeSettingsAria": "Cerrar ajustes",
    "settingsHeader": "Ajustes",
    "settingsPanel": "Ajustes de accesibilidad y juego",
    "settingsHelp": "Estos ajustes se guardan en este dispositivo.",
    "computerOnly": "Solo en el ordenador",
    "computerOnlyWhy": "Teclatlon es para practicar mecanografía con el teclado del ordenador.",
    "computerOnlyReason": "Necesitamos el teclado físico para escribir a máquina. El teclado que ves dibujado en pantalla no se puede pulsar. En un móvil o tablet no hay teclas de verdad para practicar.",
    "computerOnlySuggestion": "Abre esta página desde un portátil o un PC. Si tu móvil tiene un teclado físico, conéctalo por Bluetooth o USB.",

    /* --- /legal and /about -------------------------------------------
       The legal/about text moved out of this root dictionary in
       2026-09 when Teclatlon de-merged its SPA. Each of those pages is
       now a real PWA route with its own strings.<locale>.js pair
       (legal/strings.es.js, about/strings.es.js).
       Anything that still needs /legal or /about copy reads it from
       those files, not from here. */

    "errorSoundLabel": "Sonido de error",
    "errorSoundLabelAria": "Activar o desactivar el sonido de error",
    "errorSoundLabelOn": "✅ Sonido de error: activado",
    "errorSoundLabelOff": "⬜ Sonido de error: desactivado",

    "fingerTextLabel": "Texto del dedo",
    "fingerTextLabelAria": "Mostrar u ocultar el texto del dedo",
    "fingerTextLabelOn": "✅ Texto del dedo: visible",
    "fingerTextLabelOff": "⬜ Texto del dedo: oculto",

    /* Aviso de descanso: cada cuánto tiempo de práctica aparece la
       frase de "puedes descansar" junto a la celebración. El contador
       vive solo en esta sesión (nunca se guarda) y se reinicia cada
       vez que aparece el aviso. */
    "restMinutesLabel": "⏸️ Aviso de descanso",
    "restMinutesAria": "Indicar cada cuántos minutos aparece el aviso de descanso",
    "restMinutesHelp": "Cuando llevas este tiempo escribiendo, aparece un aviso para descansar. El contador vuelve a cero. Y el aviso aparece otra vez.",
    "restMinutesUnit": "min",
    "restMinutesUpAria": "Aumentar un minuto",
    "restMinutesDownAria": "Reducir un minuto",

    /* Temporizador visible: el reloj de práctica de la cabecera. Lee el
       mismo contador que el aviso de descanso (tiempo de práctica, no de
       reloj), así que las dos cosas nunca se contradicen. */
    "showTimerLabel": "⏱️ Ver el temporizador",
    "showTimerLabelAria": "Activar o desactivar el reloj de práctica de la cabecera",
    "showTimerLabelOn": "✅ Temporizador: visible",
    "showTimerLabelOff": "⬜ Temporizador: oculto",
    "showTimerHelp": "En la cabecera ves cuánto tiempo llevas escribiendo. Solo cuenta mientras escribes: si dejas la pestaña quieta, no avanza.",
    "sessionTimerValue": "⏱ {n} min",
    "sessionTimerAria": "Tiempo de práctica: {n} minutos",
    "accuracyShort": "Aciertos: {n} %",
    "keysPerMinuteShort": "Velocidad: {n} teclas/min",
    "aboutApp": "Sobre la App",
    "keyboardLayoutTitle": "Distribución del teclado",
    "btnLayoutEs": "Español (ñ)",
    "btnLayoutUs": "English (US)",
    "keyboardLayoutHelp": "Se elige según el idioma del navegador. Cámbiala aquí si tu teclado es otro.",
    "keyboardLayoutNextRound": "El teclado nuevo se usará en la siguiente ronda.",

    }, 'es');
})();
