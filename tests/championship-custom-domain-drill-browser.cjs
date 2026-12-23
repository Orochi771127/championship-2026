'use strict';
// Pre-cutover cross-origin browser drill for https://cyberpartnergame.com/
// (DOMAIN_HANDOFF_ANTIGRAVITY_20261216.md §4 & §6).
//
// Exercises the exact built `--external-characters` artifact (`dist/github-playtest`)
// served at `https://cyberpartnergame.com/` while external character assets are
// fulfilled cross-origin from `https://orochi771127.github.io/cyber-partner-runtime-assets/v/<sha>/`
// with `Access-Control-Allow-Origin: *` (matching live GitHub Pages) and exact
// SHA-256 verification. Verifies:
//   1. Title, Egg Selection (8 eggs), Ranch, Database (Dex), Normal Battle,
//      RELAY (Data Arena + move preview canvas), Hunt, World Map
//   2. Brag Card preview (landscape + portrait), PNG download (valid PNG bytes,
//      partner portrait drawn, zero tainted canvas / SecurityError), and invite
//      text showing ONLY https://cyberpartnergame.com/
//   3. Zero CORS errors, zero SecurityError, zero tainted canvas, zero console
//      errors, zero pageerrors, zero 404s
//   4. Legacy origin (https://orochi771127.github.io/championship-2026/) stays
//      playable during transition, AND real save migration: export JSON backup
//      from old origin -> import JSON backup on new origin -> full restore.

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const { login, playOpening } = require('./championship-browser-opening.cjs');
const { waitForRaisingControl } = require('./browser-qa-output.cjs');
const { PUBLIC_PLAYTEST_BASE, PUBLIC_PLAYTEST_ORIGIN, PUBLIC_PLAYTEST_BASE_PATH, PUBLIC_LEGACY_ORIGINS } = require('./lib/publicPlaytestUrl.cjs');

const repoRoot = path.resolve(__dirname, '..');
const root = path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT || path.join(repoRoot, 'dist/github-playtest'));
const output = path.resolve(process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT || path.join(repoRoot, '.tmp/custom-domain-drill'));
const legacyBase = PUBLIC_LEGACY_ORIGINS[0]?.base ?? 'https://orochi771127.github.io/championship-2026/';

const contract = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/contracts/championship/EXTERNAL_CHARACTER_ASSETS.v1.json'), 'utf8'));
const manifestBytes = fs.readFileSync(path.join(repoRoot, contract.manifestPath));
const manifest = JSON.parse(manifestBytes);
const assetBase = contract.assetBaseUrl;
const selectedExternal = new Map(manifest.files.map(row => [assetBase + row.path, row]));
const localPaths = new Set(contract.localPaths ?? []);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2'
};

fs.mkdirSync(output, { recursive: true });

const report = {
  schemaVersion: 1,
  status: 'RUNNING',
  gameBase: PUBLIC_PLAYTEST_BASE,
  legacyBase,
  assetBase,
  crossOriginAssetHits: 0,
  legacyOriginAssetHits: 0,
  checks: [],
  errors: [],
  consoleErrors: [],
  missing: [],
  unexpected: []
};

const writeReport = () => fs.writeFileSync(path.join(output, 'drill-report.json'), JSON.stringify(report, null, 2) + '\n');
const screen = (page, id) => page.waitForFunction(expected => document.querySelector('#cm-root')?.dataset.activeScreen === expected, id, { timeout: 120000 });
const menu = async (page, menuId, entryId) => {
  await page.locator(`button[data-menu-id="${menuId}"]`).click();
  await page.locator(`[data-entry-id="${entryId}"]`).click();
};
const dismissModeCards = async (page) => {
  for (let i = 0; i < 6; i++) {
    const skip = page.locator('.cm-mode-cards__skip, .cm-mode-cards__next, [data-mode-card-skip], [data-mode-card-next]').first();
    if (await skip.isVisible().catch(() => false)) {
      await skip.click();
      await page.waitForTimeout(120);
    } else break;
  }
};

