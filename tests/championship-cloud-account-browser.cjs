// Accounts and cloud saves end to end (Owner 2026-12-16), in a real browser with the
// shipped Supabase library. The cloud is faked at the network: every request to the
// project host is answered here with the migration's rules, so no real project is
// touched and two "devices" (browser contexts) share one account.
//
//   CHAMPIONSHIP_QA_URL=http://127.0.0.1:8761/championship.html node tests/championship-cloud-account-browser.cjs
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium, devices } = require("playwright");
const opening = require("./championship-browser-opening.cjs");
const { HOST, createFakeOnlineProject } = require("./lib/fakeOnlineProject.cjs");
const WT = path.resolve(__dirname, "..");
const URL_ = process.env.CHAMPIONSHIP_QA_URL;
if (!URL_) throw new Error("Set CHAMPIONSHIP_QA_URL to an isolated QA server");
if (new URL(URL_).port === "8732") throw new Error("Refusing the Owner save origin 8732");
const OUT = process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT ?? path.join(WT, ".tmp/browser-qa/cloud-account");
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const note = (step, ok, detail = "") => { results.push({ step, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${step}${detail ? ` — ${detail}` : ""}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(check, ms = 15000) { const end = Date.now() + ms; for (;;) { const value = await check(); if (value) return value; if (Date.now() > end) return value; await sleep(150); } }

const { cloud, handle, row } = createFakeOnlineProject();
async function qaSave({ name, saveId, bits }) {
  const save = await import(pathToFileURL(path.join(WT, "src/championship/app/championshipStandaloneSave.js")).href);
  const parsed = JSON.parse(fs.readFileSync(path.join(WT, "qa/championship-full-qa-save.json"), "utf8").trim());
  parsed.progression.nativeOpening = { version: 1, trainerName: name, tutorialStep: null };
  parsed.flags.saveId = saveId; if (bits) parsed.shop.bits = bits;
  return save.serializeChampionshipModernSave(save.deserializeChampionshipModernSave(JSON.stringify(parsed)));
}
const errors = [];
async function device(browser, label, save, config = { url: HOST, anonKey: "sb_publishable_fake", accountFeaturesEnabled: true, oauthProviders: ["google"] }) {
  const context = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 375, height: 812 }, screen: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  await context.route(`${HOST}/**`, handle);
  if (config) await context.addInitScript(value => { window.__CHAMPIONSHIP_SUPABASE_CONFIG__ = value; }, config);
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(`${label} pageerror: ${error.message}`));
  page.on("console", message => { if (message.type() === "error" && !/ERR_INTERNET_DISCONNECTED|WebSocket connection to 'wss:\/\/abcdefghijklmnopqrst/.test(message.text()) && !message.location().url.includes("/realtime/v1/api/broadcast")) errors.push(`${label} console: ${message.text()}`); });
  await page.goto(URL_, { waitUntil: "networkidle" });
  await page.evaluate(text => { localStorage.clear(); sessionStorage.clear(); if (text) localStorage.setItem("championshipModernSave:v1", text); }, save);
  await page.reload({ waitUntil: "networkidle" });
  if (save) await enter(page);
  return { page, label, shot: name => page.screenshot({ path: path.join(OUT, `${label}-${name}.png`) }) };
}
/** The page came back (a login, a reload): the game resumes the ranch by itself or shows its title. */
async function settle(page) {
  await page.waitForLoadState("networkidle");
  const where = await until(() => page.evaluate(() => document.querySelector("[data-screen='RAISING_HOME']") ? "ranch" : document.querySelector("#cm-login")?.offsetParent ? "title" : null).catch(() => null), 30000);
  await sleep(1500);
  if (where === "title" && !(await page.locator("[data-screen='RAISING_HOME']").count())) await enter(page); else await page.waitForSelector("[data-screen='RAISING_HOME']", { timeout: 30000 });
}
async function enter(page) { await opening.startGame(page, { continueGame: true }); await page.waitForSelector("[data-screen='RAISING_HOME']", { timeout: 60000 }); await sleep(1200); }
async function openMenu(page) { await page.locator('.cm-toolbar__cell[data-menu-id="SYSTEM"]').click(); await page.waitForSelector('.cm-toolbar__menu[data-menu-id="SYSTEM"]:not([hidden])', { timeout: 10000 }); }
async function openAccount(page) { await openMenu(page); await page.locator(".cm-passport-strip__more").click(); await page.waitForSelector(".cm-settings .cm-passport", { timeout: 15000 }); await sleep(500); }
/** Leaving the page: the game writes its save, and a linked account sends it on. */
async function hidePage(page) { await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange")); }); }
const stored = page => page.evaluate(() => localStorage.getItem("championshipModernSave:v1"));
const saveId = text => { try { return JSON.parse(text).flags.saveId; } catch { return null; } };
const PHONE_GAME = "sv1-22222222222222222222222222222222";
const dialog = (page, variant = "") => page.locator(`dialog.cm-dialog[open]${variant}`);
const visibleButtons = page => page.evaluate(() => [...document.querySelectorAll(".cm-settings .cm-passport button")].filter(b => b.offsetParent).map(b => b.dataset.onlineAction));
async function step(name, shot, task) { try { await task(); } catch (error) { note(name, false, error.message.split("\n")[0]); await shot?.("fail").catch(() => {}); } }

(async () => {
  const browser = await chromium.launch();
  // 0. What ships while accounts are closed.
  const closed = await device(browser, "closed", await qaSave({ name: "阿光", saveId: "sv1-11111111111111111111111111111111" }), null);
  await step("closed build", closed.shot, async () => {
    await openAccount(closed.page); await closed.page.evaluate(() => document.querySelector(".cm-settings .cm-passport").scrollIntoView({ block: "center" })); await sleep(300); await closed.shot("account");
    const keys = await visibleButtons(closed.page), text = await closed.page.locator(".cm-settings .cm-passport").innerText();
    note("accounts closed: one plain sentence, no backup key", keys.join() === "copy" && /還沒開放/.test(text) && /\d{3} \d{3} \d{3}/.test(text), `${keys.join()} | ${text.replace(/\s+/g, " ")}`);
  });
  await closed.page.context().close();

  // 1. Phone: look, link Google, first backup.
  const phone = await device(browser, "phone", await qaSave({ name: "阿光", saveId: "sv1-22222222222222222222222222222222" }));
  await step("phone links", phone.shot, async () => {
    await openAccount(phone.page); await phone.page.evaluate(() => document.querySelector(".cm-settings .cm-passport").scrollIntoView({ block: "start" })); await sleep(300); await phone.shot("guest-account");
    note("looking at the account page signs nobody in", cloud.log.length === 0, cloud.log.join());
    const keys = await visibleButtons(phone.page);
    note("only the Google login is offered", keys.includes("bind-google") && !keys.includes("bind-facebook") && !keys.includes("bind-discord") && !keys.includes("bindEmail") && !keys.includes("signInEmail"), keys.join());
    await phone.page.locator('.cm-settings .cm-passport [data-online-action="bind-google"]').click();
    await phone.page.waitForURL(url => url.searchParams.has("cm_link") || url.searchParams.has("code"), { timeout: 20000 }).catch(() => {});
    await settle(phone.page);
    await until(() => row()?.serverRevision >= 1); await sleep(600); await phone.shot("linked");
    note("linking makes the first cloud backup", row()?.serverRevision >= 1 && saveId(row().payload) === saveId(await stored(phone.page)), `rev ${row()?.serverRevision} url ${phone.page.url()}`);
    await openAccount(phone.page); await phone.page.evaluate(() => document.querySelector(".cm-settings .cm-passport").scrollIntoView({ block: "start" })); await sleep(500); await phone.shot("linked-account");
    const text = await phone.page.locator(".cm-settings .cm-passport").innerText();
    note("the page says linked and synced", /已同步/.test(text) && /已綁定/.test(text), text.replace(/\s+/g, " ").slice(0, 160));
    await phone.page.locator(".cm-settings__close:visible").first().click(); await sleep(500);
  });
  await step("auto backup", phone.shot, async () => {
    const before = row().serverRevision; await hidePage(phone.page); await until(() => row().serverRevision > before);
    note("leaving the page saves and backs up by itself", row().serverRevision > before && row().payload === await stored(phone.page), `rev ${row().serverRevision}`);
  });

  // 2. A new device signs in from the title: the same progress, no question, no new game first.
  const laptop = await device(browser, "laptop", null);
  await step("a new device signs in from the title", laptop.shot, async () => {
    await laptop.page.locator("#cm-login").click(); await laptop.page.locator("#cm-title-account").waitFor({ timeout: 10000 }); await sleep(500); await laptop.shot("title-signin");
    await laptop.page.locator("#cm-title-account button").first().click();
    await laptop.page.waitForURL(url => url.searchParams.has("code") || url.searchParams.has("cm_link"), { timeout: 20000 }).catch(() => {});
    await until(async () => saveId(await stored(laptop.page).catch(() => null)) === PHONE_GAME);
    note("signing in on a new device brings the account's progress", saveId(await stored(laptop.page)) === PHONE_GAME && !(await dialog(laptop.page).count()));
    const before = row().serverRevision;
    await enter(laptop.page); await until(() => row().serverRevision > before);
    note("going on there takes the account over", row().serverRevision > before && saveId(row().payload) === PHONE_GAME && !(await dialog(laptop.page).count()), `rev ${before} -> ${row().serverRevision}`);
    await laptop.shot("same-progress");
  });

  // 3. The phone is still open: it stops, and one key brings the newest progress.
  await step("the first device is told", phone.shot, async () => {
    const before = row().serverRevision;
    await phone.page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await sleep(10500);
    await phone.page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange")); });
    await dialog(phone.page).waitFor({ timeout: 15000 }); await sleep(400); await phone.shot("played-elsewhere");
    note("the device left open says the account is played elsewhere", await dialog(phone.page).locator('[data-action="here"]').count() === 1 && row().serverRevision === before, `rev ${before} -> ${row().serverRevision}`);
    const newest = row().payload;
    await phone.page.locator('dialog.cm-dialog[open] [data-action="here"]').click(); await phone.page.waitForLoadState("load"); await settle(phone.page);
    await until(() => row().serverRevision > before);
    note("continuing there loads the newest progress without a question", saveId(await stored(phone.page)) === saveId(newest) && row().serverRevision > before && !(await dialog(phone.page).count()), `rev ${row().serverRevision}`);
  });

  // 3a. A new device with no game types a transfer code. The only place it can is the title's settings
  // (Owner's new-player test 2026-12-18: this ended in "CHAMPIONSHIP_SAVE_SESSION_NOT_OWNED").
  const fresh = await device(browser, "fresh", null);
  await step("transfer code typed at the title", fresh.shot, async () => {
    await openAccount(phone.page); await phone.page.locator('.cm-settings .cm-passport [data-online-action="transferCode"]').click();
    const code = await until(() => phone.page.evaluate(() => document.querySelector(".cm-settings .cm-passport [data-transfer-code]")?.dataset.transferCode ?? null));
    await phone.page.locator(".cm-settings__close:visible").first().click();
    note("the played device shows a transfer code", /^[0-9A-Z]{3}-[0-9A-Z]{3}$/.test(String(code)), String(code));
    await fresh.page.locator("#cm-title-settings").evaluate((key) => key.click()); await fresh.page.locator(".cm-settings__category", { hasText: "資料與帳號" }).click();
    await fresh.page.locator('.cm-settings .cm-passport [data-online-action="redeemCode"]').click();
    await fresh.page.locator(".cm-settings .cm-passport form input").fill(String(code).toLowerCase()); await fresh.shot("code-typed");
    await fresh.page.locator('.cm-settings .cm-passport form button[type="submit"]').click();
    const asks = dialog(fresh.page).locator('[data-action="remote"]');
    await until(async () => saveId(await stored(fresh.page).catch(() => null)) === PHONE_GAME || await asks.count() > 0);
    if (await asks.count()) await asks.click();
    await until(async () => saveId(await stored(fresh.page).catch(() => null)) === PHONE_GAME);
    const said = await fresh.page.locator(".cm-settings .cm-passport .cm-online__status").innerText().catch(() => "");
    note("a new device at the title receives the progress", saveId(await stored(fresh.page).catch(() => null)) === PHONE_GAME && !/NOT_OWNED|無法還原/.test(said), said);
    await fresh.page.waitForLoadState("load"); await settle(fresh.page);
    note("and plays on from it", await fresh.page.locator("[data-screen='RAISING_HOME']").count() === 1 && saveId(await stored(fresh.page)) === PHONE_GAME);
  });
  await fresh.page.context().close();

  // 3b. A device with a different game of its own: the one case that asks.
  const other = await device(browser, "other", await qaSave({ name: "新手", saveId: "sv1-33333333333333333333333333333333", bits: 321 }));
  await step("another game on the device", other.shot, async () => {
    const before = row().payload;
    await openAccount(other.page); await other.page.locator('.cm-settings .cm-passport [data-online-action="bind-google"]').click();
    await dialog(other.page, '[data-variant="arbiter"]').waitFor({ timeout: 45000 }); await sleep(500); await other.shot("chooser");
    note("a different game on the device asks before anything is replaced", row().payload === before && saveId(await stored(other.page)) === "sv1-33333333333333333333333333333333");
    await other.page.locator('dialog.cm-dialog[open] [data-action="remote"]').click(); await settle(other.page);
    note("choosing the account loads it", saveId(await stored(other.page)) === PHONE_GAME);
  });
  await other.page.context().close();

  // 3c. A friend's room: one opens it, the other types the number, both watch the same battle.
  const host = await device(browser, "host", await qaSave({ name: "阿光", saveId: "sv1-44444444444444444444444444444444" }));
  const guest = await device(browser, "guest", await qaSave({ name: "小明", saveId: "sv1-55555555555555555555555555555555" }));
  await step("room battle", host.shot, async () => {
    for (const side of [host, guest]) { await openMenu(side.page); await side.page.locator('[data-entry-id="battle"]').first().click(); await side.page.waitForSelector(".cm-vs5-cube__face", { state: "attached", timeout: 20000 }); await sleep(1500);
      await side.page.locator('.cm-vs5-cube__face[data-face-id="LINK_BATTLE"]').dispatchEvent("click"); await side.page.locator('[data-online-panel="room"]').waitFor({ timeout: 10000 }); await sleep(600); }
    await host.shot("room");
    note("the room page has no code exchange", await host.page.locator(".cm-vs5-manual-exchange, .cm-vs5-link-code, .cm-vs5-password-input, .cm-online__friendspar").count() === 0 && await host.page.locator('.cm-vs5-cube__face[data-face-id="PASSWORD_BATTLE"]:not([aria-disabled="true"]):not(:disabled)').count() === 0);
    await host.page.locator('[data-online-action="createRoom"]').click(); await host.page.locator(".cm-online__roomcode:visible").waitFor({ timeout: 15000 }); await sleep(300); await host.shot("room-open");
    await guest.page.locator(".cm-online__input--code").fill("4821"); await guest.page.locator('[data-online-action="joinRoom"]').click();
    for (const side of [host, guest]) await side.page.waitForSelector("[data-screen='BATTLE_FIELD']", { timeout: 60000 });
    await sleep(6000); await host.shot("battle"); await guest.shot("battle");
    note("both devices enter the battle", true);
    const done = await until(() => [...cloud.rooms.values()][0]?.status === "finished" || [...cloud.rooms.values()][0]?.status === "disputed", 240000);
    await sleep(1500); await host.shot("result"); await guest.shot("result");
    const match = [...cloud.rooms.values()][0];
    note("both devices report the same winner", done && match.status === "finished", JSON.stringify({ status: match.status, host: match.results.host, guest: match.results.guest }));
  });
  await host.page.context().close(); await guest.page.context().close();

  // 4. Friends by number, and a lost network.
  await step("friend by number", laptop.shot, async () => {
    await laptop.page.reload({ waitUntil: "networkidle" }); await settle(laptop.page);
    await openMenu(laptop.page); await laptop.page.locator('.cm-toolbar__entry[data-entry-id="friends"], [data-social-id="friends"]').first().click();
    const drawer = laptop.page.locator('dialog[data-variant="friends"][open]'); await drawer.waitFor({ timeout: 10000 }); await sleep(800);
    await drawer.locator("input").fill("482 916-035"); await laptop.shot("friends"); await drawer.locator('button[type="submit"]').click(); await sleep(900);
    note("a friend is added by nine digits, spaces or not", cloud.log.some(line => line === 'send_friend_request {"p_code":"482916035"}'), await drawer.locator(".cm-online__status").innerText());
    await laptop.page.locator('dialog[data-variant="friends"][open] [data-action="close"]').click(); await sleep(400);
  });
  await step("lost network", laptop.shot, async () => {
    const before = row().serverRevision; await openAccount(laptop.page); cloud.down = true;
    await laptop.page.locator('.cm-settings .cm-passport [data-online-action="backupNow"]').click();
    const status = await until(async () => { const text = await laptop.page.locator(".cm-settings .cm-passport .cm-online__status").innerText(); return /失敗|中斷/.test(text) && text; });
    await laptop.shot("lost-network"); cloud.down = false;
    note("without a connection the page says it failed", Boolean(status) && row().serverRevision === before, String(status));
  });
  // 4b. 連線對戰 is one door (Owner 2026-12-17): with a room server set it shows 自走棋對戰 and 3v3 競技場.
  const door = await device(browser, "door", await qaSave({ name: "阿光", saveId: "sv1-44444444444444444444444444444444" }),
    { url: HOST, anonKey: "sb_publishable_fake", accountFeaturesEnabled: true, oauthProviders: ["google"], arenaServerUrl: "https://live.cyberpartnergame.com" });
  await door.page.context().route("https://live.cyberpartnergame.com/**", route => route.abort());
  await step("one door for online battles", door.shot, async () => {
    const page = door.page;
    await openMenu(page); await page.locator('[data-entry-id="battle"]').first().click(); await page.waitForSelector(".cm-vs5-cube__face", { state: "attached", timeout: 20000 }); await sleep(1500);
    for (let turn = 0; turn < 8; turn++) { if (await page.locator(".cm-vs5-prism__caption").getAttribute("data-face-id").catch(() => null) === "HUB_LINK") break; await page.locator(".cm-vs5-prism__turn--next").click(); await sleep(700); }
    const face = await page.locator(".cm-vs5-prism__caption").innerText().catch(() => "");
    await page.locator(".cm-vs5-prism__caption button, .cm-vs5-prism__enter").first().click(); await page.locator('[data-online-panel="link"]').waitFor({ timeout: 10000 }); await sleep(700); await door.shot("online-door");
    const cards = await page.evaluate(() => [...document.querySelectorAll("[data-online-way]")].map(key => { const r = key.getBoundingClientRect(), title = key.querySelector(".cm-online__way-title"), sub = key.querySelector(".cm-online__way-sub");
      return { way: key.dataset.onlineWay, title: title.innerText, sub: sub.innerText, w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= 0 && r.right <= innerWidth, cut: title.scrollWidth > title.clientWidth + 1 || sub.scrollWidth > sub.clientWidth + 1, art: (art => art.complete && art.naturalWidth === 512 && art.getBoundingClientRect().width >= 96)(key.querySelector("img.cm-online__way-art")) }; }));
    note("the battle menu's pillar reads 連線對戰 and opens the door itself", /連線對戰/.test(face), face.replace(/\s+/g, " "));
    note("連線對戰 shows 自走棋對戰 and 3v3 競技場", cards.length === 2 && cards[0].title === "自走棋對戰" && cards[1].title === "3v3 競技場" && !(await page.locator('[data-online-panel="room"]').count()), JSON.stringify(cards));
    note("both cards fit a 375 screen and are easy to press", cards.every(card => card.inside && !card.cut && card.art && card.h >= 88 && card.w >= 120) && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), JSON.stringify(cards.map(card => [card.w, card.h])));
    await page.locator('[data-online-way="auto"]').click(); await page.locator('[data-online-panel="room"]').waitFor({ timeout: 10000 }); await sleep(500); await door.shot("online-auto");
    const lobby = await page.locator('[data-online-panel="room"] .cm-online__title').innerText();
    note("自走棋對戰 opens its room lobby under that name", lobby === "自走棋對戰" && !(await page.locator('[data-online-panel="link"]').count()), lobby);
    await page.locator(".cm-vs5-action:visible", { hasText: "返回連線對戰" }).click(); await page.locator('[data-online-panel="link"]').waitFor({ timeout: 10000 }); await sleep(300);
    note("the lobby goes back to the door", !(await page.locator('[data-online-panel="room"]').count()));
    await page.locator('[data-online-way="arena"]').click(); await page.waitForSelector(".da-panel--select", { timeout: 60000 }); await sleep(900); await door.shot("online-arena");
    const keys = await page.evaluate(() => { const key = document.querySelector('.da-panel--select [data-room="enter"]'); const row = key?.parentElement; return key ? { text: key.innerText.trim(), first: row.firstElementChild === key, primary: key.classList.contains("da-btn--primary"), others: row.querySelectorAll(".da-btn--primary").length, shown: !key.hidden && key.getBoundingClientRect().height >= 40,
      lines: [...row.querySelectorAll(".da-btn")].map(item => { const range = document.createRange(); range.selectNodeContents(item); return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size; }) } : null; });
    note("3v3 競技場 opens team select with the room key first", Boolean(keys) && keys.text === "3v3 房號對戰" && keys.first && keys.primary && keys.others === 1 && keys.shown, JSON.stringify(keys));
    note("the three keys keep their names whole on a 375 screen", Boolean(keys) && keys.lines.length === 3 && keys.lines[0] <= 2 && keys.lines[1] === 1 && keys.lines[2] === 1, JSON.stringify(keys?.lines));
    await page.locator(".da-panel--select .da-actions .da-btn").last().click(); await page.locator('[data-online-panel="link"]:visible').waitFor({ timeout: 20000 }); await sleep(500);
    note("leaving the arena returns to the door", await page.locator("[data-online-way]:visible").count() === 2);
  });
  await door.page.context().close();

  // 5. Review 2026-12-17: the session ended and the next sign-in is somebody else's account: the device asks first.
  await step("another account on a linked device", laptop.shot, async () => {
    const own = cloud.google, rows = JSON.stringify(cloud.row), SESSION = "championshipModernSave:onlineSession:v1";
    await laptop.page.evaluate(key => { const map = JSON.parse(localStorage.getItem(key)); delete map.entries["championship-online"]; localStorage.setItem(key, JSON.stringify(map)); }, SESSION);
    cloud.google = null; // the Google account chosen next belongs to another player
    await laptop.page.reload({ waitUntil: "networkidle" }); await settle(laptop.page);
    await openAccount(laptop.page);
    const keys = await visibleButtons(laptop.page);
    note("a device whose session ended offers its own account's login", keys.includes("bind-google"), keys.join());
    await laptop.page.locator('.cm-settings .cm-passport [data-online-action="bind-google"]').click();
    await dialog(laptop.page, '[data-variant="other-account"]').waitFor({ timeout: 45000 }); await sleep(400); await laptop.shot("other-account");
    note("another account asks before anything is read or sent", JSON.stringify(cloud.row) === rows && cloud.google !== own, await dialog(laptop.page).innerText().then(text => text.replace(/\s+/g, " ").slice(0, 120)));
    await laptop.page.locator('dialog.cm-dialog[open] [data-action="back"]').click(); await sleep(1500);
    const kept = await laptop.page.evaluate(key => JSON.parse(JSON.parse(localStorage.getItem(key)).entries["championship-cloud-account"]), SESSION);
    const signedIn = await laptop.page.evaluate(key => Object.hasOwn(JSON.parse(localStorage.getItem(key)).entries, "championship-online"), SESSION);
    note("going back keeps the old account and ends the new session", kept.userId === own && kept.linked === true && !signedIn && JSON.stringify(cloud.row) === rows, JSON.stringify(kept));
    await settle(laptop.page);
  });
  const wide = await laptop.page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  note("no sideways overflow at 375", !wide);
  const keys = await laptop.page.evaluate(() => Object.keys(localStorage).sort());
  note("storage keys stay the product's", keys.every(k => k.startsWith("championship")), keys.join());
  note("no page errors", errors.length === 0, errors.slice(0, 6).join(" || "));
  fs.writeFileSync(path.join(OUT, "qa-results.json"), JSON.stringify({ results, errors, log: cloud.log }, null, 2));
  await browser.close();
  process.exitCode = results.every(r => r.ok) ? 0 : 1;
})().catch(error => { console.error(error); process.exit(2); });
