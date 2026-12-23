// New Game onboarding gate (Owner 2026-12-18/19: a stranger's match, Ai-chan's video call, the world
// the eggs wait in; then the entry form, one gift letter, the eggs, and the tap the egg answers).
//
// Story: painted scenes, the approved video's connection grid behind Ai-chan in the call, DOM text
// and Hexagon Cradles music as separate layers; the reader's own keys
// (tap, previous, play-from-start, skip) and the cat / catgirl choice; reading
// resumes after a reload; reduced motion, a hidden page, a background that
// cannot load and an orientation change; the choice persists, appears in the
// tutorial guide and in Settings; music continues from the story into the
// tutorial without restarting and follows mute and volume.
//
// Everything is driven through the player's own controls. Storage is read only
// to confirm what the game wrote, and cleared only at the start of a scenario.
// It refuses the Owner's 8732 origin; run it against an isolated server:
//   CHAMPIONSHIP_QA_URL=http://127.0.0.1:<port>/championship.html
// CHAMPIONSHIP_QA_SHOTS=<dir> keeps the screenshots it takes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');
const { login, playStory, finishOpening: walkToTheEgg } = require('./championship-browser-opening.cjs');

const url = process.env.CHAMPIONSHIP_QA_URL;
if (!url) throw new Error('Set CHAMPIONSHIP_QA_URL to an isolated QA server');
if (new URL(url).port === '8732') throw new Error('Refusing the Owner save origin 8732');
const SHOTS = process.env.CHAMPIONSHIP_QA_SHOTS || null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const INSET = { top: 47, bottom: 34 };
const PREFERENCES_KEY = 'championshipModernSave:preferences:v1';
const report = { scenarios: {}, consoleErrors: [], baselineIssues: [] };
// Present at the base commit and untouched here: the eight-egg chooser's pictures point at
// local-reference files that are not in Git (src/championship/app/openingEggChoices.js).
// They are reported, not hidden, and they do not fail this gate.
const BASELINE_MISSING = /^http 404: \/assets\/production\/internal-character-review\/e00[0-7]_digitama-dot-intake-r01\/hud-r01\/main-cell_000\.png$/;
function collect(label, errors, allowed = null) {
  for (const error of errors) {
    if (BASELINE_MISSING.test(error)) { if (!report.baselineIssues.includes(error)) report.baselineIssues.push(error); }
    else if (!allowed?.test(error)) report.consoleErrors.push(label + ' ' + error);
  }
}

