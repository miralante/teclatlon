#!/usr/bin/env node
// suite-markup.js — checks that every HTML page of one suite app mounts the shared
// header and footer the way the shared component expects. Canonical source:
// apptonomia/scripts/suite/suite-markup.js. Copied byte for byte to
// <app>/scripts/checks/suite-markup.js by apptonomia/scripts/suite/sync-suite-chrome.js,
// so each app's CI can run it alone (`node scripts/checks/suite-markup.js`) without
// the other repos next to it. Never edit a copy by hand.
//
// Rules, per page:
//   - a header mount (data-suite-header) and a footer mount (data-suite-footer);
//   - the shared script suite-chrome.js and the locale picker are loaded;
//   - no data-pie-app (the old footer component);
//   - the instruction (.instruction) of a home, hub or activity page sits in its own block
//     (data-suite-instruction-block) before <main>; a screen's instruction is marked
//     data-suite-instruction and stays in its screen; a hub has its instruction in the block;
//   - the order of the components is the same on every page: the skip link, the header,
//     the body (<main>), the flow block, the footer;
//   - every page that is not a home page declares ONE empty flow block (data-suite-flow-block,
//     a <div>) between <main> and the footer: the shared header fills it with the "← Menú"
//     button and moves into it the buttons the screen marks (data-suite-flow-button, which
//     must sit inside <main>). A home page is the menu itself and declares none;
//   - the achievement screen (a celebration page, or a celebration activity with
//     data-suite-flow="celebration") has NEITHER a flow block NOR a progress bar, and its
//     button is not a flow button: it stays in <main> (achievementProblems);
//   - a <main>, which the skip link leads to; a skip link of the page's own is the
//     only one and its target exists;
//   - a subpage names its level above on its flow block (data-suite-up), and the header
//     carries no back link: the flow block draws the one menu button;
//   - an activity page carries its activity block (the title the shared header draws in
//     the middle of its row), and the block carries a title;
//   - every activity block declares its icon (data-suite-icon), so no title is drawn
//     without one, whatever the translation writes in the heading;
//   - the home card of an activity and the activity's header draw the same picture
//     (the same image file, or the same svg), so one activity has one picture;
//   - the heading of the activity block is not the app's name: it names the activity;
//   - the details row (the greeting or tagline under the brand) belongs to the
//     home page, so no other page carries one;
//   - a subpage's data-suite-up leads to the level above it: the target page exists
//     and lists this page's folder (a group hub or the app home), so the button
//     never skips a level when the reader arrives without a history to return to;
//   - a header that draws the brand names a logo or mark, and a byline (not
//     Apptonomia, which is the portal and not an app of the suite), and the logo
//     file exists;
//   - brand="off" is not allowed: every page draws the shared brand;
//   - the footer's data-suite-base is the path back to the app root (404.html may
//     use the site root);
//   - every home, info, error and celebration page declares the body blocks (data-suite-blocks
//     on <body>) and has exactly the blocks its kind lists in BODY_BLOCKS, in order (see the
//     BODY_BLOCKS comment);
//   - a development copy of the landing page (dev/index.html) is a page of the app
//     too: it is published, so it carries the same shell as the home it mirrors.
//
// Usage: node suite-markup.js [appRoot]   (default: the current directory)
// Exit code 1 when any page fails. No dependencies.

'use strict';

const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', '.git', '.wrangler', '.claude', '.github', 'test-results',
  'graphify-out', 'graphify-out-meta', 'doc', 'tests', 'scripts', '.playwright-cli', '.mavis']);

/* Pages that cannot carry the footer, with the reason. Paths relative to the app root. */
const EXEMPT = {
  apptonomia: { 'project/index.html': 'slide deck: its footer is the slide footer' },
  ludia: {
    'refresh.html': 'redirect stub',
    'legal/index.html': 'redirect stub to ../#privacy',
  },
};

/* Every file of the app whose name passes `keep`, skipping the folders in SKIP_DIRS and any
   nested git checkout (a worktree or clone has a .git entry: another checkout, not this app). */
function appFiles(dir, keep, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (fs.existsSync(path.join(full, '.git'))) continue;
      appFiles(full, keep, out);
    } else if (keep(entry.name)) out.push(full);
  }
  return out;
}

function htmlPages(dir) {
  return appFiles(dir, (name) => name.endsWith('.html'));
}

/* The HTML without its comments: a page's own comments talk about the blocks
   (the template's home says "the back link inside its data-suite-activity
   block"), and a comment is not a block. Every test that looks for a mount or
   a block reads the page without them. */
function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '');
}

/* The content of the activity block (the one that carries data-suite-activity),
   with its nested tags counted, so a block that holds a div of its own is read
   whole. Returns null when the page has no activity block. */
function activityBlock(html) {
  const open = html.search(/<div\b[^>]*\bdata-suite-activity\b[^>]*>/);
  if (open === -1) return null;
  const tags = /<(\/?)div\b[^>]*>/g;
  tags.lastIndex = open;
  let depth = 0;
  let m;
  while ((m = tags.exec(html)) !== null) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(open, m.index + m[0].length);
  }
  return html.slice(open);
}

/* The heading of the activity block: the title the header shows (an h1 in a
   subpage, an h2 in an app whose name is already the h1 of the page). The text
   may be empty: an app that writes the title at runtime (a single-page app with
   several activities) leaves the element there and fills it later. Returns null
   when the block has no heading at all. */
function activityHeading(html) {
  const block = activityBlock(html);
  if (!block) return null;
  const m = block.match(/<h[12]\b/);
  return m ? m[0] : null;
}

/* A subpage names its level above on its flow block (data-suite-up), never with a back link in the
   page: the header has none, so the reader sees one menu button, the one the flow block draws. */
function backLinkInPage(html) {
  return /<a\b[^>]*\bclass="[^"]*\bback-link\b/.test(html);
}

