// New Game onboarding gate (Owner 2026-12-25, the new prologue: the walk home, the wish, the hand, Ai-chan's
// video call, then the box of eggs, the licence card, the tap the egg answers, its paper note and the ranch).
//
// Silent films in two shapes, live DOM text and Hexagon Cradles music as separate layers; the reader's own keys
// (tap, previous, play-from-start, skip) and the cat / catgirl choice; quiet pages that turn by themselves; reading
// resumes after a reload; reduced motion, a hidden page, films that cannot load and a turned phone; both names are
// written in the story's own scenes; the choice persists, appears in the tutorial guide and in Settings; music
// continues from the story into the tutorial without restarting and follows mute and volume.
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
const { login, playStory, readOn, finishOpening: walkToTheEgg } = require('./championship-browser-opening.cjs');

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
  const root = document.querySelector('.cm-opening-story'), film = document.querySelector('.cm-film'), video = film?.querySelector('video[data-front]');
  const status = root?.querySelector('.cm-opening-story__status');
  return root ? { id: root.dataset.beatId, kind: root.dataset.beatKind, typing: root.dataset.typing, busy: root.getAttribute('aria-busy'),
    backdrop: root.dataset.backdrop, hold: root.dataset.backdropHold, status: status?.hidden ? null : status?.textContent,
    film: film?.dataset.film, shape: film?.dataset.shape, time: video?.currentTime ?? null, paused: video?.paused ?? null, muted: video?.muted ?? null,
    src: video?.getAttribute('src')?.split('/').at(-1) ?? null } : null;
});
/** The film the page asks for is on screen. */
const filmShown = (page, name) => page.waitForFunction(name => document.querySelector('.cm-film')?.dataset.film === 'ready' && document.querySelector('.cm-film video[data-front]')?.getAttribute('src')?.includes(name), name);
/** The picture covers the screen: no strip of black at an edge. */
async function filmFills(page, label) {
  await page.waitForTimeout(500);
  const gaps = await page.evaluate(() => { const r = document.querySelector('.cm-film video[data-front], .cm-film__still').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; });
  assert.ok(gaps[0] <= 1 && gaps[1] <= 1 && gaps[2] <= 1, `${label}: the picture reaches the edges ${JSON.stringify(gaps.map(Math.round))}`);
  return gaps;
}
/** Everything named is inside the window. */
async function inside(page, label, ...selectors) {
  for (const selector of selectors) {
    const r = await box(page, selector), size = page.viewportSize();
    assert.ok(r.width > 0 && r.left >= -1 && r.top >= -1 && r.right <= size.width + 1 && r.bottom <= size.height + 1, `${label}: ${selector} is inside the window ${JSON.stringify(r)}`);
  }
}
/** Two things on screen do not lie on each other. */
async function apart(page, label, one, two) {
  const a = await box(page, one), b = await box(page, two);
  assert.ok(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `${label}: ${one} is clear of ${two} ${JSON.stringify([a, b])}`);
}
const music = page => page.evaluate(() => JSON.parse(document.documentElement.dataset.musicState || 'null'));
const prefs = page => page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), PREFERENCES_KEY);
const tapStory = async page => { const size = page.viewportSize(); await page.locator('.cm-opening-story').click({ position: { x: size.width / 2, y: size.height * 0.42 }, force: true, timeout: 3000 }); };
/** A quiet page takes no tap in its first second; wait it out, then turn it. */
const turnQuiet = async page => { const from = (await story(page)).id; for (let i = 0; i < 40 && (await story(page))?.id === from; i++) { await tapStory(page); await page.waitForTimeout(150); } };
async function waitBeat(page, id) { await page.waitForFunction(id => { const r = document.querySelector('.cm-opening-story'); return r?.dataset.beatId === id && r.getAttribute('aria-busy') === 'false'; }, id); }
async function waitTyped(page) { await page.waitForFunction(() => document.querySelector('.cm-opening-story')?.dataset.typing === 'false'); }
async function readTo(page, id, limit = 60) {
  for (let i = 0; i < limit; i++) {
    const s = await story(page);
    if (s?.id === id) return;
    if (s?.busy === 'false' && s.kind === 'answer' && s.typing === 'false') await page.click('[data-story-choice="answer"]', { timeout: 800 }).catch(() => {});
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
  assert.ok((await key.textContent()).trim().length > 0, 'the return key says what it does');
  const before = await story(page);
  await key.click();
  await page.waitForFunction(() => document.getElementById('cm-opening').hidden && !document.querySelector('.cm-opening-story') && !document.querySelector('.cm-film'));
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
/** The egg, the licence, its answer and its name, through the scenes' own controls, into the ranch. */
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
    await waitBeat(page, 'walk-poster');
    await filmShown(page, 'river-portrait.mp4');
    let s = await story(page);
    assert.equal(s.muted, true, 'the films never carry sound');
    assert.equal(await page.locator('.cm-cutscene__panel').count(), 0, 'no comic panels; the film is the picture');
    assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1), 'no page scroll');
    const skip = await box(page, '.cm-cutscene__skip');
    assert.ok(skip.top >= INSET.top, `skip below the status bar (${skip.top})`);
    for (const selector of ['.cm-cutscene__skip', '[data-story-action="previous"]', '[data-story-action="replay"]']) {
      const b = await box(page, selector); assert.ok(b.width >= 44 && b.height >= 44, `${selector} is a 44px target`);
    }
    await filmFills(page, 'the walk');
    // Two steps, then the poster fills the picture with its own words; the page turns by itself.
    await page.waitForFunction(() => document.querySelector('.cm-film__poster')?.dataset.on === 'true', null, { timeout: 20000 });
    await page.waitForTimeout(600);
    assert.match(await page.locator('.cm-film__poster').textContent(), /拍檔錦標賽/);
    await inside(page, 'poster', '.cm-film__poster strong', '.cm-film__poster span');
    await shot(page, 'portrait-01-poster');
    await waitBeat(page, 'poster-forgot');
    assert.equal(await page.locator('.cm-film__poster').getAttribute('data-on'), 'false', 'the poster words leave with the poster');
    await waitTyped(page);
    assert.match(await page.locator('.cm-cutscene__line').getAttribute('aria-label'), /我忘記看那場比賽了/);
    const dialogue = await box(page, '.cm-cutscene__dialogue');
    assert.ok(dialogue.bottom <= 844 - INSET.bottom + 1, `text above the home indicator (${dialogue.bottom})`);
    assert.equal((await music(page)).cue, 'hexagon_cradles');
    await shot(page, 'portrait-02-forgot');
    // Tap semantics: a revealed page advances; a typing page completes first.
    await tapStory(page);
    s = await story(page); assert.deepEqual([s.id, s.typing], ['river-watch', 'true']);
    await tapStory(page);
    s = await story(page); assert.deepEqual([s.id, s.typing], ['river-watch', 'false']);
    // Previous page, then read on to the ringing phone.
    await page.click('[data-story-action="previous"]');
    await waitBeat(page, 'poster-forgot');
    await readTo(page, 'river-wish');
    await waitTyped(page);
    assert.match(await page.locator('.cm-cutscene__line').getAttribute('aria-label'), /我也好想要有拍檔/);
    await tapStory(page); await waitBeat(page, 'river-dark');
    await page.waitForTimeout(400); assert.equal((await story(page)).id, 'river-dark');
    await turnQuiet(page);
    await waitBeat(page, 'call-ring');
    await waitTyped(page);
    await tapStory(page); await page.waitForTimeout(3600);
    s = await story(page);
    assert.equal(s.id, 'call-ring', 'the phone rings until the player answers it');
    assert.deepEqual([s.paused, s.time < 3.1], [false, true], 'the ringing goes round');
    // Interruption: reload in the middle of the story, then New Game again.
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal((await prefs(page))?.device?.openingStoryResume, 'call-ring', 'the bookmark was written before the reload');
    await login(page);
    await newGame(page);
    await waitBeat(page, 'call-ring');
    await filmShown(page, 'call-portrait.mp4');
    s = await story(page);
    assert.ok(s.status, 'the resume is announced');
    await shot(page, 'portrait-03-resumed-call');
    out.resume = { page: s.id, status: s.status };
    await waitTyped(page);
    // The green key on the painted phone answers, like the key in the panel.
    const green = await page.evaluate(() => { const r = document.querySelector('.cm-film__layer').getBoundingClientRect(), scale = r.width / 1080; return { x: r.left + 638 * scale, y: r.top + 1294 * scale }; });
    await page.mouse.click(green.x, green.y);
    await waitBeat(page, 'call-cat');
    // Play from start really starts over; it is not the same as resuming.
    await page.click('[data-story-action="replay"]');
    await waitBeat(page, 'walk-poster');
    await filmShown(page, 'river-portrait.mp4');
    assert.equal((await story(page)).status, null);
    // Skip still meets Ai-chan while no form is chosen: greeting, then the choice.
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await filmShown(page, 'call-portrait.mp4');
    await waitTyped(page);
    await shot(page, 'portrait-04-greeting-cat');
    await tapStory(page); await waitTyped(page); s = await story(page); assert.equal(s.id, 'call-desk');
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-form');
    await waitTyped(page);
    await page.waitForTimeout(400);
    await shot(page, 'portrait-05-choose');
    for (const b of await page.locator('[data-story-choice]').all()) {
      const r = await b.boundingBox(); assert.ok(r.height >= 44);
      assert.ok(await b.locator('img').evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }), 'each look has its photo');
    }
    // Return to the title on the choice page itself, then New Game resumes at the same choice.
    await returnToTitle(page, 'call-form');
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key) || '{}').account?.guideAppearance ?? '', PREFERENCES_KEY), '', 'returning never picks a form');
    await newGame(page);
    await waitBeat(page, 'call-form');
    await waitTyped(page);
    assert.ok((await story(page)).status, 'the resume is announced after a return to title');
    out.returnToTitle = { from: 'call-form', resumedAt: (await story(page)).id };
    await page.click('[data-story-choice="catgirl"]');
    await waitBeat(page, 'call-welcome');
    await filmShown(page, 'desk-catgirl-portrait.mp4');
    // The preference store writes shortly after a change (and at once on page hide).
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').account?.guideAppearance === 'catgirl', PREFERENCES_KEY);
    await waitTyped(page);
    await shot(page, 'portrait-06-welcome-catgirl');
    // With a form chosen, skip ends the story at the box of eggs.
    await page.click('.cm-cutscene__skip');
    await page.locator('.cm-live[data-scene="eggs"]').waitFor();
    assert.equal(await page.locator('.cm-opening-story').count(), 0);
    const storyMusic = await music(page);
    assert.equal(storyMusic.cue, 'hexagon_cradles');
    await namesInTheStory(page, out);
    await page.waitForFunction(() => document.getElementById('cm-root')?.dataset.activeScreen === 'RAISING_HOME'
      && ['ready', 'error'].includes(document.querySelector('.int-rh2-field-host')?.dataset.loadState), null, { timeout: 120000 });
    assert.equal(await page.locator('#cm-opening').isHidden(), true);
    assert.equal(await page.locator('.cm-film').count(), 0, 'the films are gone with the opening');
    assert.deepEqual(await page.waitForFunction(() => localStorage.getItem('championshipModernSave:v1')).then(() => page.evaluate(() => { const save = JSON.parse(localStorage.getItem('championshipModernSave:v1')); return [save.creature.displayName, JSON.stringify(save).includes('星野')]; })), ['小焰', true], 'both names reached the game');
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

