// Phase 01 Web Playtest Browser Verification Gate (2026-12-15).
//
// Verifies end-to-end in real headless Chromium (mobile portrait 375x812):
//   1. privacy.html loads with 0 scripts, 0 errors, policy 2026-12-p03, 6 locales.
//   2. ops-console.html opens with 0 errors and shows "尚無數據" across all 10 panels (zero fake data).
//   3. championship.html?analyticsDebug=1 prompts opt-in consent on ENTER_GAME with privacy policy link.
//   4. Settings -> 資料與帳號 exposes local JSON backup import (rejects invalid JSON safely),
//      analytics toggle + policy link + ID reset, and anonymous playtest feedback modal (zero PII).
//   5. New Game opening emits egg_selected, new_game_start, save_success; valid local JSON backup
//      import validates and reloads safely.
//   6. Exporting real ?analyticsDebug=1 JSON and loading it in ops-console.html displays the real
//      captured events & feedback accurately.

const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { playOpening } = require("./championship-browser-opening.cjs");

const root = path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT || ".");
const KEY = "championshipModernSave:v1";
const BACKUP_KEY = "championshipModernSave:backup:v1";
const PREFS = "championshipModernSave:preferences:v1";
const VIEW = { width: 375, height: 812 };
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".glb": "model/gltf-binary",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm"
};

