// Owner 2026-12-14: 「3v3 data arena的招式他326招的動畫，不管在什麼模式都可以正確施放，然後要用適合網頁遊戲的格式」.
//
// Every one of the 326 moves is played here through the one effect player both hosts use (the 3v3 scene and the world
// map), with only its own art packs loaded, the way each host calls it. A move passes when it has an animation of its
// own, nothing throws, and no drawing asks for art that is not there. The art itself must be on disk as a JSON of
// frames, the PNG master and its lossless WebP web copy, and the WebP must have been made from that PNG.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";

const ART = "assets/production/data-arena/pb-pixel-parts/";
const sha = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

// A renderer that accepts every call: the check is about which art a move asks for, not about pixels.
class Node {
  constructor() { this.children = []; this.scale = { set() {}, x: 1, y: 1 }; this.position = { set() {}, x: 0, y: 0 }; this.pivot = { set() {} }; this.anchor = { set() {} }; this.visible = true; this.alpha = 1; this.parent = null; }
  addChild(child) { this.children.push(child); return child; } addChildAt(child) { this.children.push(child); return child; } removeChild(child) { return child; } removeChildren() { this.children = []; } setChildIndex() {} destroy() {}
}
const anyCall = { get(target, key) { if (key in target) return target[key]; return typeof key === "symbol" ? undefined : () => target.self; } };
class Graphics extends Node { constructor() { super(); this.context = { instructions: [] }; this.self = new Proxy(this, anyCall); return this.self; } }
class Texture { constructor(options = {}) { Object.assign(this, options); this.source = options.source ?? {}; } destroy() {} static from() { return new Texture(); } }
Texture.WHITE = new Texture(); Texture.EMPTY = new Texture();
class Rectangle { constructor(x, y, width, height) { Object.assign(this, { x, y, width, height }); } }
class Sprite extends Node { constructor(texture) { super(); this.texture = texture; this.tint = 0xffffff; this.rotation = 0; } }
const PIXI = { Graphics, Container: Node, Sprite, Texture, Rectangle };

function withBrowser(work, { failImage = () => false } = {}) {
  const saved = { Image: globalThis.Image, document: globalThis.document, fetch: globalThis.fetch };
  const requests = [];
  globalThis.document = { baseURI: "http://arena.test/" };
  globalThis.Image = class { decode() { requests.push(this.src); return failImage(this.src) ? Promise.reject(new Error("decode")) : Promise.resolve(); } };
  globalThis.fetch = async (url) => {
    const name = String(url).split("/").pop();
    requests.push(String(url));
    return fs.existsSync(ART + name) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(ART + name, "utf8")) } : { ok: false };
  };
  return Promise.resolve(work(requests)).finally(() => {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete globalThis[key]; else globalThis[key] = value; }
  });
}

