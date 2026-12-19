// Two players add each other, fight and part, in a real browser at phone size (Owner 2026-12-19: 「別人加好友會不會
// 正常加好友、加了好友以後可以幹嘛」). The server is faked at the network with the migration's rules, so no real
// project is touched.
//
//   CHAMPIONSHIP_QA_URL=http://127.0.0.1:8761/championship.html node tests/championship-friends-browser.cjs
const path = require("node:path"), fs = require("node:fs"), { pathToFileURL } = require("node:url");
const { chromium, devices } = require("playwright");
const opening = require("./championship-browser-opening.cjs");
const { HOST, createFakeOnlineProject } = require("./lib/fakeOnlineProject.cjs");
const WT = path.resolve(__dirname, ".."), URL_ = process.env.CHAMPIONSHIP_QA_URL;
if (!URL_) throw new Error("Set CHAMPIONSHIP_QA_URL to an isolated QA server");
if (new URL(URL_).port === "8732") throw new Error("Refusing the Owner save origin 8732");
const OUT = process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT ?? path.join(WT, ".tmp/browser-qa/friends"); fs.mkdirSync(OUT, { recursive: true });
const results = [], errors = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const note = (step, ok, detail = "") => { results.push({ step, ok: Boolean(ok), detail }); console.log(`${ok ? "PASS" : "FAIL"} ${step}${detail ? ` — ${detail}` : ""}`); };
const { cloud, profiles, friendships, handle } = createFakeOnlineProject({ friends: true });
async function qaSave(name, saveId) {
  const save = await import(pathToFileURL(path.join(WT, "src/championship/app/championshipStandaloneSave.js")).href);
  const parsed = JSON.parse(fs.readFileSync(path.join(WT, "qa/championship-full-qa-save.json"), "utf8").trim());
  parsed.progression.nativeOpening = { version: 1, trainerName: name, tutorialStep: null }; parsed.flags.saveId = saveId;
  return save.serializeChampionshipModernSave(save.deserializeChampionshipModernSave(JSON.stringify(parsed)));
}
const DRAWER = 'dialog[data-variant="friends"][open]';
async function device(browser, label, save, width = 375, height = 812) {
  const context = await browser.newContext({ ...devices["iPhone 13"], viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 2 });
  await context.route(`${HOST}/**`, handle);
  await context.addInitScript(value => { window.__CHAMPIONSHIP_SUPABASE_CONFIG__ = value; }, { url: HOST, anonKey: "sb_publishable_fake", accountFeaturesEnabled: true, oauthProviders: [] });
  const page = await context.newPage(); page.on("pageerror", error => errors.push(`${label}: ${error.message}`));
  await page.goto(URL_, { waitUntil: "load" });
  await page.evaluate(text => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem("championshipModernSave:v1", text); }, save);
  await page.reload({ waitUntil: "load" });
  await page.addLocatorHandler(page.locator(".int-rh2-letter__ack"), async () => { await page.locator(".int-rh2-letter__ack").first().click(); });
  await opening.startGame(page, { continueGame: true }); await page.waitForSelector("[data-screen='RAISING_HOME']", { timeout: 90000 }); await sleep(1500);
  const s = { page, label, shot: name => page.screenshot({ path: path.join(OUT, `${label}-${name}.png`) }), drawer: page.locator(DRAWER),
    key: name => page.locator(`${DRAWER} [data-online-action="${name}"]`).first(), count: name => page.locator(`${DRAWER} [data-online-action="${name}"]`).count(),
    status: async () => (await page.locator(`${DRAWER} .cm-online__status:not([hidden])`).allInnerTexts())[0] ?? "",
    settle: async () => { await sleep(150); await page.waitForFunction(() => document.querySelector('dialog[data-variant="friends"]')?.dataset.busy !== "true", null, { timeout: 20000 }); } };
  s.press = async name => { await s.key(name).click(); await s.settle(); };
  s.menu = async () => { await page.locator('.cm-toolbar__cell[data-menu-id="SYSTEM"]').click(); await page.waitForSelector('.cm-toolbar__menu[data-menu-id="SYSTEM"]:not([hidden])'); };
  s.open = async () => { await s.menu(); await page.locator('[data-entry-id="friends"]').first().click(); await s.drawer.waitFor(); await s.settle(); };
  s.add = async code => { await page.locator(`${DRAWER} .cm-online__input`).fill(code); await page.locator(`${DRAWER} form button[type=submit]`).click(); await s.settle(); };
  s.until = (check, ms = 15000) => page.waitForFunction(check, null, { timeout: ms }).then(() => true, () => false);
  s.fits = () => page.evaluate(() => { const d = document.querySelector('dialog[data-variant="friends"][open]'), box = d.getBoundingClientRect(); const out = [...d.querySelectorAll("button, input, .cm-online__friend-name, .cm-online__code")].filter(n => n.offsetParent).filter(n => { const r = n.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1 || r.width < 1; }).map(n => n.dataset.onlineAction ?? n.className); return { wide: d.scrollWidth - d.clientWidth, out }; });
  return s;
}
(async () => {
  const browser = await chromium.launch({ channel: process.env.CHAMPIONSHIP_QA_CHANNEL || undefined }); let a, b;
  try {
    a = await device(browser, "A", await qaSave("測試甲", "sv1-a8888888888888888888888888888888")); b = await device(browser, "B", await qaSave("名字很長測試乙", "sv1-b9999999999999999999999999999999"), 360, 640);
    await sleep(6500); note("a device that never went online gets no account from the ranch", profiles.size === 0 && !cloud.log.some(l => l.includes("signup")), String(profiles.size));
    await a.open(); await b.open(); const [ca, cb] = [...profiles.values()].map(p => p.tamerCode);
    note("both cards carry a code, a name and a rank", [...profiles.values()].every(p => /^\d{9}$/.test(p.tamerCode) && p.tamerName && p.rankTitle), JSON.stringify([...profiles.values()].map(p => [p.tamerCode, p.tamerName, p.rankTitle])));
    await a.add("123"); note("a short code is refused", /格式/.test(await a.status()), await a.status());
    await a.add("999999999"); note("an unknown code says so", (await a.status()).length > 0, await a.status());
    await a.add(cb); note("the request is sent and can be taken back", await a.count("withdraw") === 1, await a.status()); await a.shot("01-sent");
    note("the receiver's open drawer shows it by itself", await b.until(() => document.querySelector('dialog[data-variant="friends"] [data-online-action="accept"]')), await b.status()); await b.shot("02-arrived");
    let fit = await b.fits(); note("nothing is pushed off a 360 px drawer", fit.wide <= 1 && fit.out.length === 0, JSON.stringify(fit));
    await a.press("withdraw"); note("taken back", await a.status() !== "" && friendships.size === 0, await a.status());
    note("the receiver's row goes too", await b.until(() => !document.querySelector('dialog[data-variant="friends"] [data-online-action="accept"]')));
    await b.key("copy").click(); await sleep(200); note("the copy key answers", (await b.status()).length > 0, await b.status());
    await b.page.locator(`${DRAWER} [data-action="close"]`).click();
    await a.add(cb);
    await b.page.evaluate(() => { Object.defineProperty(document, "hidden", { value: false, configurable: true }); });
    note("outside the drawer the menu carries a mark", await b.until(() => { const n = document.querySelector('.cm-toolbar__cell[data-menu-id="SYSTEM"] .cm-toolbar__notice'); return n && !n.hidden && n.textContent.trim() === "1"; }, 200000)); await b.shot("03-mark");
    await b.menu(); await b.shot("04-menu-mark"); note("and the 好友 entry too", (await b.page.locator('[data-entry-id="friends"] .cm-toolbar__notice').first().innerText()).trim() === "1");
    await b.page.locator('[data-entry-id="friends"]').first().click(); await b.drawer.waitFor(); await b.settle();
    await b.press("accept"); note("accepted", [...friendships.values()][0]?.status === "accepted", await b.status()); await b.shot("05-friends");
    note("the mark goes", await b.page.evaluate(() => [...document.querySelectorAll(".cm-toolbar__notice")].every(n => n.hidden)));
    note("the sender is told", await a.until(() => /成為好友/.test(document.querySelector('dialog[data-variant="friends"] .cm-online__status')?.textContent ?? "")), await a.status());
    note("a friend without a team: a sentence, no dead key", await b.count("spar") === 0 && await b.page.locator(`${DRAWER} .cm-online__friend-note`).count() === 1);
    await a.press("setDefense").catch(() => {}); await a.page.locator(`${DRAWER} [data-online-panel="pick-team"]:not([hidden])`).waitFor({ timeout: 10000 }); await a.shot("06-pick-defense");
    const members = a.page.locator(`${DRAWER} [data-online-panel="pick-team"] [data-instance-id]`); const offered = await members.count(); note("the player picks the partners", offered > 0, `${offered} offered`);
    await a.key("pickConfirm").click(); await a.settle(); note("the team is registered and named", Boolean([...profiles.values()][0].defenseTeam?.passwordCode), `${await a.status()} / ${(await a.page.locator(`${DRAWER} .cm-online__hint`).allInnerTexts()).join(" | ")}`); await a.shot("07-defense");
    note("the friend's spar key appears by itself", await b.until(() => document.querySelector('dialog[data-variant="friends"] [data-online-action="spar"]'))); fit = await b.fits(); note("the friend card fits 360 px", fit.wide <= 1 && fit.out.length === 0, JSON.stringify(fit)); await b.shot("08-spar-ready");
    // A team registered by an older version cannot be read: the player stays here with the reason.
    const saved = [...profiles.values()][0].defenseTeam; [...profiles.values()][0].defenseTeam = { ...saved, passwordCode: "OLD-CODE" };
    await b.key("spar").click(); await b.key("pickConfirm").click(); await b.settle(); note("an outdated team is explained in the drawer", await b.drawer.count() === 1 && /舊版/.test(await b.status()), await b.status()); await b.shot("09-outdated");
    [...profiles.values()][0].defenseTeam = saved;
    await b.key("spar").click(); await b.page.locator(`${DRAWER} [data-online-panel="pick-team"]:not([hidden])`).waitFor(); await b.shot("10-pick-spar"); note("one way back on the picking page", await b.page.locator(`${DRAWER} [data-action="close"]:visible`).count() === 0); fit = await b.fits(); note("the picking page fits 360 px", fit.wide <= 1 && fit.out.length === 0, JSON.stringify(fit));
    await b.key("pickConfirm").click(); await b.page.waitForSelector("[data-screen='BATTLE_FIELD']", { timeout: 90000 }); note("the spar starts", true); await sleep(4000); await b.shot("11-battle");
    note("no drawer is left over the battle", await b.drawer.count() === 0);
    cloud.down = true; await a.page.locator(`${DRAWER} [data-action="close"]`).click(); await a.open(); note("offline: the reason, and the list as it was", /網路/.test(await a.status()) && /測試乙/.test(await a.drawer.innerText()), await a.status()); await a.shot("13-offline"); cloud.down = false;
    await a.page.locator(`${DRAWER} [data-action="close"]`).click(); await a.open();
    await a.press("remove"); note("one press only asks", friendships.size === 1, await a.key("remove").innerText()); await a.shot("12-remove-sure"); await sleep(4500); note("the question wears off", (await a.key("remove").innerText()).trim() === "移除"); await a.key("remove").click(); await a.key("remove").click(); await a.settle(); note("the second press removes and says so", friendships.size === 0, await a.status());
  } catch (error) { note("walk", false, String(error).split("\n").slice(0, 3).join(" ")); for (const s of [a, b]) await s?.shot("fail").catch(() => {}); }
  note("no page errors", errors.length === 0, errors.slice(0, 4).join(" | ")); fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(results, null, 2)); await browser.close();
  const bad = results.filter(r => !r.ok); console.log(`${results.length - bad.length}/${results.length}`); process.exit(bad.length ? 1 : 0);
})();
