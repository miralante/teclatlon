/* Medición real de contraste de texto por tema, para toda la suite.

   Por qué existe: ni `check.js` ni `ui-smoke.js` asertan nada de color.
   Validan sintaxis JS, enlaces, idiomas y catálogo. Un token pisado
   por un color hardcodeado pasa todas esas comprobaciones y llega a
   producción ilegible: es exactamente lo que pasó en teclatlon, donde
   los botones usaban #FFFFFF fijo sobre un acento que en modo oscuro
   se aclara, y el reset de `button` no fijaba color (negro del
   navegador) sobre superficie oscura.

   Este test mide lo que el ojo ve: color computado contra el fondo
   efectivo (subiendo por los ancestros hasta algo opaco), con los
   umbrales WCAG 2.1: 4.5:1 para texto normal, 3:1 para texto grande.

   Usage: node measure.mjs [app] [route|all] [app folder]
   Without arguments it measures every page of the app in the current folder.
   It serves the app itself; set SMOKE_BASE to measure a server already running. */
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import { discoverPages, hasNotFound } from './discover-pages.mjs';

const [, , projectArg, routeArg, rootArg] = process.argv;
const PROJECT = projectArg || path.basename(process.cwd());
// Sin ruta, recorre todas las páginas HTML del proyecto.
const ROUTE = !routeArg || routeArg === 'all' ? '' : routeArg;
const SUITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const ROOT = path.resolve(rootArg || (projectArg ? path.join(SUITE, PROJECT) : '.'));

/* A static server that answers like the published site: a folder serves its index.html and an unknown
   path gets 404.html with status 404. */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};