/** The player's own scenes: both names are written on the papers of the story, not on screens of their own. */
async function namesInTheStory(page, out) {
  // The box is the choice: the painted eggs of the page before are the real ones now.
  // Eight real eggs, each under the finger that points at it.
  await page.locator('[data-egg-confirm]:enabled').waitFor();
  await page.waitForTimeout(900);
  const eggs = await page.evaluate(() => [...document.querySelectorAll('.cm-opening__egg-option')].map(option => {
    const r = option.querySelector('img').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    return { egg: option.dataset.egg, x, y, wide: r.width, hit: option.contains(document.elementFromPoint(x, y)) };
  }));
  assert.equal(eggs.length, 8); for (const egg of eggs) assert.ok(egg.hit && egg.wide >= 40, JSON.stringify(egg));
  const before = await page.locator('.cm-egg-pick__about strong').textContent();
  await page.mouse.click(eggs[6].x, eggs[6].y);
  assert.equal(await page.locator(`input[name="starterEgg"][value="${eggs[6].egg}"]`).isChecked(), true);
  assert.notEqual(await page.locator('.cm-egg-pick__about strong').textContent(), before, 'the chosen egg says its name');
  await shot(page, 'portrait-07-eggs');
  await page.click('[data-egg-confirm]');
  // 「等等！蛋只能送給馴獸師」: the first egg waits for the signature.
  await page.locator('.cm-sign--card[data-state="here"]').waitFor();
  await page.waitForTimeout(500);
  await inside(page, 'licence', '.cm-sign__paper', '#cm-opening-name', '[data-random-name]', '.cm-sign--card button[type=submit]');
  for (const selector of ['[data-random-name]', '.cm-sign--card button[type=submit]', '#cm-opening-name']) assert.ok((await box(page, selector)).height >= 44, selector);
  // An empty card is refused; the dice writes a name; typing replaces it.
  await page.click('.cm-sign--card button[type=submit]');
  await page.locator('.cm-name-slot__same:not([hidden])').waitFor();
  await page.click('[data-random-name]');
  const suggested = await page.inputValue('#cm-opening-name'); assert.ok(suggested.length > 0);
  await page.click('[data-random-name]'); assert.notEqual(await page.inputValue('#cm-opening-name'), suggested, 'the dice never gives the same name twice in a row');
  await page.locator('#cm-opening-name').tap();
  await page.waitForFunction(() => document.querySelector('.cm-live')?.classList.contains('is-typing'));
  // A keyboard takes the lower half: the paper and its keys stay in what is left, and the picture does not turn sideways.
  await page.waitForTimeout(300);
  assert.ok((await box(page, '.cm-sign--card button[type=submit]')).bottom <= 844 * 0.56, 'the keys stay above a keyboard');
  await shot(page, 'portrait-08-licence-typing');
  // A slip of the finger: the stamped card can be written again before the story goes on.
  await page.fill('#cm-opening-name', '星夜');
  await page.click('.cm-sign--card button[type=submit]');
  await page.locator('[data-name-again]').waitFor({ timeout: 8000 });
  await inside(page, 'write again', '[data-name-again]', '.cm-cutscene__dialogue');
  assert.ok((await box(page, '[data-name-again]')).height >= 44);
  const filmTime = () => page.evaluate(() => document.querySelector('.cm-film__video[data-front]')?.currentTime ?? 0), stood = await filmTime();
  await page.click('[data-name-again]');
  await page.waitForFunction(() => document.querySelector('.cm-sign--card[data-state="here"] #cm-opening-name')?.value === '星夜');
  await page.waitForTimeout(300);
  assert.ok(await filmTime() >= stood - 0.05, 'the box is not put away a second time');
  await page.fill('#cm-opening-name', '星野');
  await page.click('.cm-sign--card button[type=submit]');
  await page.waitForFunction(() => document.querySelector('.cm-sign__written')?.textContent === '星野' && document.querySelector('.cm-cutscene__line')?.getAttribute('aria-label')?.includes('星野'), null, { timeout: 8000 });
  await page.waitForTimeout(600);
  await shot(page, 'portrait-09-licence-stamped');
  await readOn(page, 'licence', { until: async () => await page.locator('.cm-live[data-scene="caught"]').count() > 0 });
  await page.waitForTimeout(1100);
  await filmFills(page, 'the catch');
  await shot(page, 'portrait-10-caught');
  await readOn(page, 'caught', { until: async () => await page.locator('[data-egg-tap]').count() > 0 });
  await page.click('[data-egg-tap]');
  await page.locator('[data-egg-name]').waitFor();
  await page.waitForTimeout(700);
  assert.match(await page.locator('.cm-cutscene__line').getAttribute('aria-label'), /暗號/);
  await inside(page, 'the answer', '[data-egg-name]');
  await shot(page, 'portrait-11-answered');
  await page.click('[data-egg-name]');
  await page.locator('.cm-sign--note[data-state="here"]').waitFor();
  await page.waitForTimeout(500);
  await inside(page, 'note', '.cm-sign__paper', '[data-random-name]', '.cm-sign--note button[type=submit]', '[data-egg-back]');
  // Naming it after the trainer asks once; another egg can still be taken, and the way back keeps the name.
  await page.fill('#cm-opening-name', '星野');
  await page.click('.cm-sign--note button[type=submit]');
  await page.locator('.cm-name-slot__same:not([hidden])').waitFor();
  await shot(page, 'portrait-12-same-name');
  await page.fill('#cm-opening-name', '小焰');
  await page.click('.cm-sign--note button[type=submit]');
  await page.waitForFunction(() => document.querySelector('.cm-film__egg.is-nodding'));
  await page.waitForTimeout(500);
  await shot(page, 'portrait-13-nod');
  await readOn(page, 'name', { until: async () => await page.locator('.cm-live[data-scene="ranch"]').count() > 0 });
  await page.waitForTimeout(2500);
  await filmFills(page, 'the way to the ranch');
  await shot(page, 'portrait-14-ranch');
  out.names = { suggested, eggs: eggs.map(egg => Math.round(egg.wide)) };
}

