// Data Arena staged-move draw-cost probe at 375x812 (mobile viewport).
// For every staged move: stage caster + dummy, cast, advance the stopped clock in fixed 1/60 s steps,
// and record per step (a) the wall time of the step (simulation + scene drawing on the CPU) and
// (b) the drawing instructions the effect hero layers issued (pixel-layer `topInstr` probe).
// A fresh match (new browser context) every 10 moves, because review steps run the match clock down.
// Usage: node scripts/qa/move-draw-cost-375.cjs <origin> <outJson>   env: MOVES (comma list; default all staged), SECONDS (2.4), GAP (300; short-range dashes need ~180)
// Budget (2026-11-30): instrPeak <= 400 per move.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const [origin, outJson] = process.argv.slice(2);
if (!origin || !outJson) { console.error("Usage: node scripts/qa/move-draw-cost-375.cjs <origin> <outJson>"); process.exit(1); }
const repo = process.cwd();
const SECONDS = +(process.env.SECONDS || 2.4);
const GAP = +(process.env.GAP || 300);
const save = fs.readFileSync(path.join(repo, "qa/championship-full-qa-save.json"), "utf8");
const arenaRecords = JSON.stringify({ schemaVersion: 1, kind: "DATA_ARENA_RECORDS", schema: "dataArena.v1", lastPartnerId: "relay-species-121", lastMode: "RELAY", relayLoadouts: {}, relayLoadoutsRev: 2, relayReserveId: null, relayThirdId: null, partners: {}, modes: {}, briefingSeen: true });

async function enterArena(browser, errors) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await context.addInitScript(({ origin: o, save: s, arenaRecords: ar }) => {
    if (location.origin === o && !localStorage.getItem("relayQaSeeded")) { localStorage.setItem("championshipModernSave:v1", s); localStorage.setItem("championshipModernSave:dataArena:v1", ar); localStorage.setItem("relayQaSeeded", "1"); }
  }, { origin, save, arenaRecords });
  await page.goto(origin + "/championship.html?arenaQa=1&arenaSeed=19");
  await page.waitForFunction(() => document.querySelector("#cm-login")?.disabled === false, null, { timeout: 90000 });
  await page.locator("#cm-opening-film video").evaluateAll((vs) => vs.forEach((v) => (v.playbackRate = 8)));
  await page.click("#cm-login"); await page.click("#cm-continue");
  await page.waitForSelector('#cm-root[data-active-screen="RAISING_HOME"]', { timeout: 90000 });
  await page.click('button[data-menu-id="SYSTEM"]'); await page.click('[data-entry-id="battle"]');
  await page.click("#cm-data-arena"); await page.waitForSelector(".da-panel--select");
  await page.getByRole("button", { name: /\u7acb\u5373\u51fa\u6230/ }).click();
  await page.waitForFunction(() => window.__dataArenaQA?.state() === "PLAY" && window.__dataArenaQA.snapshot()?.tournament?.status === "FIGHT", null, { timeout: 90000 });
  await page.waitForTimeout(600);
  return { context, page };
}

(async () => {
  let moves = (process.env.MOVES || "").split(",").filter(Boolean);
  if (!moves.length) {
    const scripts = await import(pathToFileURL(path.join(repo, "src/championship/presentation/dataArena/dataArenaPbMoveScripts.js")).href);
    const templates = await import(pathToFileURL(path.join(repo, "src/championship/presentation/dataArena/dataArenaPbMoveTemplates.js")).href);
    moves = [...new Set([...Object.keys(scripts.PB_MOVE_BODY), ...Object.keys(templates.PB_DECLARATIVE_MOVES)])].sort();
  }
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const errors = [], results = [];
  let session = null;
  for (let mi = 0; mi < moves.length; mi++) {
    if (mi % 10 === 0) { if (session) await session.context.close(); session = await enterArena(browser, errors); }
    const r = await session.page.evaluate(async ({ moveId, seconds, gap }) => {
      const q = window.__dataArenaQA;
      q.review.freeze(true);
      const st = q.snapshot();
      q.review.stage({ moveId, px: st.player.x, py: st.player.y, rx: st.player.x + gap, ry: st.player.y });
      q.review.step(1.0);
      q.review.cast(0);
      const steps = Math.round(seconds * 60), ms = [], instr = [];
      let casted = false;
      for (let i = 0; i < steps; i++) {
        const t0 = performance.now();
        const info = q.review.step(1 / 60);
        ms.push(performance.now() - t0);
        if (info?.cast) casted = true;
        instr.push(q.diagnostics()?.scene?.elementFx?.topInstr ?? 0);
      }
      ms.sort((a, b) => a - b);
      return { moveId, stepMsP50: +ms[Math.floor(ms.length / 2)].toFixed(2), stepMsP95: +ms[Math.floor(ms.length * 0.95)].toFixed(2), stepMsMax: +ms[ms.length - 1].toFixed(2),
        instrPeak: Math.max(...instr), instrMean: Math.round(instr.reduce((a, b) => a + b, 0) / instr.length), casted };
    }, { moveId: moves[mi], seconds: SECONDS, gap: GAP });
    results.push(r);
    await session.page.evaluate(() => window.__dataArenaQA.review.step(1.5));
  }
  if (session) await session.context.close();
  results.sort((a, b) => b.instrPeak - a.instrPeak);
  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify({ viewport: "375x812@2x", seconds: SECONDS, results, errors }, null, 1));
  console.log(JSON.stringify({ moves: results.length, notCasted: results.filter((x) => !x.casted).map((x) => x.moveId), top: results.slice(0, 8), errors: errors.slice(0, 3) }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
