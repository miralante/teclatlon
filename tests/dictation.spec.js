'use strict';

const { test, expect } = require('./playwright.js');

// ---------------------------------------------------------------------------
// Dictation: a letter is asked for by ear.
//
// This is the only mode that asks for a key through sound, so everything
// here is about the case where the sound does not arrive: the screen has
// to say what the activity is, the letter has to be askable again, and —
// whatever the audio does — the keyboard must never be left locked with
// nothing on screen to explain why.
// ---------------------------------------------------------------------------

const BASE = `http://127.0.0.1:${process.env.PORT || 4173}/`;

let _browser;
test.beforeAll(async ({ browser }) => { _browser = browser; });
/* Deliberately no afterAll closing the browser: it is a worker-scoped
   fixture shared with every other spec file, and closing it here leaves
   the next file with "Target page, context or browser has been closed". */

/** Opens the app in Spanish and skips the name screen. */
async function openApp(options = {}) {
  const ctx = await _browser.newContext();
  await ctx.addInitScript(({ withVoices }) => {
    if (!localStorage.getItem('teclatlon:locale')) localStorage.setItem('teclatlon:locale', 'es');
    window.__tts = { calls: [], ends: 0 };
    /* Headless Chromium ships no voices, so the voice list is faked
       here: withVoices=true is a machine that can read a letter aloud,
       withVoices=false is a machine that cannot. */
    const voices = withVoices
      ? [{ name: 'Voz de prueba', lang: 'es-ES', default: true, localService: true, voiceURI: 'test' }]
      : [];
    window.speechSynthesis.getVoices = () => voices;
    window.speechSynthesis.cancel = () => { };
    window.speechSynthesis.speak = (u) => {
      window.__tts.calls.push(u.text);
      /* A mute engine: it accepts the utterance and then never even
         starts. This is the case the page cannot detect by looking at
         the voice list, and the one a real machine hits. */
      if (window.__tts.silent) return;
      setTimeout(() => { if (u.onstart) u.onstart(); }, 5);
      setTimeout(() => { if (u.onend) { window.__tts.ends++; u.onend(); } }, 25);
    };
  }, { withVoices: options.withVoices !== false });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.locator('#btnSkipName').click();
  await expect(page.locator('#screenMenu')).toBeVisible();
  return { page, ctx };
}

/** Opens the dictation screen and starts the activity, which is a
    separate, deliberate act: nothing is asked for until the person
    presses "Start". */
async function startDictation(page) {
  await page.locator('[data-mode="dictation"]').click();
  await expect(page.locator('#screenGame')).toBeVisible();
  await expect(page.locator('#dictationPanel')).toBeVisible();
  await page.locator('#btnDictationStart').click();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
}

/** What the app has asked for so far, oldest first. */
function spoken(page) {
  return page.evaluate(() => window.__tts.calls.slice());
}

/** The key of the last letter asked for, read from what the app actually
    spoke. The spoken text IS the letter's name and nothing else, so it
    is compared whole: stripping a prefix would break the two names that
    contain a space ("uve doble", "i griega"). */
function askedKey(page) {
  return page.evaluate(() => {
    const spokenName = (window.__tts.calls[window.__tts.calls.length - 1] || '').trim();
    for (const ch of 'abcdefghijklmnopqrstuvwxyzñ') {
      if (App.i18n.t('dictationLetterNames.' + ch) === spokenName) return ch;
    }
    return null;
  });
}

/** Presses a letter the way the physical keyboard does.
    NOT page.keyboard.type(): for ñ that produces no keydown at all
    (Playwright inserts the character as text), and keyboard.press('ñ')
    throws "Unknown key" — which made every test here that typed the
    shown letter fail roughly one run in 27, whenever the random pick
    landed on ñ. A dispatched KeyboardEvent is exactly what the browser
    delivers when the ñ key is pressed, and it works for every letter. */
async function pressLetter(page, letter) {
  await page.evaluate((k) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  }, letter);
}

async function pressRightKey(page) {
  const key = await askedKey(page);
  expect(key).toBeTruthy();
  await pressLetter(page, key);
  return key;
}

/** Waits until the letter that was asked for has finished being read out.
    The app holds the keyboard while the letter is being read and only
    releases it when the reading ends, so a key pressed before that is
    ignored on purpose. The tests wait here instead of typing straight away:
    a key pressed too early would be dropped and the test would depend on
    how fast the machine is. */
async function waitUntilRead(page) {
  await page.waitForFunction(() => window.__tts.ends >= window.__tts.calls.length);
}