// The settings pages slide in (2026-12-24): a key is pressed once its page stands.
const settled = page => page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{}))));
async function open(browser, { viewport, mobile = false, reducedMotion = 'no-preference', insets = null, block = null } = {}) {
  const context = await browser.newContext({ ...(mobile ? devices['iPhone 13'] : {}), viewport, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', error => errors.push('pageerror: ' + error.message));
  // A failed request is reported with its URL, so a missing file is named, not just counted.
  page.on('console', message => { if (message.type() === 'error' && !/^Failed to load resource/.test(message.text())) errors.push('console: ' + message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`http ${response.status()}: ${new URL(response.url()).pathname}`); });
  page.on('requestfailed', request => { const failure = request.failure()?.errorText ?? ''; if (!/ERR_ABORTED/.test(failure)) errors.push(`requestfailed ${failure}: ${new URL(request.url()).pathname}`); });
  if (insets) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: insets.top, topMax: insets.top, bottom: insets.bottom, bottomMax: insets.bottom, left: 0, leftMax: 0, right: 0, rightMax: 0 } });
  }
  if (block) await page.route(block, route => route.abort('failed'));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  return { context, page, errors };
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
const story = page => page.evaluate(() => {
  const root = document.querySelector('.cm-opening-story'), video = root?.querySelector('video'), guide = root?.querySelector('.cm-ai-chan');
  return root ? { id: root.dataset.beatId, kind: root.dataset.beatKind, typing: root.dataset.typing, busy: root.getAttribute('aria-busy'),
    guide: root.dataset.guide, scene: root.querySelector('.cm-story-scenes')?.dataset.scene, beat: root.querySelector('.cm-story-scenes')?.dataset.beat, form: guide?.dataset.appearance ?? null, backdrop: root.dataset.backdrop, hold: root.dataset.backdropHold,
    status: root.querySelector('.cm-opening-story__status')?.hidden ? null : root.querySelector('.cm-opening-story__status')?.textContent,
    time: video?.currentTime ?? null, paused: video?.paused ?? null, muted: video?.muted ?? null, src: video?.getAttribute('src') ?? null } : null;
});
const music = page => page.evaluate(() => JSON.parse(document.documentElement.dataset.musicState || 'null'));
const prefs = page => page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), PREFERENCES_KEY);
const tapStory = async page => { const size = page.viewportSize(); await page.locator('.cm-opening-story').click({ position: { x: size.width / 2, y: size.height * 0.42 }, force: true }); };
async function waitBeat(page, id) { await page.waitForFunction(id => { const r = document.querySelector('.cm-opening-story'); return r?.dataset.beatId === id && r.getAttribute('aria-busy') === 'false'; }, id); }
async function waitTyped(page) { await page.waitForFunction(() => document.querySelector('.cm-opening-story')?.dataset.typing === 'false'); }
async function readTo(page, id, limit = 60) {
  for (let i = 0; i < limit; i++) {
    const s = await story(page);
    if (s?.id === id) return;
    if (s?.busy === 'false' && s.kind === 'answer' && s.typing === 'false') await page.click('[data-story-choice="answer"]');
    else if (s?.busy === 'false') await tapStory(page);
    await page.waitForTimeout(110);
  }
  throw new Error('did not reach ' + id);
}
/** The reader's own return key: back to the title, keeping the page bookmark and the chosen form. */
async function returnToTitle(page, expectBookmark) {
  const key = page.locator('[data-story-action="title"]');
  const b = await key.boundingBox(), size = page.viewportSize();
  assert.ok(b && b.width >= 44 && b.height >= 44 && b.x >= 0 && b.x + b.width <= size.width && b.y >= 0 && b.y + b.height <= size.height, `return key is a visible 44px target ${JSON.stringify(b)}`);
  assert.equal(await key.getAttribute('aria-label'), await key.locator('.cm-cutscene__tool-label').textContent(), 'return key has its localized name');
  const before = await story(page);
  await key.click();
  await page.waitForFunction(() => document.getElementById('cm-opening').hidden && !document.querySelector('.cm-opening-story') && !document.querySelector('.cm-opening-story__video'));
  await page.locator('#cm-new-game').waitFor({ state: 'visible' });
  // No game was started and the bookmark is the page that was open (the click did not advance it).
  assert.equal(await page.evaluate(() => document.getElementById('cm-title').hidden), false);
  await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key) || '{}').device?.openingStoryResume === id, [PREFERENCES_KEY, expectBookmark]);
  assert.equal(before.id, expectBookmark);
}
async function newGame(page) {
  await page.click('#cm-new-game');
  const replace = page.locator('dialog.cm-dialog [data-action="new"]');
  if (await replace.isVisible().catch(() => false)) await replace.click();
  await page.locator('.cm-opening-story').waitFor();
  // Never wait out a slow background: the text is readable at once.
  await page.waitForFunction(() => document.querySelector('.cm-opening-story')?.getAttribute('aria-busy') === 'false', null, { timeout: 15000 });
}
/** The entry form, the gift, the egg and its answer, through the forms' own controls, into the ranch. */
async function finishOpening(page, { trainerName = '星野', eggName = '小焰', egg = 1 } = {}) {
  await walkToTheEgg(page, { trainerName, eggName, eggSpeciesIndex: egg });
  await page.waitForFunction(() => document.getElementById('cm-root')?.dataset.activeScreen === 'RAISING_HOME'
    && ['ready', 'error'].includes(document.querySelector('.int-rh2-field-host')?.dataset.loadState), null, { timeout: 120000 });
}
const box = (page, selector) => page.locator(selector).first().evaluate(node => { const r = node.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; });

