# Spec — Teclatlon

> Los principios generales y el mapa de la documentación. El bloque entre marcas es el mismo en toda la
> suite; solo §1 es de esta app.
>
> 🌐 **Other language:** [English](../en/spec.md)

## 1. Qué es Teclatlon

Una app para **aprender a escribir con el teclado del ordenador**: dónde va cada dedo, letra a letra, y después palabras,
números y todo el teclado. Necesita un teclado físico.

La definición completa está en [`producto.md`](producto.md).

<!-- suite:spec:begin -->
## 2. Principios generales

Valen para todas las apps de la suite Miralante. Si una tarea choca con un principio, gana el
principio. Lo que es propio de una app se decide en su `producto.md`, nunca en contra de esta lista.

### 2.1 El error nunca castiga

- Fallar no resta estrellas, progreso ni nada que la persona haya ganado.
- La respuesta a un fallo es ánimo y una pista, nunca una bronca ni una nota.
- Se puede volver a intentar sin límite.

### 2.2 Sin presión

- No hay cronómetros, cuentas atrás ni límites de tiempo.
- No se mide ni se enseña cuánto tarda la persona. El ritmo lo pone ella.
- Se puede salir en cualquier momento sin perder lo hecho.

### 2.3 Lectura fácil siempre

- Frases cortas, una idea por frase y palabras cotidianas, según UNE 153101:2018 EX.
- Comprender manda sobre la precisión técnica.
- Reglas completas: [`accesibilidad.md`](accesibilidad.md) §2.

### 2.4 Privacidad por defecto

- Sin registro, sin cookies, sin analítica y sin publicidad.
- El progreso se guarda **solo en el dispositivo** y nunca sale de él.
- Se guarda lo que se ha ganado. No se guardan fallos, tiempos, comparaciones con otras personas ni
  perfiles que identifiquen a alguien.
- La persona puede borrar sus datos desde los ajustes.

### 2.5 Accesibilidad desde el principio

- WCAG AA mínimo, AAA siempre que sea posible.
- Las 13 reglas de interfaz son obligatorias en cualquier cambio:
  [`accesibilidad.md`](accesibilidad.md) §4.

### 2.6 Recompensas: una política común

Cada app define solo qué premia y con qué hitos. La política no cambia de una app a otra.

1. **Estrellas.** Se gana una al completar una actividad, baraja o ronda. Nunca se restan. El texto de
   progreso lo calcula el motor común de estrellas.
2. **Logros.** Son hitos calculados a partir del progreso guardado. No son una segunda moneda ni obligan
   a hacer nada extra.
3. **Sin presión.** Ninguna recompensa usa cronómetros, rachas de días, plazos, vidas ni pérdidas.
4. **Sin comparación.** No hay clasificaciones ni marcadores entre personas.
5. **Cuándo se muestran.** Un logro nuevo se anuncia una sola vez, al terminar la actividad que lo
   consigue, con un aviso neutro de texto e icono. No hay una página para perseguirlos
   ni aparecen en páginas informativas como "Sobre la app".
6. **Guardado.** Solo en el dispositivo, con la fecha de la primera vez.
7. **Motores comunes.** Estrellas y logros usan los motores compartidos de la suite; ninguna app copia
   su lógica.

### 2.7 Aprender algo que sirva

- **Enseñar antes de preguntar**: primero para qué sirve y cómo se hace, después la práctica.
- Los ejemplos salen de la vida real y usan solo lo que ya se ha enseñado.
- Al terminar, cuando aporta, una frase dice dónde se usa lo aprendido fuera de la app.
- El juego anima a practicar; nunca tapa ni retrasa lo que hay que entender.

### 2.8 Comunicación honesta

La app informa y anima. No empuja. Estos patrones están **prohibidos** en toda la suite, y la lista es
cerrada:

| Patrón | Ejemplo que no puede aparecer |
|---|---|
| **Escasez** | "Solo queda 1", "última oportunidad" |
| **Falsa urgencia** | "Date prisa", una cuenta atrás |
| **Prueba social como presión** | Clasificaciones, "otras personas ya lo han hecho" |
| **Miedo a perderse algo** | "No pierdas tu racha", avisos de "te echamos de menos" |
| **Engaño** | Registro forzado, casillas ya marcadas, costes ocultos, alertas falsas |
| **Miedo a perder lo ganado** | "Tenías 5 estrellas y has perdido 2" |

El tono es tranquilo y predecible.

### 2.9 Autonomía

- La persona usa la app sola. Si necesita que alguien se la explique, el diseño ha fallado.
- Funciona sin cuenta, sin coste y, en las apps, sin conexión.
- La persona decide qué hace, cuándo para y qué ayudas activa.

### 2.10 Tecnología sobria

- HTML, CSS y JavaScript sin frameworks, sin paso de build y sin dependencias al ejecutarse.
- Sin llamadas a terceros mientras se usa.
- Sin IA generativa ni chatbots en el producto: el contenido es fijo y está revisado.

### 2.11 Respeto a quien la usa

- El producto no dice nada sobre quién lo usa: cero menciones a la discapacidad, la terapia o los
  menores.
- En público se escribe "usuario/persona tipo". Reglas completas:
  [`accesibilidad.md`](accesibilidad.md) §6 y §7.

## 3. Los cuatro documentos

Este documento dice **qué principios no se rompen**. El detalle está en cuatro documentos, y cada regla
vive en uno solo:

| Documento | Pregunta que responde | De quién es |
|---|---|---|
| [`producto.md`](producto.md) | ¿Qué es esta app, qué ofrece y qué no hace? | De cada app |
| [`diseno.md`](diseno.md) | ¿Cómo son sus pantallas y sus componentes? | De cada app, con un bloque común |
| [`tecnico.md`](tecnico.md) | ¿Cómo está construida? | De cada app, con un bloque común |
| [`accesibilidad.md`](accesibilidad.md) | ¿Para quién es y qué exige eso? | Igual en toda la suite |

Dos temas tienen documento propio y no se repiten en los anteriores: los idiomas, en
[`i18n.md`](i18n.md), y la integración, el despliegue y la caché, en
[`CI-CD.md`](../../CI-CD.md).

## 4. Cuándo un cambio está bien

1. La persona puede seguir usando la app sola.
2. Cumple [`accesibilidad.md`](accesibilidad.md): nivel AA y las 13 reglas.
3. No añade presión, castigos ni ninguno de los patrones de §2.8.
4. No recoge ningún dato nuevo que identifique a alguien.
5. El texto nuevo está en todos los idiomas de la app.
6. Lo que ya funcionaba sigue funcionando, también sin conexión donde la app lo ofrece.
7. Cumple además lo que pide el `producto.md` de la app.
<!-- suite:spec:end -->
