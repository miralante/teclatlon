# Diseño — Teclatlon

> Cómo son las pantallas de Teclatlon y por qué. Los principios están en [`spec.md`](spec.md); para quién se diseña
> y las 13 reglas de interfaz, en [`accesibilidad.md`](accesibilidad.md); qué hace la app, en
> [`producto.md`](producto.md).
>
> 🌐 **Other language:** [English](../en/design.md)

<!-- suite:design:begin -->
## C. Diseño común de la suite

Este bloque es el mismo en todas las apps y está bloqueado: se cambia en
`apptonomia/doc/templates/doc/es/diseno.md` y se replica.

### C.1 Cada pantalla

1. **Una acción principal por pantalla.** Un solo botón destaca; los demás son secundarios.
2. **El botón dice lo que hace.** "Ver en la vida real", no "Siguiente". La pantalla a la que lleva cumple
   lo que promete.
3. **Las mismas piezas, en el mismo orden**: cabecera, instrucción, cuerpo, barra de botones y pie. Cada
   pieza tiene una sola definición compartida; ninguna app la vuelve a escribir.
4. **Todo el contenido cabe.** Nada se corta ni hay desplazamiento lateral a 320, 375, 768 y 1280 px.
5. **La explicación va antes que la práctica**, arriba en el móvil. Una pantalla explica o pide hacer algo, y
   se nota cuál de las dos es.
6. **Nada aparece ni desaparece por sorpresa.** Sin carruseles que avancen solos ni ventanas que
   interrumpan.

### C.2 Cabecera, título y tarjeta

- La cabecera y el pie son componentes compartidos. La cabecera es compacta para dejar el sitio a la
  actividad: marca, título, estrellas y engranaje.
- El idioma, los ajustes de lectura y el borrado de datos están en el cajón del engranaje.
- El título de una página es el nombre de su tarjeta en el menú, y su icono es el de esa tarjeta. La
  persona ve lo mismo antes y después de pulsar.
- "Menú" y "Salir" llevan siempre un nivel hacia arriba.

### C.3 Color, letra y tamaño

- **Nunca un color literal si hay una variable.** Es lo que hace que funcionen los tres temas: claro (por
  defecto), oscuro y alto contraste. Si el fondo cambia con el tema, el texto de encima también sale de una
  variable.
- Cada app tiene su **color de acento**, declarado en su `brand.css`. El aspecto común sale de las variables
  `--suite-*`.
- Dos letras, servidas desde la propia app: **Atkinson Hyperlegible** para leer y **Nunito** para títulos.
  No se añade una tercera.
- La persona puede cambiar el tamaño del texto. Ninguna pantalla se rompe con el tamaño mayor.

### C.4 Movimiento, sonido y respuesta

- Una animación cada vez, lenta (300 ms o más), sin destellos. Se apaga con `prefers-reduced-motion`.
- Acierto, pista y error se distinguen por forma, icono y texto, además del color.
- El ánimo usa un color cálido, nunca un rojo agresivo.
- La celebración aparece dentro de la página, no la tapa, no tiene reloj y ofrece seguir o salir.

### C.5 Cómo se comprueba

Una pantalla que no se ha abierto en el navegador no está comprobada. Los controles del código no ven un
botón invisible.

1. Abrir la pantalla y recorrerla en los tres temas y a 320, 375, 768 y 1280 px.
2. `npm run lint` y `npm run test:ui`.
3. Desde `apptonomia/`, `npm run test:contrast`.

El detalle de las piezas compartidas está en `apptonomia/doc/es/bloques-compartidos.md`; el orden de cada
tipo de página, en `apptonomia/doc/es/estructura-de-pagina.md`; la navegación, en
`apptonomia/doc/es/flujo-navegacion.md`.
<!-- suite:design:end -->

## 1. Panel de accesibilidad y juego

Toda la configuración de la app vive en `state.options` (localStorage)
y se aplica en arranque (`applyOptions()` en `assets/js/settings.js`). Las
opciones de ayuda están apagadas por defecto, salvo el sonido de tecla y el
texto del dedo, que empiezan encendidos: cada persona decide qué le ayuda.

El panel es un desplegable lateral (`#accessibility-settings`), que se abre desde
un icono de engranaje (`.locale-settings-trigger`) en la cabecera — accesible
desde cualquier pantalla, no solo al arrancar por primera vez. Se cierra
con su propio botón de cierre, al pulsar el fondo oscurecido o con
<kbd>Escape</kbd>, y atrapa el foco de <kbd>Tab</kbd> mientras está
abierto (ver [`tecnico.md` §2.2](tecnico.md)).

- **Tamaño del texto**: `chico` (18 px), `normal` (20 px), `grande`
  (24 px), `enorme` (30 px). Ajusta la variable `--texto-base`.
- **Tema**: `claro` (por defecto), `oscuro`, `contraste` (alto contraste
  forzado, apto para poca visión).
- **Ocultar la leyenda**, **ocultar el teclado numérico** y **atenuar la
  celebración**: quitan un elemento de la pantalla para reducir
  distracciones. Apagadas por defecto; cada una es una clase en `<html>`
  (`hide-legend`, `hide-numpad`, `dim-celebration`), así que se pueden
  combinar. El teclado visual con la tecla objetivo iluminada se queda
  siempre: es la pista principal del ejercicio.
- **Sonido de tecla** (encendido por defecto): suena al acertar, con
  paneo estéreo por la columna de la tecla (StereoPannerNode).
  **Sonido de error** (apagado por defecto): suena al fallar.
- **Texto del dedo** (encendido por defecto): la frase que nombra el dedo
  bajo la guía de manos. Apagado, esa caja se oculta.
- **Aviso de descanso**: minutos de práctica entre avisos (20 por defecto,
  de 1 a 240). Ver [`tecnico.md` §2.6](tecnico.md).
- **Ver el temporizador**: reloj de práctica en la cabecera. Apagado por
  defecto.
- **Vista del teclado** (simple, normal, extendido), **distribución del
  teclado físico** (español o inglés; por defecto, según el idioma del
  navegador) y **color** (manos o dedos).
- **Contraste de manos** (apagado por defecto): una segunda paleta para
  los dos colores de las manos. El equipo docente avisó de que el azul
  (mano izquierda) y el verde (mano derecha) se confunden, así que este
  conmutador ofrece azul oscuro y naranja: un par que se distingue
  incluso con daltonismo. El color nunca es la única pista: la leyenda
  nombra las manos, la guía dice qué dedo es y la posición de la tecla
  en el teclado también lo dice. Ver [`tecnico.md` §2.10](tecnico.md).

Los datos exactos que se guardan están en [`legal/`](../../legal/index.html).

## 2. El teclado de la pantalla

- **La tecla que toca está siempre iluminada.** Es la pista principal, y ningún ajuste la quita.
- **El color de las manos nunca es la única pista**: la leyenda nombra las manos, la guía dice el dedo y la posición de la
  tecla también lo dice.
- El teclado se ve, pero no se pulsa ([`producto.md`](producto.md) §2).