async function createIsolatedContext(browser, viewport, label, { seedSave = null, originTag = 'primary' } = {}) {
  const context = await browser.newContext({
    viewport,
    hasTouch: viewport.width < 900,
    isMobile: viewport.width < 900,
    deviceScaleFactor: 1,
    locale: 'zh-TW',
    acceptDownloads: true,
    serviceWorkers: 'block',
    reducedMotion: 'no-preference'
  });

  if (seedSave) {
    await context.addInitScript(({ save }) => {
      localStorage.setItem('championshipModernSave:v1', save);
      localStorage.setItem('championshipModernSave:preferences:v1', JSON.stringify({ locale: 'zh-Hant', muted: true, reducedMotion: 'off' }));
      localStorage.setItem('championshipModernSave:analytics:v1', JSON.stringify({ version: 1, policyVersion: '2026-12-p03', analytics: 'denied', decidedAt: '2026-12-16T00:00:00Z' }));
    }, { save: seedSave });
  } else {
    await context.addInitScript(() => {
      localStorage.setItem('championshipModernSave:preferences:v1', JSON.stringify({ locale: 'zh-Hant', muted: true, reducedMotion: 'off' }));
      localStorage.setItem('championshipModernSave:analytics:v1', JSON.stringify({ version: 1, policyVersion: '2026-12-p03', analytics: 'denied', decidedAt: '2026-12-16T00:00:00Z' }));
    });
  }

  await context.route('**/*', async route => {
    const req = route.request();
    const url = req.url();
    const method = req.method();

    // 1. Cross-origin immutable external character asset host (GitHub Pages sends ACAO: *)
    if (selectedExternal.has(url)) {
      assert.equal(method, 'GET', 'External character delivery is read-only');
      const expected = selectedExternal.get(url);
      const diskPath = path.resolve(repoRoot, expected.path);
      const bytes = fs.readFileSync(diskPath);
      assert.equal(bytes.length, expected.bytes, 'External asset byte size mismatch: ' + expected.path);
      assert.equal(sha(bytes), expected.sha256, 'External asset SHA-256 mismatch: ' + expected.path);
      if (originTag === 'primary') report.crossOriginAssetHits += 1;
      else report.legacyOriginAssetHits += 1;
      return route.fulfill({
        status: 200,
        headers: {
          'Content-Type': MIME[path.extname(expected.path)] || 'application/octet-stream',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=31536000, immutable'
        },
        body: bytes
      });
    }

    // 2. Primary custom domain (https://cyberpartnergame.com/) or legacy transition origin
    const matchedBase = url.startsWith(PUBLIC_PLAYTEST_BASE) ? PUBLIC_PLAYTEST_BASE
      : url.startsWith(legacyBase) ? legacyBase
      : null;

    if (matchedBase && ['GET', 'HEAD'].includes(method)) {
      const parsed = new URL(url);
      const basePath = new URL(matchedBase).pathname;
      const relative = decodeURIComponent(parsed.pathname.slice(basePath.length)) || 'index.html';
      if (relative.startsWith(manifest.assetPrefix) && !localPaths.has(relative)) {
        report.unexpected.push({ label, url, reason: 'EXTERNALIZED_CHARACTER_REQUESTED_FROM_GAME_ORIGIN' });
        return route.fulfill({ status: 404, body: 'Character files must load from external asset host' });
      }
      const file = path.resolve(root, relative);
      if (file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return route.fulfill({
          status: 200,
          contentType: MIME[path.extname(file)] || 'application/octet-stream',
          path: file
        });
      }
      report.missing.push({ label, url });
      return route.fulfill({ status: 404, body: 'Missing built game asset: ' + relative });
    }

    report.unexpected.push({ label, url, reason: 'UNAPPROVED_ORIGIN_REQUEST' });
    return route.abort();
  });

  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror', err => report.errors.push({ label, kind: 'pageerror', message: err.message }));
  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error' || /CORS|tainted|SecurityError|Access-Control-Allow-Origin/i.test(text)) {
      report.consoleErrors.push({ label, type: msg.type(), text });
    }
  });
  page.on('requestfailed', req => {
    const failure = req.failure()?.errorText || '';
    if (!failure.includes('ERR_ABORTED')) report.errors.push({ label, kind: 'requestfailed', url: req.url(), failure });
  });
  page.on('response', res => {
    if (res.status() >= 400) report.errors.push({ label, kind: 'http', url: res.url(), status: res.status() });
  });
  return { context, page };
}