function serve(root) {
  const server = http.createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(req.url.split(/[?#]/)[0]));
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    let status = 200;
    if (!fs.existsSync(file)) { status = 404; file = path.join(root, '404.html'); }
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(status, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)));
}
const BASE = (process.env.SMOKE_BASE || await serve(ROOT)).replace(/\/+$/, '');
const WORKERS = Number(process.env.SMOKE_WORKERS || 4);
const QUIET = process.env.SMOKE_QUIET === '1';
const NOT_FOUND = process.env.SMOKE_404 !== '0';
const REPORT = process.env.SMOKE_REPORT || '';
const ONLY_THEMES = process.env.SMOKE_THEMES
  ? process.env.SMOKE_THEMES.split(',').map((s) => s.trim()).filter(Boolean)
  : null;
// Rastreo de enlaces. El recorrido del disco no ve las vistas que genera
// el JS: ludia enruta por hash (#ludia/<juego>/match, /course, /play), así
// que el solo filesystem devolvía 3 páginas "en verde" mientras la
// mayor parte del texto —las vistas de juego— no se medía nunca.
const CRAWL = process.env.SMOKE_CRAWL !== '0';
const MAX_PAGES = Number(process.env.SMOKE_MAX_PAGES || 120);
// Cuantas instancias se miden del MISMO padre. Es la exploding combinacion
// de las apps por datos: sinonimia enlaza una ruta hash por palabra
// (#/es/word/abacora, /#/es/word/abalar...) y son miles de paginas del
// mismo template. A la tercera ya se ha visto ese template, asi que se
// corta; lo que cambia —cada vista— sigue entrando entero.
const PER_PARENT = Number(process.env.SMOKE_PER_PARENT || 3);

const THEMES = ONLY_THEMES || ['light', 'dark', 'contrast'];

function measure() {
  const parse = (c) => {
    const m = String(c).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((n) => parseFloat(n));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (fg, bg) => {
    const a = lum(fg);
    const b = lum(bg);
    const [hi, lo] = a > b ? [a, b] : [b, a];
    return (hi + 0.05) / (lo + 0.05);
  };
  // Un gradiente no se puede leer como backgroundColor (queda
  // transparente), asi que hay que extraer el color del primer stop.
  // Sin esto, el texto blanco sobre el gradiente azul del hero de
  // sinonimia se media contra el crema del padre y salia 1.04:1
  // (falso positivo).
  const gradientStops = (img) => {
    if (!img || img === 'none') return null;
    const out = [];
    const re = /rgba?\(([^)]+)\)/g;
    let m;
    while ((m = re.exec(img))) {
      const p = m[1].split(',').map(parseFloat);
      out.push({ r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 });
    }
    if (!out.length) return null;
    return {
      color: out.find((c) => c.a > 0.9) || out[0],
      // Si algún stop es transparente, el gradiente no cubre toda la caja:
      // el fondo real va del primer stop al color que hay debajo, y el
      // texto puede caer en cualquiera de los dos puntos.
      fades: out.some((c) => c.a <= 0.9),
    };
  };
  // Lista de fondos que puede tener detras el texto, no solo el primero.
  // El ratio de contraste es monotonico en la mezcla, asi que exigir que
  // el texto pase contra TODOS los candidatos es exacto: si pasa en los
  // dos extremos, pasa en toda la transicion. Asi un resplandor en una
  // esquina ya no marca la pagina entera como ilegible, pero un texto
  // blanco sobre ese resplandor claro sigue saliendo rojo.
  const bgCandidates = (el) => {
    const out = [];
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      const grad = gradientStops(cs.backgroundImage);
      const c = parse(cs.backgroundColor);
      const opaque = c && c.a > 0.9;
      if (grad) {
        out.push(grad.color);
        // `background: <gradiente>, <color>` pone el color DEBAJO del
        // gradiente en el mismo elemento: hay que mirar los dos.
        if (opaque) { out.push(c); return out; }
        if (!grad.fades) return out;
      } else if (opaque) {
        out.push(c);
        return out;
      }
      node = node.parentElement;
    }
    const body = parse(getComputedStyle(document.body).backgroundColor);
    if (body && body.a > 0.9) return out.concat([body]);
    const html = parse(getComputedStyle(document.documentElement).backgroundColor);
    return out.concat([html && html.a > 0.9 ? html : { r: 255, g: 255, b: 255, a: 1 }]);
  };

  const sel = 'h1,h2,h3,h4,p,li,label,button,a,legend,summary,td,th,span.name,span.detail,span.value';
  const rows = [];
  const seen = new Set();
  const skipped = { noText: 0, zeroSize: 0, hidden: 0, transparent: 0, dup: 0 };
  document.querySelectorAll(sel).forEach((el) => {
    const own = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3 && n.textContent.trim())
      .map((n) => n.textContent.trim())
      .join(' ');
    if (!own) { skipped.noText++; return; }
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) { skipped.zeroSize++; return; }
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') { skipped.hidden++; return; }
    if (parseFloat(cs.opacity) < 0.5) { skipped.transparent++; return; }
    const fg = parse(cs.color);
    if (!fg || fg.a < 0.5) { skipped.transparent++; return; }
    const bgs = bgCandidates(el);
    const ratios = bgs.map((b) => ratio(fg, b));
    // Se reporta el fondo PEOR: el que hace el texto más ilegible.
    let worstIdx = 0;
    for (let i = 1; i < ratios.length; i++) if (ratios[i] < ratios[worstIdx]) worstIdx = i;
    const bg = bgs[worstIdx];
    const px = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = px >= 24 || (px >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;
    const key = el.tagName + '.' + el.className + '|' + own.slice(0, 20);
    if (seen.has(key)) { skipped.dup++; return; }
    seen.add(key);
    rows.push({
      tag: el.tagName.toLowerCase(),
      cls: String(el.className || ''),
      text: own.slice(0, 40),
      fg: cs.color,
      bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
      px, weight, need,
      layers: bgs.length,
      ratio: Math.round(ratios[worstIdx] * 100) / 100,
    });
  });
  rows.skipped = skipped;
  return rows;
}

const browser = await chromium.launch();