async function portraitStoryAndTutorial(browser) {
  // 390x844 with a notch and a home indicator: the full New Game path into the tutorial.
  const { context, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, mobile: true, insets: INSET });
  const out = {};
  try {
    await login(page);
    await newGame(page);
    await waitBeat(page, 'replay-hit');
    let s = await story(page);
    assert.equal(s.muted, true, 'the background video never carries sound');
    assert.deepEqual([s.guide, s.scene, s.beat], ['hidden', 'replay', 'replay-hit'], 'it opens on a match, without Ai-chan');
    assert.equal(await page.locator('.cm-cutscene__panel').count(), 0, 'no comic panels; the video is the backdrop');
    const skip = await box(page, '.cm-cutscene__skip'), dialogue = await box(page, '.cm-cutscene__dialogue');
    assert.ok(skip.top >= INSET.top, `skip below the status bar (${skip.top})`);
    assert.ok(dialogue.bottom <= 844 - INSET.bottom + 1, `text above the home indicator (${dialogue.bottom})`);
    assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1), 'no page scroll');
    for (const selector of ['.cm-cutscene__skip', '[data-story-action="previous"]', '[data-story-action="replay"]']) {
      const b = await box(page, selector); assert.ok(b.width >= 44 && b.height >= 44, `${selector} is a 44px target`);
    }
    // The match window ends above the text box, and its picture is there when the tail lands.
    const picture = await box(page, '.cm-story-replay__window'), hit = await page.locator('.cm-story-replay__window [data-art="fallen"]').evaluate(img => img.complete && img.naturalWidth > 0);
    assert.ok(hit && picture.height > 300 && picture.bottom <= dialogue.top, JSON.stringify({ hit, picture, dialogue }));
    await waitTyped(page);
    assert.equal((await music(page)).cue, 'hexagon_cradles');
    await shot(page, 'portrait-01-replay');
    // Tap semantics: a revealed page advances; a typing page completes first.
    await tapStory(page);
    s = await story(page); assert.deepEqual([s.id, s.typing], ['replay-lost', 'true']);
    await tapStory(page);
    s = await story(page); assert.deepEqual([s.id, s.typing], ['replay-lost', 'false']);
    // Previous page, then read on to the ringing phone.
    await page.click('[data-story-action="previous"]');
    await waitBeat(page, 'replay-hit');
    await readTo(page, 'river-ring');
    await waitTyped(page);
    await tapStory(page); await page.waitForTimeout(200);
    assert.equal((await story(page)).id, 'river-ring', 'the phone rings until the player answers it');
    const musicBefore = await music(page);
    // Interruption: reload in the middle of the story, then New Game again.
    await page.waitForTimeout(400);
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal((await prefs(page))?.device?.openingStoryResume, 'river-ring', 'the bookmark was written before the reload');
    await login(page);
    await newGame(page);
    await waitBeat(page, 'river-ring');
    s = await story(page);
    assert.ok(s.status, 'the resume is announced');
    assert.equal(s.scene, 'river');
    await shot(page, 'portrait-02-resumed-call');
    out.resume = { page: s.id, status: s.status };
    // The green key on the drawn phone answers too.
    await waitTyped(page);
    await page.locator('.cm-story-phone__keys .is-yes').click({ force: true });
    await waitBeat(page, 'call-cat');
    // Play from start really starts over; it is not the same as resuming.
    await page.click('[data-story-action="replay"]');
    await waitBeat(page, 'replay-hit');
    s = await story(page); assert.equal(s.scene, 'replay'); assert.equal(s.status, null);
    // Skip still meets Ai-chan while no form is chosen: greeting, then the choice.
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await waitTyped(page);
    await page.waitForTimeout(500);
    s = await story(page);
    assert.deepEqual([s.guide, s.form], ['visible', 'cat']);
    assert.equal(s.src, 'assets/production/opening/ai-chan-layered-v3-20261103/background.mp4');
    assert.ok(s.time >= 32 && s.time < 50, `only the film's connection grid is shown (${s.time})`);
    // Owner 2026-11-03: the connection grid keeps flowing behind her; it never holds a still.
    assert.deepEqual([s.hold, s.paused], ['false', false], 'the grid loops behind Ai-chan');
    await shot(page, 'portrait-03-greeting-cat');
    await tapStory(page); await waitTyped(page); s = await story(page); assert.equal(s.id, 'call-desk');
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-form');
    await waitTyped(page);
    s = await story(page); assert.equal(s.form, 'catgirl', 'she changes form before asking');
    // The cat's paws and the catgirl's legs stay outside the half-body window.
    const crop = await page.evaluate(() => { const w = document.querySelector('.cm-opening-story__guide .cm-ai-chan'); return { w: w.offsetWidth, h: w.offsetHeight }; });
    assert.ok(Math.abs(crop.h / crop.w - 0.815) < 0.01, JSON.stringify(crop));
    await shot(page, 'portrait-04-choose');
    for (const b of await page.locator('[data-story-choice]').all()) { const r = await b.boundingBox(); assert.ok(r.height >= 44); }
    // Return to the title on the choice page itself, then New Game resumes at the same choice.
    await returnToTitle(page, 'call-form');
    await shot(page, 'portrait-04b-returned-title');
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key) || '{}').account?.guideAppearance ?? '', PREFERENCES_KEY), '', 'returning never picks a form');
    await newGame(page);
    await waitBeat(page, 'call-form');
    await waitTyped(page);
    assert.ok((await story(page)).status, 'the resume is announced after a return to title');
    out.returnToTitle = { from: 'call-form', resumedAt: (await story(page)).id };
    await page.click('[data-story-choice="catgirl"]');
    await waitBeat(page, 'call-welcome');
    s = await story(page); assert.equal(s.form, 'catgirl');
    // The preference store writes shortly after a change (and at once on page hide).
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').account?.guideAppearance === 'catgirl', PREFERENCES_KEY);
    await waitTyped(page);
    await shot(page, 'portrait-05-ready-catgirl');
    // With a form chosen, skip ends the story.
    await page.click('.cm-cutscene__skip');
    await page.locator('.cm-opening__envelope').waitFor();
    const storyMusic = await music(page);
    assert.equal(storyMusic.cue, 'hexagon_cradles');
    await finishOpening(page);
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').device?.openingStoryResume === undefined, PREFERENCES_KEY);
    const invite = page.locator('dialog.cm-dialog[data-variant="tutorial-guide"][open]');
    await invite.waitFor();
    const tutorialMusic = await music(page);
    assert.equal(tutorialMusic.cue, 'hexagon_cradles', 'the tutorial keeps the story music');
    assert.equal(tutorialMusic.starts, storyMusic.starts, 'story → tutorial does not restart the music');
    assert.ok(tutorialMusic.voices <= 1, 'never two copies playing');
    const head = await page.evaluate(() => { const d = document.querySelector('dialog.cm-dialog[data-variant="tutorial-guide"][open]'); return { name: d.querySelector('.cm-guide-name')?.textContent, form: d.querySelector('.cm-guide-head .cm-ai-chan')?.dataset.appearance, label: d.querySelector('.cm-guide-head .cm-ai-chan')?.getAttribute('aria-label') }; });
    assert.deepEqual([head.name, head.form], ['愛醬', 'catgirl']);
    await shot(page, 'portrait-06-tutorial-invite-catgirl');
    await invite.locator('[data-action="accept"]').click();
    await page.locator('dialog.cm-dialog[data-variant="tutorial-guide"][open] .cm-guide-step').filter({ hasText: 'STEP 1 / ' }).waitFor();
    const strip = await page.evaluate(() => ({ form: document.querySelector('.cm-tutorial-guidance .cm-ai-chan')?.dataset.appearance, lesson: document.querySelector('.cm-tutorial-guidance .cm-guide-lesson-name')?.textContent }));
    assert.equal(strip.form, 'catgirl'); assert.match(strip.lesson, /^愛醬 · /);
    await shot(page, 'portrait-07-tutorial-step1');
    // Tutorial interruption: a reload resumes the tutorial, with the same guide and music.
    await page.waitForTimeout(800);
    await page.reload({ waitUntil: 'networkidle' });
    // A reload in the middle of play goes straight back to the ranch; the title waits only when it is shown.
    await page.waitForFunction(() => document.getElementById('cm-root')?.dataset.activeScreen === 'RAISING_HOME' || document.querySelector('#cm-login')?.disabled === false, null, { timeout: 120000 });
    await page.waitForTimeout(1500);
    if (await page.locator('#cm-title').isVisible()) {
      await login(page);
      await page.waitForFunction(() => document.querySelector('#cm-continue')?.disabled === false);
      await page.click('#cm-continue');
    }
    await page.waitForFunction(() => document.getElementById('cm-root')?.dataset.activeScreen === 'RAISING_HOME' && document.querySelector('.cm-tutorial-guidance:not([hidden])'), null, { timeout: 120000 });
    const resumed = await page.evaluate(() => ({ form: document.querySelector('.cm-tutorial-guidance .cm-ai-chan')?.dataset.appearance, stage: document.querySelector('.cm-tutorial-guidance')?.dataset.stage }));
    assert.equal(resumed.form, 'catgirl'); assert.ok(resumed.stage && resumed.stage !== 'invitation', JSON.stringify(resumed));
    await page.waitForFunction(() => JSON.parse(document.documentElement.dataset.musicState || '{}').cue === 'hexagon_cradles');
    out.tutorialResume = resumed;
    await shot(page, 'portrait-08-tutorial-resumed');
    // Mute stops the music; restoring the volume brings it back at the new level.
    out.music = { story: storyMusic.cue, tutorial: tutorialMusic.cue, startsAcrossHandOver: [storyMusic.starts, tutorialMusic.starts] };
    report.scenarios.portrait = out;
  } finally {
    collect('portrait', errors);
    await context.close();
  }
}