test("each of the 326 moves has its art on disk: frames, the PNG master and a WebP made from it", async () => {
  const { PB324_MOVES } = await import("../src/championship/modes/dataArena/dataArenaPb324Catalog.js");
  const { createPbPartLibrary } = await import("../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js");
  assert.equal(PB324_MOVES.length, 326);
  const library = createPbPartLibrary({}, null, null);
  const used = new Set(), bare = [];
  for (const move of PB324_MOVES) {
    const packs = library.packsOf(move.id);
    if (!packs.length) bare.push(move.id);
    for (const pack of packs) used.add(pack);
  }
  assert.deepEqual(bare, [], "every move names the packs its art comes from (the last twelve joined on 2026-12-14)");
  const onDisk = fs.readdirSync(ART).filter((name) => name.endsWith(".json") && !name.endsWith(".manifest.json")).map((name) => name.slice(0, -5)).sort();
  // A Journey gatekeeper draws its blows with a pack of its own, which no partner's move uses.
  const { bossArtPacks } = await import("../src/championship/presentation/dataArena/dataArenaBossArt.js");
  const { BOSS_FIELDS } = await import("../src/championship/modes/dataArena/dataArenaBossData.js");
  for (const field of Object.keys(BOSS_FIELDS)) for (const pack of bossArtPacks(field)) used.add(pack);
  const { STAGE_FIELD_PACK } = await import("../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js");
  used.add(STAGE_FIELD_PACK);
  // The whale's ultimate in the normal battle has a wave of its own.
  const { CROWN_WAVE_PACK } = await import("../src/championship/presentation/battleFx/autoCrownWave.js");
  used.add(CROWN_WAVE_PACK);
  // The dust of a knockout in the normal battle.
  used.add((await import("../src/championship/presentation/battleFx/autoMoveAtlas.js")).FALL_DUST.pack);
  // The one mark of an ordinary attack in the normal battle.
  used.add((await import("../src/championship/presentation/battleFx/clearHits.js")).CLEAR_HIT.pack);
  // The partners' own specials, each with its own show.
  { const shows = await import("../src/championship/presentation/signatureShows/index.js"); for (const move of shows.SIGNATURE_SHOW_MOVES) for (const pack of shows.signatureShowPacks(move)) used.add(pack); }
  // Each redrawn move of the normal battle has one small sheet with only its own drawings.
  { const auto = await import("../src/championship/presentation/battleFx/autoMoveShows.js"); const { AUTO_MOVE_SHOWS } = await import("../src/championship/presentation/battleFx/autoMoveShowRows.js"); for (const move of Object.keys(AUTO_MOVE_SHOWS)) for (const pack of auto.autoMoveShowPacks(Number(move))) used.add(pack); }
  assert.deepEqual([...used].sort(), onDisk, "every pack belongs to a move, gatekeeper, normal-battle ultimate or stage field and every used pack exists");

  const index = JSON.parse(fs.readFileSync("tests/fixtures/pb-pixel-parts-webp.v1.json", "utf8"));
  assert.equal(index.encoding, "webp-lossless-exact");
  assert.deepEqual(Object.keys(index.packs).sort(), onDisk);
  let png = 0, webp = 0;
  for (const pack of onDisk) {
    const row = index.packs[pack], hint = `${pack}: run python scripts/vfx/encode_pb_pixel_parts_webp.py`;
    assert.equal(sha(`${ART}${pack}.png`), row.pngSha256, `the PNG changed after its WebP was made -- ${hint}`);
    assert.equal(sha(`${ART}${pack}.webp`), row.webpSha256, `the WebP is not the one the index records -- ${hint}`);
    const data = JSON.parse(fs.readFileSync(`${ART}${pack}.json`, "utf8"));
    for (const [clip, frames] of Object.entries(data.clips)) for (const frame of frames) assert.ok(data.frames[frame], `${pack}/${clip} names frame ${frame}`);
    png += row.pngBytes; webp += row.webpBytes;
  }
  assert.ok(webp < png * 0.6, `the web copies are well under the masters' size (${webp} of ${png} bytes)`);

  // Both files of every pack are published.
  const allow = fs.readFileSync("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json", "utf8");
  const inputs = fs.readFileSync("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json", "utf8");
  for (const pack of onDisk) for (const type of [".json", ".webp", ".png"]) {
    assert.ok(allow.includes(`"${ART}${pack}${type}"`), `${pack}${type} is on the public allowlist`);
    assert.ok(inputs.includes(`"${ART}${pack}${type}"`), `${pack}${type} is a build input`);
  }
});

test("the loader takes the WebP and falls back to the PNG master", async () => {
  await withBrowser(async (requests) => {
    const { preloadPbMoveParts, missingPbMoveParts } = await import("../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js");
    await preloadPbMoveParts([]);
    assert.deepEqual(await preloadPbMoveParts(["pb-021"]), ["forge", "shared-ink"]);
    assert.deepEqual(requests.filter((url) => /forge\.(webp|png)$/.test(url)).map((url) => url.split(".").pop()), ["webp", "png"], "the WebP is tried first, then the PNG");
    assert.deepEqual(missingPbMoveParts(["pb-021"]), []);
    await preloadPbMoveParts([]);
  }, { failImage: (src) => src.endsWith("forge.webp") });
});

