// Owner 2026-12-14 「征途的主線，招式動畫有時候都不顯示」: a move's art pack used to start downloading when its fighter first
// cast (or when a bench partner came in), so on a phone connection the first casts drew only the small procedural
// flash. The match now names every move it can cast, the screen loads those packs with the field, and the scene's
// library has them on its first frame.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { relayKit, relayTeamIds, RELAY_TRIAL_KIT_SIZE } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { RELAY_ROSTER, relayPartner } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { ownSpecialOf } from "../src/championship/modes/dataArena/dataArenaSignature.js";
import { burstFormsFor } from "../src/championship/contracts/productBurstEvolution.js";

const TEAM = { partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard" };
// The power key casts the partner's own special, which has a list of its own (relaySpecials).
const kitIds = (kit) => kit.moves.filter(Boolean);

test("a relay match names every move it can cast: the bench, the burst forms and the rivals too", () => {
  const speciesIndex = (entry) => Number(String(entry.speciesId).split("-").at(-1));
  // A bench partner that learned a burst form brings that form's kit mid-match.
  const formOf = (entry) => burstFormsFor(speciesIndex(entry)).find((f) => f.tier === 1 && relayPartner(`relay-species-${String(f.form).padStart(3, "0")}`));
  const bench = RELAY_ROSTER.find((entry) => formOf(entry) && !Object.values(TEAM).includes(entry.id));
  assert.ok(bench, "the roster has a partner with a playable burst form");
  const team = { ...TEAM, relayReserveId: bench.id };
  const plan = { form: formOf(bench).form, tier: 1 };
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...team, seed: 5, relayRules: "pb", relayRivalDraft: false, relayBurstPlans: { [bench.id]: plan } });
  const ids = new Set(sim.relayMoveIds());
  for (const id of relayTeamIds(team.partnerId, team.relayReserveId, team.relayThirdId)) {
    for (const move of kitIds(relayKit(id, undefined, RELAY_TRIAL_KIT_SIZE))) assert.ok(ids.has(move), `${id} can cast ${move}`);
  }
  for (const rival of sim.getState().relay.rivals) for (const move of kitIds(rival.kit)) assert.ok(ids.has(move), `rival move ${move}`);
  const formKit = kitIds(relayKit(`relay-species-${String(plan.form).padStart(3, "0")}`, undefined, RELAY_TRIAL_KIT_SIZE));
  for (const move of formKit) assert.ok(ids.has(move), `the burst form of ${bench.id} can cast ${move}`);
  const specials = new Map(sim.relaySpecials().map((row) => [row.speciesId, row.moveId]));
  const inMatch = [...sim.getState().relay.team, ...sim.getState().relay.rivals].map((entry) => entry.speciesId);
  for (const species of [...inMatch, `species-${String(plan.form).padStart(3, "0")}`]) assert.equal(specials.get(species), ownSpecialOf(species), `${species}: its special is on the list`);
  // Reading the list does not move the match.
  const before = JSON.stringify(sim.getSnapshot());
  sim.relayMoveIds();
  assert.equal(JSON.stringify(sim.getSnapshot()), before);
  assert.deepEqual(createDataArenaSimulation({ mode: "HARBOR", partnerId: "corona-cub", seed: 5 }).relayMoveIds(), [], "only a relay match has one");
});