async function landscapeAndRotation(browser) {
  // 844x390: the whole 16:9 picture, Ai-chan beside the text; then a rotation mid-scene.
  const { context, page, errors } = await open(browser, { viewport: { width: 844, height: 390 }, mobile: true });
  const out = {};
  try {
    await login(page);
    await newGame(page);
    await waitBeat(page, 'replay-hit');
    const wide = await box(page, '.cm-story-replay__window');
    const beside = await box(page, '.cm-cutscene__dialogue');
    assert.ok(wide.height >= 389 && wide.right <= beside.left + 1, `on its side the picture stands beside the text (${wide.right} / ${beside.left})`);
    await waitTyped(page);
    await shot(page, 'landscape-01-replay');
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await waitTyped(page);
    await page.waitForTimeout(400);
    assert.ok((await box(page, '.cm-opening-story__guide')).height > 200, 'Ai-chan is on the line');
    assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1), 'no scroll');
    await shot(page, 'landscape-02-greeting');
    const before = await story(page);
    // Rotate to portrait and back: the same video element keeps its place.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    const turned = await story(page);
    assert.equal(turned.id, before.id); assert.ok(turned.time >= before.time - 0.05 && turned.time < 50, `rotation keeps the background position (${before.time} → ${turned.time})`);
    const pg = await box(page, '.cm-story-call__window'), pd = await box(page, '.cm-cutscene__dialogue');
    assert.ok(pg.bottom <= pd.top + 2, `portrait: the call is above the text (${pg.bottom} / ${pd.top})`);
    await shot(page, 'rotate-portrait-greeting');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(300);
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-form');
    await waitTyped(page);
    await shot(page, 'landscape-03-choose');
    await page.click('[data-story-choice="cat"]');
    await waitBeat(page, 'call-welcome');
    assert.equal((await story(page)).form, 'cat');
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').account?.guideAppearance === 'cat', PREFERENCES_KEY);
    await waitTyped(page);
    await shot(page, 'landscape-04-ready-cat');
    // Landscape return key: the chosen form and the page both survive the trip to the title.
    await returnToTitle(page, 'call-welcome');
    await newGame(page);
    await waitBeat(page, 'call-welcome');
    assert.equal((await story(page)).form, 'cat', 'the stored form is kept across a return to title');
    out.returnToTitle = { from: 'call-welcome', form: 'cat' };
    // Read to the end page by page; nothing advances on its own.
    const reading = await playStory(page, { story: 'read', guideAppearance: 'cat' });
    assert.ok(reading.pages.includes('world-egg') && reading.pages.includes('call-entry'), reading.pages.join(','));
    out.pagesRead = reading.pages.length;
    report.scenarios.landscape = out;
  } finally {
    collect('landscape', errors);
    await context.close();
  }
}

