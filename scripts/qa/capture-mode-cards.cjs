#!/usr/bin/env node
// MODE_CARDS_20261212: takes the 21 first-visit card pictures from the game's own screens.
// 「圖卡用遊戲內的實際畫面加標示，不另外畫新圖。」
//
// Each picture is a 4:3 crop of a real screen at phone size (375 x 812), found from the elements it must
// show, and each frame round a control is that control's own box inside the crop. Run it again whenever one
// of the seven modes changes its look:
//
//   node scripts/qa/capture-mode-cards.cjs            pictures and a contact sheet under .tmp/mode-cards
//   node scripts/qa/capture-mode-cards.cjs --write    also replaces assets/production/ui/mode-cards-r1/*.webp
//                                                     and src/championship/app/ui/modeCardMarks.js
//
// It serves this checkout on a loopback port of its own and plays the repository's QA save in a private
// browser profile, so no real save is read or written. After --write, restate the pack's hashes (its
// manifest, the art index and the two publish lists).
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../..");
const out = path.join(root, ".tmp/mode-cards");
const WRITE = process.argv.includes("--write");
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
const VIEW = { width: 375, height: 812 }, SCALE = 3, OUT_W = 640, OUT_H = 480, QUALITY = 0.86;
const ART_DIR = path.join(root, "assets/production/ui/mode-cards-r1");
const MARKS_MODULE = path.join(root, "src/championship/app/ui/modeCardMarks.js");

