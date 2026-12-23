/* Descubre todas las páginas HTML internas de un proyecto y devuelve
   su ruta web relativa, para que la medición de contraste no se quede
   solo en la portada.

   Se recorre el disco en vez de mantener una lista a mano: una lista
   se queda vieja en silencio, y una página nueva sin medir es
   justamente la que se rompe sin que nadie lo note. */
import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'test-results', 'doc', 'docs', 'ingest',
  'download', 'graphify-out', 'graphify-out-meta', '.claude', 'tools-out',
  'scripts', 'tests', 'playwright-report', '.suite-template', 'dev',
]);

/** Rutas que no son páginas reales del producto. */
const SKIP_FILES = new Set([
  '404.html', // se mide aparte: es un archivo, no una ruta
  'offline.html',
]);

export function discoverPages(rootDir) {
  const out = [];

  const walk = (dir, urlPrefix) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        walk(path.join(dir, entry.name), urlPrefix + entry.name + '/');
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
      if (SKIP_FILES.has(entry.name)) continue;
      // Fragmentos o plantillas que no son páginas servibles.
      if (entry.name.includes('_')) continue;
      const file = path.relative(rootDir, path.join(dir, entry.name)).split(path.sep).join('/');
      // Con barra inicial: se concatena directo al base del servidor, y
      // "about/index.html" sin ella se vuelve una URL inválida.
      out.push({ file, url: '/' + urlPrefix + entry.name });
    }
  };

  walk(rootDir, '');
  // La portada primero, para que un fallo temprano se vea enseguida.
  out.sort((a, b) => (a.file === 'index.html' ? -1 : b.file === 'index.html' ? 1 : a.url.localeCompare(b.url)));
  return out;
}

/** El 404 sí es una página que ve la persona, pero no cuelga de una ruta. */
export function hasNotFound(rootDir) {
  return fs.existsSync(path.join(rootDir, '404.html'));
}
