# Accesibilidad y persona usuaria

> Para quién se construye la suite Miralante y qué exige eso a cada pantalla. Este documento es
> **el mismo en todos los proyectos**: el original está en `apptonomia/doc/es/accesibilidad.md` y las
> copias están bloqueadas. Se cambia el original y se replica; nunca se edita una copia.
> Lo que es propio de una app está en su [`producto.md`](producto.md) y en su [`diseno.md`](diseno.md).
>
> 🌐 **Other language:** [English](../en/accessibility.md)

## 1. La persona usuaria

La suite se construye para **personas con discapacidad intelectual**. Cada decisión sobre contenido,
navegación, lectura y accesibilidad se juzga primero con una pregunta: ¿puede esta persona entenderlo
y usarlo **sola**?

La misma app sirve a cualquier persona que prefiera pantallas claras y sin prisa. Eso es una
consecuencia del diseño, no un segundo perfil con reglas propias. Quién acompaña y quién decide está
en [`roles.md`](roles.md).

Hay cinco necesidades de las que salen casi todas las reglas:

| Necesidad | Qué exige a la pantalla |
|---|---|
| **Ver qué se puede pulsar** | Botones de verdad, grandes, separados y con texto. Un control que solo se nota al pasar el ratón no existe |
| **Saber dónde está** | Navegación predecible, la misma cabecera siempre y botones que nombran la acción siguiente |
| **No sentir que falla** | Ánimo en lugar de castigo, sin reloj y sin perder nada |
| **Entender sin que se lo expliquen** | Poco texto, una idea cada vez y enseñar antes de preguntar |
| **Recibir la información por más de una vía** | Forma, icono y texto juntos. Nunca solo color y nunca solo sonido |

Si hay que explicar cómo funciona una pantalla, el diseño está mal.

## 2. Lectura fácil

Todo el texto que ve la persona sigue la norma **UNE 153101:2018 EX** y las pautas europeas de
Inclusion Europe. **La comprensión manda sobre la precisión técnica**: una frase correcta que no se
entiende está mal escrita.

- **Una idea por frase.** Si aparece un punto y coma o una subordinada larga, se parte en dos.
- **Frases cortas.** 12 palabras como objetivo y 15 como techo.
- **Palabras cotidianas.** Sin términos técnicos, clínicos ni jurídicos si hay una palabra más sencilla.
- **Voz activa y de tú.** "Puedes tocar la tarjeta", no "el usuario puede tocar la tarjeta".
- **Sin siglas** que no se hayan explicado antes en la misma pantalla.
- **Sin metáforas, ironía, dobles sentidos ni dobles negaciones.**
- **Poco texto por pantalla.** Si no cabe, se divide en más pantallas. No se repite con palabras lo que
  ya dice el dibujo.
- **Tono adulto.** Sencillo no significa infantil.

Cada idioma se escribe con estas reglas; no se traduce palabra por palabra ([`i18n.md`](i18n.md)).

Cuando un término difícil es el **contenido** (una palabra del diccionario, un trámite real), se nombra
tal cual y se explica con estas mismas reglas.

## 3. Nivel de conformidad

El nivel de la suite es **WCAG AA mínimo, AAA siempre que sea posible** (WCAG 2.1). El propio W3C avisa
de que la conformidad AAA completa no es realista para una web entera. Estos son los criterios que la
suite adopta además del mínimo o que aplica con más rigor:

| Criterio | Nivel | Qué se exige |
|---|---|---|
| **1.4.6 Contraste (mejorado)** | AAA | Texto a 7:1 o más; texto grande a 4.5:1 o más. El suelo es AA: 4.5:1, y 3:1 en texto grande |
| **3.1.5 Nivel de lectura** | AAA | El texto no pide una capacidad lectora avanzada. Lo cubre §2 |
| **1.4.1 Uso del color** | A | El color nunca es la única señal: siempre va con forma, icono o texto |

La referencia de contraste es Okeymoney: `#F2F4F8` sobre `#161A21` da 14.6:1 y `#B7BDC9` sobre
`#161A21` da 8.4:1. El contraste se mide contra lo que hay detrás del texto y en los tres temas (claro,
oscuro y alto contraste).

## 4. Las 13 reglas de interfaz

Son obligatorias en cualquier cambio de interfaz. **Se citan por su número, así que el número no
cambia**: una regla nueva se añade al final.

1. **Lectura fácil**: frases cortas, una idea por frase (§2).
2. **Botones de 64×64 px o más**, separados 16 px o más.
3. **Alto contraste** (§3).
4. **Audio solo cuando la actividad lo necesita.** La voz nunca empieza sola y el
   sonido nunca es la única vía. Cada app dice en su `producto.md` si usa audio y para qué.