async function landscapeAndRotation(browser) {
  // 844x390: the sideways films fill the screen; then a rotation mid-scene.
  const { context, page, errors } = await open(browser, { viewport: { width: 844, height: 390 }, mobile: true });
  const out = {};
  try {
    await login(page);
    await newGame(page);
    await waitBeat(page, 'walk-poster');
    await filmShown(page, 'river-landscape.mp4');
    await filmFills(page, 'sideways');
    await page.waitForTimeout(1300); await turnQuiet(page);
    await waitBeat(page, 'poster-forgot'); await waitTyped(page);
    await inside(page, 'sideways text', '.cm-cutscene__dialogue');
    await shot(page, 'landscape-01-forgot');
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await filmShown(page, 'call-landscape.mp4');
    await waitTyped(page);
    assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1), 'no scroll');
    await shot(page, 'landscape-02-greeting');
    const before = await story(page);
    // Rotate to portrait and back: the other film takes over at the same moment.
    await page.setViewportSize({ width: 390, height: 844 });
    await filmShown(page, 'call-portrait.mp4');
    await page.waitForTimeout(400);
    const turned = await story(page);
    assert.equal(turned.id, before.id); assert.equal(turned.shape, 'portrait');
    assert.ok(turned.time >= before.time - 0.3 && turned.time < 9, `rotation keeps the moment (${before.time} → ${turned.time})`);
    await shot(page, 'rotate-portrait-greeting');
    await page.setViewportSize({ width: 844, height: 390 });
    await filmShown(page, 'call-landscape.mp4');
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-form');
    await waitTyped(page);
    await page.waitForTimeout(400);
    await inside(page, 'the choice', '[data-story-choice="cat"]', '[data-story-choice="catgirl"]');
    await shot(page, 'landscape-03-choose');
    await page.click('[data-story-choice="cat"]');
    await waitBeat(page, 'call-welcome');
    await filmShown(page, 'desk-cat-landscape.mp4');
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').account?.guideAppearance === 'cat', PREFERENCES_KEY);
    await waitTyped(page);
    await shot(page, 'landscape-04-ready-cat');
    // Landscape return key: the chosen form and the page both survive the trip to the title.
    await returnToTitle(page, 'call-welcome');
    await newGame(page);
    await waitBeat(page, 'call-welcome');
    await filmShown(page, 'desk-cat-landscape.mp4'); // the stored form is kept across a return to title
    out.returnToTitle = { from: 'call-welcome', form: 'cat' };
    // Read to the end page by page; nothing advances on its own.
    const reading = await playStory(page, { story: 'read', guideAppearance: 'cat' });
    assert.ok(reading.pages.includes('world-home') && reading.pages.at(-1) === 'call-egg', reading.pages.join(','));
    out.pagesRead = reading.pages.length;
    // The scenes the player acts in lie beside the picture, everything inside the window.
    const cardScene = async p => {
      await p.waitForTimeout(700);
      await filmFills(p, 'licence sideways');
      await inside(p, 'licence sideways', '.cm-sign__paper', '#cm-opening-name', '[data-random-name]', '.cm-sign--card button[type=submit]', '.cm-cutscene__dialogue');
      await shot(p, 'landscape-06-licence');
    };
    const eggScene = async p => {
      await p.waitForTimeout(900); await filmFills(p, 'eggs sideways');
      const seen = await p.evaluate(() => [...document.querySelectorAll('.cm-opening__egg-option img')].map(img => { const r = img.getBoundingClientRect(); return img.parentElement.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }));
      assert.deepEqual(seen, Array(8).fill(true), 'each egg can be tapped sideways');
      await inside(p, 'eggs sideways', '[data-egg-confirm]', '.cm-egg-pick__about'); await shot(p, 'landscape-05-eggs');
    };
    await walkToTheEgg(page, { trainerName: '星野', eggName: '小焰', eggSpeciesIndex: 3, onEggChoice: eggScene, onLicence: cardScene });
    report.scenarios.landscape = out;
  } finally {
    collect('landscape', errors);
    await context.close();
  }
}