const mime = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png",
  ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".woff2": "font/woff2",
  ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".wasm": "application/wasm", ".ktx2": "image/ktx2" };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, "http://l").pathname);
  const file = path.resolve(root, "." + (rel === "/" ? "/championship.html" : rel));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  const size = fs.statSync(file).size, range = /^bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
  const head = { "Content-Type": mime[path.extname(file).toLowerCase()] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
  let start = 0, end = size - 1;
  if (range) { start = Number(range[1]); end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1; res.writeHead(206, { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 }); }
  else res.writeHead(200, { ...head, "Content-Length": size });
  fs.createReadStream(file, { start, end }).pipe(res);
});

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
  const bench = await (await browser.newContext()).newPage();
  let context = null, page = null;
  const marks = {}, sizes = {}, failures = [];

  // A private profile per scene: the game resumes where a profile last stood.
  async function home() {
    if (context) await context.close();
    context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, locale: "zh-TW" });
    await context.addInitScript(() => {
      if (!localStorage.getItem("championshipModernSave:preferences:v1"))
        localStorage.setItem("championshipModernSave:preferences:v1", JSON.stringify({ bgmVolume: 0, sfxVolume: 0, reducedMotion: "off" }));
    });
    page = await context.newPage();
    page.setDefaultTimeout(45000);
    await page.goto(base + "qa/championship-full-qa-save.json");
    await page.evaluate(async () => {
      const save = await (await fetch("/qa/championship-full-qa-save.json")).json();
      localStorage.setItem("championshipModernSave:v1", JSON.stringify(save));
    });
    await page.goto(base + "championship.html?friends=0");
    await page.locator("#cm-login").click();
    await page.locator("#cm-continue").click();
    await page.waitForFunction(() => document.getElementById("cm-root")?.dataset.activeScreen === "RAISING_HOME"
      && document.querySelector(".int-rh2-field-host")?.dataset.loadState === "ready", null, { timeout: 120000 });
    await page.waitForTimeout(800);
  }
  const wait = (ms) => page.waitForTimeout(ms);
  const tap = async (selector, options = {}) => { await page.locator(selector, options).first().click(); };
  async function menu(id, entry) {
    await tap(`button[data-menu-id="${id}"]`); await wait(700);
    await tap(`.cm-toolbar__entry[data-entry-id="${entry}"]`); await wait(1800);
  }
  async function battle(face) {
    await menu("SYSTEM", "battle");
    await page.waitForSelector('#cm-root[data-active-screen="BATTLE_SELECT"]'); await wait(2500);
    await page.evaluate((id) => document.querySelector(`.cm-vs5-cube__face[data-face-id="${id}"]`).click(), face); await wait(1500);
  }

  /**
   * One picture. `frame` lists what must be inside it (selectors, "all:" selectors, or {x, y, w, h} in screen px); the crop is the
   * smallest 4:3 box round them. `mark` lists what gets a frame drawn round it.
   */
  async function take(art, { frame, mark = [], pad = 14, markPad = 4, minWidth = 250, shiftY = 0, limit = VIEW.height }) {
    const found = await page.evaluate(({ frame, mark }) => {
      const box = (item) => {
        if (typeof item !== "string") return item;
        // "all:<selector>" is the box round every match; a bare selector is its first match on screen.
        const every = item.startsWith("all:");
        const seen = [...document.querySelectorAll(every ? item.slice(4) : item)].map((node) => node.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
        if (seen.length === 0) return null;
        const rects = every ? seen : seen.slice(0, 1);
        const x = Math.min(...rects.map((r) => r.left)), y = Math.min(...rects.map((r) => r.top));
        return { x, y, w: Math.max(...rects.map((r) => r.right)) - x, h: Math.max(...rects.map((r) => r.bottom)) - y };
      };
      return { frame: frame.map(box), mark: mark.map(box), missing: [...frame, ...mark].filter((item) => box(item) === null) };
    }, { frame, mark });
    if (found.missing.length > 0) { failures.push(`${art}: not on screen: ${found.missing.join(", ")}`); return; }
    const left = Math.min(...found.frame.map((b) => b.x)) - pad, top = Math.min(...found.frame.map((b) => b.y)) - pad;
    const right = Math.max(...found.frame.map((b) => b.x + b.w)) + pad, bottom = Math.max(...found.frame.map((b) => b.y + b.h)) + pad;
    let w = Math.max(right - left, (bottom - top) * 4 / 3, minWidth);
    w = Math.min(w, VIEW.width);
    const h = w * 3 / 4;
    const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
    const x = clamp((left + right) / 2 - w / 2, 0, VIEW.width - w), y = clamp((top + bottom) / 2 - h / 2 + shiftY, 0, limit - h);
    const png = await page.screenshot({ clip: { x, y, width: w, height: h }, type: "png" });
    // Chromium's own encoder turns the crop into the WebP that ships.
    const webp = await bench.evaluate(async ({ data, w, h, quality }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const pen = canvas.getContext("2d");
      pen.imageSmoothingEnabled = true; pen.imageSmoothingQuality = "high";
      pen.drawImage(bitmap, 0, 0, w, h);
      return canvas.toDataURL("image/webp", quality).split(",")[1];
    }, { data: png.toString("base64"), w: OUT_W, h: OUT_H, quality: QUALITY });
    fs.writeFileSync(path.join(out, `${art}.webp`), Buffer.from(webp, "base64"));
    fs.writeFileSync(path.join(out, `${art}.png`), png);
    const pct = (value) => Math.round(value * 1000) / 10;
    marks[art] = found.mark.map((b) => {
      const mx = clamp(b.x - markPad, x, x + w), my = clamp(b.y - markPad, y, y + h);
      const mr = clamp(b.x + b.w + markPad, x, x + w), mb = clamp(b.y + b.h + markPad, y, y + h);
      return { x: pct((mx - x) / w), y: pct((my - y) / h), w: pct((mr - mx) / w), h: pct((mb - my) / h) };
    });
    sizes[art] = fs.statSync(path.join(out, `${art}.webp`)).size;
    console.log(`${art} crop ${Math.round(x)},${Math.round(y)} ${Math.round(w)}x${Math.round(h)} ${sizes[art]} B marks ${JSON.stringify(marks[art])}`);
  }

  const scenes = {
    async journey() {
      await battle("HUB_JOURNEY");
      await tap('.cm-vs5-hub__option[data-option="JOURNEY"]'); await wait(3000);
      await take("journey-3", { frame: [".cm-journey__pod"], mark: [".cm-journey__pod-actions"] });
      await take("journey-2", { frame: [".cm-journey__stars-legend", ".cm-journey__zone-strip"], mark: [".cm-journey__stars-legend"], shiftY: 40 });
      await tap('.cm-journey__stage[data-stage="1-1"]'); await wait(900);
      await take("journey-1", { frame: ['.cm-journey__stage[data-stage="1-1"]', ".cm-journey__go"], mark: ['.cm-journey__stage[data-stage="1-1"]', ".cm-journey__go"] });
    },
    async gacha() {
      await menu("SYSTEM", "shop");
      await tap('.cm-vs2-shop__tab[data-category="PLUGINS"]'); await wait(2200);
      await take("gacha-1", { frame: [".cm-gacha__crank", ".cm-gacha__pulls"], mark: [".cm-gacha__pull--one"], pad: 8, minWidth: 375 });
      await tap('.cm-gacha-key[data-mode="BOX"]'); await wait(1200);
      await take("story-3", { frame: [".cm-gacha__modes", ".cm-gacha__reward"], mark: ['.cm-gacha-key[data-mode="BOX"]'], shiftY: 60 });
      await tap('.cm-gacha-key[data-mode="SYNTH"]'); await wait(1200);
      await take("gacha-3", { frame: [".cm-gacha__synth-head", ".cm-gacha__slots"], mark: [".cm-gacha__slots"], shiftY: 20 });
      await tap('.cm-gacha-key[data-mode="MACHINE"]'); await wait(900);
      await tap(".cm-gacha__pull--one"); await wait(9000);
      for (let i = 0; i < 4; i++) {
        const key = page.locator(".cm-gacha__reveal-actions button:visible").first();
        if (await key.isVisible().catch(() => false)) { await key.click(); await wait(900); }
      }
      await tap('.cm-gacha-key[data-mode="BAG"]'); await wait(1200);
      await take("gacha-2", { frame: [".cm-gacha__modes", ".cm-gacha__chip-grid--bag > *"], mark: ['.cm-gacha-key[data-mode="BAG"]', ".cm-gacha__chip-grid--bag > *"] });
    },
    async cage() {
      await menu("MANAGEMENT", "cageEdit"); await wait(3500);
      await take("cage-3", { frame: ["[data-land-price]"], mark: ["[data-land-price]"], minWidth: 350, shiftY: 96 });
      await take("cage-2", { frame: [".cm-vs2-cage-tray__item"], mark: [".cm-cage-cart__synergy"], pad: 10, minWidth: 260 });
      await take("cage-1", { frame: [".cm-vs2-cage-tray__item", ".cm-cage-filters"], mark: [".cm-vs2-cage-tray__item"], minWidth: 375, shiftY: 24 });
    },
    async story() {
      await menu("SYSTEM", "story"); await wait(3000);
      await take("story-1", { frame: [".cm-story-map__chart"], mark: ['.cm-story-map__node[aria-pressed="true"]'], shiftY: 30 });
      await tap(".cm-story-map__play"); await wait(6500);
      await take("story-2", { frame: [".cm-story-vn__control"], mark: ['.cm-story-vn__control[data-story-action="auto"]', '.cm-story-vn__control[data-story-action="skip"]'], minWidth: 340, shiftY: -40 });
    },
    async title() {
      await battle("HUB_TOURNAMENT");
      await take("title-1", { frame: [".cm-vs5-hub__option"], mark: ['.cm-vs5-hub__option[data-option="TITLE_MATCH"]'], minWidth: 360, shiftY: -30 });
    },
    async schedule() {
      await menu("MANAGEMENT", "schedule"); await wait(1500);
      await take("title-2", { frame: [".cm-schedule-day"], mark: [".cm-schedule-fixture"], minWidth: 330, shiftY: 60 });
    },
    async medals() {
      await menu("SYSTEM", "medals"); await wait(2200);
      await take("title-3", { frame: [".cm-medals__tile"], mark: [".cm-medals__tile"], minWidth: 350, shiftY: 90 });
    },
    async talents() {
      await menu("MANAGEMENT", "tamer");
      await tap('[data-online-action="open-talents"]'); await wait(1500);
      await take("talents-2", { frame: [".cm-talents__tabs"], mark: [".cm-talents__tabs"], minWidth: 330, shiftY: 60 });
      await take("talents-1", { frame: [".cm-talents__points", ".cm-talents__tabs"], mark: [".cm-talents__points"], minWidth: 330, shiftY: 0 });
    },
    async world() {
      await battle("HUB_WORLD"); await wait(1500);
      await tap("[data-tamer-ok]"); await wait(2500);
      await tap(".wm-pick__card"); await wait(9000);
      await take("world-1", { frame: [{ x: 60, y: 200, w: 255, h: 190 }], mark: [] });
      await take("world-2", { frame: ["all:.wm-card", '[data-action="dodge"]', '[data-action="burst"]'], mark: ["all:.wm-card", '[data-action="dodge"]'], pad: 6 });
      await take("talents-3", { frame: ["all:.wm-card"], mark: ["all:.wm-card"], pad: 16, minWidth: 250 });
      // A shorter screen brings the globe and its legend into one picture.
      await page.setViewportSize({ width: VIEW.width, height: 480 }); await wait(600);
      await tap(".wm-minimap-key"); await wait(1800);
      await take("world-3", { frame: [".wm-overview__legend"], mark: [".wm-overview__legend"], minWidth: 375, shiftY: -110, limit: 480 });
    }
  };

  for (const [name, run] of Object.entries(scenes)) {
    if (ONLY.length > 0 && !ONLY.includes(name)) continue;
    try { await home(); await run(); }
    catch (error) { failures.push(`${name}: ${String(error?.message ?? error).split("\n")[0].slice(0, 200)}`); }
  }
  await browser.close();
  server.close();

  fs.writeFileSync(path.join(out, "marks.json"), JSON.stringify({ marks, sizes }, null, 1));
  if (WRITE && failures.length === 0 && ONLY.length === 0) {
    fs.mkdirSync(ART_DIR, { recursive: true });
    for (const art of Object.keys(marks)) fs.copyFileSync(path.join(out, `${art}.webp`), path.join(ART_DIR, `${art}.webp`));
    const rows = Object.keys(marks).sort().map((art) => `  "${art}": ${JSON.stringify(marks[art])}`).join(",\n");
    fs.writeFileSync(MARKS_MODULE, `// Written by scripts/qa/capture-mode-cards.cjs with the pictures themselves; run it again, do not edit by hand.\n`
      + `// Each frame is a control's own box inside its picture, in percent of the picture ({x, y, w, h}).\n`
      + `export const MODE_CARD_MARKS = Object.freeze({\n${rows}\n});\n`);
    console.log(`wrote ${Object.keys(marks).length} pictures and ${path.relative(root, MARKS_MODULE)}`);
  } else if (WRITE) console.log("nothing written: every scene must run, and none may fail");
  console.log(failures.length === 0 ? "CAPTURE_OK" : `CAPTURE_FAILED\n${failures.join("\n")}`);
  process.exit(failures.length === 0 ? 0 : 1);
})();