// Dos rutas cuentan como la misma pagina si canon() da la misma clave:
// /index.html y / y / son la portada. Los segmentos numericos tambien se
// colapsan, y hay que hacerlo en el HASH, que es donde enrutan las apps.
const canon = (u) => {
  if (!u) return '/';
  // El colapso de numeros tiene que tocar TAMBIEN el hash, que es donde
  // enrutan las apps: #ludia/<juego>/rules/0 ... /rules/9 y
  // #lesson/<tema>/0 ... /4 son la misma plantilla con otro texto (eran
  // 190 de las 209 rutas de ludia). Repetirlas agotaba el cupo y dejaba
  // fuera las vistas de partida, que son las que de verdad interesan.
  const [p, ...rest] = u.split('#');
  const collapse = (s) => s.replace(/\/\d+(?=\/|$)/g, '/');
  const clean = collapse(p.replace(/\/{2,}/g, '/').replace(/\/index\.html$/, '/'));
  const base = clean === '' ? '/' : clean;
  const h = collapse(rest.join('#'));
  return h ? `${base}#${h}` : base;
};

/* Rastreo por enlaces reales desde la portada.
   Se recorre el grafo de `<a href>` del mismo origen, siguiendo también
   los enlaces con hash, que es como enrutan las apps de la suite. Se mide
   lo que el usuario puede llegar a pulsar, no lo que hay en disco. */
async function crawl(seeds) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  const seen = new Set();
  const queue = [];
  const perParent = new Map();
  let skippedSiblings = 0;
  // El padre es la ruta sin su ultimo segmento: "#/es/word/abacora" y
  // "#/es/word/abalar" cuelgan del mismo "#/es/word/".
  const parentOf = (u) => {
    const [p, ...rest] = u.split('#');
    const base = p.replace(/\/index\.html$/, '/');
    const h = rest.join('#');
    if (h) {
      const i = h.lastIndexOf('/');
      return `${base}#${i >= 0 ? h.slice(0, i + 1) : h}`;
    }
    return base.replace(/[^/]*$/, '');
  };
  const push = (rel) => {
    const c = canon(rel);
    if (seen.has(c)) return;
    const par = parentOf(rel);
    const n = perParent.get(par) || 0;
    if (n >= PER_PARENT) { skippedSiblings++; return; }
    perParent.set(par, n + 1);
    seen.add(c);
    queue.push(rel);
  };
  seeds.forEach(push);
  const found = [];
  while (queue.length && found.length < MAX_PAGES) {
    const rel = queue.shift();
    found.push(rel);
    try {
      await page.goto(BASE + rel, { waitUntil: 'domcontentloaded', timeout: 30000 });
      // Los enlaces los pinta la app tras hidratar; sin esta espera el
      // rastreo se queda con el HTML vacío y no ve las vistas internas.
      await page.waitForLoadState('load').catch(() => {});
      await page.waitForFunction(
        () => document.querySelectorAll('a[href]').length > 0,
        { timeout: 10000 },
      ).catch(() => {});
      await page.waitForTimeout(500);
      const links = await page.evaluate(() => {
        const out = [];
        for (const a of document.querySelectorAll('a[href]')) {
          const h = a.getAttribute('href');
          if (!h || /^(https?:|mailto:|tel:|javascript:)/i.test(h)) continue;
          let abs;
          try { abs = new URL(a.href, location.href); } catch { continue; }
          // Ancla interna: mismo pathname y el hash apunta a un id que ya
          // existe en ESTA pagina -> es un salto de scroll, no una vista.
          // Rastrearlas no mediria texto nuevo, solo gastaria el cupo.
          const samePage = abs.pathname === location.pathname && abs.search === location.search;
          if (samePage && abs.hash.length > 1) {
            const id = decodeURIComponent(abs.hash.slice(1));
            if (document.getElementById(id)) continue;
          }
          out.push({ url: abs.pathname + abs.hash, samePage });
        }
        return out;
      });
      const origin = new URL(BASE).origin;
      // Un enlace a un .md, .pdf o una imagen no es una página: el
      // rastreo se lo comía y Playwright fallaba con "Download is
      // starting" (routime enlaza su carpeta doc/ desde el pie).
      const NOT_A_PAGE = /\.(md|txt|pdf|zip|gz|json|xml|csv|png|jpe?g|gif|svg|webp|avif|ico|webmanifest|mp3|mp4|webm|woff2?|ttf|otf|docx?|xlsx?)$/i;
      for (const l of links) {
        let abs;
        try { abs = new URL(l.url, BASE); } catch { continue; }
        if (abs.origin !== origin) continue;
        if (NOT_A_PAGE.test(abs.pathname)) continue;
        push(abs.pathname + abs.hash);
      }
    } catch {
      // Una ruta que no responde (enlace roto) no debe abortar el rastreo:
      // se mide lo que exista y el fallo del enlace lo ve check.js.
    }
  }
  await ctx.close();
  return { found, skippedSiblings };
}