/* Escapes a string for use inside a RegExp. */
function reEscape(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* True when `text` names the folder `slug` as a path segment ("/los-numeros/") or as a
   quoted string ('los-numeros'): how a hub, the app home or a data file lists it. */
function listsSlug(text, slug) {
  return new RegExp("(['\"/])" + reEscape(slug) + "(['\"/?])").test(text);
}

/* A subpage's back link must lead to the level above it. The href is resolved from the
   page and the target must exist. An activity (a folder that the app lists somewhere
   else: a group hub or the app home) must be listed by its target, in the target page
   or in its data.js, so the button cannot skip a level. A top-level page (about/,
   legal/) is not listed anywhere; its level above is the app home, which needs no
   listing. Returns the problem, or null when the link is fine or there is none. */
function backLinkProblem(file, html, isActivity) {
  const flow = mountTag(html, 'data-suite-flow-block');
  if (flow === null) return null;
  const href = attrOf(flow, 'data-suite-up');
  if (!href || href.startsWith('#') || /^[a-z]+:/i.test(href)) return null;
  const clean = href.split(/[?#]/)[0];
  let target = path.resolve(path.dirname(file), clean);
  if (clean === '' || clean.endsWith('/') || (fs.existsSync(target) && fs.statSync(target).isDirectory())) {
    target = path.join(target, 'index.html');
  }
  if (!fs.existsSync(target)) return 'data-suite-up target not found: ' + href;
  if (path.resolve(target) === path.resolve(file)) return 'data-suite-up points to its own page: ' + href;

  const slug = path.basename(path.dirname(file));
  if (!isActivity(slug, path.dirname(file))) return null;
  const sources = [target];
  const data = path.join(path.dirname(target), 'data.js');
  if (fs.existsSync(data)) sources.push(data);
  if (!sources.some((f) => listsSlug(fs.readFileSync(f, 'utf8'), slug))) {
    return 'data-suite-up ' + href + ' does not lead to the level above: ' +
      path.basename(path.dirname(target)) + '/ does not list "' + slug + '"';
  }
  return null;
}

/* The attributes of the tag that carries a mount. Returns the text between the tag name
   and its closing bracket, or null when the mount is absent. */
function mountTag(html, attr) {
  const m = html.match(new RegExp('<[a-z]+\\b([^>]*\\b' + attr + '\\b[^>]*)>'));
  return m ? m[1] : null;
}

/* The value of one attribute in that text: '' for a bare attribute, null when absent. */
function attrOf(tagAttrs, name) {
  const m = tagAttrs.match(new RegExp('\\b' + name + '(?:="([^"]*)")?'));
  if (!m) return null;
  return m[1] === undefined ? '' : m[1];
}

function mountProblems(file, appRoot, appName, html) {
  const out = [];
  const dir = path.dirname(file);
  const depth = path.relative(appRoot, dir).split(path.sep).filter(Boolean).length;
  const rel = path.relative(appRoot, file).split(path.sep).join('/');

  const header = mountTag(html, 'data-suite-header');
  if (header !== null) {
    const brand = attrOf(header, 'data-suite-brand');
    if (brand === 'off') {
      out.push('header brand is off: use the shared brand (logo and byline) on every page');
    } else {
      const logo = attrOf(header, 'data-suite-logo');
      const mark = attrOf(header, 'data-suite-mark');
      if (logo === null && mark === null) out.push('header has no data-suite-logo or data-suite-mark');
      if (attrOf(header, 'data-suite-byline') === null && appName !== 'apptonomia') {
        out.push('header has no data-suite-byline');
      }
      /* The header reads the name from the strings of the app; a page that loads none names it. */
      if (attrOf(header, 'data-suite-name') === null && !/<script\b[^>]*\bsrc="[^"]*(?:strings|i18n)/.test(html)) {
        out.push('the page loads no strings and its header has no data-suite-name: the reader would see the key of the name');
      }
      if (logo) {
        const clean = logo.split('?')[0];
        const target = clean.startsWith('/') ? path.join(appRoot, clean) : path.join(dir, clean);
        if (!fs.existsSync(target)) out.push('logo not found: ' + logo);
      }
    }
  }

  const footer = mountTag(html, 'data-suite-footer');
  if (footer !== null) {
    const base = attrOf(footer, 'data-suite-base') || './';
    const expected = depth === 0 ? './' : '../'.repeat(depth);
    const absoluteOk = rel === '404.html' && base === '/';
    if (base !== expected && !absoluteOk) {
      out.push('footer data-suite-base is "' + base + '", expected "' + expected + '"');
    }
  }
  return out;
}

/* A script that draws through the shared header (App.chrome.*) must load after suite-chrome.js.
   Returns the problem for the first body script before suite-chrome.js that calls App.chrome,
   or null. Only the scripts that use the header are named: the others may load in any order. */
const FOOTER_EXEMPT = {
  apptonomia: { 'project/index.html': 'slide deck: it has its own footer (the slide footer)' }
};

/* The footer's rules are the same in every page of every app, so this block
   does not borrow anything from the rest of the gate: it carries its own list
   of empty tags, its own way of reading an attribute and its own way of
   dropping the comments. A gate of any age can take it as it is. */
const FOOTER_VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

function footerAttrOf(attrs, name) {
  const m = attrs.match(new RegExp('\\b' + name + '\\s*=\\s*"([^"]*)"'));
  return m ? m[1] : null;
}

/* The elements the footer rules need: the ones that carry data-suite-footer and
   the <footer> elements, with the tags still open around them (a mount inside a
   footer is inside a footer). */
function pageFooters(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const tagRe = /<(\/?)([a-zA-Z][\w-]*)\b([^>]*)>/g;
  const stack = [];
  const mounts = [];
  const footers = [];
  let m;
  while ((m = tagRe.exec(clean)) !== null) {
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrs = m[3];
    if (closing) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) { stack.length = i; break; }
      }
      continue;
    }
    if (FOOTER_VOID_TAGS.has(tag) || /\/\s*$/.test(attrs)) continue;
    const el = { tag, attrs, inFooter: stack.some((s) => s.tag === 'footer') };
    if (/\bdata-suite-footer\b/.test(attrs)) mounts.push(el);
    if (tag === 'footer') footers.push(el);
    stack.push(el);
  }
  return { mounts, footers };
}

/* The footer problems of one page: none when the page conforms. */
function footerProblems(html, rel, appName) {
  const out = [];
  const { mounts, footers } = pageFooters(html);
  /* A page with no mount at all is reported by the caller (it has no shared
     footer at all), and a page that may not carry one is skipped upstream. */
  if (mounts.length === 0) return out;
  if (mounts.length > 1) {
    out.push('the page has ' + mounts.length + ' footer mounts (data-suite-footer): one is enough');
    return out;
  }
  const mount = mounts[0];
  if (mount.tag !== 'footer') {
    out.push('the shared footer mount is a <' + mount.tag + '>, not a <footer>');
  }
  if (mount.inFooter) {
    out.push('the shared footer mount is inside another <footer>: the page has one footer, the shared one');
  }
  if (footerAttrOf(mount.attrs, 'data-suite-contact') === null) {
    out.push('the shared footer mount has no data-suite-contact: the mailto link of the suite is missing');
  }
  const exempt = FOOTER_EXEMPT[appName] || {};
  if (!exempt[rel] && footers.length > 1) {
    out.push('the page has ' + footers.length + ' <footer> elements: only the shared one is allowed');
  }
  return out;
}

/* THE HEADER ELEMENT. The shared header is one <header> element that holds the mount
   (data-suite-header) and, beside it, the activity block (data-suite-activity) and the star
   counter (data-suite-stars). The component moves the block and the counter into the header
   row, so they must sit in the same <header> as the mount: a mount that is not in a <header>
   (a <div> alone, or a <header> that is itself the mount) or a block or counter outside it
   is not the page's header. Returns the problems of the page, empty when the header is in place. */