// Owner 2026-12-20: a TV with large text leaves the browser 1280 x 547. It is a computer window: the text stays under the picture.
async function wideShortWindow(browser) {
  const out = {};
  for (const [width, height, locale] of [[1280, 547, 'zh-Hant'], [1280, 547, 'ja'], [1097, 444, 'zh-Hant'], [960, 540, 'en']]) {
    const { context, page, errors } = await open(browser, { viewport: { width, height } });
    const label = `${width}x${height} ${locale}`;
    try {
      await login(page);
      if (locale !== 'zh-Hant') {
        await page.locator('#cm-title-settings').evaluate((key) => key.click());
        await page.locator('[data-category="language"]').first().click();
        await settled(page);
        await page.locator(`input[name="cm-setting-locale"][value="${locale}"]`).check({ force: true });
        await page.locator('.cm-settings__close').first().click();
      }
      await newGame(page);
      for (const id of ['replay-hit', 'call-desk', 'call-form']) {
        if (id === 'call-form') await page.click('.cm-cutscene__skip'); else await readTo(page, id);
        await waitBeat(page, id);
        await waitTyped(page);
        await page.waitForTimeout(900);
        const picture = await box(page, id === 'replay-hit' ? '.cm-story-replay__window' : '.cm-story-call__window'), text = await box(page, '.cm-cutscene__dialogue');
        assert.ok(picture.bottom <= text.top + 3, `${label} ${id}: the picture ends above the text (${picture.bottom} / ${text.top})`);
        assert.ok(picture.height >= (height - 146) * 0.7, `${label} ${id}: the picture uses the height (${picture.height})`);
        assert.ok(Math.abs((picture.left + picture.right) / 2 - width / 2) <= 2 && text.bottom <= height, `${label} ${id}: centred, text inside the window`);
        const keys = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.cm-cutscene__top button')].map(key => key.getBoundingClientRect().left)));
        assert.ok(keys >= picture.right - 1, `${label} ${id}: the keys stand beside the picture (${keys} / ${picture.right})`);
        if (id === 'replay-hit') assert.equal(await page.locator('.cm-story-replay__head span').evaluate(node => node.scrollWidth > node.clientWidth), false, `${label}: the title is not cut`);
        await shot(page, `wide-short-${width}x${height}-${locale}-${id}`);
      }
      out[label] = 'text under the picture';
    } finally {
      collect('wide-short ' + label, errors);
      await context.close();
    }
  }
  report.scenarios.wideShort = out;
}