async function ranchReady(page) {
  await screen(page, 'RAISING_HOME');
  await page.waitForFunction(() => document.querySelector('.int-rh2-field-host')?.dataset.loadState === 'ready');
  await page.waitForFunction(() => {
    const rows = JSON.parse(document.querySelector('.int-rh2-field-host')?.dataset.residentAssets || '[]');
    return rows.length > 0 && rows.every(row => row.state === 'ready' && row.hasVisibleSprite && !row.error);
  });
}

async function runCorePlaythrough(browser) {
  const fullQaSave = fs.readFileSync(path.join(repoRoot, 'qa/championship-full-qa-save.json'), 'utf8');
  const { context, page } = await createIsolatedContext(browser, { width: 390, height: 844 }, 'custom-domain-main', { seedSave: fullQaSave });
  try {
    // 1. Title screen + cross-origin parade canvas
    await page.goto(`${PUBLIC_PLAYTEST_BASE}championship.html?arenaQa=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#cm-login')?.disabled === false);
    await page.waitForFunction(() => document.querySelectorAll('.cm-title__walker canvas').length > 0, null, { timeout: 90000 });
    // Prove title parade canvas is NOT tainted (getImageData succeeds without SecurityError)
    const paradeUntainted = await page.evaluate(() => {
      const c = document.querySelector('.cm-title__walker canvas');
      if (!c) return false;
      c.getContext('2d').getImageData(0, 0, 1, 1);
      return true;
    });
    assert.equal(paradeUntainted, true, 'Title parade canvas must remain untainted under cross-origin delivery');
    report.checks.push('Title: loaded on https://cyberpartnergame.com/ with untainted cross-origin parade canvas');

    // 2. Continue -> Ranch
    await login(page);
    await page.locator('#cm-continue').click();
    await ranchReady(page);
    await waitForRaisingControl(page, page.locator('button[data-menu-id="SYSTEM"]:visible').first());
    report.checks.push('Ranch: residents decoded and rendered cross-origin with zero errors');

    // 3. Database (Dex)
    await menu(page, 'SYSTEM', 'database');
    await screen(page, 'DATABASE');
    await page.locator('.cm-vs2-database__stage').selectOption('');
    for (const species of [21, 117]) {
      const row = page.locator(`.cm-vs2-database__row[data-species-index="${species}"]`);
      await row.scrollIntoViewIfNeeded();
      await row.click();
      await page.locator('.cm-dex-hero[data-art="ready"]').waitFor();
      await page.locator('.cm-showcase-toggle').click();
      await page.locator('.cm-showcase-motion .cm-sprite__body').waitFor();
      await page.waitForFunction(() => {
        const body = document.querySelector('.cm-showcase-motion .cm-sprite__body');
        return body && Number(body.dataset.cells) > 1 && body.getAnimations().some(a => a.playState === 'running');
      });
      assert.equal(await page.locator('.cm-showcase-motion[data-error]').count(), 0);
      await page.locator('.cm-vs2-footer button').first().click();
    }
    await page.locator('.cm-vs2-footer button').first().click();
    await ranchReady(page);
    report.checks.push('Database (Dex): species 21 & 117 hero and live animated motion frames pass cross-origin');

    // 4. Normal Battle (Practice)
    await menu(page, 'SYSTEM', 'battle');
    await screen(page, 'BATTLE_SELECT');
    await page.locator('.cm-vs5-cube__face').filter({ hasText: '練習對戰' }).dispatchEvent('click');
    const rows = page.locator('.cm-vs5-practice-member');
    await rows.first().waitFor();
    let first = false, second = false;
    for (let i = 0; i < await rows.count() && !(first && second); i++) {
      const buttons = rows.nth(i).locator('button');
      if (!first && !await buttons.nth(0).isDisabled()) { await buttons.nth(0).click(); first = true; continue; }
      if (!second && !await buttons.nth(1).isDisabled()) { await buttons.nth(1).click(); second = true; }
    }
    assert.ok(first && second, 'Two eligible practice battle members selected');
    await page.getByRole('button', { name: '開始練習', exact: true }).click();
    await screen(page, 'BATTLE_FIELD');
    await page.locator('#cm-root[data-screen="BATTLE_FIELD"] .cm-vs5-shell[data-loading="false"]').waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('.cm-vs5-fighter__mini .cm-action-portrait[data-state="ready"] .cm-sprite__body')]
      .some(b => getComputedStyle(b).backgroundImage.startsWith('url(')));
    await page.locator('.cm-vs5-exit:visible').click();
    const leaveBtn = page.locator('dialog[open] [data-action="leave"]');
    if (await leaveBtn.isVisible().catch(() => false)) await leaveBtn.click();
    await ranchReady(page);
    report.checks.push('Normal Battle: characters and HUD action portraits render cross-origin');

    // 5. RELAY (Data Arena)
    await menu(page, 'SYSTEM', 'battle');
    await screen(page, 'BATTLE_SELECT');
    await page.locator('#cm-data-arena').click();
    await page.locator('.da-panel--select').waitFor();
    await page.locator('.da-panel--select .da-btn--primary').click();
    await page.locator('.da-panel--brief .da-btn--primary').click();
    await page.waitForFunction(() => window.__dataArenaQA?.state() === 'ROTATE');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => window.__dataArenaQA?.state() === 'PLAY' && window.__dataArenaQA.snapshot().time > 0.75, null, { timeout: 120000 });
    const daDiag = await page.evaluate(() => window.__dataArenaQA.diagnostics());
    assert.equal(daDiag.frameFault, null, 'RELAY must have zero frame faults');
    assert.ok(daDiag.bundles.length > 0, 'RELAY must load external character bundles');
    await page.locator('.da-hud__pause').click();
    await page.locator('.da-panel--pause .da-btn--quiet').click();
    await screen(page, 'BATTLE_SELECT');
    await page.setViewportSize({ width: 390, height: 844 });
    report.checks.push(`RELAY (Data Arena): played with ${daDiag.bundles.length} actor bundles and 0 frame faults`);

    // 6. World Map (opened directly from BATTLE_SELECT)
    await page.locator('.cm-vs5-cube__face[data-face-id="WORLD_MAP"]').dispatchEvent('click');
    await page.locator('.wm-root').waitFor({ timeout: 30000 });
    await dismissModeCards(page);
    const tamerOk = page.locator('.wm-tamers:not([hidden]) [data-tamer-ok]');
    if (await tamerOk.isVisible().catch(() => false)) {
      await tamerOk.click();
    }
    await page.locator('.wm-pick__card').first().waitFor({ timeout: 30000 });
    await page.locator('.wm-pick__card').first().click();
    // Wait for portal ceremony & zone loading to finish so HUD is active and busy === false
    await page.locator('.wm-portal').waitFor({ state: 'detached', timeout: 90000 }).catch(() => {});
    await page.waitForFunction(() => {
      const hud = document.querySelector('.wm-hud');
      const canvas = document.querySelector('.wm-root canvas');
      return hud && !hud.hidden && Boolean(canvas);
    }, null, { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.locator('.wm-btn--leave').click();
    // World Map exits through the hunt end-gate curtain (.cm-hunt-gate[data-phase="result"])
    const wmGateContinue = page.locator('.cm-hunt-gate[data-phase="result"] .cm-hunt-gate__continue');
    await wmGateContinue.waitFor({ state: 'visible', timeout: 30000 });
    await wmGateContinue.click();
    await page.locator('.cm-hunt-gate').waitFor({ state: 'detached', timeout: 30000 });
    await page.locator('.wm-root').waitFor({ state: 'detached', timeout: 30000 });
    await screen(page, 'BATTLE_SELECT');
    await page.locator('.cm-vs5-exit:visible').click();
    await ranchReady(page);
    report.checks.push('World Map: tamer sheet, partner picker, and live zone canvas render cleanly cross-origin');

    // 7. Hunt
    await menu(page, 'SYSTEM', 'hunt');
    await screen(page, 'GATE_SELECT');
    await page.locator('.cm-vs2-gate3d__toggle').click();
    await page.locator('.cm-vs2-gate[data-availability="AVAILABLE"]').first().click();
    await page.locator('.cm-vs2-footer .cm-vs2-action--primary').click();
    await screen(page, 'HUNT_LOADOUT');
    await page.locator('.cm-vs2-loadout__option').first().click();
    await page.locator('.cm-vs2-footer .cm-vs2-action--primary').click();
    await screen(page, 'HUNT_FIELD');
    await page.locator('.cm-vs2-field__loading').waitFor({ state: 'detached' });
    await page.locator('.cm-vs2-hud__exit').click();
    await page.locator('.cm-hunt-gate[data-phase="result"] .cm-hunt-gate__continue').click();
    await page.locator('.cm-hunt-gate').waitFor({ state: 'detached' });
    await ranchReady(page);
    report.checks.push('Hunt: gate -> loadout -> field -> exit renders cross-origin characters cleanly');

    // 8. Brag Card preview (landscape + portrait) & real PNG download (zero tainted canvas!)
    await menu(page, 'MANAGEMENT', 'tamer');
    await screen(page, 'TAMER_INFO');
    await page.locator('button[data-online-action="brag-card"]').click();
    const bragImg = page.locator('.cm-brag-preview__image');
    await bragImg.waitFor({ timeout: 30000 });
    const landscapeInfo = await bragImg.evaluate(async img => {
      await img.decode();
      return {
        startsWithPng: img.src.startsWith('data:image/png;base64,'),
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        bytes: Number(img.dataset.bytes || 0),
        invite: document.querySelector('.cm-brag-preview__invite')?.value || ''
      };
    });
    assert.equal(landscapeInfo.startsWithPng, true, 'Brag card preview must export PNG data URL');
    assert.equal(landscapeInfo.naturalWidth, 2400);
    assert.equal(landscapeInfo.naturalHeight, 1350);
    assert.ok(landscapeInfo.bytes > 20000, `Expected non-empty brag PNG, got ${landscapeInfo.bytes} bytes`);
    assert.ok(landscapeInfo.invite.includes('https://cyberpartnergame.com/'), `Invite must contain new URL: ${landscapeInfo.invite}`);
    assert.ok(!landscapeInfo.invite.includes('orochi771127.github.io'), `Invite must NOT contain old URL: ${landscapeInfo.invite}`);

    // Trigger real PNG download and validate PNG signature
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.locator('[data-brag-action="download"]').click()
    ]);
    const dlPath = path.join(output, download.suggestedFilename());
    await download.saveAs(dlPath);
    const pngBytes = fs.readFileSync(dlPath);
    assert.deepEqual([...pngBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'Downloaded brag card must be a valid PNG');

    // Also switch to portrait orientation and verify clean re-export
    await page.locator('[data-brag-action="orientation-portrait"]').click();
    await page.waitForFunction(() => document.querySelector('.cm-brag-preview')?.dataset.orientation === 'portrait', null, { timeout: 30000 });
    const portraitDims = await page.locator('.cm-brag-preview__image').evaluate(async img => {
      await img.decode();
      return { w: img.naturalWidth, h: img.naturalHeight, ok: img.src.startsWith('data:image/png;base64,') };
    });
    assert.equal(portraitDims.ok, true);
    assert.equal(portraitDims.w, 1440);
    assert.equal(portraitDims.h, 2560);
    await page.locator('dialog[open] [data-action="done"]').click();
    report.checks.push(`Brag Card: landscape (${pngBytes.length} B PNG downloaded) + portrait re-rendered without taint; invite points solely to https://cyberpartnergame.com/`);
  } finally {
    await context.close();
  }
}

async function runEggSelectionDrill(browser) {
  const { context, page } = await createIsolatedContext(browser, { width: 390, height: 844 }, 'custom-domain-new-game', { seedSave: null });
  try {
    await page.goto(`${PUBLIC_PLAYTEST_BASE}championship.html`, { waitUntil: 'domcontentloaded' });
    await login(page);
    assert.equal(await page.locator('#cm-continue').isEnabled(), false, 'Fresh new domain must start without a save');
    await playOpening(page, {
      trainerName: '新網域玩家',
      eggName: '蛋蛋',
      onEggChoice: async p => {
        const imgs = p.locator('.cm-opening__egg-option img.cm-egg-card__egg'); // element marks beside each egg are UI icons, not character art
        assert.equal(await imgs.count(), 8, '8 opening eggs must appear');
        const decoded = await imgs.evaluateAll(async nodes => Promise.all(nodes.map(async img => {
          await img.decode();
          return { src: img.src, w: img.naturalWidth, h: img.naturalHeight };
        })));
        assert.ok(decoded.every(item => selectedExternal.has(item.src) && item.w > 0 && item.h > 0), 'All 8 eggs must decode cross-origin from external character host');
      }
    });
    await ranchReady(page);
    report.checks.push('New Game Egg Selection: all 8 eggs decoded cross-origin on https://cyberpartnergame.com/ -> Ranch ready');
  } finally {
    await context.close();
  }
}

async function runLegacyToNewSaveMigrationDrill(browser) {
  // Prepare a save on the legacy origin with a distinctive marker Bits balance & sessionId
  const seed = JSON.parse(fs.readFileSync(path.join(repoRoot, 'qa/championship-full-qa-save.json'), 'utf8'));
  const markerBits = 777777;
  seed.shop = { ...(seed.shop || {}), bits: markerBits };
  const expectedSessionId = seed.sessionId;
  const expectedRosterCount = seed.raising?.collection?.length ?? 0;
  const expectedPrimarySpecies = seed.creature?.speciesId ?? null;
  assert.ok(expectedRosterCount > 0 && expectedPrimarySpecies, 'Seed save must contain partners');
  const seedText = JSON.stringify(seed);

  // Step A: Load legacy origin, verify it still works during transition, and export JSON backup
  const legacyRun = await createIsolatedContext(browser, { width: 390, height: 844 }, 'legacy-origin-export', { seedSave: seedText, originTag: 'legacy' });
  let exportedPath = null;
  try {
    const p = legacyRun.page;
    await p.goto(`${legacyBase}championship.html`, { waitUntil: 'domcontentloaded' });
    await login(p);
    await p.locator('#cm-continue').click();
    await ranchReady(p);
    assert.ok(report.legacyOriginAssetHits > 0, 'Legacy origin must still resolve external characters during transition');

    // Open Settings -> Data & Account -> Download backup
    await menu(p, 'SYSTEM', 'settings');
    await p.locator('dialog.cm-settings[open]').waitFor();
    await p.locator('dialog.cm-settings button[data-category="data"]').click();
    await p.locator('dialog.cm-settings details[data-block="backup-files"] > summary').click();
    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 15000 }),
      p.locator('dialog.cm-settings button[data-action="export-backup"]').click()
    ]);
    exportedPath = path.join(output, 'migrated-from-legacy.json');
    await dl.saveAs(exportedPath);
    const exportedObj = JSON.parse(fs.readFileSync(exportedPath, 'utf8'));
    assert.equal(exportedObj.sessionId, expectedSessionId);
    assert.equal(exportedObj.shop?.bits, markerBits);
    assert.equal(exportedObj.raising?.collection?.length, expectedRosterCount);
    assert.equal(exportedObj.creature?.speciesId, expectedPrimarySpecies);
    report.checks.push(`Legacy Origin: still playable during transition and exported valid JSON save backup (${expectedRosterCount} partners, ${markerBits} Bits)`);
  } finally {
    await legacyRun.context.close();
  }

  // Step B: Open fresh https://cyberpartnergame.com/ (no save), import exported JSON backup, confirm restore
  const newRun = await createIsolatedContext(browser, { width: 390, height: 844 }, 'new-origin-import', { seedSave: null, originTag: 'primary' });
  try {
    const p = newRun.page;
    await p.goto(`${PUBLIC_PLAYTEST_BASE}championship.html`, { waitUntil: 'domcontentloaded' });
    await login(p);
    assert.equal(await p.locator('#cm-continue').isEnabled(), false, 'New origin has no save prior to import');

    await p.locator('#cm-title-settings').evaluate((key) => key.click());
    await p.locator('dialog.cm-settings[open]').waitFor();
    await p.locator('dialog.cm-settings button[data-category="data"]').click();
    const fileInput = p.locator('dialog.cm-settings input[data-action="import-backup-input"]');
    await fileInput.setInputFiles(exportedPath);
    const confirmBtn = p.locator('dialog[open] [data-action="apply"]').first();
    await confirmBtn.waitFor({ timeout: 15000 });
    await Promise.all([
      p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
      confirmBtn.click()
    ]);

    await login(p);
    assert.equal(await p.locator('#cm-continue').isEnabled(), true, 'Continue must be enabled on new origin after backup import');
    await p.locator('#cm-continue').click();
    await ranchReady(p);

    const restored = await p.evaluate(() => {
      const raw = localStorage.getItem('championshipModernSave:v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return { sessionId: parsed.sessionId, bits: parsed.shop?.bits ?? null, roster: parsed.raising?.collection?.length ?? 0, speciesId: parsed.creature?.speciesId ?? null };
    });
    assert.deepEqual(restored, { sessionId: expectedSessionId, bits: markerBits, roster: expectedRosterCount, speciesId: expectedPrimarySpecies },
      'Imported save must restore exact sessionId, Bits, species, and roster on https://cyberpartnergame.com/');
    report.checks.push(`Save Migration (§6): exported from legacy origin -> imported on https://cyberpartnergame.com/ -> verified full restore (${restored.roster} partners, ${restored.bits} Bits)`);
  } finally {
    await newRun.context.close();
  }
}

