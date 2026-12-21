// One account in every mode (Owner 2026-12-17: 3v3 Data Arena and the world map are part of it), in a real browser
// against the stand-in project: what a 3v3 match and a world map trip leave in the save reaches the account and the next
// device, and a device left open inside either mode is told when the account went on elsewhere.
//
//   CHAMPIONSHIP_QA_URL=http://127.0.0.1:8761/championship.html node tests/championship-cloud-modes-browser.cjs
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const opening = require("./championship-browser-opening.cjs");
const { HOST, createFakeOnlineProject } = require("./lib/fakeOnlineProject.cjs");
const WT = path.resolve(__dirname, "..");
const URL_ = process.env.CHAMPIONSHIP_QA_URL;
if (!URL_) throw new Error("Set CHAMPIONSHIP_QA_URL to an isolated QA server");
if (new URL(URL_).port === "8732") throw new Error("Refusing the Owner save origin 8732");
const OUT = process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT ?? path.join(WT, ".tmp/browser-qa/cloud-modes");
fs.mkdirSync(OUT, { recursive: true });
const QA_URL = `${URL_}?arenaQa=1&arenaSeed=19`;
const { cloud, handle, row } = createFakeOnlineProject();
const results = [], errors = [];
const note = (step, ok, detail = "") => { results.push({ step, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${step}${detail ? ` — ${detail}` : ""}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(check, ms = 20000) { const end = Date.now() + ms; for (;;) { const value = await check(); if (value) return value; if (Date.now() > end) return value; await sleep(150); } }
const progression = text => { try { return JSON.parse(text).progression; } catch { return {}; } };

async function device(browser, label, save) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await context.route(`${HOST}/**`, handle);
  await context.addInitScript(value => { window.__CHAMPIONSHIP_SUPABASE_CONFIG__ = value; }, { url: HOST, anonKey: "sb_publishable_fake", accountFeaturesEnabled: true, oauthProviders: ["google"] });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(`${label} pageerror: ${error.message}`));
  await page.goto(QA_URL, { waitUntil: "networkidle" });
  await page.evaluate(text => { localStorage.clear(); sessionStorage.clear(); if (text) localStorage.setItem("championshipModernSave:v1", text); }, save);
  await page.reload({ waitUntil: "networkidle" });
  return { page, shot: name => page.screenshot({ path: path.join(OUT, `${label}-${name}.png`) }) };
}
async function enter(page) { await opening.startGame(page, { continueGame: true }); await page.waitForSelector("[data-screen='RAISING_HOME']", { timeout: 60000 }); await sleep(1000); }
/** A login comes back without the page's own query: open the game again with the arena's observation hooks. */
async function reopen(page) {
  await page.waitForLoadState("networkidle"); await page.goto(QA_URL, { waitUntil: "networkidle" }); await sleep(2500);
  const ready = () => page.evaluate(() => document.querySelector("[data-screen='RAISING_HOME'], [data-screen='BATTLE_SELECT']") ? "game" : document.querySelector("#cm-login")?.offsetParent ? "title" : null).catch(() => null);
  if (await until(ready, 30000) === "title") await enter(page);
  if (await page.locator("#cm-root[data-active-screen='BATTLE_SELECT']").count() === 0) await openBattleMenu(page);
}
async function signInFromTitle(page) {
  await page.locator("#cm-login").click(); await page.locator("#cm-title-account button").first().click();
  await page.waitForURL(url => url.searchParams.has("code") || url.searchParams.has("cm_link"), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState("networkidle");
}
async function openBattleMenu(page) { await page.click('button[data-menu-id="SYSTEM"]'); await page.click('[data-entry-id="battle"]'); await page.waitForSelector('#cm-root[data-active-screen="BATTLE_SELECT"]'); await sleep(600); }
async function openArena(page) { await page.locator("#cm-data-arena").dispatchEvent("click"); await page.waitForSelector(".da-panel--select", { timeout: 30000 }); await sleep(600); }
async function startFight(page) {
  await page.click(".da-panel--select .da-btn--primary");
  await until(() => page.evaluate(() => Boolean(document.querySelector(".da-panel--brief") || window.__dataArenaQA?.snapshot()?.tournament)));
  if (await page.locator(".da-panel--brief .da-btn--primary").isVisible()) await page.click(".da-panel--brief .da-btn--primary");
  await page.waitForFunction(() => window.__dataArenaQA?.snapshot()?.tournament?.status === "FIGHT", null, { timeout: 60000 });
}
async function winFight(page) {
  for (let i = 0; i < 60 && await page.evaluate(() => window.__dataArenaQA?.state()) !== "RESULT"; i++) { await page.evaluate(() => { const s = __dataArenaQA.snapshot(); if (s?.tournament?.status === "FIGHT") __dataArenaQA.endRelayWave(); }); await sleep(1000); }
}
async function startTrip(page) {
  await page.locator('.cm-vs5-cube__face[data-face-id="WORLD_MAP"]').dispatchEvent("click"); await page.waitForSelector(".wm-root", { timeout: 40000 }); await sleep(1500);
  // The first visit asks which tamer walks; after that the pick opens at the partners.
  const looks = page.locator(".wm-root").getByText("確定", { exact: true }); if (await looks.count() && await looks.first().isVisible()) { await looks.first().click(); await sleep(800); }
  await page.locator(".wm-pick__list button").first().click({ timeout: 40000 }); await page.waitForSelector(".wm-hud:not([hidden])", { timeout: 90000 }); await sleep(3000);
}
const hide = page => page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
const show = page => page.evaluate(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
/** Another device went on with the account: the cloud copy is newer than anything this page sent. */
function playedElsewhere(change) {
  const current = row(), save = JSON.parse(current.payload); save.shop.bits = 4321 + current.serverRevision; change?.(save);
  const payload = JSON.stringify(save);
  Object.assign(current, { payload, serverRevision: current.serverRevision + 1, contentSha256: require("node:crypto").createHash("sha256").update(payload).digest("hex"), updatedAt: new Date().toISOString(), deviceLabel: "desktop" });
}
async function toldInside(side, mode, root) {
  const before = row().serverRevision;
  await hide(side.page); await sleep(10500); const sent = row().serverRevision;
  playedElsewhere();
  await show(side.page);
  const told = side.page.locator('dialog.cm-dialog[open] [data-action="here"]');
  await told.waitFor({ timeout: 20000 }).catch(() => {}); await sleep(400); await side.shot(`${mode}-elsewhere`);
  const open = await told.count() === 1 && await side.page.locator(root).count() > 0;
  const reachable = open && await told.evaluate(n => { const r = n.getBoundingClientRect(); return n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) && r.bottom <= innerHeight && r.right <= innerWidth; });
  note(`${mode}: a device left open is told, and the key can be pressed`, open && reachable, `rev ${before} -> ${sent}`);
  const newest = row().payload;
  await told.click(); await side.page.waitForLoadState("load");
  await until(async () => { const text = await side.page.evaluate(() => localStorage.getItem("championshipModernSave:v1")).catch(() => null); return JSON.parse(text ?? "{}").flags?.saveId === JSON.parse(newest).flags.saveId && await side.page.evaluate(() => document.querySelector("[data-screen='RAISING_HOME']") || document.querySelector("#cm-login")?.offsetParent).catch(() => null); }, 40000);
  await sleep(2500); await side.shot(`${mode}-after`);
}
async function step(name, side, task) { try { await task(); } catch (error) { note(name, false, error.message.split("\n")[0]); await side?.shot("fail").catch(() => {}); } }

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const save = JSON.parse(fs.readFileSync(path.join(WT, "qa/championship-full-qa-save.json"), "utf8").trim());
  save.flags.saveId = "sv1-66666666666666666666666666666666"; save.progression.nativeOpening = { version: 1, trainerName: "阿光", tutorialStep: null };
  const phone = await device(browser, "phone", JSON.stringify(save));
  await step("phone signs in", phone, async () => {
    await enter(phone.page); await phone.page.click('button[data-menu-id="SYSTEM"]'); await phone.page.locator(".cm-passport-strip__more").click();
    await phone.page.locator('.cm-settings .cm-passport [data-online-action="bind-google"]').click();
    await until(() => row()?.serverRevision >= 1, 45000);
    note("the phone's game is the account's", row()?.serverRevision >= 1);
    await sleep(1500); await reopen(phone.page);
  });

  // 1. A 3v3 win: rank, team and record are in the save and go to the account by themselves.
  let rank = null;
  await step("3v3 on the phone", phone, async () => {
    await openArena(phone.page); await startFight(phone.page); await sleep(1500); await phone.shot("3v3"); await winFight(phone.page); await sleep(1500); await phone.shot("3v3-result");
    await until(async () => (rank = progression(await phone.page.evaluate(() => localStorage.getItem("championshipModernSave:v1"))).arenaRecord?.rank ?? null), 15000);
    note("a 3v3 win writes the rank into the save", rank?.rp > 0, JSON.stringify(rank));
    await hide(phone.page); await until(() => progression(row()?.payload).arenaRecord?.rank?.rp === rank?.rp); await show(phone.page);
    note("and the account has it", rank !== null && progression(row()?.payload).arenaRecord?.rank?.rp === rank.rp, `rev ${row()?.serverRevision}`);
  });

  // 2. Another device: the same rank and team in the 3v3 lobby.
  const laptop = await device(browser, "laptop", null);
  await step("3v3 lobby on the laptop", laptop, async () => {
    await signInFromTitle(laptop.page); await until(async () => Boolean(await laptop.page.evaluate(() => localStorage.getItem("championshipModernSave:v1")).catch(() => null)), 30000);
    await sleep(1500); await reopen(laptop.page);
    await openArena(laptop.page); await laptop.shot("3v3-lobby");
    const text = await laptop.page.locator(".da-panel--select").innerText();
    note("the laptop's 3v3 lobby shows the same rank points", new RegExp(`\\b${rank?.rp}\\b`).test(text), text.replace(/\s+/g, " ").slice(0, 140));
  });
  await laptop.page.context().close();

  // 3. The phone is still open, inside a live fight, then inside a world map trip.
  await step("told inside 3v3", phone, async () => {
    await reopen(phone.page); await openArena(phone.page);
    await startFight(phone.page); await sleep(1000); await toldInside(phone, "3v3", ".da-root");
  });
  await step("told inside the world map", phone, async () => {
    await reopen(phone.page);
    await startTrip(phone.page); await phone.shot("world-trip");
    await toldInside(phone, "world map", ".wm-root");
  });

  // 4. A trip given up still pays into the save, and the account gets it.
  await step("world map record", phone, async () => {
    await reopen(phone.page);
    const before = progression(row().payload).worldSurvival?.trips ?? 0;
    await startTrip(phone.page);
    await phone.page.locator('.wm-hud [data-action="leave"], .wm-btn--leave').first().click(); await sleep(1500);
    await until(async () => (progression(await phone.page.evaluate(() => localStorage.getItem("championshipModernSave:v1"))).worldSurvival?.trips ?? 0) > before, 15000);
    await hide(phone.page); await until(() => (progression(row().payload).worldSurvival?.trips ?? 0) > before);
    note("a world map trip's record reaches the account", (progression(row().payload).worldSurvival?.trips ?? 0) > before, JSON.stringify(progression(row().payload).worldSurvival ?? null));
  });
  const keys = await phone.page.evaluate(() => Object.keys(localStorage).sort());
  note("no progress is kept under a key of its own", !keys.includes("championship:evolutionPins:v1") && await phone.page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("championshipModernSave:dataArena:v1") ?? "{}")).every(key => ["schemaVersion", "kind", "settings"].includes(key))), keys.join());
  note("no page errors", errors.length === 0, errors.slice(0, 6).join(" || "));
  fs.writeFileSync(path.join(OUT, "qa-results.json"), JSON.stringify({ results, errors, log: cloud.log }, null, 2));
  await browser.close();
  process.exitCode = results.every(r => r.ok) ? 0 : 1;
})().catch(error => { console.error(error); process.exit(2); });