function headerElementProblems(html) {
  const markup = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, '');
  const tagRe = /<(\/?)([a-zA-Z][\w-]*)\b([^>]*)>/g;
  const stack = [];
  const mounts = [];
  const blocks = [];
  const counters = [];
  let m;
  while ((m = tagRe.exec(markup)) !== null) {
    const tag = m[2].toLowerCase();
    if (m[1] === '/') {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i] === tag) { stack.length = i; break; }
      }
      continue;
    }
    if (VOID_TAGS.has(tag) || /\/\s*$/.test(m[3])) continue;
    const inHeader = stack.includes('header');
    if (/\bdata-suite-header\b/.test(m[3])) mounts.push(inHeader);
    if (/\bdata-suite-activity\b/.test(m[3])) blocks.push(inHeader);
    if (/\bdata-suite-stars\b/.test(m[3])) counters.push(inHeader);
    stack.push(tag);
  }
  const out = [];
  if (mounts.includes(false)) {
    out.push('the header mount (data-suite-header) is not inside a <header> element: wrap the mount and the activity block in one <header>');
  }
  if (mounts.length && blocks.includes(false)) {
    out.push('the activity block (data-suite-activity) is outside the <header> element: put it in the same <header> as the mount');
  }
  if (mounts.length && counters.includes(false)) {
    out.push('the star counter (data-suite-stars) is outside the <header> element: put it in the same <header> as the mount');
  }
  return out;
}

function chromeOrderProblem(html, file, appRoot) {
  const bodyAt = html.search(/<body\b/);
  const chromeAt = html.search(/<script\b[^>]*\bsuite-chrome\.js/);
  if (bodyAt === -1 || chromeAt === -1 || chromeAt < bodyAt) return null;
  const tag = /<script\b([^>]*)>([\s\S]*?)<\/script>|<script\b([^>]*)\/>|<script\b([^>]*)>/g;
  let m;
  while ((m = tag.exec(html)) !== null) {
    if (m.index < bodyAt) continue;
    if (m.index >= chromeAt) break;
    const attrs = m[1] !== undefined ? m[1] : (m[3] !== undefined ? m[3] : m[4]);
    const type = attrOf(attrs, 'type');
    if (type !== null && type !== 'text/javascript' && type !== 'module') continue; // data, not code
    const src = attrOf(attrs, 'src');
    let code;
    let name;
    if (src === null) {
      code = m[2] || '';
      name = 'inline script';
    } else {
      const clean = src.split(/[?#]/)[0];
      const target = clean.startsWith('/') ? path.join(appRoot, clean) : path.resolve(path.dirname(file), clean);
      code = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
      name = path.basename(clean);
    }
    if (/\bApp\.chrome\b/.test(code)) {
      return name + ' calls App.chrome before suite-chrome.js loads: put suite-chrome.js before it ' +
        '(the header draws the star counter at boot through App.chrome.paintStars)';
    }
  }
  return null;
}

/* The kinds of page: the home (the app's first page), an info page (about/, legal/ and the
   other pages that only inform), a hub (a menu of activities: it has the instruction and no
   progress bar), an activity (a page with the activity components), the 404 (error) and the
   celebration page (the achievement screen as a page of its own, celebration/). Every page
   declares its kind on <body data-suite-kind="...">, so the tests and the checks know which
   expectations apply to it. */
/* THE SHELL. Every home, info, hub and error page of the suite has the same components in
   every app, as the template (apptonomia/doc/templates) has them. Each kind adds its own parts
   on top of the common ones. Each rule names the part it misses, so a failure says what to fix.
   Apptonomia (the landing), ludia and sinonimia are not part of this alignment
   (SHELL_EXEMPT_APPS). Apps with no star counter are listed in STARS_EXEMPT_APPS. */
const SHELL_KINDS = ['home', 'info', 'hub', 'error', 'celebration'];
const SHELL_EXEMPT_APPS = ['apptonomia', 'ludia', 'sinonimia'];
const STARS_EXEMPT_APPS = ['apptonomia', 'ludia', 'sinonimia'];
const SHELL_HEADER_ATTRS = ['data-suite-logo', 'data-suite-byline', 'data-suite-portal'];

/* The parts of one page that the shell requires. Returns the missing ones (empty when it conforms). */
function shellProblems(html, kind, appName) {
  if (!SHELL_KINDS.includes(kind) || SHELL_EXEMPT_APPS.includes(appName)) return [];
  const out = [];
  const header = mountTag(html, 'data-suite-header');
  if (header === null) {
    out.push('shell: no header mount (data-suite-header)');
  } else {
    for (const a of SHELL_HEADER_ATTRS) if (attrOf(header, a) === null) out.push('shell: header lacks ' + a);
    if (kind === 'home' && attrOf(header, 'data-suite-heading') === null) out.push('shell: home header lacks data-suite-heading');
  }
  if (!/<main\b[^>]*\bclass="[^"]*\bsuite-main\b/.test(html)) out.push('shell: no <main class="suite-main"> (the body)');
  if (kind === 'home') {
    if (!/\bdata-suite-details\b/.test(html)) out.push('shell: home has no details row (data-suite-details: the greeting)');
  }
  /* The star counter stays on every shell page of an app that has one. On the home it sits in the
     details row; on the other kinds it sits directly in the header (the details row is home-only). */
  if (!STARS_EXEMPT_APPS.includes(appName) && !/\bdata-suite-stars\b/.test(html)) {
    out.push('shell: ' + kind + ' has no star counter (data-suite-stars) in its header');
  }
  if ((kind === 'info' || kind === 'hub') && !/\bdata-suite-activity\b/.test(html)) {
    out.push('shell: ' + kind + ' has no activity block (data-suite-activity: the back link and the title)');
  }
  if (kind === 'celebration' && !CELEBRATION_SCREEN.test(html)) {
    out.push('shell: celebration page has no achievement screen (#app-celebration in <main>)');
  }
  return out;
}

const KINDS = ['home', 'info', 'hub', 'activity', 'error', 'celebration'];

/* The achievement screen: the element the shared celebrate block shows (#app-celebration),
   inside the body. A celebration page is that screen as a page; a celebration activity is
   an activity whose page is that screen. */
const CELEBRATION_SCREEN = /<main\b[^>]*\bsuite-main\b[\s\S]*?<[a-z]+\b[^>]*\bid="app-celebration"/;

/* THE BODY BLOCKS. The body of a page is made of named blocks, in a fixed order per kind of
   page: each block is a direct child of <main class="suite-main"> marked
   data-suite-block="<name>". Every page of a kind listed here must carry the flag
   data-suite-blocks on <body>, and its blocks must be exactly the ones listed, in order (see
   bodyBlocksProblems). A hub is a menu of activities: its menu is the catalogue block. */
const BODY_BLOCKS = {
  home: ['catalogue'],
  hub: ['catalogue'],
  info: ['content'],
  error: ['message'],
  celebration: ['achievement'],
};

/* Elements that take no closing tag, so they do not open a level of nesting. */
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/* The names of the blocks that are direct children of <main class="suite-main">, in order.
   Returns null when the page has no such <main>. Comments are skipped, so a commented-out tag
   does not count. */
function mainBlocks(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const open = clean.match(/<main\b[^>]*\bclass="[^"]*\bsuite-main\b[^"]*"[^>]*>/);
  if (!open) return null;
  const tags = /<(\/?)([a-zA-Z][\w-]*)\b([^>]*)>/g;
  tags.lastIndex = open.index + open[0].length;
  const names = [];
  let depth = 1;
  let m;
  while ((m = tags.exec(clean)) !== null) {
    if (m[1] === '/') {
      depth -= 1;
      if (depth === 0) break;
      continue;
    }
    if (VOID_TAGS.has(m[2].toLowerCase()) || /\/\s*$/.test(m[3])) continue;
    if (depth === 1) {
      const block = m[3].match(/\bdata-suite-block="([^"]+)"/);
      if (block) names.push(block[1]);
    }
    depth += 1;
  }
  return names;
}