test("all 326 moves play their own animation and draw their own art in the 3v3 scene and on the world map", async () => {
  await withBrowser(async () => {
    const { PB324_MOVES } = await import("../src/championship/modes/dataArena/dataArenaPb324Catalog.js");
    const { relayMove } = await import("../src/championship/modes/dataArena/dataArenaRelay.js");
    const { createDataArenaPixelFxV2 } = await import("../src/championship/presentation/dataArena/dataArenaPixelFxV2.js");
    const { preloadPbMoveParts } = await import("../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js");
    const { createWorldBattleFx } = await import("../src/championship/worldMap/worldBattleFx.js");
    const { worldMove } = await import("../src/championship/worldMap/worldBattleMoves.js");
    const problems = [];
    let packDraws = 0;
    const judge = (host, move, seen, faults = 0) => {
      const note = (text) => problems.push(`${host} ${move.id} ${move.nameZh}: ${text}`);
      packDraws += seen.ownLibraryDraws;
      if (faults) note(`${faults} drawing errors`);
      // The shared dust and rings do not count: a move that lost its own art would still show those.
      if (!seen.ownLibraryDraws) note("none of its pack art was drawn");
      for (const miss of seen.libraryMisses) note(miss.startsWith("pack:") ? `draws from a pack it does not list (${miss.slice(5)})` : `asks for a clip its pack does not have (${miss.slice(5)})`);
    };
    for (const move of PB324_MOVES) {
      // Only this move's packs are loaded: art it takes from another move's pack would be missing in a real match.
      await preloadPbMoveParts([move.id]);
      const type = relayMove(move.id, Boolean(move.ultimate))?.type;

      // The 3v3 scene (presentation/dataArena/dataArenaPixiScene.js): every phase with both bodies followed, plus the
      // set pieces its own events start for the move's archetype.
      {
        const fx = createDataArenaPixelFxV2({ PIXI, ground: new Node(), front: new Node(), quality: "high" });
        const note = (text) => problems.push(`arena ${move.id} ${move.nameZh}: ${text}`);
        const run = (work) => { try { work(); } catch (error) { note(String(error?.message ?? error)); } };
        const step = (frames) => run(() => { for (let i = 0; i < frames; i++) fx.update(16); });
        fx.prepareMoveParts(move.id);
        const art = fx.moveArt(move.id);
        if (!art.own) note("no animation of its own");
        if (!art.ready) note(`its packs are not ready after the preload (${art.packs})`);
        const caster = () => ({ x: 200, y: 200, footY: 210 }), foe = () => ({ x: 420, y: 210, footY: 220 });
        const at = { x: 200, y: 200, angle: 0.05, moveId: move.id }, hitAt = { x: 420, y: 210, groundY: 218, angle: 0.05, moveId: move.id, heavy: Boolean(move.ultimate) };
        const zone = { moveId: move.id, x: 420, y: 218, radius: 110, delay: 0.3, actionId: 7 };
        let flying = true, shotX = 220;
        const shot = () => (flying ? { x: (shotX += 12), y: 204, footY: 214 } : null);
        run(() => fx.cast({ ...at, windup: 0.3, follow: caster, foe })); step(20);
        run(() => fx.release({ ...at, melee: type === "LUNGE" || type === "BLINK", follow: caster, foe }));
        if (move.archetype === "METEOR_RAIN") run(() => fx.meteorDrop({ x: 420, y: 210, moveId: move.id, radius: 120 }));
        if (move.archetype === "VORTEX_PULL") run(() => fx.vortex({ x: 420, y: 210, moveId: move.id, radius: 118 }));
        if (move.archetype === "GROUND_SPIKES") run(() => fx.groundSpike({ x: 380, y: 210, moveId: move.id }));
        if (move.archetype === "TELEKINESIS_SLAM") run(() => fx.psychicCage({ x: 420, y: 210, moveId: move.id, radius: 100 }));
        if (move.archetype === "STREAM_BEAM") run(() => fx.beamStream({ moveId: move.id, followStart: caster, followEnd: foe }));
        if (move.archetype === "RADIAL_SALVO") run(() => fx.radialSalvo({ moveId: move.id, x: 200, y: 210, salvo: [0, 1, 2, 3, 4, 5].map((spoke) => ({ x: 200 + Math.cos(spoke) * 150, y: 210 + Math.sin(spoke) * 90, bearing: spoke, launch: spoke * 0.02, flight: 0.3 })) }));
        if (type === "ZONE") run(() => fx.darkEvent("place", zone));
        if (move.ultimate || move.powerSkill) run(() => fx.ult({ moveId: move.id, center: { x: 200, y: 200 }, target: foe(), angle: 0.05 }));
        run(() => fx.projectile({ follow: shot, moveId: move.id, angle: 0.05 }));
        step(16); flying = false;
        run(() => fx.hit({ ...hitAt, follow: foe, caster, hitIndex: 0 }));
        if (move.archetype === "FLURRY_COMBO") run(() => fx.hit({ ...hitAt, follow: foe, caster, hitIndex: 2, final: true }));
        if (["SHOCKWAVE_RING", "LEAP_SLAM", "GRAB_SLAM", "TELEKINESIS_SLAM"].includes(move.archetype)) run(() => fx.craterShockwave({ x: 420, y: 218, moveId: move.id, radius: 132 }));
        if (type === "ZONE") run(() => { if (!fx.darkEvent("burst", zone)) fx.area({ x: 420, y: 210, radius: 100, moveId: move.id }); });
        else run(() => fx.area({ x: 420, y: 210, radius: 100, moveId: move.id }));
        step(100);
        judge("arena", move, fx.getDiagnostics());
        fx.dispose();
      }

      // The world map: its own effect layer (worldMap/worldBattleFx.js), fed the events worldMap/worldBattle.js
      // emits for this move's shape there.
      {
        const kit = worldMove(move.id, { ultimate: Boolean(move.ultimate) });
        const state = { time: 0, tamer: { id: 1, x: 70, y: 104, hp: 1 }, partner: { id: 2, x: 100, y: 100, hp: 100, kit: null },
          enemies: [{ id: 3, x: 190, y: 106, hp: 100 }], telegraphs: [], zones: [], events: [], extraction: null, nearEvent: null };
        const layer = createWorldBattleFx({ PIXI, ground: new Node(), front: new Node(), liftAt: () => 0, battle: { state }, reducedMotion: false, baseUrl: null });
        const play = (events, frames) => { layer.frame(events, 16); for (let i = 1; i < frames; i++) layer.frame([], 16); state.time += frames * 0.016; };
        const angle = Math.atan2(6, 90), base = { sourceId: 2, targetId: 3, kind: "PARTNER", moveId: move.id, x: 100, y: 100, tx: 190, ty: 106, angle, heavy: kit.heavy };
        const hurt = { type: "HIT", targetId: 3, kind: "MINION", x: 190, y: 106, amount: 20, sourceId: 2, sourceKind: "PARTNER", moveId: move.id, heavy: kit.heavy };
        // The session asks for the art before the zone opens; here the layer's own request finds it already loaded.
        state.partner.kit = { moves: [{ id: move.id }] };
        play([{ ...base, type: "CAST", moveType: kit.type, slot: kit.slot, windup: kit.windup }], 20);
        const release = { ...base, type: "MOVE_RELEASE", moveType: kit.type, shape: kit.shape, slot: kit.slot, radius: kit.radius, length: kit.length, beam: kit.beam };
        if (kit.shape === "SHOT") {
          play([release, { type: "SHOT", sourceId: 2, targetId: 3, moveId: move.id, x: 100, y: 100, tx: 190, ty: 106, travel: 0.25, count: kit.count, beam: kit.beam }], 16);
          play([{ type: "MOVE_HIT", moveId: move.id, sourceId: 2, targetId: 3, x: 190, y: 106, angle, heavy: kit.heavy }, hurt], 1);
        } else if (kit.shape === "ZONE") {
          const mark = { id: 9, shape: "CIRCLE", x: 190, y: 106, radius: kit.radius, startedAt: state.time, hitsAt: state.time + kit.delay, friendly: true, resolved: false, moveId: move.id, weight: 2, sourceId: 2 };
          state.telegraphs.push(mark);
          play([release, { type: "TELEGRAPH", id: 9, shape: "CIRCLE", x: 190, y: 106, weight: 2, friendly: true, sourceId: 2, moveId: move.id, radius: kit.radius, delay: kit.delay }], Math.ceil(kit.delay / 0.016));
          state.telegraphs.length = 0;
          play([{ type: "TELEGRAPH_HIT", mark, weight: 2, moveId: move.id, friendly: true }, hurt], 1);
        } else if (kit.shape === "SHIELD") play([release], 1);
        else play([release, hurt], 1);
        play([], 100);
        const seen = layer.diagnostics();
        judge("world", move, seen.moves, seen.faults);
        layer.dispose();
      }
    }
    await preloadPbMoveParts([]);
    assert.deepEqual(problems, [], `${problems.length} problems`);
    assert.ok(packDraws > 20000, `the packs' art is what gets drawn (${packDraws} draws)`);
  });
});

