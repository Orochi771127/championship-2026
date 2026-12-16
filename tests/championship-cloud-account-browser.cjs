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
const cloud = { users: new Map(), google: null, row: null, log: [], codes: new Map(), rooms: new Map(), down: false, serial: 0 };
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
  const room = args.p_match_id ? cloud.rooms.get(args.p_match_id) : null;
  if (name === "create_pvp_room") { const id = `10000000-0000-4000-8000-${String(++cloud.serial).padStart(12, "0")}`, made = { matchId: id, roomCode: "4821", mode: "room", status: "open", seed: 7, hostId: uid, guestId: null, inviteCode: args.p_invite_code, replyCode: null, hostReady: false, guestReady: false, winnerId: null, results: {} }; cloud.rooms.set(id, made); return { ok: true, matchId: id, roomCode: made.roomCode, seed: 7, status: "open" }; }
  if (name === "join_pvp_room") { const found = [...cloud.rooms.values()].find(m => m.roomCode === args.p_room_code && m.status === "open"); if (!found) return { ok: false, reason: "ROOM_NOT_FOUND" }; Object.assign(found, { guestId: uid, status: "joined" }); return { ok: true, matchId: found.matchId, roomCode: found.roomCode, seed: 7, status: "joined", inviteCode: found.inviteCode, host: { tamerCode: "1", tamerName: "阿光", rankTitle: "" } }; }
  if (name === "submit_pvp_reply") { Object.assign(room, { replyCode: args.p_reply_code, status: "ready", guestReady: true }); return { ok: true, matchId: room.matchId, status: "ready" }; }
  if (name === "set_pvp_ready") { if (!room.replyCode) return { ok: false, reason: "REPLY_PENDING" }; room[uid === room.hostId ? "hostReady" : "guestReady"] = true; if (room.hostReady && room.guestReady) room.status = "playing"; return { ok: true, status: room.status, hostReady: room.hostReady, guestReady: room.guestReady }; }
  if (name === "get_pvp_match") { const { results, ...row } = room; return row; }
  if (name === "report_pvp_result") { room.results[uid === room.hostId ? "host" : "guest"] = args.p_result; const { host, guest } = room.results; if (host && guest) { room.status = host.winnerId === guest.winnerId ? "finished" : "disputed"; room.winnerId = room.status === "finished" ? host.winnerId : null; } return { ok: true, status: room.status, winnerId: room.winnerId }; }
  if (name === "cancel_pvp_room") { if (room) room.status = "cancelled"; return { ok: Boolean(room) }; }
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
  if (url.pathname === "/auth/v1/authorize") { if (!cloud.google) linkGoogle(newUser()); return go(back(url.searchParams.get("redirect_to"), { code: issue(cloud.users.get(cloud.google)) })); }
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
  const wide = await laptop.page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  note("no sideways overflow at 375", !wide);
  const keys = await laptop.page.evaluate(() => Object.keys(localStorage).sort());
  note("storage keys stay the product's", keys.every(k => k.startsWith("championship")), keys.join());
  note("no page errors", errors.length === 0, errors.slice(0, 6).join(" || "));
  fs.writeFileSync(path.join(OUT, "qa-results.json"), JSON.stringify({ results, errors, log: cloud.log }, null, 2));
  await browser.close();
  process.exitCode = results.every(r => r.ok) ? 0 : 1;
})().catch(error => { console.error(error); process.exit(2); });