/* The body-block problems of one page. A page of a kind that has body blocks must declare them:
   the structure of each type is kept in every page of that type. A kind with no entry in
   BODY_BLOCKS that declares blocks is reported. */
function bodyBlocksProblems(html, kind) {
  const tag = html.match(/<body\b([^>]*)>/);
  if (!tag || attrOf(tag[1], 'data-suite-blocks') === null) {
    if (BODY_BLOCKS[kind]) {
      return ['body blocks: ' + (kind === 'info' ? 'an' : 'a') + ' ' + kind + ' page must declare data-suite-blocks on <body> and hold [' +
        BODY_BLOCKS[kind].join(', ') + '] as direct children of <main>'];
    }
    return [];
  }
  const required = BODY_BLOCKS[kind];
  if (!required) return ['body blocks: kind "' + kind + '" has no body blocks defined (data-suite-blocks)'];
  const found = mainBlocks(html);
  if (found === null) return ['body blocks: no <main class="suite-main"> to hold them'];
  if (found.join(' ') !== required.join(' ')) {
    return ['body blocks: <main> holds [' + found.join(', ') + '], expected [' + required.join(', ') +
      '] as direct children, in order'];
  }
  return [];
}

/* The kind declared on <body>: null when the attribute is absent, the value otherwise. */
function bodyKind(html) {
  const tag = html.match(/<body\b([^>]*)>/);
  return tag ? attrOf(tag[1], 'data-suite-kind') : null;
}

/* The flow of an activity, declared on <body data-suite-flow="...">, is its type:
   - "single": a single-screen activity (one task on one screen, no sequence of items),
     which needs no progress bar. Every other activity is a sequence and keeps the bar.
   - "celebration": an activity whose page is the achievement screen (#app-celebration).
     It has no sequence either, so it has no progress bar. */
const FLOWS = ['single', 'celebration'];
const NO_BAR_FLOWS = ['single', 'celebration'];

/* The flow declared on <body>: null when absent, the value otherwise. */
function bodyFlow(html) {
  const tag = html.match(/<body\b([^>]*)>/);
  return tag ? attrOf(tag[1], 'data-suite-flow') : null;
}

/* THE MAIN OF A HOME, A HUB, AN ACTIVITY, A 404 AND A CELEBRATION. Those kinds name their <main> the same way:
   id="content", and the page's own skip link leads to it. The other kinds are not read here. */
const MAIN_ID_KINDS = ['home', 'hub', 'activity', 'error', 'celebration'];
const MAIN_ID = 'content';

function mainIdProblems(html, kind) {
  if (!MAIN_ID_KINDS.includes(kind)) return [];
  const main = html.match(/<main\b([^>]*)>/);
  if (!main) return [];
  const out = [];
  const id = attrOf(main[1], 'id');
  if (id !== MAIN_ID) {
    out.push('main id is "' + (id === null ? '' : id) + '", expected "' + MAIN_ID +
      '" (a home, a hub and an activity name their main the same way)');
  }
  const own = html.match(/<a\b[^>]*\bclass="[^"]*\bskip-link\b[^"]*"[^>]*>/);
  if (own) {
    const href = attrOf(own[0], 'href') || '';
    if (href !== '#' + MAIN_ID) out.push('skip link leads to "' + href + '", expected "#' + MAIN_ID + '"');
  }
  return out;
}

/* The skip link. The shared header adds one to every page that has a <main>, so a page
   needs the <main>; a page that writes its own (.skip-link) gets no other, so that one
   must be alone and lead to an id of the page. The smoke checks the link as it runs. */
function skipLinkProblems(html) {
  const out = [];
  if (!/<main\b/.test(html)) out.push('no <main>: the page gets no skip link');
  const own = html.match(/<a\b[^>]*\bclass="[^"]*\bskip-link\b[^"]*"[^>]*>/g) || [];
  if (own.length > 1) out.push('the page has ' + own.length + ' skip links: one is enough');
  for (const tag of own) {
    const href = attrOf(tag, 'href') || '';
    if (!href.startsWith('#') || !new RegExp('\\sid="' + reEscape(href.slice(1)) + '"').test(html)) {
      out.push('the skip link "' + href + '" leads to no id of the page');
    }
  }
  return out;
}

/* THE INSTRUCTION. The line that tells the reader what to do (.instruction) has its own block,
   data-suite-instruction-block, written BEFORE <main>: outside the body, as a sibling of <main>.
   Only home, hub and activity pages carry that block; the other kinds may not.
   - a hub has its instruction in that block (mandatory: a hub is a menu that says what to choose);
   - a home or an activity page keeps its page instruction in that block (optional); a page
     instruction written in the body (<main>) is reported;
   - inside an activity's screen (a <section> of <main>) the instruction is the screen's: it
     stays in the screen, marked data-suite-instruction, and the shared chrome moves it to the
     instruction row when that screen shows;
   - an .instruction outside that block and outside <main> is reported.
   Read from the markup, without comments and scripts. */