test('the screen explains the activity and waits for the person to start it', async () => {
  const { page, ctx } = await openApp();
  await page.locator('[data-mode="dictation"]').click();
  await expect(page.locator('#screenGame')).toBeVisible();
  await expect(page.locator('#dictationPanel')).toBeVisible();

  await expect(page.locator('[data-suite-subtitle]')).toHaveText('Dictado');
  /* The card that holds the target is not used by this mode, and must
     not be left behind as an empty box. */
  await expect(page.locator('#gameCard')).toBeHidden();

  const steps = page.locator('.dictation-steps li');
  await expect(steps).toHaveCount(4);
  for (let i = 0; i < 4; i++) await expect(steps.nth(i)).not.toBeEmpty();

  /* The step numbers are real text. They were a CSS counter once, which
     printed a literal 0 beside every step, and which no test could read
     either: getComputedStyle answers "counter(...)", not the number. */
  await expect(page.locator('.dictation-step-number')).toHaveText(['1', '2', '3', '4']);
  /* And the sentences still switch with the language. */
  await expect(page.locator('.dictation-step-text').first()).toHaveText('Oyes una letra.');

  /* Nothing is asked for, and no key counts, until it is started. */
  expect((await spoken(page)).length).toBe(0);
  await pressLetter(page, 'a');
  await pressLetter(page, 'e');
  await expect(page.locator('#feedback')).toHaveText('');
  await expect(page.locator('#btnDictationAgain')).toBeDisabled();

  await page.locator('#btnDictationStart').click();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
  await expect(page.locator('#btnDictationStart')).toBeHidden();
  await expect(page.locator('#btnDictationAgain')).toBeEnabled();

  /* The letter is on screen even with a working voice, on purpose. The
     app cannot know whether its own sound is audible, so it never hides
     the letter. */
  await expect(page.locator('#dictationFallback')).toBeVisible();
  expect((await page.locator('#dictationLetter').textContent()).trim()).toBe(await askedKey(page));

  /* Asking again re-reads the SAME letter, it does not move on. */
  const first = await askedKey(page);
  await page.locator('#btnDictationAgain').click();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(1);
  expect(await askedKey(page)).toBe(first);

  await ctx.close();
});

test('the right key moves on to another letter, a wrong key asks again', async () => {
  const { page, ctx } = await openApp();
  await startDictation(page);
  await waitUntilRead(page);

  await pressRightKey(page);
  await expect(page.locator('#feedback')).toHaveClass(/success/);

  const second = await page.waitForFunction(() => window.__tts.calls.length > 1)
    .then(() => askedKey(page));
  expect(second).toBeTruthy();

  // A letter that is not the one asked for is never the right answer.
  const wrong = (second === 'q' ? 'w' : 'q');
  const beforeWrong = (await spoken(page)).length;
  /* The next letter is being read out: the keyboard is released when the
     reading ends, and not before. */
  await waitUntilRead(page);
  await pressLetter(page, wrong);
  await expect(page.locator('#feedback')).toHaveClass(/encourage/);

  /* The same letter comes back, so a mistake is recoverable. Waited for
     on purpose: the repeat is queued 300 ms after the key, and reading
     the list before it lands compares the wrong two entries. */
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(beforeWrong);
  const all = await spoken(page);
  expect(all.at(-1)).toBe(all.at(-2));

  await ctx.close();
});

test('with no voice at all the activity still runs', async () => {
  const { page, ctx } = await openApp({ withVoices: false });
  await startDictation(page);

  /* Nothing can be read aloud, and the letter is on screen anyway. */
  await expect(page.locator('#dictationFallback')).toBeVisible();
  await expect(page.locator('.dictation-fallback-note')).not.toBeEmpty();
  const letter = (await page.locator('#dictationLetter').textContent()).trim();
  expect(letter).toMatch(/^[a-zñ]$/);

  /* And the exercise is a real exercise: that letter can be typed. */
  await pressLetter(page, letter);
  await expect(page.locator('#feedback')).toHaveClass(/success/);
  await expect.poll(async () => (await page.locator('#dictationLetter').textContent()).trim()).not.toBe(letter);

  await ctx.close();
});

test('a letter that is never read out loud does not lock the keyboard', async () => {
  const { page, ctx } = await openApp();
  /* The worst case: the machine claims it can speak, and the utterance
     never comes back at all — no `end`, no error, nothing. The activity
     must still accept the key instead of waiting on a sound forever. */
  await page.evaluate(() => {
    App.tts.speak = function (text) { window.__tts.calls.push(text); return true; };
    App.tts.hasVoice = function () { return true; };
  });
  await startDictation(page);

  const key = await askedKey(page);
  expect(key).toBeTruthy();
  /* Nothing has been released yet, so this press is (correctly) ignored:
     the key the app is waiting for has not been asked aloud. */
  await pressLetter(page, key);
  await page.waitForTimeout(1500);
  await expect(page.locator('#feedback')).toHaveText('');

  /* Past the release, the very same key is accepted. */
  await page.waitForTimeout(5500);
  await pressLetter(page, key);
  await expect(page.locator('#feedback')).toHaveClass(/success/, { timeout: 8000 });

  await ctx.close();
});

