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
const WT = path.resolve(__dirname, "..");
const URL_ = process.env.CHAMPIONSHIP_QA_URL;
if (!URL_) throw new Error("Set CHAMPIONSHIP_QA_URL to an isolated QA server");
if (new URL(URL_).port === "8732") throw new Error("Refusing the Owner save origin 8732");
const OUT = process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT ?? path.join(WT, ".tmp/browser-qa/cloud-account");
fs.mkdirSync(OUT, { recursive: true });
const HOST = "https://abcdefghijklmnopqrst.supabase.co";
const results = [];
const note = (step, ok, detail = "") => { results.push({ step, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${step}${detail ? ` — ${detail}` : ""}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(check, ms = 15000) { const end = Date.now() + ms; for (;;) { const value = await check(); if (value) return value; if (Date.now() > end) return value; await sleep(150); } }

// ---- the fake project --------------------------------------------------------
const cloud = { users: new Map(), google: null, row: null, log: [], codes: new Map(), down: false, serial: 0 };
const b64 = value => Buffer.from(JSON.stringify(value)).toString("base64url");
function session(user) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp, role: "authenticated", is_anonymous: user.is_anonymous })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: `r-${user.id}`, user };
}
function newUser() { const id = `00000000-0000-4000-8000-${String(++cloud.serial).padStart(12, "0")}`; const user = { id, aud: "authenticated", role: "authenticated", is_anonymous: true, identities: [], app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }; cloud.users.set(id, user); return user; }
function linkGoogle(user) { user.is_anonymous = false; user.email = "player@example.com"; user.identities = [{ id: "g", provider: "google", user_id: user.id, identity_id: "g" }]; cloud.google = user.id; }
function rpc(name, args, uid) {
  const at = new Date().toISOString();
  if (name === "ensure_tamer_profile") { const user = cloud.users.get(uid); user.code ??= args.p_preferred_code ?? "555000111"; return { userId: uid, tamerCode: user.code, tamerName: args.p_tamer_name ?? "", bindRewardClaimed: false }; }
  if (name === "upload_cloud_save") {
    const rows = cloud.row ??= {}, row = rows[uid];
    if (row && !args.p_force && row.serverRevision !== args.p_expected_revision) return { ok: false, reason: "CONFLICT", serverRevision: row.serverRevision, contentSha256: row.contentSha256, summary: row.summary, deviceLabel: row.deviceLabel, updatedAt: row.updatedAt };
    rows[uid] = { serverRevision: (row?.serverRevision ?? 0) + 1, contentSha256: args.p_content_sha256, gameRevision: args.p_game_revision, summary: args.p_summary, payload: args.p_payload, deviceLabel: args.p_device_label, updatedAt: at };
    return { ok: true, serverRevision: rows[uid].serverRevision, contentSha256: args.p_content_sha256, updatedAt: at };
  }
  if (name === "download_cloud_save") { const row = cloud.row?.[uid]; return row ? { ok: true, ...row } : { ok: false, reason: "NO_CLOUD_SAVE" }; }
  if (name === "list_friend_cards") return [];
  if (name === "send_friend_request") return { ok: true, status: "pending", friendshipId: "f1" };
  return { ok: false, reason: "UNEXPECTED_RPC" };
}
async function handle(route) {
  const request = route.request(), url = new URL(request.url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  if (cloud.down) return route.abort("internetdisconnected");
  if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  const json = (body, status = 200) => route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(body) });
  const go = location => route.fulfill({ status: 302, headers: { location } });
  const uid = (() => { try { return JSON.parse(Buffer.from(request.headers().authorization.split(" ")[1].split(".")[1], "base64url")).sub; } catch { return null; } })();
  const body = (() => { try { return request.postDataJSON() ?? {}; } catch { return {}; } })();
  cloud.log.push(`${request.method()} ${url.pathname}`);
  const back = (target, params) => { const to = new URL(target); for (const [key, value] of Object.entries(params)) to.searchParams.set(key, value); return to.href; };
  const issue = user => { const code = `code-${++cloud.serial}`; cloud.codes.set(code, user.id); return code; };
  if (url.pathname === "/auth/v1/signup") return json(session(newUser()));
  if (url.pathname === "/auth/v1/user/identities/authorize") return json({ url: `${HOST}/consent?uid=${uid}&to=${encodeURIComponent(url.searchParams.get("redirect_to"))}` });
  if (url.pathname === "/consent") {
    const user = cloud.users.get(url.searchParams.get("uid")), to = url.searchParams.get("to");
    if (cloud.google && cloud.google !== user.id) return go(back(to, { error: "server_error", error_code: "identity_already_exists", error_description: "Identity is already linked to another user" }));
    linkGoogle(user); return go(back(to, { code: issue(user) }));
  }
  if (url.pathname === "/auth/v1/authorize") return go(back(url.searchParams.get("redirect_to"), { code: issue(cloud.users.get(cloud.google)) }));
  if (url.pathname === "/auth/v1/token") { const id = url.searchParams.get("grant_type") === "pkce" ? cloud.codes.get(body.auth_code) : String(body.refresh_token).slice(2); return json(session(cloud.users.get(id))); }
  if (url.pathname === "/auth/v1/user") return json(cloud.users.get(uid));
  if (url.pathname === "/auth/v1/logout") return route.fulfill({ status: 204, headers: cors });
  if (url.pathname.startsWith("/rest/v1/rpc/")) { const name = url.pathname.split("/").pop(); cloud.log.push(`${name} ${JSON.stringify(body).slice(0, 120)}`); return json(rpc(name, body, uid)); }
  return json({ message: "not faked" }, 404);
}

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
  page.on("console", message => { if (message.type() === "error" && !/ERR_INTERNET_DISCONNECTED/.test(message.text())) errors.push(`${label} console: ${message.text()}`); });
  await page.goto(URL_, { waitUntil: "networkidle" });
  await page.evaluate(text => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem("championshipModernSave:v1", text); }, save);
  await page.reload({ waitUntil: "networkidle" });
  await enter(page);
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
const row = () => cloud.row?.[cloud.google];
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
    note("linking makes the first cloud backup", row()?.serverRevision === 1 && row().payload === await stored(phone.page), `rev ${row()?.serverRevision} url ${phone.page.url()}`);
    await openAccount(phone.page); await phone.page.evaluate(() => document.querySelector(".cm-settings .cm-passport").scrollIntoView({ block: "start" })); await sleep(500); await phone.shot("linked-account");
    const text = await phone.page.locator(".cm-settings .cm-passport").innerText();
    note("the page says linked and synced", /已同步/.test(text) && /已綁定/.test(text), text.replace(/\s+/g, " ").slice(0, 160));
    await phone.page.locator(".cm-settings__close:visible").first().click(); await sleep(500);
  });
  await step("auto backup", phone.shot, async () => {
    await hidePage(phone.page); await until(() => row().serverRevision === 2);
    note("leaving the page saves and backs up by itself", row().serverRevision === 2 && row().payload === await stored(phone.page), `rev ${row().serverRevision}`);
  });

  // 2. Second device with its own game: same Google account, choose the cloud copy.
  const laptop = await device(browser, "laptop", await qaSave({ name: "新手", saveId: "sv1-33333333333333333333333333333333", bits: 321 }));
  await step("laptop signs in", laptop.shot, async () => {
    await openAccount(laptop.page); await laptop.page.locator('.cm-settings .cm-passport [data-online-action="bind-google"]').click();
    await laptop.page.waitForURL(url => url.searchParams.has("error_code"), { timeout: 20000 }).catch(() => {});
    await settle(laptop.page);
    await laptop.page.locator('dialog.cm-dialog[open] [data-action="signin"]').click({ timeout: 20000 });
    await laptop.page.waitForURL(url => !url.searchParams.has("error_code"), { timeout: 20000 });
    await settle(laptop.page);
    await laptop.page.waitForSelector('dialog.cm-dialog[open][data-variant="arbiter"]', { timeout: 20000 }); await sleep(500); await laptop.shot("chooser");
    note("a different game on the second device asks before anything moves", row().serverRevision === 2, `rev ${row().serverRevision}`);
    await laptop.page.locator('dialog.cm-dialog[open] [data-action="remote"]').click();
    await until(async () => (await stored(laptop.page).catch(() => null)) === row().payload); await sleep(1500); await laptop.page.waitForLoadState("networkidle");
    note("the cloud game is now on the second device", (await stored(laptop.page)) === row().payload);
    await settle(laptop.page);
    await hidePage(laptop.page); await until(() => row().serverRevision === 3);
    note("the second device carries on and backs up", row().serverRevision === 3 && JSON.parse(row().payload).flags.saveId === "sv1-22222222222222222222222222222222", `rev ${row().serverRevision}`);
  });

  // 3. Back on the phone: the other device moved on.
  await step("phone notices", phone.shot, async () => {
    const before = row().payload; await phone.page.reload({ waitUntil: "networkidle" });
    await settle(phone.page);
    await phone.page.waitForSelector('dialog.cm-dialog[open][data-variant="arbiter"]', { timeout: 20000 }); await phone.shot("moved-on");
    note("opening the game shows that another device played on", true);
    await phone.page.locator('dialog.cm-dialog[open] [data-action="later"]').click(); await sleep(400);
    await hidePage(phone.page); await sleep(1500);
    note("deciding later overwrites nothing", row().payload === before, `rev ${row().serverRevision}`);
  });

  // 4. Friends by number, and a lost network.
  await step("friend by number", laptop.shot, async () => {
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
  const wide = await laptop.page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  note("no sideways overflow at 375", !wide);
  const keys = await laptop.page.evaluate(() => Object.keys(localStorage).sort());
  note("storage keys stay the product's", keys.every(k => k.startsWith("championship")), keys.join());
  note("no page errors", errors.length === 0, errors.slice(0, 6).join(" || "));
  fs.writeFileSync(path.join(OUT, "qa-results.json"), JSON.stringify({ results, errors, log: cloud.log }, null, 2));
  await browser.close();
  process.exitCode = results.every(r => r.ok) ? 0 : 1;
})().catch(error => { console.error(error); process.exit(2); });
