# Producto — Teclatlon

> Qué es Teclatlon, qué ofrece y qué no hace. Los principios de la suite están en [`spec.md`](spec.md), y para
> quién es, en [`accesibilidad.md`](accesibilidad.md): aquí solo está lo propio de Teclatlon.
>
> 🌐 **Other language:** [English](../en/product.md)

## 1. Qué es Teclatlon

Una aplicación de propósito único que enseña mecanografía en el **teclado físico del ordenador**. Incluye:

- la colocación de los dedos;
- lecciones letra a letra, en orden fijo;
- un juego de palabras, que incluye el nombre de la persona;
- un juego de teclado numérico;
- un reto de todas las teclas;
- escritura libre, que lee en voz alta lo escrito;
- un dictado, que dice letras al azar para que la persona las pulse.

## 2. Solo ordenador

No hay modo de entrada táctil. El teclado en pantalla es siempre decorativo (`pointer-events: none`) y la única entrada real
es un teclado físico. **No se vuelve a añadir un teclado que se pueda tocar**: ese alcance se quitó a propósito.

En un móvil o una tableta, la app muestra un aviso a pantalla completa. Explica que hace falta un teclado físico y por qué el
de la pantalla no se puede pulsar ([`tecnico.md`](tecnico.md) §2.5).

## 3. El teclado completo

Cada actividad practica con el **teclado completo** de la distribución elegida: todas las letras, los números cuando se ven,
la barra espaciadora y el teclado numérico cuando es visible.

El objetivo es una habilidad real de mecanografía, con precisión y soltura en todas las teclas, no solo en la fila central o
en las letras de una lección. Por eso:

- una lección que solo ejercita las letras nuevas está incompleta;
- cada lección termina con un repaso de lo aprendido hasta entonces (`buildLessonReview`, en `assets/js/modes.js`);
- cada lección cambia una sola variable respecto a la anterior.

## 4. Recompensas

La política es la de [`spec.md`](spec.md) §2.6. Lo propio de Teclatlon:

- **Estrellas**: una cada vez que se completa una lección, un modo o un texto real, también al repetirlo.
- **Cuaderno de estrellas** (📓, junto al contador): enseña cada actividad, si está hecha y sus estrellas.
- **Pantalla final**: al ganar una estrella, felicita, dice cuántas hay y cuál es el objetivo siguiente. Se queda hasta pulsar
  «A por más», que devuelve a la lista de donde empezó la ronda ([`tecnico.md`](tecnico.md) §2.11).

## 5. Lo que Teclatlon no hace

Además de los límites comunes ([`spec.md`](spec.md) §2):

| No | Por qué |
|---|---|
| Teclado táctil en pantalla | Enseña a usar un teclado físico (§2) |
| Insignias | Retiradas. La tabla nunca se conectó a la interfaz y contradecía a las estrellas |
| Avatares | Retirados. La selección no estaba implementada |
| Vibración | Retirada. Solo funciona en dispositivos táctiles |
| Tipografía para dislexia | Retirada. No había fuente empaquetada; Atkinson Hyperlegible ya es legible |
| Enseñar métricas | Sin implementar. La app cuenta aciertos y fallos por dentro, pero no los enseña ([`tecnico.md`](tecnico.md) §2.2) |

El **reloj de práctica** es la única excepción a no enseñar el tiempo: está apagado al empezar y lo enciende quien quiere.

## 6. Cuándo un cambio está bien

Además de [`spec.md`](spec.md) §4: la actividad suma cobertura del teclado completo (§3) y se puede hacer entera sin ratón.