test('a machine that lists voices but never speaks still shows the letter', async () => {
  const { page, ctx } = await openApp();
  /* The real-world case: a voice is installed, so the voice list is not
     empty, and the engine even starts and ends every event it promises
     — and still nothing comes out of the speakers. The letter is on
     screen from the first moment, because no page can tell this
     apart from a machine that works. */
  await page.evaluate(() => { window.__tts.silent = true; });
  await startDictation(page);

  await expect(page.locator('#dictationFallback')).toBeVisible();
  const letter = (await page.locator('#dictationLetter').textContent()).trim();
  expect(letter).toMatch(/^[a-zñ]$/);

  /* And the activity is still a real exercise. A mute engine also never
     releases the between-letters lock, so the 6 s net is what frees the
     keyboard here — which is exactly the path that has to work. Retried
     rather than waited on a guessed delay, so the test does not depend
     on how long the surrounding assertions took. */
  await expect(async () => {
    await pressLetter(page, letter);
    await expect(page.locator('#feedback')).toHaveClass(/success/, { timeout: 500 });
  }).toPass({ timeout: 15000 });

  await ctx.close();
});

test('the app says the letter and nothing around it', async () => {
  const { page, ctx } = await openApp();
  await startDictation(page);

  /* Exactly the letter's name: no "Letter" in front of it and no full
     stop after it, because every extra word is another thing to sit
     through before the exercise can start. */
  const all = await spoken(page);
  expect(all.length).toBe(1);
  const name = all[0];
  const names = await page.evaluate(() =>
    [...'abcdefghijklmnopqrstuvwxyzñ'].map((c) => App.i18n.t('dictationLetterNames.' + c)));
  expect(names, 'lo dicho debe ser exactamente un nombre de letra').toContain(name);
  expect(name).not.toMatch(/[.!]/);
  expect(name.toLowerCase()).not.toContain('letra');
  expect(name.toLowerCase()).not.toContain('letter');

  /* The panel is what names it, so the spoken form is bare. */
  await expect(page.locator('#gameInstruction')).toHaveText('Escucha la letra y pulsa su tecla.');

  await ctx.close();
});

test('leaving dictation takes its panel with it', async () => {
  const { page, ctx } = await openApp();
  await startDictation(page);
  await page.locator('#btnBackToMenu').click();
  await expect(page.locator('#screenMenu')).toBeVisible();
  await expect(page.locator('#dictationPanel')).toBeHidden();

  /* The card the other modes need must come back with them. */
  await page.locator('[data-mode="allKeys"]').click();
  await expect(page.locator('#gameCard')).toBeVisible();
  await expect(page.locator('#dictationPanel')).toBeHidden();

  await ctx.close();
});

test('a round goes through every letter once, shows progress, and gives one star at the end', async () => {
  test.setTimeout(180000);
  const { page, ctx } = await openApp({ withVoices: true });
  await startDictation(page);

  const total = await page.evaluate(() => window.Teclatlon.store.game.letters.length);
  expect(total).toBeGreaterThan(20);
  await expect(page.locator('#gameProgress')).toBeVisible();

  const asked = [];
  for (let i = 0; i < total; i++) {
    const before = (await spoken(page)).length;
    await expect.poll(() => page.evaluate(() => {
      const g = window.Teclatlon.store.game;
      return !!g && !g.waiting;
    })).toBe(true);
    const key = await askedKey(page);
    expect(key).toBeTruthy();
    asked.push(key);
    await pressLetter(page, key);
    if (i < total - 1) {
      /* The next letter is spoken about half a second after a right key. */
      await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(before);
    }
  }

  // Every letter of the keyboard came up exactly once.
  expect(new Set(asked).size).toBe(total);

  // The round is over: no letter pending, the star is given, the bar was painted.
  await expect.poll(() => page.evaluate(() => window.Teclatlon.store.game)).toBeNull();
  const star = await page.evaluate(() => ({
    completed: !!window.Teclatlon.store.state.completed.dictation,
    starsBy: window.Teclatlon.store.state.starsBy.dictation || 0
  }));
  expect(star).toEqual({ completed: true, starsBy: 1 });

  await ctx.close();
});