// Todas las páginas del proyecto, no solo la portada: una página interna
// puede tener sus propios tokens o colores hardcodeados y quedarse
// ilegible sin que la portada dé la alarma.
const pages = ROUTE ? [{ url: ROUTE, file: ROUTE }] : discoverPages(ROOT);

if (CRAWL && !ROUTE) {
  const { found: crawled, skippedSiblings } = await crawl(['/']);
  const seenCanon = new Set(pages.map((p) => canon(p.url)));
  let added = 0;
  for (const rel of crawled) {
    const c = canon(rel);
    if (seenCanon.has(c)) continue;
    seenCanon.add(c);
    // Etiqueta = ruta legible. Antes solo el ultimo segmento y todas las
    // lecciones de un curso salian como "0", imposible de distinguir.
    pages.push({ url: rel, file: canon(rel).replace(/^\//, '').replace(/\/$/, '') || 'index.html' });
    added++;
  }
  if (!QUIET) {
    console.log(`[${PROJECT}] rastreo: ${crawled.length} ruta(s) alcanzables, ${added} nueva(s) sobre ${pages.length - added} del disco, ${skippedSiblings} descartada(s) por repetir vista (max ${PER_PARENT} por padre)`);
  }
  // SMOKE_LIST=1 solo inventaria: sirve para ver si el tope de MAX_PAGES
  // esta dejando fuera vistas reales sin pagar la medicion de 3 temas.
  if (process.env.SMOKE_LIST === '1') {
    console.log(`[${PROJECT}] rutas a medir (${pages.length}):`);
    for (const p of pages) console.log(`  ${p.url}`);
    await browser.close();
    process.exit(0);
  }
}

if (NOT_FOUND && hasNotFound(ROOT)) {
  // El 404 real, como archivo. El centinela de abajo solo sirve si el
  // servidor reescribe rutas desconocidas; en apptonomia devolvia un 404
  // vacio y la pagina se quedaba sin medir, en verde, sin avisar.
  pages.push({ url: '/404.html', file: '404.html' });
}
if (NOT_FOUND) pages.push({ url: '/__404__', file: '(404 por ruta)' });

if (!QUIET) {
  console.log(`[${PROJECT}] ${pages.length} pagina(s) a medir x ${THEMES.length} temas`);
}

let failedThemes = 0;
let totalChecked = 0;
let failedPages = 0;
const allFailures = [];
const emptyPages = new Set();

/* Puts the page in one theme and leaves it still: the colours that change with a transition are measured
   at their end. The switch of the app writes the same attribute the palettes listen to. */
async function applyTheme(page, theme) {
  await page.emulateMedia({ colorScheme: theme === 'dark' ? 'dark' : 'light' });
  await page.evaluate(async (t) => {
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    // A page that listens to the colour scheme of the system answers here, before the theme is set.
    await frame();
    document.documentElement.setAttribute('data-theme', t);
    await frame();
    document.getAnimations().forEach((animation) => {
      const end = animation.effect && animation.effect.getComputedTiming().endTime;
      if (Number.isFinite(end)) animation.finish();
    });
    await frame();
  }, theme);
  const applied = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  if (applied !== theme) throw new Error(`the page went back to the theme "${applied}"`);
}

/* One job per page, several at a time. The page is opened once and measured in each theme. Each job keeps
   its lines and prints them together. */
const jobs = pages.slice();
async function runJob(target) {
  const lines = [];
  const log = (text) => lines.push(text);
  const url = target.url === '/__404__' ? '/ruta-que-no-existe-404' : target.url;
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: THEMES[0] === 'dark' ? 'dark' : 'light',
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  try {
    const res = await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (res && res.status() >= 400 && target.url !== '/__404__') {
      throw new Error(`HTTP ${res.status()}`);
    }
    // Espera a que la app hidrate: sin esto el conteo de textos
    // visibles varía según cuánto tarde el JS en pintar, y una página
    // puede "pasar" sin que llegara a medirse casi nada.
    await page.waitForLoadState('load').catch(() => {});
    await page.waitForFunction(
      () => document.querySelectorAll('h1, p, button, a').length > 5,
      { timeout: 5000 },
    ).catch(() => {});
    await page.waitForTimeout(600);
    for (const theme of THEMES) {
      await applyTheme(page, theme);
      reportPage(target, theme, await page.evaluate(measure), errors, log);
    }

    /* Segunda superficie: el cajón de ajustes.
       El ⚙️ es un control de la cabecera, así que ninguna medida de
       página lo abría nunca. Sus textos (título, etiquetas de tema y
       tamaño, "Alto contraste", la nota de pie) se componían con
       tokens que solo existían dentro del cajón, sin que nada los
       midiera en ningún tema: un token nuevo que sí existe en los tres
       passes verde hasta que alguien lo usa en una pantalla que nadie
       abre durante la medición.

       Se mide el cajón COMPARTIDO (el que crea locale-picker.js) y el
       propio de la app cuando lo hay (teclatlon, #btnOpenSettings).
       Un cajón que se abre pero no da texts se avisa: igual que una
       página vacía, un cajón vacío es un punto ciego, no un aprobado. */
    const gearSelector = await page.evaluate(() =>
      document.querySelector('.locale-settings-trigger, #btnOpenSettings') ? (
        document.querySelector('.locale-settings-trigger') ? '.locale-settings-trigger' : '#btnOpenSettings'
      ) : null);
    if (gearSelector) {
      try {
        await page.click(gearSelector, { timeout: 5000 });
        await page.waitForTimeout(250);
        for (const theme of THEMES) {
          await applyTheme(page, theme);
          reportDrawer(target, theme, await page.evaluate(measure), log);
        }
      } catch (e) {
        log(`\n[${PROJECT}] ${target.file}: no se pudo abrir el cajon de ajustes (${e.message})`);
      }
    }
  } catch (e) {
    failedThemes++;
    log(`\n[${PROJECT}] ${target.file}: ERROR ${e.message}`);
  }
  await ctx.close();
  if (lines.length) console.log(lines.join('\n'));
}

function reportPage(target, theme, rows, errors, log) {
  const skipped = rows.skipped;
  totalChecked += rows.length;
  // Una pagina con 0 textos no es un aprobado: es un punto ciego. Sin
  // este aviso, un 404 vacio o una vista que no renderiza sale verde.
  if (!rows.length) {
    emptyPages.add(`${target.file} · ${theme}`);
    log(`\n[${PROJECT}] AVISO ${target.file} · ${theme}: 0 textos medidos (pagina vacia o sin renderizar)`);
    if (skipped) {
      log(`   descartados: sinTexto=${skipped.noText} tamaño0=${skipped.zeroSize} oculto=${skipped.hidden} transparente=${skipped.transparent} duplicado=${skipped.dup}`);
    }
  }
  const low = rows.filter((r) => r.ratio < r.need);
  const worst = rows.slice().sort((a, b) => a.ratio - b.ratio).slice(0, 3);

  if (!QUIET) {
    log(`\n[${PROJECT}] ${target.file} · ${theme}: ${rows.length} textos, ${low.length} bajo contraste`);
    if (skipped) {
      log(`   descartados: sinTexto=${skipped.noText} tamaño0=${skipped.zeroSize} oculto=${skipped.hidden} transparente=${skipped.transparent} duplicado=${skipped.dup}`);
    }
    if (worst.length && !low.length) {
      log(`   peores: ${worst.map((w) => `${w.tag}.${w.cls || '-'}="${w.text}" ${w.ratio}`).join(' | ')}`);
    }
    for (const l of low.slice(0, 10)) {
      log(`   BAJO ${l.tag}.${l.cls} "${l.text}" ${l.ratio}<${l.need} fg=${l.fg} bg=${l.bg}`);
    }
    if (errors.length) log(`   errores de consola: ${errors.slice(0, 2).join(' | ')}`);
  }
  if (low.length) {
    failedThemes++;
    failedPages++;
    for (const l of low) {
      allFailures.push({
        project: PROJECT, file: target.file, theme, surface: 'page',
        sel: `${l.tag}.${l.cls}`, text: l.text,
        ratio: l.ratio, need: l.need, fg: l.fg, bg: l.bg,
      });
    }
  }
}

function reportDrawer(target, theme, drawerRows, log) {
  const drawerLow = drawerRows.filter((r) => r.ratio < r.need);
  totalChecked += drawerRows.length;
  if (!drawerRows.length) {
    log(`\n[${PROJECT}] AVISO ${target.file} · ${theme}: el cajón de ajustes se abrio pero dio 0 textos`);
  }
  if (!QUIET) {
    log(`   cajon: ${drawerRows.length} textos, ${drawerLow.length} bajo contraste`);
    for (const l of drawerLow.slice(0, 10)) {
      log(`   BAJO cajon ${l.tag}.${l.cls} "${l.text}" ${l.ratio}<${l.need} fg=${l.fg} bg=${l.bg}`);
    }
  }
  if (drawerLow.length) {
    failedThemes++;
    failedPages++;
    for (const l of drawerLow) {
      allFailures.push({
        project: PROJECT, file: target.file, theme, surface: 'drawer',
        sel: `${l.tag}.${l.cls}`, text: l.text,
        ratio: l.ratio, need: l.need, fg: l.fg, bg: l.bg,
      });
    }
  }
}

await Promise.all(Array.from({ length: WORKERS }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await runJob(job);
}));

await browser.close();

if (REPORT) {
  fs.writeFileSync(REPORT, JSON.stringify({
    project: PROJECT, when: new Date().toISOString(),
    pages: pages.length, totalChecked, failures: allFailures,
  }, null, 2), 'utf8');
}

console.log(`\n[${PROJECT}] resumen: ${pages.length} paginas x ${THEMES.length} temas, ${totalChecked} textos medidos, ${allFailures.length} texto(s) bajo contraste`);

if (emptyPages.size) {
  console.log(`\nPaginas SIN texto medido (punto ciego, no aprobado): ${[...emptyPages].join(' | ')}`);
}

if (allFailures.length) {
  const byFile = {};
  for (const f of allFailures) {
    byFile[f.file] = byFile[f.file] || { n: 0, peor: 99, ejemplo: null };
    byFile[f.file].n++;
    if (f.ratio < byFile[f.file].peor) {
      byFile[f.file].peor = f.ratio;
      byFile[f.file].ejemplo = `${f.sel} "${f.text}"`;
    }
  }
  console.log('\nAgrupado por pagina:');
  for (const [file, d] of Object.entries(byFile)) {
    console.log(`  ${file}: ${d.n} fallo(s), peor ${d.peor} (${d.ejemplo})`);
  }
}

process.exit(failedThemes ? 1 : 0);