function instructionProblems(html, kind) {
  const markup = html.replace(/<script\b[\s\S]*?<\/script>|<svg\b[\s\S]*?<\/svg>/g, '');
  const name = (entry) => entry.replace(/^instr:/, '');
  const stack = [];
  let blocks = 0;
  let blockInBody = 0;
  let blockInstructions = 0;
  let pageInBody = 0;
  let hubInBody = 0;
  let unmarkedScreen = 0;
  let outside = 0;
  for (const m of markup.matchAll(/<(\/?)([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
    const tag = m[2].toLowerCase();
    if (m[1]) {
      let open = -1;
      for (let i = stack.length - 1; i >= 0; i -= 1) if (name(stack[i]) === tag) { open = i; break; }
      if (open !== -1) stack.length = open;
      continue;
    }
    const mainAt = stack.findIndex((e) => name(e) === 'main');
    const inMain = mainAt !== -1;
    const inBlock = stack.some((e) => e.startsWith('instr:'));
    const inScreen = inMain && stack.slice(mainAt + 1).some((e) => name(e) === 'section');
    const isBlock = /\bdata-suite-instruction-block\b/.test(m[3]);
    if (isBlock) {
      blocks += 1;
      if (inMain) blockInBody += 1;
    }
    if (/\bclass="(?:[^"]*\s)?suite-chrome-instruction(?:\s[^"]*)?"/.test(m[3])) {
      const marked = /\bdata-suite-instruction\b/.test(m[3]);
      if (inBlock) blockInstructions += 1;
      else if (inMain) {
        if (kind === 'hub') hubInBody += 1;
        else if (!inScreen) pageInBody += 1;
        else if (!marked && kind !== 'home') unmarkedScreen += 1; // teclatlon's home does not use the mark
      } else outside += 1;
    }
    if (!VOID_TAGS.has(tag) && !/\/\s*$/.test(m[3])) stack.push((isBlock ? 'instr:' : '') + tag);
  }
  const out = [];
  if (kind !== 'home' && kind !== 'hub' && kind !== 'activity') {
    if (blocks) out.push('the instruction block (data-suite-instruction-block) is only for home, hub and activity pages: this ' + kind + ' page has one');
    return out;
  }
  if (blockInBody) out.push('the instruction block (data-suite-instruction-block) is inside <main>: write it before <main>, outside the body');
  if (pageInBody) out.push(pageInBody + ' page instruction(s) in the body (<main>): write them in the instruction block (data-suite-instruction-block) before <main>');
  if (hubInBody) out.push(hubInBody + ' hub instruction(s) in the body (<main>): a hub writes its instruction in the instruction block (data-suite-instruction-block) before <main>');
  if (outside) out.push(outside + ' instruction(s) outside <main> and outside the instruction block: write them in that block');
  if (unmarkedScreen) out.push(unmarkedScreen + ' instruction(s) inside a screen without data-suite-instruction: they stay in the body');
  if (kind === 'hub' && !blockInstructions) out.push('a hub has no instruction in its instruction block (data-suite-instruction-block): a hub has one');
  return out;
}

/* THE ORDER OF THE PAGE. Every page of the suite has its components in the same order: the
   skip link (when the page writes its own), the shared header, the body (<main>), the shared
   footer. Read from the markup, without comments and scripts. Every kind follows it. */
function pageOrderProblems(html) {
  const markup = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, '');
  const at = (re) => {
    const m = markup.match(re);
    return m ? m.index : -1;
  };
  const skipAt = at(/<a\b[^>]*\bclass="[^"]*\bskip-link\b/);
  const headerAt = at(/<[a-z]+\b[^>]*\bdata-suite-header\b/);
  const mainAt = at(/<main\b/);
  const footerAt = at(/<[a-z]+\b[^>]*\bdata-suite-footer\b/);
  const out = [];
  if (skipAt !== -1 && headerAt !== -1 && skipAt > headerAt) {
    out.push('the skip link comes after the header: the order is skip link, header, body, footer');
  }
  if (headerAt !== -1 && mainAt !== -1 && headerAt > mainAt) {
    out.push('the header comes after <main>: the order is skip link, header, body, footer');
  }
  if (footerAt !== -1 && mainAt !== -1 && footerAt < mainAt) {
    out.push('the footer comes before <main>: the order is skip link, header, body, footer');
  }
  const flowAt = at(/<[a-z]+\b[^>]*\bdata-suite-flow-block\b/);
  if (flowAt !== -1 && mainAt !== -1 && flowAt < mainAt) {
    out.push('the flow block comes before <main>: the order is skip link, header, body, flow block, footer');
  }
  if (flowAt !== -1 && footerAt !== -1 && flowAt > footerAt) {
    out.push('the flow block comes after the footer: the order is skip link, header, body, flow block, footer');
  }
  return out;
}

/* THE SINGLE-PAGE CONTRACT (doc/en/single-page-app.md). A page whose <body> carries
   data-suite-screens keeps its activities as screens of its own home page. That attribute is the
   only thing that gives a home the flow block; a home without it has none. */
function declaresScreens(clean) {
  const tag = clean.match(/<body\b([^>]*)>/);
  return !!tag && attrOf(tag[1], 'data-suite-screens') !== null;
}

/* The single-page contract, read from the markup. With <body data-suite-screens>:
   - body data-suite-kind is "home": the home is the app's menu, and its screens are the page's own;
   - each screen is an element with data-suite-screen="<id>" inside <main>; the id "home" is the one
     visible on load, and every other screen starts hidden and names its parent (data-suite-parent);
   - the page declares one activity block (data-suite-activity), hidden on the home screen, and one
     flow block (data-suite-flow-block), which the header fills with "← Menú". */
function singlePageProblems(clean, kind) {
  const marked = clean.match(/<[a-z]+\b[^>]*\bdata-suite-screen\b[^>]*>/g) || [];
  if (!declaresScreens(clean)) {
    return marked.length ? ['screens (data-suite-screen) need <body data-suite-screens> on the home page'] : [];
  }
  const out = [];
  if (kind !== 'home') out.push('a single-page app is a home page: body data-suite-kind must be "home"');
  const screens = marked.map(tag => ({ id: attrOf(tag, 'data-suite-screen'), parent: attrOf(tag, 'data-suite-parent'), hidden: /\bhidden\b/.test(tag) }));
  const ids = screens.map(s => s.id);
  if (screens.some(s => !s.id)) out.push('a screen (data-suite-screen) has no id');
  const dup = ids.filter((id, i) => id && ids.indexOf(id) !== i);
  if (dup.length) out.push('screen ids repeat: ' + [...new Set(dup)].join(', '));
  const home = screens.filter(s => s.id === 'home');
  if (home.length !== 1) out.push('a single-page app declares one home screen (data-suite-screen="home"), not ' + home.length);
  else if (home[0].hidden) out.push('the home screen is hidden on load: it is the one visible screen');
  for (const s of screens) {
    if (s.id === 'home' || !s.id) continue;
    if (!s.hidden) out.push(`screen "${s.id}" is visible on load: every screen but home starts hidden`);
    if (!s.parent) out.push(`screen "${s.id}" names no parent (data-suite-parent)`);
    else if (!ids.includes(s.parent)) out.push(`screen "${s.id}" names a parent that is not a screen: "${s.parent}"`);
  }
  const activities = clean.match(/<[a-z]+\b[^>]*\bdata-suite-activity\b[^>]*>/g) || [];
  if (activities.length !== 1) out.push(`a single-page app declares one activity block (data-suite-activity), not ${activities.length}`);
  else if (!/\bhidden\b/.test(activities[0])) out.push('the activity block is visible on load: it is hidden on the home screen');
  if (!/\bdata-suite-flow-block\b/.test(clean)) out.push('a single-page app has no flow block (data-suite-flow-block) on its home');
  return out;
}

/* Apps whose home page also carries the flow block: a single-page app (see singlePageProblems). */

/* THE FLOW BLOCK. Every page that is not a home page has one row above the footer: an empty
   <div data-suite-flow-block></div>. The shared header fills it with the "← Menú" button and moves
   into it the buttons the screen marks (data-suite-flow-button). A home page is the menu itself, so
   it has no flow block. Read from the markup, without comments and scripts. */
function flowBlockProblems(clean, kind, footerMount, appName, achievement) {
  if (!footerMount || !KINDS.includes(kind)) return [];
  /* The achievement screen has no flow block: achievementProblems says so. */
  if (achievement) return [];
  const mounts = clean.match(/<[a-z]+\b[^>]*\bdata-suite-flow-block\b[^>]*>/g) || [];
  if (kind === 'home' && declaresScreens(clean)) {
    /* A single-page app: its home is also the menu of its own activities, which are screens of
       the same page. Those screens use the flow block (one "← Menú", one level up), so the home
       declares it. The rest of the home rules still apply to it. */
  } else if (kind === 'home') {
    return mounts.length ? ['a home page has no flow block (data-suite-flow-block): the home is the menu itself'] : [];
  }
  if (mounts.length !== 1) {
    return [`a ${kind} page declares ${mounts.length} flow blocks (data-suite-flow-block): it declares one, between <main> and the footer`];
  }
  if (!/^<div\b/.test(mounts[0]) || !/<div\b[^>]*\bdata-suite-flow-block\b[^>]*>\s*<\/div>/.test(clean)) {
    return ['the flow block must be an empty <div data-suite-flow-block></div>: the shared header fills it'];
  }
  if (['activity', 'info', 'hub'].includes(kind) && attrOf(mounts[0], 'data-suite-up') === null) {
    return ['a subpage names no level above: its flow block needs data-suite-up="<the folder above>"'];
  }
  return [];
}

/* The buttons the screen marks for the flow block (data-suite-flow-button) are moved by the shared
   header from <main> only: one written outside <main> is not moved, so it is reported. */
function flowButtonProblems(clean) {
  const mainStart = clean.search(/<main\b/);
  const mainEnd = clean.search(/<\/main>/);
  const re = /<[a-z]+\b[^>]*\bdata-suite-flow-button\b/g;
  const out = [];
  let m;
  while ((m = re.exec(clean))) {
    if (mainStart === -1 || m.index < mainStart || (mainEnd !== -1 && m.index > mainEnd)) {
      return ['a flow button (data-suite-flow-button) is outside <main>: the flow block moves only the ones inside it'];
    }
    const tag = clean.slice(m.index, clean.indexOf('>', m.index) + 1);
    if (!isNavigationButton(tag)) {
      out.push(`a flow button ${tag.slice(0, 120)} is not a navigation button: only the screen's own next or more button goes to the flow block; an activity button stays in <main>`);
    }
  }
  return out;
}

/* The flow block takes the screen's NAVIGATION: its next or more button, and the buttons that
   move the screen to the next stage of the activity: the start of practice («Empezar a practicar»),
   the real-life examples («Ver ejemplos reales», «Verlo en la vida real») and the restart («Empezar
   otra vez»). The rest of the activity's buttons (repeat, clear, the answer) stay in <main>.
   A flow button is recognised by its id, by its text key (data-i18n) or by the class btn-next. */
const NAVIGATION_IDS = ['btnNext', 'btnMore',
  'btnStart', 'btnStartLesson', 'learnStart', 'realContinue', 'referenceNext', 'reminderNext',
  'introContinue', 'introReal', 'btnRealExamples', 'introRestart', 'realRestart', 'slideRestart', 'counterReset'];
const NAVIGATION_KEYS = ['core.next', 'next', 'nextScene', 'core.more', 'more',
  'startButton', 'startTest', 'ui.startTest', 'learnStart', 'groupsStart', 'referenceNext',
  'seeReal', 'ui.seeReal', 'startOver', 'ui.startOver'];
function isNavigationButton(tag) {
  const id = attrOf(tag, 'id');
  if (id !== null && NAVIGATION_IDS.includes(id)) return true;
  const key = attrOf(tag, 'data-i18n');
  if (key !== null && (NAVIGATION_KEYS.includes(key) || LEVEL_BACK_KEYS.includes(key))) return true;
  const cls = attrOf(tag, 'class');
  return cls !== null && /\bbtn-next\b/.test(cls);
}

/* THE LEVEL BACK BUTTON ("← Chats" in the digital activities) takes the screen one level up,
   to the list it came from. It is navigation, like "← Menú", so the flow block takes it
   (data-suite-flow-button), and it does not stay in <main>. */
const LEVEL_BACK_KEYS = ['backChats'];
function levelBackProblems(clean) {
  const mainStart = clean.search(/<main\b/);
  const mainEnd = clean.search(/<\/main>/);
  const re = /<button\b[^>]*>/g;
  const out = [];
  let m;
  while ((m = re.exec(clean))) {
    if (mainStart === -1 || m.index < mainStart || (mainEnd !== -1 && m.index > mainEnd)) continue;
    const tag = m[0];
    const key = attrOf(tag, 'data-i18n');
    if (key !== null && LEVEL_BACK_KEYS.includes(key) && !/\bdata-suite-flow-button\b/.test(tag)) {
      out.push(`the level-back button ${tag.slice(0, 120)} stays in <main>: "← Chats" goes on the flow block (data-suite-flow-button)`);
    }
  }
  return out;
}

/* A BUTTON IS IN THE BODY OR IN THE FLOW BLOCK. The screen's buttons are written inside <main>
   (the body). The flow block, the row above the footer, takes only the navigation that the screen
   marks with data-suite-flow-button, and it is empty in the markup. So no <button> may sit before
   <main>, after </main> (the header, the footer, the flow block) or outside the body in any other
   way. Read from the markup, without comments and scripts. */
function buttonPlacementProblems(clean) {
  const mainStart = clean.search(/<main\b/);
  const mainEnd = clean.search(/<\/main>/);
  const re = /<button\b[^>]*>/g;
  let m;
  while ((m = re.exec(clean))) {
    const outside = mainStart === -1 || m.index < mainStart || (mainEnd !== -1 && m.index > mainEnd);
    if (outside) {
      return [`a button ${m[0].slice(0, 120)} is outside <main> and outside the flow block: buttons are written in the body (<main>), and the flow block takes only the navigation marked data-suite-flow-button`];
    }
  }
  return [];
}

/* THE ACHIEVEMENT SCREEN has NEITHER a flow block NOR a progress bar. It is the end of the way:
   a celebration page (kind celebration) and a celebration activity (flow celebration) are that
   screen, so they draw no menu row above the footer and no bar under the header. Its button
   ("A por más") is a plain button in <main>, not a flow button that the header would move.
   Read from the markup, without comments and scripts. */
function achievementProblems(clean, kind, flow) {
  if (kind !== 'celebration' && flow !== 'celebration') return [];
  const out = [];
  if (/\bdata-suite-flow-block\b/.test(clean)) out.push('the achievement screen has a flow block (data-suite-flow-block): it has none, the screen is the end of the way');
  if (/\bdata-suite-flow-button\b/.test(clean)) out.push('the achievement screen marks a flow button (data-suite-flow-button): its button stays in <main>');
  if (/\bdata-suite-progress\b/.test(clean)) out.push('the achievement screen has a progress bar (data-suite-progress): it has none');
  return out;
}

/* Returns the list of problems of one page, empty when it conforms. `isActivity(slug, folder)`
   tells whether the app lists the folder `slug` somewhere outside `folder` itself. */
function pageProblems(file, appRoot, appName, isActivity = () => false) {
  const html = fs.readFileSync(file, 'utf8');
  const footerMount = /<[a-z]+\b[^>]*\bdata-suite-footer\b/.test(html);
  const headerMount = /<[a-z]+\b[^>]*\bdata-suite-header\b/.test(html);
  const loads = /<script\b[^>]*\bsuite-chrome\.js/.test(html);
  const picker = /<script\b[^>]*\blocale-picker\.js/.test(html);
  const oldFoot = /\bdata-pie-app\b/.test(html);
  const kind = bodyKind(html);
  const out = [];
  if (!headerMount) out.push('no data-suite-header mount');
  if (!footerMount) out.push('no data-suite-footer mount');
  if (!loads) out.push('no suite-chrome.js script');
  if (!picker) out.push('no locale-picker.js script');
  if (oldFoot) out.push('still uses data-pie-app');
  if (kind === null) out.push('body has no data-suite-kind (' + KINDS.join(', ') + ')');
  else if (!KINDS.includes(kind)) out.push('body data-suite-kind "' + kind + '" is not one of ' + KINDS.join(', '));
  const flow = bodyFlow(html);
  if (flow !== null && !FLOWS.includes(flow)) out.push('body data-suite-flow "' + flow + '" is not one of ' + FLOWS.join(', '));
  if (flow !== null && kind !== 'activity') out.push('body data-suite-flow applies only to an activity');
  if (flow === 'celebration' && !CELEBRATION_SCREEN.test(html)) {
    out.push('an activity with the celebration flow has no achievement screen (#app-celebration in <main>)');
  }
  /* A hub is a menu: its instruction is in its own block, and it has no progress bar (a menu is
     not a sequence). The runtime check of the smoke reads the same two facts. */
  if (kind === 'hub' && /data-suite-progress/.test(html)) out.push('a hub has a progress bar (data-suite-progress); a hub has none');
  /* A page has ONE progress bar, and it is the suite's bar: #progressBar. Two bars in
     a page show two bars under the header, one on top of the other. The runtime check
     of the smoke reads the same fact, on the page as it runs. */
  const barTags = stripComments(html).match(/<[^>]*data-suite-progress[^>]*>/g) || [];
  if (barTags.length > 1) out.push(`the page declares ${barTags.length} progress bars; a page declares one`);
  for (const tag of barTags) {
    if (!/\bid="progressBar"/.test(tag)) out.push('the progress bar is not #progressBar');
  }
  /* From here on the page is read without its comments: a comment that talks about
     a block is not a block. */
  const clean = stripComments(html);
  const achievement = kind === 'celebration' || flow === 'celebration';
  out.push(...achievementProblems(clean, kind, flow));
  /* An activity page needs the activity block: the shared header draws the activity
     of the page in the middle of its row, and without the block the header shows
     the brand and nothing else — the activity a reader came for is nowhere on the
     page. The block needs its title with it: a block with a back link and no
     heading draws a button and no activity. */
  if (kind === 'activity' && !/\bdata-suite-activity\b/.test(clean)) {
    out.push('an activity has no activity block (data-suite-activity: the back link and the title)');
  }
  if (/\bdata-suite-activity\b/.test(clean) && !activityHeading(clean)) {
    out.push('the activity block has no title (an h1 or an h2): the header shows no activity');
  }
  /* An activity page carries the star counter in its header, like every other shell page of an
     app that has one (the same exemption list). */
  if (kind === 'activity' && !STARS_EXEMPT_APPS.includes(appName) && !/\bdata-suite-stars\b/.test(clean)) {
    out.push('an activity has no star counter (data-suite-stars) in its header');
  }
  /* The details row is the home page's greeting or tagline, and the shared chrome
     draws it under the brand on every page that has it. On any other page it shows
     what belongs to the home page, in the middle of the header. */
  if (kind !== 'home' && /\bdata-suite-details\b/.test(clean)) {
    out.push('the details row (the greeting or tagline) belongs to the home page');
  }
  out.push(...skipLinkProblems(clean));
  out.push(...mainIdProblems(clean, kind));
  out.push(...instructionProblems(clean, kind));
  out.push(...pageOrderProblems(clean));
  out.push(...flowBlockProblems(clean, kind, footerMount, appName, achievement));
  out.push(...singlePageProblems(clean, kind));
  out.push(...flowButtonProblems(clean));
  out.push(...levelBackProblems(clean));
  out.push(...buttonPlacementProblems(clean));
  out.push(...shellProblems(clean, kind, appName));
  out.push(...headerElementProblems(clean));
  out.push(...bodyBlocksProblems(html, kind));
  const block = mountTag(clean, 'data-suite-activity');
  if (block !== null && !attrOf(block, 'data-suite-icon')) {
    out.push('the activity block has no data-suite-icon: the header title is drawn without an icon');
  }
  const own = (activityBlock(clean) || '').match(/<h[12]\b[^>]*>([^<]*)<\/h[12]>/);
  if (own && own[1].trim().toLowerCase() === String(appName).split('/')[0].toLowerCase()) {
    out.push('the title of the activity block is the app name: it must name the activity');
  }
  if (backLinkInPage(clean)) out.push('a back link in the page: the level above goes on the flow block (data-suite-up), and the header has none');
  const order = chromeOrderProblem(html, file, appRoot);
  if (order) out.push(order);
  const back = backLinkProblem(file, clean, isActivity);
  if (back) out.push(back);
  out.push(...footerProblems(html, path.relative(appRoot, file).split(path.sep).join('/'), appName));
  return out.concat(mountProblems(file, appRoot, appName, clean));
}

/* The identity of the app: the app declares it itself (data-suite-name), not the folder
   it is deployed from. The miralante/enroca repo is the Ludia app, and CI deploys it as
   `enroca` while the workspace calls it `ludia`. With the folder name, its exemptions
   (legal/ and refresh.html, which are redirect stubs) did not apply and the lint passed
   pages it should have flagged. */
function appId(appRoot) {
  try {
    const html = fs.readFileSync(path.join(appRoot, 'index.html'), 'utf8');
    const declared = html.match(/data-suite-name="([^"]+)"/);
    if (declared && declared[1].trim()) return declared[1].trim().toLowerCase();
  } catch (error) {
    /* No index.html: fall back to the folder name. */
  }
  return path.basename(path.resolve(appRoot));
}