// Owner 2026-12-20: a TV with large text leaves the browser 1280 x 547. Computer windows of every height, and a tablet.
async function otherWindows(browser) {
  const out = {};
  for (const [width, height, locale] of [[1280, 547, 'ja'], [1097, 444, 'zh-Hant'], [960, 540, 'en'], [1920, 1080, 'th'], [768, 1024, 'vi'], [320, 568, 'en']]) {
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
      await readTo(page, 'river-wish', 90); await waitTyped(page);
      await inside(page, label, '.cm-cutscene__dialogue', '.cm-cutscene__skip');
      await filmFills(page, label);
      await shot(page, `window-${width}x${height}-${locale}-wish`);
      await page.click('.cm-cutscene__skip'); await waitBeat(page, 'call-cat');
      await page.click('.cm-cutscene__skip'); await waitBeat(page, 'call-form'); await waitTyped(page);
      await page.waitForTimeout(500);
      await inside(page, label, '[data-story-choice="cat"]', '[data-story-choice="catgirl"]', '.cm-cutscene__dialogue');
      await shot(page, `window-${width}x${height}-${locale}-choose`);
      await page.click('[data-story-choice="cat"]'); await waitBeat(page, 'call-welcome');
      await page.click('.cm-cutscene__skip');
      await walkToTheEgg(page, { trainerName: 'QA', eggName: 'Momo', eggSpeciesIndex: 2, async onEggChoice(p) {
        await p.waitForTimeout(900);
        await inside(p, label, '[data-egg-confirm]', '.cm-egg-pick__about', '.cm-opening__egg-option:first-child img', '.cm-opening__egg-option:last-child img');
        await apart(p, label, '.cm-opening__egg-option:last-child img', '.cm-egg-pick__about');
        await shot(p, `window-${width}x${height}-${locale}-eggs`);
      }, async onLicence(p) {
        await p.waitForTimeout(700);
        await inside(p, label, '.cm-sign__paper', '#cm-opening-name', '[data-random-name]', '.cm-sign--card button[type=submit]', '.cm-cutscene__dialogue');
        await apart(p, label, '.cm-sign__paper', '.cm-live__leave');
        await shot(p, `window-${width}x${height}-${locale}-licence`);
      } });
      out[label] = 'story, eggs, licence and names inside the window';
    } finally {
      collect('window ' + label, errors);
      await context.close();
    }
  }
  report.scenarios.otherWindows = out;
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
    await waitBeat(page, 'walk-poster');
    await filmShown(page, 'river-landscape.mp4');
    // Reduced motion: every page holds one telling picture, words appear whole, and nothing keeps moving.
    await page.waitForTimeout(600);
    let s = await story(page);
    assert.equal(s.paused, true); assert.ok(Math.abs(s.time - 10.5) < 0.2, `the poster is the still of the walk (${s.time})`);
    assert.equal(await page.locator('.cm-film__poster').getAttribute('data-on'), 'true');
    await shot(page, 'desktop-02-reduced-motion-poster');
    await waitBeat(page, 'poster-forgot'); // the quiet page still turns by itself
    await readTo(page, 'call-cat');
    await page.waitForTimeout(900);
    s = await story(page);
    assert.equal(s.paused, true, 'the film holds a still'); assert.ok(s.time > 8 && s.time < 9, `the end of the page (${s.time})`);
    // The form was already chosen in Settings, so skip ends the story at once.
    await page.click('.cm-cutscene__skip');
    await walkToTheEgg(page, { trainerName: '星野', eggName: '小焰', eggSpeciesIndex: 5 });
    assert.equal(await page.locator('#cm-opening').isHidden() || await page.locator('#cm-opening').evaluate(node => node.inert), true);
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
    await waitBeat(page, 'walk-poster');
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
    await page.waitForFunction(() => { const m = JSON.parse(document.documentElement.dataset.musicState || '{}'); return m.cue === 'hexagon_cradles' && m.voices === 1; }, null, { timeout: 15000 });
    out.muteVolume = { muted: 'no voices', unmuted: 'one voice at musicVolume 50' };
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await page.waitForFunction(() => document.querySelector('.cm-film video[data-front]')?.paused === false, null, { timeout: 20000 });
    let s = await story(page);
    // A hidden page pauses the film and the music; showing it again resumes both.
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    s = await story(page); const hiddenMusic = await music(page);
    assert.equal(s.paused, true); assert.equal(hiddenMusic.voices, 0);
    const hiddenAt = s.time;
    await page.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(700);
    s = await story(page);
    assert.ok(s.paused === false || s.hold === 'true', 'resumes unless it already reached its last frame');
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
    await readTo(page, 'poster-forgot', 90);
    await waitTyped(page);
    const first = await page.locator('.cm-cutscene__line').getAttribute('aria-label');
    assert.match(first, /forgot/i); assert.doesNotMatch(await page.locator('.cm-film__poster').textContent(), /[\u4e00-\u9fff]/);
    await page.click('.cm-cutscene__skip');
    await waitBeat(page, 'call-cat');
    await waitTyped(page);
    await tapStory(page);
    await waitBeat(page, 'call-desk');
    await waitTyped(page);
    assert.equal(await page.locator('.cm-cutscene__speaker').textContent(), 'Ai-chan');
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