const missing = [], consoleErrors = [], pageErrors = [];
const server = http.createServer((req, res) => {
  const relative = decodeURIComponent(new URL(req.url, "http://local").pathname).replace(/^\/championship-2026\//, "/");
  const file = path.resolve(root, "." + (relative === "/" ? "/championship.html" : relative));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    missing.push(relative);
    res.writeHead(404);
    res.end();
    return;
  }
  const size = fs.statSync(file).size;
  res.writeHead(200, { "Content-Type": mime[path.extname(file).toLowerCase()] || "application/octet-stream", "Content-Length": size, "Cache-Control": "no-cache" });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({
    headless: true,
    args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])]
  });
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "zh-TW" });
  await context.route("**/*", route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  await context.addInitScript(({ PREFS }) => {
    if (!localStorage.getItem(PREFS)) localStorage.setItem(PREFS, JSON.stringify({ bgmVolume: 0, sfxVolume: 0, reducedMotion: "off" }));
  }, { PREFS });

  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  page.on("pageerror", e => pageErrors.push(e.message));
  page.on("console", m => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300)); });

  try {
    // 1. Verify privacy.html (zero scripts, 6 locales, policy version)
    await page.goto(`${base}privacy.html#zh-Hant`, { waitUntil: "networkidle" });
    const privacyCheck = await page.evaluate(() => ({
      scripts: document.querySelectorAll("script").length,
      text: document.body.innerText,
      locales: ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"].filter(id => Boolean(document.getElementById(id)))
    }));
    assert.equal(privacyCheck.scripts, 0, "privacy.html must contain zero scripts");
    assert.deepEqual(privacyCheck.locales, ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]);
    assert.match(privacyCheck.text, /2026-12-p03/);
    assert.match(privacyCheck.text, /nexuslink1321@gmail\.com/);

    // 2. Verify ops-console.html strict empty state ("尚無數據")
    await page.goto(`${base}ops-console.html`, { waitUntil: "networkidle" });
    const emptyOps = await page.evaluate(() => {
      const ids = [
        "kpi-new-players", "kpi-active-players", "kpi-dau", "kpi-wau", "kpi-sessions", "kpi-events",
        "kpi-first-session-median", "kpi-tutorial-rate", "kpi-capture-rate", "kpi-evolution-rate",
        "kpi-battle-rate", "kpi-core-loop-rate", "kpi-d1-retention", "kpi-d7-retention",
        "kpi-crash-rate", "kpi-save-error-rate", "kpi-feedback-count", "kpi-feedback-avg"
      ];
      return Object.fromEntries(ids.map(id => [id, document.getElementById(id)?.textContent?.trim()]));
    });
    for (const [id, text] of Object.entries(emptyOps)) {
      assert.equal(text, "尚無數據", `ops-console empty state ${id} must show 尚無數據, got ${text}`);
    }

    // 3. Load championship.html?analyticsDebug=1&friends=0 and verify opt-in consent on ENTER_GAME
    await page.goto(`${base}championship.html?analyticsDebug=1&friends=0`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelector("#cm-login")?.disabled === false);
    await page.locator("#cm-opening-film video").evaluateAll(videos => { for (const v of videos) v.playbackRate = 8; });
    await page.waitForFunction(() => { const f = document.querySelector("#cm-opening-film"); return !f || f.hidden; }, null, { timeout: 55000 });
    await page.locator("#cm-login").click();

    // Consent dialog must appear with policy link
    const consentDialog = page.locator('dialog.cm-dialog[data-variant="analytics-consent"][open]');
    await consentDialog.waitFor({ state: "visible" });
    const policyHref = await consentDialog.locator('a[data-action="analytics-policy"]').getAttribute("href");
    assert.match(String(policyHref), /privacy\.html#zh-Hant/);

    // Grant consent
    await consentDialog.locator('button[data-action="allow"]').click();
    await consentDialog.waitFor({ state: "detached" });

    // Verify analytics_consent + game_open emitted
    const afterConsent = await page.evaluate(() => window.__CHAMPIONSHIP_ANALYTICS_DEBUG__.events().map(e => e.name));
    assert.ok(afterConsent.includes("analytics_consent"), "analytics_consent emitted");
    assert.ok(afterConsent.includes("game_open"), "game_open emitted");

    // 4. Open Title Settings -> 資料與帳號: test invalid JSON import, analytics switch, and anonymous feedback
    await page.locator("#cm-title-settings").evaluate((key) => key.click());
    await page.locator("dialog.cm-settings[open]").waitFor({ state: "visible" });
    await page.locator('dialog.cm-settings button[data-category="data"]').click();

    // Analytics switch is on & policy link visible
    const analyticsToggle = page.locator('dialog.cm-settings input[data-action="analytics-toggle"]');
    assert.equal(await analyticsToggle.isChecked(), true);
    assert.equal(await page.locator('dialog.cm-settings a[data-action="analytics-policy"]').count(), 1);

    // Invalid JSON backup file is rejected cleanly without crashing
    const fileInput = page.locator('dialog.cm-settings input[data-action="import-backup-input"]');
    await fileInput.setInputFiles({
      name: "bad-save.json",
      mimeType: "application/json",
      buffer: Buffer.from("{not valid json", "utf8")
    });
    await page.waitForFunction(() =>
      [...document.querySelectorAll('dialog.cm-settings [role="status"]')].some(el => !el.hidden && el.textContent.includes("不是有效"))
    );

    // Anonymous Playtest Feedback modal
    await page.locator('dialog.cm-settings button[data-action="playtest-feedback"]').click();
    const fbDialog = page.locator('dialog.cm-dialog[data-variant="playtest-feedback"][open]');
    await fbDialog.waitFor({ state: "visible" });
    await fbDialog.locator('button[data-rating="4"]').click();
    await fbDialog.locator('button[data-category="ui"]').click();
    await fbDialog.locator('textarea[data-field="feedback-note"]').fill("Phase 01 瀏覽器驗收回饋");
    await fbDialog.locator('button[data-action="submit"]').click();
    // Thank-you confirmation dialog appears
    await fbDialog.locator('button[data-action="close"]').click();
    await fbDialog.waitFor({ state: "detached" });

    // Close Settings
    await page.locator("dialog.cm-settings .cm-settings__close").click();
    await page.locator("dialog.cm-settings[open]").waitFor({ state: "detached" });

    // 5. Start New Game through opening (egg selection + naming -> ranch)
    await playOpening(page, { trainerName: "測試員", eggName: "星芽", tutorial: "decline", goals: "keep" });
    await page.waitForSelector("#cm-root:not([hidden])");

    // Capture real debug export + stored save for local backup round-trip
    const captured = await page.evaluate(({ KEY }) => ({
      exportJson: window.__CHAMPIONSHIP_ANALYTICS_DEBUG__.exportJson(),
      savedText: localStorage.getItem(KEY)
    }), { KEY });
    assert.ok(captured.savedText && captured.savedText.length > 100, "canonical save written on new game");
    const parsedExport = JSON.parse(captured.exportJson);
    const names = new Set(parsedExport.events.map(e => e.name));
    assert.ok(names.has("egg_selected"), "egg_selected emitted in real browser");
    assert.ok(names.has("new_game_start"), "new_game_start emitted in real browser");
    assert.ok(names.has("feedback_submitted"), "feedback_submitted emitted in real browser");
    assert.equal(parsedExport.feedbacks.length, 1);
    assert.equal(parsedExport.feedbacks[0].rating, 4);
    assert.equal(parsedExport.feedbacks[0].category, "ui");

    // 6. Real disaster-recovery test: wipe browser storage (simulating cleared cache / new device),
    //    reopen Title Settings -> 資料與帳號 -> import local JSON backup -> confirm -> reload -> Continue enabled!
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.goto(`${base}championship.html?friends=0`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelector("#cm-login")?.disabled === false);
    await page.locator("#cm-opening-film video").evaluateAll(videos => { for (const v of videos) v.playbackRate = 8; });
    await page.waitForFunction(() => { const f = document.querySelector("#cm-opening-film"); return !f || f.hidden; }, null, { timeout: 55000 });
    await page.locator("#cm-title-settings").evaluate((key) => key.click());
    await page.locator("dialog.cm-settings[open]").waitFor({ state: "visible" });
    await page.locator('dialog.cm-settings button[data-category="data"]').click();
    const reloadPromise = page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 });
    await page.locator('dialog.cm-settings input[data-action="import-backup-input"]').setInputFiles({
      name: "championship-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(captured.savedText, "utf8")
    });
    const confirmDialog = page.locator("dialog.cm-dialog[open]");
    await confirmDialog.waitFor({ state: "visible" });
    await confirmDialog.locator('button[data-action="apply"]').click();
    await reloadPromise;
    await page.waitForFunction(() => document.querySelector("#cm-login")?.disabled === false);
    await page.locator("#cm-opening-film video").evaluateAll(videos => { for (const v of videos) v.playbackRate = 8; });
    await page.waitForFunction(() => { const f = document.querySelector("#cm-opening-film"); return !f || f.hidden; }, null, { timeout: 55000 });
    await page.locator("#cm-login").click();
    const afterImport = await page.evaluate(({ KEY }) => ({
      present: Boolean(localStorage.getItem(KEY)),
      continueReady: document.getElementById("cm-continue")?.disabled === false && document.getElementById("cm-continue")?.hidden === false
    }), { KEY });
    assert.equal(afterImport.present, true, "imported save persists across reload");
    assert.equal(afterImport.continueReady, true, "Continue button is enabled immediately after importing backup JSON");

    // 7. Feed the REAL browser-captured JSON into ops-console.html and verify KPI rendering
    await page.goto(`${base}ops-console.html`, { waitUntil: "networkidle" });
    const opsAfterLoad = await page.evaluate((jsonText) => {
      const dataset = JSON.parse(jsonText);
      window.__CHAMPIONSHIP_OPS_CONSOLE__.loadDataset(dataset);
      return {
        newPlayers: document.getElementById("kpi-new-players")?.textContent?.trim(),
        events: document.getElementById("kpi-events")?.textContent?.trim(),
        fbCount: document.getElementById("kpi-feedback-count")?.textContent?.trim(),
        fbAvg: document.getElementById("kpi-feedback-avg")?.textContent?.trim(),
        last: window.__CHAMPIONSHIP_OPS_CONSOLE__.lastDashboard()
      };
    }, captured.exportJson);
    assert.equal(opsAfterLoad.newPlayers, "1");
    assert.equal(opsAfterLoad.fbCount, "1");
    assert.equal(opsAfterLoad.fbAvg, "4.00 / 5.0");
    assert.ok(opsAfterLoad.last.overview.total_events >= 4);

    assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("; ")}`);
    assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join("; ")}`);
    assert.deepEqual(missing, [], `404 requests: ${missing.join(", ")}`);

    console.log(JSON.stringify({
      status: "PLAYTEST_PHASE01_BROWSER_PASS",
      capturedEventNames: [...names].sort(),
      capturedEventCount: parsedExport.events.length,
      capturedFeedbackCount: parsedExport.feedbacks.length,
      opsVerified: {
        newPlayers: opsAfterLoad.newPlayers,
        events: opsAfterLoad.events,
        fbCount: opsAfterLoad.fbCount,
        fbAvg: opsAfterLoad.fbAvg
      }
    }, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => {
  console.error("PLAYTEST_PHASE01_BROWSER_FAIL", error);
  process.exit(1);
});
