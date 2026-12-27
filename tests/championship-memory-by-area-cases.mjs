// Memory check of every area (Owner 2026-12-27: 「我剛剛玩得蠻長時間之後還是會有閃退的現象」). A phone ends a page that holds
// too much. These are the places that held pictures nobody could see any more, or whole pictures for a tiny card.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";

import { createPageMotion } from "../src/championship/app/ui/pageMotion.js";
import * as PIXI from "../assets/production/public-runtime/vendor-pixi.mjs";
import { forgetClosedPage, letPictureGoWithTexture } from "../src/championship/presentation/championshipPixiStage.js";
import { missingPbMoveParts, preloadPbMoveParts, releasePbMoveParts } from "../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js";
import { DATABASE_HERO_PORTRAITS, databaseHeroFace, databaseHeroHead } from "../src/championship/presentation/databaseHeroPortraits.js";
import { huntGateThumbnail } from "../src/championship/presentation/huntMobileReadouts.js";
import { listChampionshipGates } from "../src/championship/gate/gateCatalog.js";
import { listCageDefinitions } from "../src/championship/cage/cageCatalog.js";
import { cageUiThumbnail } from "../src/championship/presentation/cageUiArt.js";

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url));
const source = (file) => read(file).toString("utf8");
/** Width and height from the header of a WebP file. */
function webpSize(bytes) {
  const kind = bytes.toString("latin1", 12, 16);
  if (kind === "VP8X") return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  if (kind === "VP8L") { const bits = bytes.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test("a closed page stops its endless lights, so nothing keeps the page in memory", () => {
  const made = [];
  const node = () => ({ className: "", children: [], setAttribute() {}, append(...items) { this.children.push(...items); },
    animate(frames, options) { const run = { options, cancelled: 0, cancel() { this.cancelled++; } }; made.push(run); return run; } });
  const card = Object.assign(node(), { ownerDocument: { createElement: node } });
  const motion = createPageMotion({ view: { matchMedia: () => ({ matches: false }) } });
  motion.beacon(card); motion.shine(card); motion.hop(card);
  assert.deepEqual(made.map((run) => run.options.iterations), [Infinity, Infinity, undefined]);
  motion.dispose(); motion.dispose();
  assert.deepEqual(made.map((run) => run.cancelled), [1, 1, 0], "each endless one ends once; a short one ends by itself");
  assert.doesNotMatch(source("src/championship/app/ui/pageMotion.js").replace(/const forever = .*\n/, ""), /iterations: Infinity/, "every endless animation goes through forever()");
});

test("the drawing stage lets go of a touched page once that page has closed", () => {
  const closed = { isConnected: false }, open = { isConnected: true };
  const event = (srcElement) => ({ srcElement, nativeEvent: { target: srcElement }, originalEvent: null });
  const events = { _rootPointerEvent: event(closed), _rootWheelEvent: event(null), rootBoundary: { eventPool: new Map([["pointer", [event(closed), event(open)]]]) } };
  const app = { renderer: { events } };
  assert.equal(forgetClosedPage(app), true);
  const [idle, live] = events.rootBoundary.eventPool.get("pointer");
  for (const gone of [events._rootPointerEvent, idle]) assert.deepEqual([gone.srcElement, gone.nativeEvent], [null, null]);
  assert.equal(live.srcElement, open, "an open page keeps its event");
  assert.equal(forgetClosedPage(app), false);
  assert.equal(forgetClosedPage(null), false);
});

test("a destroyed texture lets go of its picture, also when Pixi's batch pool still knows the texture", () => {
  assert.equal(letPictureGoWithTexture(PIXI), true);
  assert.equal(letPictureGoWithTexture(PIXI), false, "once per page");
  const picture = { width: 8, height: 8 };
  const source = new PIXI.TextureSource({ resource: picture, scaleMode: "nearest" });
  assert.equal(source.options.resource, picture);
  source.destroy();
  assert.equal(source.destroyed, true);
  assert.equal(source.resource, null);
  assert.equal(source.options.resource, undefined);
  source.destroy();
  assert.equal(letPictureGoWithTexture(null), false);
});

test("a closed battle leaves none of its 80 prepared effects behind", () => {
  const overlay = source("src/championship/presentation/vs5/createBattleVfxThreeOverlay.js");
  assert.match(overlay, /await runtime\.unloadAll\(\);\n\s+destroyRenderer\(\);\n(?:\s+\/\/.*\n)+\s+impacts\.length = 0; cueSystems\.clear\(\); model\.clear\(\); scene\.clear\(\);/);
});

test("a pull that ends after the player left does not repaint the closed page", () => {
  assert.match(source("src/championship/app/cyberGachaView.js"), /function paint\(frame\) \{\n(?:\s+\/\/.*\n)+\s+if \(life\.signal\.aborted\) return;/);
});

test("the move pictures of a match leave with the mode, and one asked for again is kept", async (t) => {
  const held = { Image: globalThis.Image, document: globalThis.document, fetch: globalThis.fetch };
  t.after(() => { for (const [name, value] of Object.entries(held)) if (value === undefined) delete globalThis[name]; else globalThis[name] = value; });
  let open = Promise.resolve(), letGo = () => {};
  const hold = () => { open = new Promise((resolve) => { letGo = resolve; }); };
  globalThis.document = { baseURI: "http://localhost/championship.html" };
  globalThis.Image = class { decode() { return open; } };
  globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
  const move = ["pb-001"], wanted = missingPbMoveParts(move);
  assert.ok(wanted.length > 0);
  await preloadPbMoveParts(move);
  assert.deepEqual(missingPbMoveParts(move), []);
  releasePbMoveParts();
  assert.deepEqual(missingPbMoveParts(move), wanted, "everything went");
  hold();
  const late = preloadPbMoveParts(move);
  releasePbMoveParts(); // the player left while they were still loading
  letGo(); await late;
  assert.deepEqual(missingPbMoveParts(move), wanted, "a late arrival does not stay");
  hold();
  const first = preloadPbMoveParts(move);
  releasePbMoveParts();
  const again = preloadPbMoveParts(move); // and came straight back
  letGo(); await Promise.all([first, again]);
  assert.deepEqual(missingPbMoveParts(move), []);
  releasePbMoveParts();
});

test("each mode lets the move pictures go when it is left, never between two waves", () => {
  assert.match(source("src/championship/app/dataArenaScreen.js"), /await capped;\n\s+if \(typeof releasePbMoveParts === "function"\) releasePbMoveParts\(\);/);
  assert.match(source("src/championship/worldMap/worldMapSession.js"), /lookSheets\.clear\(\);\n\s+releasePbMoveParts\(\);/);
  assert.match(source("src/championship/presentation/battleFx/autoMoveAtlas.js"), /parts\.dispose\(passOn\); if \(!passOn\) releasePbMoveParts\(\);/);
  assert.match(source("src/championship/app/dataArenaScreen.js"), /function leaveSelect\(\) \{[^}]*paintRoomKey = null; \}/, "the lobby's list goes when a match starts");
});

test("a list of partners uses the small cut of the same head", () => {
  const table = JSON.parse(source("src/data/championship/database-hero-heads.v1.json"));
  assert.equal(new Set(table.entries.map((row) => row.sha256)).size, table.entries.length);
  const rows = new Map(table.entries.map((row) => [row.sha256, row]));
  for (const hero of DATABASE_HERO_PORTRAITS.entries) {
    const face = databaseHeroFace(hero), head = databaseHeroHead(hero);
    if (!face) { assert.equal(head, null, hero.speciesId); continue; }
    assert.ok(head, `${hero.speciesId}: run scripts/build-dex-hero-heads.py`);
    assert.ok(Math.abs(head.size - Math.min(320, face[2] / 0.8)) <= 0.5, `${hero.speciesId}: cut with another face`);
    const bytes = read(head.src);
    assert.deepEqual(webpSize(bytes), [head.size, head.size], head.src);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), rows.get(hero.sha256).headSha256, head.src);
  }
  assert.equal(databaseHeroHead(null), null);
});

test("the cards of hunt maps and cages show small pictures", () => {
  const gates = listChampionshipGates();
  assert.equal(gates.length, 16);
  for (const gate of gates) {
    const card = huntGateThumbnail(gate, "http://localhost/championship.html");
    assert.match(card.src, /^assets\/production\/hunt\/gate-thumbs-20261227\//);
    assert.deepEqual(webpSize(read(card.src)), [480, 480], card.src);
  }
  for (const cage of listCageDefinitions()) { const card = cageUiThumbnail(cage.moduleId); if (card) assert.deepEqual(webpSize(read(card)), [256, 192], card); }
  assert.equal(source("src/championship/app/vs4Screens.js").match(/const src = cageUiThumbnail\((?:placement|item)\.moduleId\) \?\? cageUiImage\(/g)?.length, 2);
});