test("the world map loads its roster's move art behind the gate and keeps late arrivals covered", async () => {
  const { resolveWorldPartner, worldKitMoveIds, worldDefaultBurst } = await import("../src/championship/worldMap/worldBattleMoves.js");
  const { RELAY_ROSTER } = await import("../src/championship/modes/dataArena/dataArenaRelayRoster.js");
  const entry = RELAY_ROSTER.find((row) => worldDefaultBurst(row.speciesId));
  assert.ok(entry, "a roster species with a burst form");
  const kit = resolveWorldPartner({ speciesId: entry.speciesId, power: 1, burst: worldDefaultBurst(entry.speciesId) });
  const ids = worldKitMoveIds(kit);
  for (const move of [...kit.moves, kit.ultimate, ...kit.burst.moves, kit.burst.ultimate]) if (move) assert.ok(ids.includes(move.id), `${move.id} is listed`);
  assert.ok(ids.length >= kit.moves.length + kit.burst.moves.length);
  assert.deepEqual(worldKitMoveIds(null), []);

  const session = fs.readFileSync("src/championship/worldMap/worldMapSession.js", "utf8");
  const enter = session.slice(session.indexOf("async function enterZone("), session.indexOf("async function curtainOver("));
  assert.ok(enter.indexOf("preloadMoveArt()") > enter.indexOf("battle = createZoneBattle("), "after the zone's fight is made");
  assert.ok(enter.indexOf("await moveArt;") > 0 && enter.indexOf("await moveArt;") < enter.indexOf("mountZoneScene("), "the art is there before the zone opens");
  assert.match(session, /preloadPbMoveParts\(ids\)/);
  assert.match(session, /MOVE_ART_WAIT_MS/, "a dead link cannot hold the gate");
  const fx = fs.readFileSync("src/championship/worldMap/worldBattleFx.js", "utf8");
  assert.match(fx, /for \(const id of worldKitMoveIds\(kit\)\) moves\.prepareMoveParts\?\.\(id\);/, "a unit that walks in later has its art asked for at once");
});

