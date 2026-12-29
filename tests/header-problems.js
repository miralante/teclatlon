// scripts/suite/header-problems.js — the header of the page on screen, read from the rendered page.
//
// Canonical source. Copied byte for byte to <app>/tests/header-problems.js by
// apptonomia/scripts/suite/sync-suite-test-kit.js. Never edit a copy by hand.
//
// It is the one definition of the header rule, used by the shared smoke (smoke.spec.js) and by the
// shape contract (shape-smoke.spec.js), so every spec judges a header the same way.
'use strict';

/* The header of what is on screen: an activity page (or an in-page mode) names its activity
   in the title, the title has an icon, and a subtitle, when there is one, has an icon and
   sits on one line (icon and name side by side). Read from the rendered page, because the
   scripts and the translations write these texts. `needsTitle` is false for a home page
   with no mode on screen. */
async function headerProblems(page) {
  await page.waitForLoadState('load');
  return page.evaluate(() => {
    const missing = [];
    const header = document.querySelector('.suite-chrome-header');
    if (!header) return ['header'];
    const shown = (el) => Boolean(el && el.getClientRects().length);
    const ownIcon = (el) => Boolean(el.querySelector('img, svg, .activity-icon')) || /^\s*(\p{Extended_Pictographic}|[0-9#*]\uFE0F?\u20E3)/u.test(el.textContent);
    const block = header.querySelector('[data-suite-activity]');
    const needsTitle = !header.hasAttribute('data-suite-heading') ? Boolean(block) : shown(block);
    const activity = document.body.getAttribute('data-suite-kind') === 'activity';
    if (activity && !block) missing.push('activity block in the header');
    if (needsTitle) {
      const title = block.querySelector('h1, h2');
      if (!shown(title) || !title.textContent.trim()) missing.push('activity title in the header');
      else if (title.textContent.trim() === header.querySelector('.suite-chrome-appname').textContent.trim()) missing.push('activity title (it repeats the app name)');
      else if (!shown(block.querySelector('.suite-chrome-title-icon')) && !ownIcon(title)) missing.push('icon in the title');
    }
    const subtitle = document.querySelector('[data-suite-subtitle]');
    if (shown(subtitle)) {
      const icon = subtitle.querySelector('.suite-chrome-icon');
      const text = subtitle.querySelector('.suite-chrome-subtitle-text');
      if (!shown(icon)) missing.push('icon in the subtitle');
      else if (!text) missing.push('name in the subtitle');
      else {
        const a = icon.getBoundingClientRect();
        const b = text.getBoundingClientRect();
        if (b.left < a.right - 1 || b.top >= a.bottom || a.top >= b.bottom) missing.push('subtitle on one line (icon beside the name)');
      }
    }
    return missing;
  });
}

module.exports = { headerProblems };
