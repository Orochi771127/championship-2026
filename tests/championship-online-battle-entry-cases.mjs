// 連線對戰 is one door (Owner 2026-12-17): behind it 自走棋對戰 (the room lobby of the auto battle) and 3v3 競技場
// (the arena's room server). The real layout and both matches are played in the browser tests.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createBattleSelectView } from "../src/championship/app/vs5Screens.js";
import { ONLINE_COPY } from "../src/championship/text/onlineText.js";
import { DATA_ARENA_TEXT } from "../src/championship/text/dataArenaText.js";

class Node {
  constructor(tagName) { this.tagName = tagName; this.children = []; this.dataset = {}; this.attributes = {}; this.listeners = {}; this.textContent = ""; this.className = "";
    this.classList = { add: name => { this.className += ` ${name}`; } }; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(name, listener) { this.listeners[name] = listener; }
  click() { if (!this.disabled) this.listeners.click?.(); }
}
const descendants = node => [node, ...node.children.flatMap(descendants)];
function useDocument(t) {
  const original = globalThis.document;
  globalThis.document = { createElement: tag => new Node(tag), createDocumentFragment: () => new Node("fragment") };
  t.after(() => { if (original === undefined) delete globalThis.document; else globalThis.document = original; });
  return new Node("main");
}
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness(t, lobby, extra = {}) {
  const root = useDocument(t), opened = [], mounted = []; let cube;
  const view = createBattleSelectView({ root, matches: [], menuCopy: { menu: "對戰", chooseMatch: "選擇對戰", availableMatches: "賽事", faceNotice: "模式" },
    mountCube: options => { cube = options; return { dispose() {} }; }, getModeMatches: () => [], onEnter: () => ({ ok: true }),
    onOpenDataArena: (button, options) => { opened.push([button, options]); },
    onlineLobby: { room: (panel, hooks) => { const node = new Node("section"); node.dataset.onlinePanel = "room"; panel.append(node); mounted.push(hooks); return { dispose() {} }; }, ...lobby }, ...extra });
  const panel = name => descendants(root).find(node => node.dataset.onlinePanel === name) ?? null;
  const way = kind => descendants(root).find(node => node.dataset.onlineWay === kind) ?? null;
  const button = text => descendants(root).find(node => node.tagName === "button" && node.textContent === text) ?? null;
  return { root, view, opened, mounted, panel, way, button, select: async id => { cube.onSelect(id); await flush(); } };
}
const words = node => descendants(node).map(n => n.textContent).filter(Boolean);

test("連線對戰 shows two cards, and each goes to its own room", async t => {
  const h = harness(t, { roomOnly: true, arena: true });
  await h.select("LINK_BATTLE");
  assert.ok(h.panel("link"), "the chooser is shown");
  assert.equal(h.panel("room"), null, "no room is opened before a way is chosen");
  assert.deepEqual(words(h.way("auto")).slice(0, 2), ["自走棋對戰", "1～3 隻・自動開打"]);
  assert.deepEqual(words(h.way("arena")).slice(0, 2), ["3v3 競技場", "3 隻・自己操作"]);
  assert.ok(words(h.panel("link")).includes("連線對戰"));

  h.way("auto").click();
  assert.ok(h.panel("room"), "自走棋對戰 opens the room lobby");
  assert.equal(h.panel("link"), null);
  assert.equal(h.mounted.length, 1);
  h.button("返回連線對戰").click();
  assert.ok(h.panel("link"), "the lobby's back key returns to the chooser");
  assert.equal(h.panel("room"), null);

  const arena = h.way("arena"); arena.click();
  assert.equal(h.opened.length, 1);
  assert.equal(h.opened[0][0], arena, "the arena gets the pressed card, to give focus back to");
  assert.deepEqual(h.opened[0][1], { room: true });
  h.view.dispose();
});

test("without a room server the door goes straight to the room lobby", async t => {
  const h = harness(t, { roomOnly: true, arena: false });
  await h.select("LINK_BATTLE");
  assert.equal(h.panel("link"), null);
  assert.ok(h.panel("room"));
  assert.ok(h.button("返回賽事選擇"));
  h.view.dispose();
});

test("the arena card wears the arena's padlock", async t => {
  const locked = [];
  const h = harness(t, { roomOnly: true, arena: true }, { markModeLock: (node, id) => { locked.push([node.dataset.onlineWay ?? node.id ?? "", id]); } });
  await h.select("LINK_BATTLE");
  assert.ok(locked.some(([way, id]) => way === "arena" && id === "ARENA"));
  h.view.dispose();
});

test("every language names the door and both ways", () => {
  const keys = ["linkTitle", "linkHint", "linkAuto", "linkAutoSub", "linkArena", "linkArenaSub", "linkBack", "roomLoadFailed", "roomTitle", "roomHint"];
  for (const [locale, copy] of Object.entries(ONLINE_COPY)) for (const key of keys) assert.ok(typeof copy[key] === "string" && copy[key].length > 0, `${locale} ${key}`);
  const zh = ONLINE_COPY["zh-Hant"];
  assert.equal(zh.linkTitle, "連線對戰"); assert.equal(zh.linkAuto, "自走棋對戰"); assert.equal(zh.linkArena, "3v3 競技場"); assert.equal(zh.roomTitle, "自走棋對戰");
  for (const copy of Object.values(ONLINE_COPY)) assert.equal(copy.roomTitle, copy.linkAuto, "the lobby is titled as its card");
  // The live server issues six digits whatever the game asks for (migration 004), so the hint names no length.
  for (const [locale, copy] of Object.entries(ONLINE_COPY)) assert.doesNotMatch(copy.roomPlaceholder, /\d/, `${locale} roomPlaceholder`);
  for (const [locale, copy] of Object.entries(DATA_ARENA_TEXT)) { assert.match(copy["room.key"], /3v3/, `${locale} room.key`); assert.match(copy["room.title"], /3v3/, `${locale} room.title`); }
  assert.equal(DATA_ARENA_TEXT["zh-Hant"]["room.title"], "3v3 競技場");
  assert.match(readFileSync(new URL("../src/championship/text/zhHant.js", import.meta.url), "utf8"), /HUB_LINK: "連線對戰"/);
});

test("opened from 連線對戰, the arena's team select leads with the room key", () => {
  const arena = readFileSync(new URL("../src/championship/app/dataArenaScreen.js", import.meta.url), "utf8");
  assert.match(arena, /const roomFirst = Boolean\(roomKey && online\?\.enterRoom\);/);
  assert.match(arena, /roomFirst \? \[roomKey, start\]/);
  const main = readFileSync(new URL("../src/championship/app/main.js", import.meta.url), "utf8");
  assert.match(main, /enterRoom: room === true && !campaign/);
  assert.match(main, /arena: Boolean\(onlineConfig\.arenaServer\)/);
});

test("the two keys wear Codex's pictures, registered as the game's own art", async t => {
  const h = harness(t, { roomOnly: true, arena: true });
  await h.select("LINK_BATTLE");
  for (const kind of ["auto", "arena"]) {
    const art = descendants(h.way(kind)).find(node => node.tagName === "img");
    assert.equal(art.src, `assets/production/ui/online-ways-r1/${kind}.webp`);
    assert.equal(art.alt, "", "decorative: the key's words carry the meaning");
  }
  h.view.dispose();
  const manifest = JSON.parse(readFileSync(new URL("../assets/production/ui/online-ways-r1/manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.rightsStatus, "ORIGINAL_GENERATED");
  assert.deepEqual(manifest.files.map(file => file.key).sort(), ["arena", "auto"]);
  const { createHash } = await import("node:crypto");
  for (const file of manifest.files) {
    const bytes = readFileSync(new URL(`../${file.path}`, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), file.sha256, file.path);
    assert.equal(bytes.subarray(8, 12).toString(), "WEBP");
    assert.ok(bytes.length < 80000, `${file.path} ${bytes.length}`);
  }
  const index = JSON.parse(readFileSync(new URL("../assets/production/ART_PRODUCTION_INDEX.json", import.meta.url), "utf8"));
  const entry = index.entries.find(row => row.assetId === "art:ui:online-ways:r1");
  assert.equal(entry.manifestPath, "assets/production/ui/online-ways-r1/manifest.json");
  assert.equal(entry.runtimeEligible, true);
  assert.equal(index.summary.registeredRuntimeBundles, index.entries.length);
});