const MEDIA = /new-prologue-r1-20261225\/|ai-chan-layered-v3-20261103\/(cat_idle\.webp|catgirl_idle\.webp)/;
async function failedBackdropAndPortrait(browser) {
  // Every film and picture of the prologue fails to load: the story stays readable, both names can be written, and the game starts.
  const { context, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, mobile: true,
    block: MEDIA });
  const out = {};
  try {
    await login(page);
    await newGame(page);
    await waitBeat(page, 'walk-poster');
    await page.waitForFunction(() => document.querySelector('.cm-opening-story')?.dataset.backdrop === 'failed', null, { timeout: 15000 });
    const s = await story(page);
    assert.ok(s.status && s.status.length > 4, 'a readable status line explains the missing picture');
    await waitBeat(page, 'poster-forgot'); // the quiet page does not wait for a film that never comes
    assert.ok((await page.locator('.cm-cutscene__line').getAttribute('aria-label')).length > 5, 'the page text is there');
    await shot(page, 'failed-01-forgot');
    const run = await playStory(page, { story: 'skip', guideAppearance: 'catgirl' });
    assert.equal(run.choice, 'catgirl');
    await finishOpening(page);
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
    const scenarios = { portrait: portraitStoryAndTutorial, landscape: landscapeAndRotation, windows: otherWindows, reduced: desktopReducedMotionHiddenAndSettings,
      hidden: desktopHiddenAndMusic, english: englishStory, failed: failedBackdropAndPortrait };
    // CHAMPIONSHIP_QA_ONLY=portrait,failed runs a part while working; the gate runs them all.
    const only = process.env.CHAMPIONSHIP_QA_ONLY?.split(',') ?? Object.keys(scenarios);
    for (const name of only) { console.log('scenario', name); await scenarios[name](browser); }
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'report.json'), JSON.stringify(report, null, 2));
    assert.deepEqual(report.consoleErrors, []);
    console.log(JSON.stringify(report, null, 2));
    console.log('ONBOARDING_CINEMATIC_PASS');
  } finally {
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'report.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