test("the world map draws as held beams the same moves the 3v3 does", async () => {
  const { PB324_MOVES } = await import("../src/championship/modes/dataArena/dataArenaPb324Catalog.js");
  const { relayMove, relayHeldBeam } = await import("../src/championship/modes/dataArena/dataArenaRelay.js");
  const { resolveMoveSpecV2 } = await import("../src/championship/modes/dataArena/dataArenaMoveCatalogV2.js");
  const { worldMove } = await import("../src/championship/worldMap/worldBattleMoves.js");
  const beams = [];
  for (const move of PB324_MOVES) {
    const relay = relayMove(move.id, Boolean(move.ultimate));
    // The 3v3 asks with the effect look's archetype, the world map with the move's own: one answer.
    assert.equal(relayHeldBeam(relay), relayHeldBeam(relay, resolveMoveSpecV2(move.id)?.v2Archetype), move.id);
    assert.equal(worldMove(move.id, { ultimate: Boolean(move.ultimate) }).beam, relayHeldBeam(relay), move.id);
    if (relayHeldBeam(relay)) beams.push(move.id);
  }
  assert.ok(beams.length >= 5, `held beams: ${beams}`);
  const simulation = fs.readFileSync("src/championship/modes/dataArena/dataArenaSimulation.js", "utf8");
  assert.match(simulation, /const isTrialBeam = \(moveId, move, v2\) => relayHeldBeam\(move, v2\?\.v2Archetype\);/);
});

// Owner 2026-12-22: 「都還有那種程式畫的招式」. Three marks belong to every blow and not to a move: the slide after a hit, the
// landing after a launch and the cold round a slowed body. They were two dashed lines, a white asterisk and soft glows.
test("the marks every blow shares are drawn from the shared pack, and wait for it", async () => {
  await withBrowser(async () => {
    const { createDataArenaPixelFxV2 } = await import("../src/championship/presentation/dataArena/dataArenaPixelFxV2.js");
    const { preloadPbMoveParts } = await import("../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js");
    const marks = { footDust: { x: 200, y: 200, dx: 1, dy: 0, dash: true }, landDust: { x: 200, y: 200, radius: 40 }, chillMist: { x: 200, y: 200 }, eventRing: { x: 200, y: 200, radius: 50, tint: 0xeaf6ff } };
    await preloadPbMoveParts([]);
    const bare = createDataArenaPixelFxV2({ PIXI, ground: new Node(), front: new Node(), quality: "high" });
    for (const name of ["footDust", "landDust", "chillMist"]) assert.equal(bare[name](marks[name]), false, `${name} leaves the old mark when its art is missing`);
    await preloadPbMoveParts(["pb-324"]);
    for (const [name, at] of Object.entries(marks)) {
      const fx = createDataArenaPixelFxV2({ PIXI, ground: new Node(), front: new Node(), quality: "high" });
      fx.prepareMoveParts("pb-324");
      assert.equal(fx[name](at), true, name);
      for (let i = 0; i < 6; i++) fx.update(16);
      const seen = fx.getDiagnostics();
      assert.ok(seen.libraryDraws > 0, `${name} draws its part`);
      assert.deepEqual([...seen.libraryMisses], [], name);
    }
    await preloadPbMoveParts([]);
  });
});