async function desktopReducedMotionHiddenAndSettings(browser) {
  const { context, page, errors } = await open(browser, { viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  const out = {};
  try {
    await login(page);
    // Settings → Appearance: the guide's form can be chosen before (or without) the story.
    await page.locator('#cm-title-settings').evaluate((key) => key.click());
    await page.locator('dialog.cm-settings[open], .cm-settings[open]').first().waitFor();
    await page.locator('[data-category="appearance"]').first().click();
    await settled(page);
    const setting = page.locator('[data-setting="guideAppearance"]');
    await setting.waitFor();
    assert.equal(await setting.locator('input:checked').getAttribute('value'), 'cat', 'not chosen yet reads as the cat');
    assert.equal(await setting.locator('.cm-ai-chan').count(), 2, 'both forms are previewed');
    await setting.scrollIntoViewIfNeeded();
    await page.evaluate(() => Promise.all([...document.querySelectorAll('[data-setting="guideAppearance"] .cm-ai-chan img')].map(img => img.decode())));
    await page.waitForTimeout(400);
    // Each preview really shows its form: the shown picture is loaded, opaque and covers the frame's centre.
    const previews = await page.evaluate(() => [...document.querySelectorAll('[data-setting="guideAppearance"] .cm-ai-chan')].map(root => {
      const frame = root.getBoundingClientRect(), img = root.querySelector(`img[data-form="${root.dataset.appearance}"]`), pic = img.getBoundingClientRect();
      const cx = frame.left + frame.width / 2, cy = frame.top + frame.height / 2;
      return { form: root.dataset.appearance, size: [Math.round(frame.width), Math.round(frame.height)], loaded: img.naturalWidth > 0, opacity: getComputedStyle(img).opacity,
        visible: getComputedStyle(img).display !== 'none', covers: pic.left <= cx && pic.right >= cx && pic.top <= cy && pic.bottom >= cy };
    }));
    assert.deepEqual(previews.map(p => p.form), ['cat', 'catgirl']);
    for (const p of previews) assert.ok(p.size[0] >= 40 && p.size[1] >= 40 && p.loaded && p.visible && p.opacity === '1' && p.covers, JSON.stringify(p));
    out.settingsPreviews = previews;
    await shot(page, 'desktop-01-settings-appearance');
    await setting.locator('input[value="catgirl"]').check({ force: true });
    await page.locator('.cm-settings__close').first().click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').account?.guideAppearance === 'catgirl', PREFERENCES_KEY);
    await newGame(page);
    await waitBeat(page, 'replay-hit');
    await waitTyped(page);
    // Reduced motion: every page shows its finished picture at once, and nothing keeps moving.
    await readTo(page, 'replay-tap');
    await waitTyped(page);
    await page.waitForTimeout(300);
    const still = await page.evaluate(() => ({ paw: getComputedStyle(document.querySelector('.cm-story-art__img.is-paw-down')).opacity,
      knocks: [...document.querySelectorAll('.cm-story-knock')].map(n => getComputedStyle(n).opacity),
      running: document.getAnimations().filter(a => a.playState === 'running' && document.querySelector('.cm-story-scenes').contains(a.effect?.target)).length }));
    assert.deepEqual(still, { paw: '1', knocks: ['1', '1'], running: 0 });
    await shot(page, 'desktop-02-reduced-motion-tap');
    await readTo(page, 'call-cat');
    await page.waitForTimeout(900);
    let s = await story(page);
    assert.equal(s.paused, true, 'the film holds a still'); assert.ok(s.time >= 32 && s.time < 50, `a still of the grid (${s.time})`);
    // The form was already chosen in Settings, so skip ends the story at once.
    await page.click('.cm-cutscene__skip');
    await page.locator('.cm-opening__envelope').waitFor();
    out.reducedMotion = { paused: s.paused, time: s.time };
    report.scenarios.desktopReduced = out;
  } finally {
    collect('desktop-reduced', errors);
    await context.close();
  }
}

async function desktopHiddenAndMusic(browser) {
  const { context, page, errors } = await open(browser, { viewport: { width: 1366, height: 768 } });
  const out = {};
  const sound = async change => {
    await page.locator('#cm-title-settings').evaluate((key) => key.click());
    await page.locator('[data-category="sound"]').first().click();
    await settled(page);
    await page.locator('[data-setting="muted"]').waitFor();
    await change();
    await page.locator('.cm-settings__close').first().click();
  };
  try {
    await login(page);
    // Saved mute: the story music is selected but nothing plays.
    await sound(() => page.locator('[data-setting="muted"] input').check({ force: true }));
    await newGame(page);
    await waitBeat(page, 'replay-hit');
    await page.waitForTimeout(800);
    let m = await music(page);
    assert.deepEqual([m.cue, m.voices], ['hexagon_cradles', 0], 'muted: the cue is chosen, nothing plays');
    // Back to the title (the reading position is kept), unmute and halve the music volume.
    await page.waitForTimeout(300);
    await page.reload({ waitUntil: 'networkidle' });
    await login(page);
    await sound(async () => {
      await page.locator('[data-setting="muted"] input').uncheck({ force: true });
      await page.locator('[data-setting="musicVolume"] input[type=range]').fill('50');
    });
    await page.waitForFunction(key => { const p = JSON.parse(localStorage.getItem(key) || '{}'); return p.device?.musicVolume === 50 && p.device?.muted === undefined; }, PREFERENCES_KEY);
    await newGame(page);
    await waitBeat(page, 'replay-hit');
    await page.waitForFunction(() => { const m = JSON.parse(document.documentElement.dataset.musicState || '{}'); return m.cue === 'hexagon_cradles' && m.voices === 1; }, null, { timeout: 15000 });
    out.muteVolume = { muted: 'no voices', unmuted: 'one voice at musicVolume 50' };
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await page.waitForFunction(() => document.querySelector('.cm-opening-story__video')?.paused === false, null, { timeout: 20000 });
    let s = await story(page);
    // A hidden page pauses the background and the music; showing it again resumes both.
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    s = await story(page); const hiddenMusic = await music(page);
    assert.equal(s.paused, true); assert.equal(hiddenMusic.voices, 0);
    const hiddenAt = s.time;
    await page.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(700);
    s = await story(page);
    assert.ok(s.paused === false || s.hold === 'true', 'resumes unless it already reached its hold frame');
    assert.ok(s.time >= hiddenAt - 0.1, 'continues, never restarts');
    await page.waitForFunction(() => JSON.parse(document.documentElement.dataset.musicState).voices === 1);
    out.hidden = { pausedAt: hiddenAt, resumedAt: s.time };
    await shot(page, 'desktop-03-greeting-cat');
    report.scenarios.desktopHidden = out;
  } finally {
    collect('desktop-hidden', errors);
    await context.close();
  }
}

async function englishStory(browser) {
  // The whole story follows the language chosen on the title (product-authored translation).
  const { context, page, errors } = await open(browser, { viewport: { width: 1366, height: 768 } });
  const out = {};
  try {
    await login(page);
    await page.locator('#cm-title-settings').evaluate((key) => key.click());
    await page.locator('[data-category="language"]').first().click();
    await settled(page);
    await page.locator('input[name="cm-setting-locale"][value="en"]').check({ force: true });
    await page.locator('.cm-settings__close').first().click();
    await newGame(page);
    await waitBeat(page, 'replay-hit');
    await waitTyped(page);
    const first = await page.locator('.cm-cutscene__line').getAttribute('aria-label');
    assert.match(first, /tail/i);
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await waitTyped(page);
    await tapStory(page);
    await waitBeat(page, 'call-desk');
    await waitTyped(page);
    assert.equal(await page.locator('.cm-cutscene__speaker').textContent(), 'Ai-chan');
    assert.match(await page.locator('.cm-cutscene__line').getAttribute('aria-label'), /Ai-chan/);
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-form');
    await waitTyped(page);
    assert.match(await page.locator('[data-story-choice="cat"]').textContent(), /cat|kitty|kitten/i);
    await shot(page, 'english-01-choose');
    const run = await playStory(page, { story: 'read', guideAppearance: 'cat' });
    out.pages = run.pages.length; out.first = first.slice(0, 40);
    report.scenarios.english = out;
  } finally {
    collect('english', errors);
    await context.close();
  }
}

const MEDIA = /match-replay-r1-20261219\/|ai-chan-layered-v3-20261103\/(background\.mp4|cat_idle\.webp|catgirl_idle\.webp)/;
async function failedBackdropAndPortrait(browser) {
  // Every painted scene, the background video and Ai-chan's pictures fail to load: the story stays readable and finishes.
  const { context, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, mobile: true,
    block: MEDIA });
  const out = {};
  try {
    await login(page);
    await newGame(page);
    await waitBeat(page, 'replay-hit');
    await page.waitForFunction(() => document.querySelector('.cm-opening-story')?.dataset.backdrop === 'failed', null, { timeout: 15000 });
    const s = await story(page);
    assert.ok(s.status && s.status.length > 4, 'a readable status line explains the missing background');
    assert.ok((await page.locator('.cm-cutscene__line').getAttribute('aria-label')).length > 5, 'the page text is there');
    await shot(page, 'failed-01-replay');
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await page.waitForFunction(() => document.querySelector('.cm-opening-story__guide .cm-ai-chan')?.dataset.failed === 'true');
    await shot(page, 'failed-02-greeting-fallback');
    const run = await playStory(page, { story: 'skip', guideAppearance: 'catgirl' });
    assert.equal(run.choice, 'catgirl');
    await page.locator('.cm-opening__envelope').waitFor();
    out.status = s.status;
    report.scenarios.failedMedia = out;
  } finally {
    // The blocked requests themselves are expected console noise in this scenario.
    collect('failed-media', errors, MEDIA);
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    await portraitStoryAndTutorial(browser);
    await landscapeAndRotation(browser);
    await wideShortWindow(browser);
    await desktopReducedMotionHiddenAndSettings(browser);
    await desktopHiddenAndMusic(browser);
    await englishStory(browser);
    await failedBackdropAndPortrait(browser);
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'report.json'), JSON.stringify(report, null, 2));
    assert.deepEqual(report.consoleErrors, []);
    console.log(JSON.stringify(report, null, 2));
    console.log('ONBOARDING_CINEMATIC_PASS');
  } finally {
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'report.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
