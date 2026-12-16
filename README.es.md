# Teclatlon ⌨️

> 🌐 **Otros idiomas:** [English](README.md)
>
> 🚀 **Pruébalo en vivo:** [teclatlon.apptonomia.uk](https://teclatlon.apptonomia.uk/)

[![Licencia GNU AGPL v3.0](https://img.shields.io/badge/licencia-AGPL--3.0-blue.svg)](LICENSE)
[![Sin dependencias](https://img.shields.io/badge/dependencias-ninguna-success.svg)](#-caracter%C3%ADsticas)
[![Sitio estático](https://img.shields.io/badge/build-ninguno-informational.svg)](#-caracter%C3%ADsticas)
[![PWA](https://img.shields.io/badge/PWA-instalable-5A0FC8.svg)](manifest.json)
[![i18n](https://img.shields.io/badge/i18n-es%20%7C%20en-yellow.svg)](#-documentaci%C3%B3n-del-proyecto-biling%C3%BCe)
[![CI](https://img.shields.io/badge/CI-node%20scripts%2Fcheck.js-blue.svg)](.github/workflows/validate.yml)
[![Pacto del colaborador](https://img.shields.io/badge/Pacto%20del%20colaborador-2.1-4baaaa.svg)](CODE_OF_CONDUCT.es.md)

Teclatlon es una aplicación web gratuita, estática y sin dependencias para aprender a escribir con el
**teclado del ordenador**. Enseña a colocar los dedos, lecciones letra a letra, palabras, el teclado
numérico, escritura libre y dictado. El teclado en pantalla es decorativo: la entrada real es siempre el
teclado físico. Sin cuentas, sin cookies y sin analítica.

- 🌐 **Aplicación**: [teclatlon.apptonomia.uk](https://teclatlon.apptonomia.uk/)
- 📦 **Repositorio**: [github.com/miralante/teclatlon](https://github.com/miralante/teclatlon)
- 💻 **Ejecutar en local**: abre `index.html` en un navegador, o sirve la carpeta con cualquier servidor
  estático (`npx serve .` / `python -m http.server 8080`).

---

## 📖 Acerca de

Teclatlon es un **entrenador de mecanografía táctil para el teclado físico del ordenador**. Enseña la
colocación de los dedos, dedo a dedo, en un orden fijo de lecciones: cada tecla se desbloquea cuando se
domina la anterior. Es solo para ordenador, por diseño, sin entrada táctil. La definición del producto
está en [`doc/es/SPEC.md`](doc/es/SPEC.md) (§2.2 explica la regla de solo ordenador).

Teclatlon es una de las siete apps de la suite **Miralante**; ver
[🌐 La suite Miralante](#-la-suite-miralante--proyectos-del-grupo) más abajo.

---

## 🎯 Objetivos

- ⌨️ **Enseñar la fila base primero**: colocación de los dedos y el mapa de colores por dedo y mano.
- 🔤 **Desbloquear la siguiente tecla solo cuando se domina la anterior**.
- 🎮 **Ofrecer varios modos de práctica**: palabras, teclado numérico, todas las teclas y escritura libre.
- 🌐 **Mantenerse bilingüe**: el español es la fuente de verdad; el inglés mantiene paridad.
- 🔒 **Guardar el progreso en el dispositivo**: las estrellas viven en `localStorage`, bajo el prefijo `teclatlon:`.
- 📦 **Funcionar sin conexión** como PWA.
- 🖐️ **Quedarse solo con el teclado físico**: nunca un teclado en pantalla pulsable.

Cada objetivo está respaldado por una sección de [`doc/es/SPEC.md`](doc/es/SPEC.md).

---

## 👥 Audiencia y roles

Teclatlon está pensada para el usuario/persona tipo: quien quiera aprender mecanografía táctil en un
teclado real, a su ritmo, en su propio dispositivo, sin cuenta ni presión. Los tres roles están definidos
una sola vez, en [`doc/es/roles.md`](doc/es/roles.md). Para este repositorio:

| Rol | Qué hace aquí |
|---|---|
| 👤 **Persona usuaria** | Escribe en la web con el teclado físico. No hace falta leer nada más. |
| ❤️ **Apoyo** | Familia, docente o terapeuta que ayuda a configurar o seguir las lecciones. Ver [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md). |
| 💻 **Construcción** | Mantiene las lecciones, los juegos y el CI. Empieza por [`CLAUDE.md`](CLAUDE.md). |

---

## ✨ Características

- 🖐️ **Colocación de los dedos** con guías visuales de la fila base.
- 📚 **Lecciones letra a letra** en un orden fijo de andamiaje.
- 🔤 **Modos de práctica**: palabras, teclado numérico, reto de todas las teclas, escritura libre con texto a voz y dictado.
- 🪶 **Sin dependencias en tiempo de ejecución**, uso sin conexión una vez instalada, y compatibilidad con teclado y movimiento reducido.

Cómo está construida la app: [`doc/es/tecnico.md`](doc/es/tecnico.md). La lista de actividades está en [`doc/es/actividades.md`](doc/es/actividades.md).

---

## 📚 Documentación del proyecto (bilingüe)

Empieza por este índice y abre el documento que responde a tu pregunta.

| Quiero… | Leer |
|---|---|
| Entender qué es Teclatlon y por qué | [`doc/es/SPEC.md`](doc/es/SPEC.md) |
| Saber quién hace qué | [`doc/es/roles.md`](doc/es/roles.md) |
| Ver cómo está construida la app | [`doc/es/tecnico.md`](doc/es/tecnico.md) |
| Añadir o cambiar una lección | [`doc/es/guia-crear-elementos.md`](doc/es/guia-crear-elementos.md) |
| Añadir o cambiar un idioma | [`doc/es/I18N.md`](doc/es/I18N.md) |
| Saber cómo se despliega | [`CI-CD.md`](CI-CD.md) |
| Ver todos los documentos | [`doc/es/indice.md`](doc/es/indice.md) |

La versión en inglés de cada documento está en `doc/en/` (índice: [`doc/en/index.md`](doc/en/index.md)).

### 📄 Otros documentos del repo

| Documento | Para quién |
|---|---|
| [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) | Cualquiera que quiera contribuir |
| [`CODE_OF_CONDUCT.es.md`](CODE_OF_CONDUCT.es.md) | Pacto del colaborador (Contributor Covenant 2.1) |
| [`CLAUDE.md`](CLAUDE.md) | Agentes de IA: flujo operativo y aprobaciones |

---

## 🛠️ Añadir o ampliar contenido

Teclatlon es una app de una sola actividad. El contenido práctico por idioma (lecciones, palabras y pasos del teclado numérico) está en `data.js`, en arrays divididos por idioma. Cada cambio debe mantener la paridad entre español e inglés.
Sigue [`doc/es/tecnico.md`](doc/es/tecnico.md) para el formato de las lecciones y
[`doc/es/I18N.md`](doc/es/I18N.md) antes de partir `data.js`. Sube `VERSION` en `sw.js` en cada cambio publicado.

---

## ✅ Validar cambios

```bash
node scripts/checks/check.js
```

No hace falta `npm install`: el script solo usa la biblioteca estándar de Node. Comprueba el JavaScript, la paridad de idiomas, la lista de archivos del service worker y los iconos del manifest.

---

## ☁️ Despliegue

Teclatlon es un sitio estático en **Cloudflare Workers (static assets)**. La publicación, el rollback y la
recuperación están descritos en [`CI-CD.md`](CI-CD.md).

---

## 🛡️ Seguridad

Teclatlon es totalmente del lado del cliente: sin servidor, sin backend, sin base de datos y sin telemetría.
Para reportar una sospecha de forma privada, consulta [`SECURITY.es.md`](SECURITY.es.md) (o
[`SECURITY.md`](SECURITY.md)).

---

## 📄 Licencia

GNU AGPL v3.0 — ver [`LICENSE`](LICENSE).

---

## 🤝 Contribuir

Issues y pull requests son bienvenidos. Ver [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) (en inglés:
[`CONTRIBUTING.md`](CONTRIBUTING.md)). Todas las personas participantes deben seguir el
[`CODE_OF_CONDUCT.es.md`](CODE_OF_CONDUCT.es.md).

---

## 🧹 Mantenimiento

Este repo no tiene `node_modules` ni artefactos de build. Para limpiar la caché local de la PWA durante el
desarrollo, desregistra el SW desde DevTools (`Application → Service workers → Unregister`) y borra los datos
del sitio. El SW de Teclatlon es network-first: un hard refresh toma el código nuevo con buena conexión; la
caché solo importa sin red.

---

## 🌐 La suite Miralante — proyectos del grupo

Teclatlon es una de las **siete apps** de la suite **Miralante**. Apptonomia es el portal que presenta la
suite; las apps son iguales, cada una con su propio repositorio.

| Proyecto | Qué es | Repositorio |
|---|---|---|
| **Apptonomia** *(portal — landing, no es app)* | Landing que presenta la suite Miralante | [github.com/miralante/apptonomia](https://github.com/miralante/apptonomia) |
| [Calculia](https://calculia.apptonomia.uk/) | Cálculo y razonamiento lógico | [github.com/miralante/calculia](https://github.com/miralante/calculia) |
| [Ludia](https://ludia.apptonomia.uk/) | Juegos adaptados con reglas, ejercicios y partidas | [github.com/miralante/ludia](https://github.com/miralante/ludia) |
| [Memofun](https://memofun.apptonomia.uk/) | Tarjetas de memoria con aprendizaje significativo | [github.com/miralante/memofun](https://github.com/miralante/memofun) |
| [Okeymoney](https://okeymoney.apptonomia.uk/) | Finanzas personales y autonomía cotidiana | [github.com/miralante/okeymoney](https://github.com/miralante/okeymoney) |
| [Routime](https://routime.apptonomia.uk/) | Actividades para rutinas y vida cotidiana | [github.com/miralante/routime](https://github.com/miralante/routime) |
| [Sinonimia](https://sinonimia.apptonomia.uk/) | Diccionario en lectura fácil | [github.com/miralante/sinonimia](https://github.com/miralante/sinonimia) |
| **Teclatlon** *(este repo)* | Mecanografía con el teclado físico | [github.com/miralante/teclatlon](https://github.com/miralante/teclatlon) |