/* The picture of an activity is one picture in the suite: the card on the home page
   and the icon the activity's header draws are the same. The header draws the leading
   emoji of its title when the title carries one, and data-suite-icon otherwise
   (suite-chrome.js). Entities are decoded first, so an svg written in data-suite-icon
   (&lt;svg …&gt;) compares with the same svg written in the card. */
const LEADING_EMOJI = /^\s*((?:\p{Extended_Pictographic}|[0-9#*]️?⃣)(?:️|⃣|\p{Emoji_Modifier}|‍\p{Extended_Pictographic}|\p{Extended_Pictographic})*)/u;

function decodeEntities(text) {
  return String(text)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
}

/* The comparable form of a picture. An image is its file (resolved from the page it is
   written in, so "assets/img/x.svg" and "../../assets/img/x.svg" name the same file);
   a drawing (an svg) or a text is its markup, with entities decoded, spaces and quote
   styles and the emoji variation selector removed. */
function pictureKey(markup, baseDir) {
  const img = String(markup).match(/<img\b[^>]*\bsrc="([^"]+)"/);
  if (img) return 'file:' + path.resolve(baseDir, img[1]);
  return 'markup:' + decodeEntities(markup).replace(/\s+/g, '').replace(/'/g, '"').replace(/️/g, '');
}

function describePicture(markup) {
  const text = decodeEntities(markup).trim();
  if (/<img\b/.test(text)) return 'an image';
  return text.startsWith('<') ? 'an svg' : `"${text}"`;
}

/* Every activity card on the home page draws the picture its activity header draws.
   A page of a group hub (its h1 carries data-hub-subtitle-icon) has the hub's title and logo,
   so its card is compared with the logo beside its subtitle instead. Pages without a card, a
   block or an icon are left to the other rules. */
function iconProblems(appRoot) {
  const home = path.join(appRoot, 'index.html');
  if (!fs.existsSync(home)) return [];
  const html = stripComments(fs.readFileSync(home, 'utf8'));
  const out = [];
  const card = /<a\b[^>]*\bhref="(tools\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = card.exec(html)) !== null) {
    const picto = m[2].match(/<span\b[^>]*\bclass="picto"[^>]*>([\s\S]*?)<\/span>/);
    const activityPage = path.join(appRoot, m[1], 'index.html');
    if (!picto || !fs.existsSync(activityPage)) continue;
    const page = stripComments(fs.readFileSync(activityPage, 'utf8'));
    const block = activityBlock(page);
    if (!block) continue;
    const tag = mountTag(page, 'data-suite-activity');
    const declared = tag === null ? null : attrOf(tag, 'data-suite-icon');
    const heading = (block.match(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/) || [])[1] || '';
    /* The header draws, in this order (suite-chrome.js hasOwnIcon): a picture written
       in the heading, the leading emoji of its text, and data-suite-icon. */
    const own = heading.match(/<img\b[^>]*>|<svg\b[\s\S]*?<\/svg>/);
    const lead = decodeEntities(heading.replace(/<[^>]+>/g, '')).match(LEADING_EMOJI);
    const h1Tag = (block.match(/<h[12]\b[^>]*>/) || [])[0] || '';
    const subtitleLogo = attrOf(h1Tag, 'data-hub-subtitle-icon');
    const drawn = subtitleLogo ? decodeEntities(subtitleLogo) : own ? own[0] : lead ? lead[1] : declared;
    if (!drawn) continue;
    const headerBase = path.dirname(activityPage);
    if (pictureKey(picto[1], appRoot) !== pictureKey(drawn, headerBase)) {
      out.push({
        rel: 'index.html',
        why: `the card of ${m[1]} draws ${describePicture(picto[1])} but its activity header draws ${describePicture(drawn)}`,
      });
    }
  }
  return out;
}

/* Audits every page of one app. Returns { pages, problems: [{ rel, why }] }. */
function auditApp(appRoot, appName) {
  const name = appName || appId(appRoot);
  const exempt = EXEMPT[name] || {};
  const problems = [];
  let pages = 0;
  /* The app's catalogue: its home page and every data.js (a hub draws its cards from
     data.js). A link in another page, such as a footer's about/ or legal/, is not a
     catalogue entry. */
  const listing = appFiles(appRoot, (n) => n === 'index.html' || n === 'data.js')
    .filter((f) => path.basename(f) === 'data.js' || path.resolve(path.dirname(f)) === path.resolve(appRoot))
    .map((f) => ({ dir: path.resolve(path.dirname(f)), text: fs.readFileSync(f, 'utf8') }));
  const isActivity = (slug, folder) =>
    listing.some((l) => l.dir !== path.resolve(folder) && listsSlug(l.text, slug));
  for (const file of htmlPages(appRoot)) {
    const rel = path.relative(appRoot, file).split(path.sep).join('/');
    if (exempt[rel]) continue;
    pages += 1;
    const why = pageProblems(file, appRoot, name, isActivity);
    if (why.length) problems.push({ rel, why: why.join('; ') });
  }
  /* A back link is not a suite component: the level above is the flow block's (data-suite-up).
     A script that draws one brings it back, so the audit refuses it in the app's own scripts. */
  for (const file of appFiles(appRoot, (n) => /\.js$/.test(n))) {
    const rel = path.relative(appRoot, file).split(path.sep).join('/');
    if (/^(scripts|tests)\//.test(rel)) continue;
    if (/class=\\?["'][^"']*\bback-link\b|className\s*=\s*['"][^'"]*\bback-link\b|['"]back-link['"]/.test(fs.readFileSync(file, 'utf8')))
      problems.push({ rel, why: 'a script draws a back link (back-link): the level above goes on the flow block (data-suite-up)' });
  }
  problems.push(...iconProblems(appRoot));
  return { pages, problems };
}

module.exports = { auditApp, pageProblems };

if (require.main === module) {
  const appRoot = path.resolve(process.argv[2] || '.');
  const { pages, problems } = auditApp(appRoot, appId(appRoot));
  for (const p of problems) console.log('✗ ' + p.rel + ': ' + p.why);
  if (problems.length) {
    console.log('\n' + problems.length + ' page(s) without the shared header/footer rules. Fix the page or add it to EXEMPT with a reason.');
    process.exitCode = 1;
  } else {
    console.log('ok       markup: ' + pages + ' page(s) mount the shared header and footer as the component expects');
  }
}
