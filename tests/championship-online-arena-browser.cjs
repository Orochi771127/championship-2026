// Online 3v3 by room number (ONLINE_ARENA_3V3_20261217): two real browsers, one match. The room server's own rules run
// here in Node behind routed WebSockets, so nothing leaves this machine.
//
//   CHAMPIONSHIP_QA_URL=http://127.0.0.1:8761/championship.html node tests/championship-online-arena-browser.cjs
//   CHAMPIONSHIP_ARENA_SERVER=https://live.cyberpartnergame.com   plays over the real room server instead
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const opening = require("./championship-browser-opening.cjs");
const WT = path.resolve(__dirname, "..");
const URL_ = process.env.CHAMPIONSHIP_QA_URL;
if (!URL_) throw new Error("Set CHAMPIONSHIP_QA_URL to an isolated QA server");
if (new URL(URL_).port === "8732") throw new Error("Refusing the Owner save origin 8732");
const REAL = process.env.CHAMPIONSHIP_ARENA_SERVER ?? null, SERVER = REAL ?? "https://live.cyberpartnergame.com";
const OUT = process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT ?? path.join(WT, ".tmp/browser-qa/online-arena");
fs.mkdirSync(OUT, { recursive: true });
const LAG = Number(process.env.CHAMPIONSHIP_ARENA_LAG ?? 40);
const results = [], errors = [];
const note = (step, ok, detail = "") => { results.push({ step, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${step}${detail ? ` — ${detail}` : ""}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(check, ms = 20000) { const end = Date.now() + ms; for (;;) { const value = await check(); if (value || Date.now() > end) return value; await sleep(120); } }
const near = (a, b, slack) => a.length === b.length && a.every((value, i) => Math.abs(value - b[i]) <= slack);

(async () => {
  const { createArenaRoomServer } = await import("./lib/arenaRoomServer.mjs");
  const rooms = createArenaRoomServer(), timer = setInterval(() => rooms.tick(), 100);
  const browser = await chromium.launch({ channel: "chrome" });
  const save = JSON.parse(fs.readFileSync(path.join(WT, "qa/championship-full-qa-save.json"), "utf8").trim());

  async function device(label, name, view, server = SERVER) {
    const context = await browser.newContext(view), lines = new Set();
    if (!REAL) {
      await context.route(`${SERVER}/rooms`, route => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ code: rooms.open() }) }));
      await context.routeWebSocket(new RegExp("live\\.cyberpartnergame\\.com"), ws => {
        let line = null, queue = [];
        const entry = { cut: () => { lines.delete(entry); line?.close(); ws.close({ code: 1001 }); } }; lines.add(entry);
        ws.onMessage(text => { if (line) setTimeout(() => line.send(text), LAG); else queue.push(text); });
        ws.onClose(() => { lines.delete(entry); setTimeout(() => line?.close(), LAG); });
        setTimeout(() => { line = rooms.connect(ws.url().replace(/^ws/, "http"), text => setTimeout(() => { if (lines.has(entry)) ws.send(text); }, LAG), () => setTimeout(() => ws.close(), LAG + 20)); for (const text of queue) line.send(text); queue = []; }, 5);
      });
    }
    await context.addInitScript(value => { window.__CHAMPIONSHIP_SUPABASE_CONFIG__ = value; }, { arenaServerUrl: server });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(`${label} pageerror: ${error.message}`));
    page.on("console", message => { if (message.type() === "error" && /DATA_ARENA/.test(message.text())) errors.push(`${label} ${message.text()}`); });
    const own = structuredClone(save); own.progression.nativeOpening = { version: 1, trainerName: name, tutorialStep: null };
    await page.goto(`${URL_}?arenaQa=1`, { waitUntil: "networkidle" });
    await page.evaluate(text => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem("championshipModernSave:v1", text); }, JSON.stringify(own));
    await page.reload({ waitUntil: "networkidle" });
    await opening.startGame(page, { continueGame: true }); await page.waitForSelector("[data-screen='RAISING_HOME']", { timeout: 60000 }); await sleep(800);
    await page.click('button[data-menu-id="SYSTEM"]'); await page.click('[data-entry-id="battle"]'); await page.waitForSelector('#cm-root[data-active-screen="BATTLE_SELECT"]'); await sleep(500);
    await page.locator("#cm-data-arena").dispatchEvent("click"); await page.waitForSelector(".da-panel--select", { timeout: 30000 }); await sleep(500);
    const qa = expression => page.evaluate(`(() => { const q = window.__dataArenaQA; return ${expression}; })()`);
    return { label, page, lines, context, qa, shot: step => page.screenshot({ path: path.join(OUT, `${step}-${label}.png`) }),
      state: () => qa("q?.state() ?? null"), online: () => qa("q?.online() ?? null"), snap: () => qa("q?.snapshot() ?? null"),
      press: async name_ => { await page.locator(`[data-room="${name_}"]:visible`).click(); } };
  }
  const own = snap => snap.relay.team.map(member => Math.round(member.hp));
  const seen = snap => snap.relay.rivalTeam.map(member => Math.round(member.hp));

  // A published site brings its own server address, so this only means something on a local copy.
  if (!REAL) {
    const off = await device("off", "無", { viewport: { width: 844, height: 390 } }, "");
    note("without a server the key is not there", await off.page.locator('[data-room="enter"]').count() === 0);
    await off.context.close();
  }

  const a = await device("phone", "阿光", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const b = await device("desk", "小美", { viewport: { width: 1280, height: 720 } });
  const both = [a, b];
  const fighting = (ms = 90000) => until(async () => (await Promise.all(both.map(side => side.snap()))).every(snap => snap?.tournament?.status === "FIGHT"), ms);
  try {
    // Another lead for the second player: the list fills the marked seat.
    await b.page.locator(".da-partner:visible").nth(4).click(); await sleep(400);
    await a.shot("01-select"); await b.shot("01-select");
    await a.press("enter"); await sleep(500); await a.shot("02-room");
    await a.press("open"); await until(async () => (await a.online())?.phase === "ROOM");
    const code = (await a.online()).code; await sleep(400); await a.shot("03-waiting");
    note("a room opens with a six-digit number on the screen", /^\d{6}$/.test(code) && (await a.page.locator('[data-room="code"]').innerText()) === code, code);
    note("nobody there: ready cannot be pressed", await a.page.locator('[data-room="ready"]').isDisabled());

    await b.press("enter"); await b.page.locator('[data-room="number"]').fill("000000"); await b.press("join");
    await until(async () => (await b.online())?.phase === "CLOSED"); await sleep(200); await b.shot("04-no-room");
    note("a number nobody opened says so", /沒有這個房號/.test(await b.page.locator(".da-room__status").innerText()));
    await b.page.locator('[data-room="number"]').fill(code); await b.press("join");
    await until(async () => (await Promise.all(both.map(side => side.online()))).every(state => state?.peer?.hello?.team)); await sleep(500);
    await a.shot("05-both"); await b.shot("05-both");
    const names = await Promise.all(both.map(side => side.page.locator('.da-room__card[data-who="peer"] .da-room__name').innerText()));
    note("the same number is the same room: each sees the other", names[0] === "小美" && names[1] === "阿光", names.join(" / "));

    await a.press("ready"); await until(async () => (await b.online()).peer.ready); await sleep(200); await b.shot("06-peer-ready");
    await b.press("ready");
    note("both ready: the fight starts on both", await fighting() === true);
    const maps = await Promise.all(both.map(side => side.page.evaluate(() => window.__dataArenaQA.diagnostics().scene?.map ?? window.__dataArenaQA.snapshot().mapId ?? null)));
    await sleep(6000); await a.shot("07-fight"); await b.shot("07-fight");
    const compare = async () => { const [x, y] = await Promise.all(both.map(side => side.snap())); return { x, y, hp: [own(x), seen(y), own(y), seen(x)], gap: Math.hypot(x.player.x - y.rivals[0].x, x.player.y - y.rivals[0].y) }; };
    const gaps = []; let wrong = 0;
    for (let i = 0; i < 12; i++) { const c = await compare(); gaps.push(Math.round(c.gap)); if (!near(c.hp[0], c.hp[1], 60) || !near(c.hp[2], c.hp[3], 60)) wrong++; await sleep(500); }
    const ids = await compare();
    note("each one's rivals are the other one's team", JSON.stringify(ids.x.relay.rivalTeam.map(m => m.maxHp)) === JSON.stringify(ids.y.relay.team.map(m => m.maxHp)), JSON.stringify([ids.y.relay.team.map(m => m.maxHp), maps]));
    note("both screens show the same fight", wrong <= 2 && gaps.sort((p, q) => p - q)[6] < 120, `position gaps ${gaps.join(" ")}; ${JSON.stringify(ids.hp)}`);

    if (!REAL) {
      for (const line of [...b.lines]) line.cut();
      const back = await until(async () => (await b.online()).phase === "PLAY" && (await b.online()).waiting === null, 10000);
      const t0 = (await b.snap()).time; await sleep(1500);
      note("a dropped line comes back into the same fight", back === true && (await b.snap()).time > t0 && (await a.online()).match === 1, `t ${t0.toFixed(1)}`);
    }
    await b.page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
    await sleep(2200); await a.shot("08-waits");
    const held = (await a.snap()).time, word = await a.page.locator(".da-online-wait").innerText(); await sleep(1000);
    note("the other one in another app: the fight waits and says so", Math.abs((await a.snap()).time - held) < 0.1 && /對手斷線/.test(word), word);
    await b.page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
    note("and goes on when it is back", await until(async () => (await a.snap()).time > held + 0.5, 8000) === true);

    note("the key of an online fight is a menu, not a pause", await b.page.locator(".da-hud__pause").getAttribute("data-glyph") === "menu");
    await b.page.keyboard.press("Escape"); await sleep(300); const before = (await b.snap()).time; await b.shot("09-menu");
    // A partner's entrance holds the clock for a moment, so wait for it to move.
    note("the menu does not stop an online fight", await until(async () => (await b.snap()).time > before + 0.3, 5000) === true && await b.page.getByText("認輸", { exact: true }).isVisible());
    await b.page.getByText("認輸", { exact: true }).click();
    await until(async () => (await a.state()) === "RESULT" && (await b.state()) === "RESULT", 10000); await sleep(1600);
    await a.shot("10-result"); await b.shot("10-result");
    const said = await Promise.all(both.map(side => side.page.locator(".da-panel--online").innerText()));
    note("giving up: one wins, one loses, and both are told why", /勝利/.test(said[0]) && /小美 認輸/.test(said[0]) && /戰敗/.test(said[1]) && /你認輸了/.test(said[1]), said.map(text => text.replace(/\s+/g, " ")).join(" | "));
    const ranks = await Promise.all(both.map(side => side.page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("championshipModernSave:v1")).progression.arenaRecord?.modes ?? null))));
    note("a friendly match leaves no win or loss in the save", ranks.every(text => !/"runs":[1-9]/.test(text ?? "")) || ranks[0] === ranks[1], ranks[0]?.slice(0, 120) ?? "none");

    for (const side of both) await side.page.getByText("再戰一場", { exact: true }).click();
    note("fight again: both press it and a second match starts", await fighting() === true && (await a.online()).match === 2);
    // Third match: the phone is held upright when it starts.
    await b.page.keyboard.press("Escape"); await b.page.getByText("認輸", { exact: true }).click();
    await until(async () => (await a.state()) === "RESULT" && (await b.state()) === "RESULT", 10000); await sleep(1400);
    await a.page.setViewportSize({ width: 390, height: 844 }); await sleep(400); await a.shot("11a-upright-result");
    note("held upright: the faces stay inside their card", await a.page.evaluate(() => [...document.querySelectorAll(".da-panel--online .da-room__card")].every(card => [...card.querySelectorAll(".da-room__face")].every(face => face.getBoundingClientRect().right <= card.getBoundingClientRect().right + 0.5))));
    for (const side of both) await side.page.getByText("再戰一場", { exact: true }).click();
    const turn = await until(async () => (await a.state()) === "ROTATE" && (await b.state()) === "PLAY", 60000); await sleep(700); await a.shot("11b-rotate"); await b.shot("11b-waits");
    const waits = await b.page.locator(".da-online-wait").innerText();
    await a.page.setViewportSize({ width: 844, height: 390 });
    note("held upright: asked to turn, the other one waits, then it starts", turn === true && /等對手載入/.test(waits) && await fighting() === true, waits);
    await sleep(2500); await a.shot("11-second"); await b.shot("11-second");
    // Every fight opens in the player's hands (Owner 2026-12-19): both are put on Auto, or they would stand still until time runs out.
    await a.page.locator(".da-hud__mode:visible").first().click(); await b.page.keyboard.press("t"); await sleep(600);
    const modes = (await Promise.all(both.map(side => side.snap()))).map(snap => snap?.controlMode);
    note("both fight on Auto now", modes.every(mode => mode === "AUTO"), modes.join(" / "));
    const fresh = await compare();
    const ended = await until(async () => (await a.state()) === "RESULT" && (await b.state()) === "RESULT", 240000); await sleep(1800);
    await a.shot("12-end"); await b.shot("12-end");
    const outcomes = await Promise.all(both.map(side => side.page.evaluate(() => document.querySelector(".da-root").dataset.outcome)));
    const last = await compare();
    note("played to the end: one result for both", ended === true && [["VICTORY", "DEFEAT"], ["DEFEAT", "VICTORY"], ["DRAW", "DRAW"]].some(pair => pair.join() === outcomes.join()), `${outcomes.join(" / ")} ${JSON.stringify(last.hp)}`);
    note("it was a real fight: health was lost", [...last.hp[0], ...last.hp[2]].reduce((sum, hp) => sum + hp, 0) < [...fresh.hp[0], ...fresh.hp[2]].reduce((sum, hp) => sum + hp, 0) * 0.7, JSON.stringify([fresh.hp[0], fresh.hp[2]]));
    note("and the same health left", near(last.hp[0], last.hp[1], 25) && near(last.hp[2], last.hp[3], 25), JSON.stringify(last.hp));

    await a.page.getByText("換隊伍", { exact: true }).click(); await sleep(600); await a.shot("13-change-team");
    note("changing the team keeps the room", (await a.page.locator('[data-room="enter"]').innerText()).includes(code));
    await a.press("enter"); await b.page.getByText("離開房間", { exact: true }).click();
    note("the other one is told when the room empties", await until(async () => (await a.page.locator('.da-room__card[data-who="peer"] .da-room__mark').innerText()) === "等朋友輸入房號", 5000) === true);
    await a.page.locator('[data-room="leave"]').click(); await sleep(500);
    note("leaving goes back to the team", await a.state() === "SELECT" && await a.page.locator('[data-room="enter"]').innerText() === "3v3 房號對戰");
  } catch (error) { note("run", false, error.message.split("\n")[0]); for (const side of both) await side.shot("fail").catch(() => {}); }
  note("no page errors", errors.length === 0, errors.slice(0, 5).join(" ; "));
  clearInterval(timer); await browser.close();
  const failed = results.filter(entry => !entry.ok).length;
  console.log(`${results.length - failed}/${results.length} passed`); process.exit(failed ? 1 : 0);
})();