(async () => {
  assert.equal(contract.status, 'VERIFIED');
  assert.equal(sha(manifestBytes), contract.manifestSha256);
  assert.equal(PUBLIC_PLAYTEST_ORIGIN, 'https://cyberpartnergame.com');
  assert.equal(PUBLIC_PLAYTEST_BASE_PATH, '/');
  assert.ok(fs.existsSync(path.join(root, 'championship.html')), `Built artifact missing at ${root}; run npm run build:playtest -- --external-characters first`);

  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    await runCorePlaythrough(browser);
    await runEggSelectionDrill(browser);
    await runLegacyToNewSaveMigrationDrill(browser);

    assert.ok(report.crossOriginAssetHits > 0, 'Must observe real cross-origin character asset loads from external host');
    assert.deepEqual(report.errors, [], 'Page/HTTP/request errors: ' + JSON.stringify(report.errors));
    assert.deepEqual(report.consoleErrors, [], 'Console/CORS/Security errors: ' + JSON.stringify(report.consoleErrors));
    assert.deepEqual(report.missing, [], 'Missing built assets: ' + JSON.stringify(report.missing));
    assert.deepEqual(report.unexpected, [], 'Unexpected origin requests: ' + JSON.stringify(report.unexpected));

    report.status = 'CUSTOM_DOMAIN_DRILL_PASS';
    writeReport();
    console.log('CUSTOM_DOMAIN_DRILL_PASS', JSON.stringify({
      gameBase: report.gameBase,
      assetBase: report.assetBase,
      crossOriginAssetHits: report.crossOriginAssetHits,
      legacyOriginAssetHits: report.legacyOriginAssetHits,
      checks: report.checks.length
    }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  report.status = 'FAIL';
  report.failure = error.stack || String(error);
  writeReport();
  console.error(error);
  process.exitCode = 1;
});