test("packs loaded ahead of the match are ready in the scene's library on the same frame", async () => {
  const saved = { Image: globalThis.Image, document: globalThis.document, fetch: globalThis.fetch };
  const requests = [];
  let failNext = 0;
  globalThis.document = { baseURI: "http://arena.test/" };
  globalThis.Image = class { decode() { requests.push(this.src); return Promise.resolve(); } };
  globalThis.fetch = async (url) => {
    requests.push(String(url));
    if (failNext > 0) { failNext--; return { ok: false }; }
    return { ok: true, json: async () => ({ clips: {}, frames: [] }) };
  };
  try {
    const { createPbPartLibrary, preloadPbMoveParts, missingPbMoveParts } = await import("../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js");
    const PIXI = { Texture: { from: (image) => ({ image, source: {}, destroy() {} }) }, Rectangle: class {}, Sprite: class {} };
    // pb-021 draws from one pack, pb-015 from two, and every move from the shared parts.
    assert.deepEqual(missingPbMoveParts(["pb-021", "pb-015"]).sort(), ["alloy-mill", "forge", "motion-ink", "shared-ink"]);
    failNext = 1; // the host answers one burst request with an error: the pack is asked for once more
    const loaded = await preloadPbMoveParts(["pb-021", "pb-015", "relayRam"]);
    assert.deepEqual([...loaded].sort(), ["alloy-mill", "forge", "motion-ink", "shared-ink"]);
    assert.deepEqual(missingPbMoveParts(["pb-021", "pb-015"]), []);
    assert.equal(requests.filter((url) => url.endsWith(".webp")).length, 4, "one image per pack, the web copy");
    assert.equal(requests.filter((url) => url.endsWith(".png")).length, 0, "the PNG master is only the fallback");

    const library = createPbPartLibrary(PIXI, null, null);
    assert.equal(library.ready("pb-021"), false);
    library.prepare("pb-021"); library.prepare("pb-015");
    assert.equal(library.ready("pb-021"), true, "no frame passes between the prepare and the art");
    assert.equal(library.ready("pb-015"), true);
    const seen = requests.length;
    createPbPartLibrary(PIXI, null, null).prepare("pb-021");
    assert.equal(requests.length, seen, "the next match's library asks the network for nothing");
    library.dispose();

    // The next match keeps only its own packs decoded.
    await preloadPbMoveParts(["pb-002"]);
    assert.deepEqual(missingPbMoveParts(["pb-002"]), []);
    assert.deepEqual(missingPbMoveParts(["pb-021"]), ["forge"]);
    // A pack that was not loaded ahead still arrives on its own, as before.
    const late = createPbPartLibrary(PIXI, null, null);
    assert.equal(late.ready("pb-021"), false);
    await late.prepare("pb-021");
    assert.equal(late.ready("pb-021"), true);
    late.dispose();
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete globalThis[key]; else globalThis[key] = value; }
  }
});

test("a battle's own special pictures go with it; the shared ones stay for the next battle", async () => {
  const saved = { Image: globalThis.Image, document: globalThis.document, fetch: globalThis.fetch };
  const asked = [];
  globalThis.document = { baseURI: "http://arena.test/" };
  globalThis.Image = class { decode() { asked.push(this.src.split("/").at(-1)); return Promise.resolve(); } };
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ clips: {}, frames: [] }) });
  try {
    const { createPbPartLibrary } = await import("../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js");
    const PIXI = { Texture: { from: (image) => ({ image, source: {}, destroy() {} }) }, Rectangle: class {}, Sprite: class {} };
    const battle = () => createPbPartLibrary(PIXI, null, null, null, (pack) => pack.startsWith("own-"));
    const first = battle();
    await Promise.all([first.preparePack("own-show"), first.preparePack("for-all")]);
    first.dispose();
    const second = battle();
    second.preparePack("for-all");
    assert.equal(second.ready("for-all"), true, "shared: still here");
    const again = second.preparePack("own-show");
    assert.equal(second.ready("own-show"), false, "own: let go with the first battle");
    await again;
    assert.equal(second.ready("own-show"), true, "and back when its partner fights again");
    const late = second.preparePack("own-late");
    second.dispose(); // the battle ends while a picture is still on its way
    await late;
    const third = battle(), later = third.preparePack("own-late");
    assert.equal(third.ready("own-late"), false, "nothing is kept for a battle that is over");
    await later;
    assert.equal(asked.filter((name) => name === "own-show.webp").length, 2);
    assert.equal(asked.filter((name) => name === "for-all.webp").length, 1);
    // A wave ends and the next begins: who fights on is ready at once, who left is let go.
    const wave = battle();
    await Promise.all([wave.preparePack("own-stays"), wave.preparePack("own-leaves")]);
    wave.dispose(true);
    const next = battle();
    next.preparePack("own-stays");
    assert.equal(next.ready("own-stays"), true, "the same partner fights on");
    next.settle();
    next.dispose();
    const after = battle(), gone = [after.preparePack("own-stays"), after.preparePack("own-leaves")];
    assert.equal(after.ready("own-stays") || after.ready("own-leaves"), false, "the battle is over: both are gone");
    await Promise.all(gone);
    after.dispose(true);
    const last = battle();
    last.preparePack("own-stays"); last.settle();
    assert.equal(last.ready("own-stays"), true);
    const left = last.preparePack("own-leaves");
    assert.equal(last.ready("own-leaves"), false, "the next wave has nobody who uses it");
    await left; last.dispose();
    assert.match(fs.readFileSync("src/championship/presentation/vs5/createBattleFieldPixiPresentation.js", "utf8"), /resetWaveState\(\)\{[\s\S]{0,900}autoMoveAtlas\.dispose\(true\)/, "a new wave passes them on");
    const atlas = fs.readFileSync("src/championship/presentation/battleFx/autoMoveAtlas.js", "utf8");
    assert.match(atlas, /if \(!settled && fielded\.size\) \{ settled = true; parts\.settle\(\); \}/);
    assert.match(atlas, /createPbPartLibrary\(PIXI, ground, front, null, pack => showPacks\.has\(pack\) \|\| isAutoMoveSheet\(pack\)\)/, "the ordinary battle names its shows' packs");
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete globalThis[key]; else globalThis[key] = value; }
  }
});