5. **Sin presión**: sin cronómetros, puntuación negativa ni "fin de la partida".
6. **Refuerzo positivo inmediato** al acertar.
7. **Movimiento reducido**: toda animación se apaga con `prefers-reduced-motion`.
8. **Teclado**: todo se puede hacer con el teclado y el foco siempre se ve.
9. **ARIA** en los botones de icono y en las zonas donde aparecen mensajes.
10. **De 4 a 6 opciones por pantalla como máximo.**
11. **Preguntas de elegir: 3 opciones como máximo**, siempre con explicación.
12. **Ritmo socrático ante el error**: primero una pista, después la explicación. Cada fallo trae
    una pista y la explicación llega con el acierto, con reintentos sin límite (§5).
13. **Progresión gradual**: cada nivel cambia una sola cosa.

Una app puede ser más estricta. Si necesita una excepción, la escribe con su motivo en su
`producto.md` o en su `diseno.md`.

## 5. Ante un error

1. La respuesta da **ánimo** y no dice "incorrecto", "mal" ni "has fallado". El color del ánimo no es un
   rojo agresivo.
2. Aparece una **pista que no contiene la respuesta** (salvo al escribir, punto 4). Dice qué mirar o
   qué probar: "cuenta otra vez despacio", no "es 7".
3. La persona **vuelve a intentarlo** sin límite y sin perder nada.
4. **Cada nuevo fallo trae otra vez una pista.** Tras un fallo, la app no da la respuesta ni la
   explicación. **Excepción: si la respuesta se escribe**, la pista dice siempre qué escribir. No hay
   opciones que descartar y es la única forma de poder resolver.
5. La **explicación** de por qué la respuesta es la que es llega con el acierto.

El fallo no se guarda ni se cuenta en ningún sitio que la persona vea.

## 6. Cero menciones en el producto

**Nada que la persona pueda ver u oír menciona la discapacidad intelectual, la terapia ocupacional, a
menores ni expresiones equivalentes** ("dificultades cognitivas", "necesidades especiales", "capacidades
diferentes"). Nadie debe sentirse señalado por lo que la app dice de quien la usa.

- **Se aplica** a toda la interfaz: textos de `strings.*.js`, páginas `about/` y `legal/`, ajustes,
  errores, títulos y metadatos, texto alternativo, voz y contenido de las actividades. Ahí tampoco se
  escribe "usuario/persona tipo".
- **No se aplica** a la documentación interna, que lee quien mantiene el proyecto.
- **No se aplica** al contenido que nombra algo real por su nombre, como un certificado de discapacidad
  en el diccionario. Eso explica una palabra; no etiqueta a quien la busca.

## 7. Cómo se nombra a la persona en cada sitio

| Dónde | Qué se escribe |
|---|---|
| **Dentro de la app** (interfaz, voz, `about/`, `legal/`) | Nada. Se habla de tú y no se describe a quien la usa |
| **De cara al público** (README, portal `apptonomia.uk`, charlas, redes, prensa) | **"usuario/persona tipo"**, plural "usuarios/personas tipo". Es un perfil genérico, no una etiqueta para nadie |
| **Documentación interna** (este documento, `spec.md`, `producto.md`, `diseno.md`, `tecnico.md`, `roles.md`, `CLAUDE.md`, `CONTRIBUTING`) | **"discapacidad intelectual"**, el término canónico |

Quien mantiene el proyecto necesita saber con claridad para quién trabaja. En público no hace falta
nombrar a un grupo clínico para explicar qué hace la app.

## 8. Cómo se comprueba

| Qué | Cómo |
|---|---|
| Palabras prohibidas en la interfaz | `node scripts/checks/check.js`, dentro de `npm run lint` |
| Pantallas en navegador real, teclado y tamaños | `npm run test:ui` |
| Contraste en los tres temas | Desde `apptonomia/`: `npm run test:contrast` |
| Lectura fácil | Leer el texto en voz alta. Si suena a trámite o a informe, se reescribe |
| Autonomía | Recorrer la pantalla sin instrucciones. Ningún script lo mide |

Pasar los controles automáticos es necesario, pero no basta: no miran si la pantalla se entiende.

## 9. Ver también

- [`spec.md`](spec.md): los principios generales de la suite.
- [`producto.md`](producto.md): qué es esta app y sus excepciones.
- [`diseno.md`](diseno.md): cómo se convierten estas reglas en pantallas.
- [`roles.md`](roles.md): quién usa, quién acompaña y quién decide.