test("the screen loads the match's move art with the field, and the scene adopts it before its first frame", () => {
  const screen = fs.readFileSync("src/championship/app/dataArenaScreen.js", "utf8");
  const body = screen.slice(screen.indexOf("async function startMatchBody(owner)"), screen.indexOf("// ------------------------------------------------------------------ overlays"));
  assert.match(body, /preloadPbMoveParts\(sim\.relayMoveIds\?\.\(\) \?\? \[\]\)/, "the load starts from the match's own move list");
  assert.ok(body.indexOf("preloadPbMoveParts(") > body.lastIndexOf("sim = makeSim("), "after the last simulation is made (a staked match makes a second)");
  assert.ok(body.indexOf("Promise.race([moveArt") < body.indexOf("mountScene();"), "the wait ends before the scene mounts");
  assert.match(body, /MOVE_ART_WAIT_MS/, "a dead link cannot hold the fight");
  const scene = fs.readFileSync("src/championship/presentation/dataArena/dataArenaPixiScene.js", "utf8");
  assert.match(scene, /for \(const id of sim\.relayMoveIds\?\.\(\) \?\? \[\]\) elementFx\.prepareMoveParts\(id\);/, "bench partners and burst forms are prepared at mount");
});

test("both radial lobby previews use the battle sheets and leave six impacts per wave", async () => {
  const saved = { Image: globalThis.Image, document: globalThis.document, fetch: globalThis.fetch };
  globalThis.document = { baseURI: "http://arena.test/" };
  globalThis.Image = class { decode() { return Promise.resolve(); } };
  globalThis.fetch = async url => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("." + url.pathname, "utf8")) });
  try {
    const { loadSalvoPreview } = await import("../src/championship/presentation/dataArena/dataArenaOriginalMovePreview.js");
    const { DATA_ARENA_TEXT } = await import("../src/championship/text/dataArenaText.js");
    for (const table of Object.values(DATA_ARENA_TEXT)) assert.ok(table["v2.arch.RADIAL_SALVO"]);
    for (const [id, pack, mark] of [["pb-325", "ice-salvo", "frost-crack"], ["pb-326", "fire-salvo", "scorch"]]) {
      const data = JSON.parse(fs.readFileSync("assets/production/data-arena/pb-pixel-parts/" + pack + ".json", "utf8"));
      const draw = await loadSalvoPreview(id);
      let depth = 0, impacts = 0;
      const ctx = { save() { depth++; }, restore() { depth--; }, drawImage(image, ...rect) {
        assert.ok(image.src.endsWith(pack + ".webp"));
        assert.ok(rect.every(Number.isFinite));
        if (data.clips[mark].some(i => data.frames[i].slice(0, 4).every((v, j) => v === rect[j]))) impacts++;
      } };
      for (const [t, count] of [[-0.1, 0], [0.61, 6], [0.88, 12], [1.13, 18], [1.4, 24], [3.2, 0]]) {
        impacts = 0;
        draw(ctx, t, 156, 102);
        assert.equal(impacts, count, id + " at " + t);
        assert.equal(depth, 0);
      }
    }
  } finally {
    Object.assign(globalThis, saved);
  }
});
