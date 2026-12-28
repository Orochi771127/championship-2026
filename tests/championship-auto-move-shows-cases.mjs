// Owner 2026-12-28: 54 moves of the normal battle whose name could not be seen are drawn from the 3v3's pixel parts. The
// battle keeps its launches, hits and damage; these cases hold what the player sees to what the battle reports.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { layersOf } from "../src/championship/presentation/dataArena/dataArenaPbReadableInk.js";
import { AUTO_MOVE_SHOWS, AUTO_MOVE_SHOW_CASTERS } from "../src/championship/presentation/battleFx/autoMoveShowRows.js";
import { autoMoveShowPacks, autoMoveShowPacksOf, createAutoMoveShows } from "../src/championship/presentation/battleFx/autoMoveShows.js";
import { createBattleImpactEffects } from "../src/championship/battle/battleImpactEffects.js";
import { listMoveRecordsForSpecies } from "../src/championship/battle/battleCatalogs.js";

const IDS = Object.keys(AUTO_MOVE_SHOWS).map(Number), TICK = 1000 / 60;
const read = (path) => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

/** A battle of two: one partner casts `moveId`, the other stands at `angle`. */
function battle(moveId, { angle = 0, loaded = () => true, reducedMotion = false } = {}) {
  const drawn = [], body = (slot, team, x, y) => ({ slot, team, x, drawnX: x, groundY: y, top: y - 80, height: 80, width: 80, down: false });
  const bodies = new Map([[0, body(0, 0, 400, 400)], [3, body(3, 1, 400 + 170 * Math.cos(angle), 400 + 170 * Math.sin(angle))]]);
  const parts = { ready: (pack) => loaded(pack), draw: (pack, clip, t, x, y, o) => { drawn.push({ pack, clip, t, x, y, ...o }); return true; } };
  const shows = createAutoMoveShows({ parts, reducedMotion }), launch = { object: 7, ownerSlot: 0, targetSlot: 3, moveId, phase: "PRELUDE" };
  const view = { nativeLifecycle: { active: [launch] }, specialPrelude: { slot: 0, startFrame: 0, frame: 0, endFrame: 30 } };
  const step = (frames, contact = null) => {
    drawn.length = 0; let taken = false;
    for (let i = 0; i < frames; i++) {
      if (view.specialPrelude) view.specialPrelude.frame += 1;
      shows.follow(view, bodies);
      if (contact && i === 0) taken = shows.contact({ slot: 0, targetSlot: 3, moveId, id: 1, ...contact }, bodies);
      shows.update(view, bodies, TICK);
    }
    return taken;
  };
  return { shows, view, launch, bodies, drawn, step };
}

test("every part these moves name is drawn, and is a clip of a sheet the game ships", () => {
  const manifests = new Map(), missing = [];
  for (const id of IDS) {
    for (const [part, size] of layersOf(AUTO_MOVE_SHOWS[id])) {
      const [pack, name] = part.split("/");
      if (pack === "shared-ink") continue;
      if (!manifests.has(pack)) manifests.set(pack, read(`assets/production/data-arena/pb-pixel-parts/${pack}.json`));
      for (const clip of name.includes("*") ? ["start", "loop", "end"].map((stage) => name.replace("*", stage)) : [name]) if (!manifests.get(pack).clips[clip]) missing.push(`${id} ${pack}/${clip}`);
      assert.ok(size > 0 && autoMoveShowPacks(id).includes(pack), `${id} loads ${pack}`);
    }
  }
  assert.deepEqual(missing, []);
  assert.equal(IDS.length, 54);
});

test("each move is loaded with the partner that casts it", () => {
  assert.deepEqual(Object.keys(AUTO_MOVE_SHOW_CASTERS).map(Number), IDS);
  for (const id of IDS) {
    const species = AUTO_MOVE_SHOW_CASTERS[id];
    assert.ok(listMoveRecordsForSpecies(species).some((move) => move.recordIndex === id), `species ${species} casts ${id}`);
    for (const pack of autoMoveShowPacks(id)) assert.ok(autoMoveShowPacksOf(`species-${String(species).padStart(3, "0")}`).includes(pack));
  }
  assert.deepEqual(autoMoveShowPacksOf("species-034"), []);
});

test("wind-up, flight and blow follow the battle in all eight directions, and nothing is left behind", () => {
  for (const id of IDS) for (let turn = 0; turn < 8; turn++) {
    const it = battle(id, { angle: turn * Math.PI / 4 }), name = `${id} at ${turn}/8`;
    it.step(29);
    if (AUTO_MOVE_SHOWS[id].cast) assert.ok(it.drawn.length, `${name}: the wind-up shows`);
    it.launch.phase = "PRIMARY"; it.view.specialPrelude = null; it.step(12);
    if (AUTO_MOVE_SHOWS[id].release || AUTO_MOVE_SHOWS[id].shot) assert.ok(it.drawn.length, `${name}: the release shows`);
    assert.equal(it.step(20, {}), true, `${name}: the blow is this show's`);
    const foe = it.bodies.get(3), near = it.drawn.filter((part) => Math.hypot(part.x - foe.x, part.y - (foe.top + 40)) < 230);
    assert.ok(near.length, `${name}: the blow is on the foe`);
    assert.ok(it.drawn.every((part) => [part.x, part.y, part.scaleX, part.scaleY, part.rotation].every(Number.isFinite)), `${name}: every part has a place`);
    it.view.nativeLifecycle.active = []; it.step(150);
    assert.equal(it.shows.size(), 0, `${name}: nothing stays on the field`);
  }
});

test("a move without a wind-up strikes with its own picture in the very step it is launched", () => {
  const it = battle(364); it.launch.phase = "PRIMARY"; it.view.specialPrelude = null;
  assert.equal(it.step(1, {}), true);
  assert.ok(it.shows.owns({ slot: 0, moveId: 364 }));
});

test("a shot ends at its hit and never hangs still while it waits for one", () => {
  const it = battle(562), waves = () => it.drawn.filter((part) => part.clip === "roll-r");
  it.step(29); it.launch.phase = "PRIMARY"; it.view.specialPrelude = null;
  it.step(30); const early = waves().at(-1).x; it.step(30); assert.ok(waves().at(-1).x > early, "it creeps on");
  assert.ok(waves().at(-1).x < it.bodies.get(3).x, "but not past the foe");
  it.step(1, {}); it.step(1); assert.equal(waves().length, 0);
});

test("a picture rises and turns with a partner that leaves the ground, and keeps its way once it struck", () => {
  const it = battle(251), me = it.bodies.get(0), wing = () => it.drawn.findLast((part) => part.clip === "pinion");
  it.step(29); it.launch.phase = "PRIMARY"; it.view.specialPrelude = null; it.step(2);
  const before = wing(); me.top -= 120; it.step(1); const after = wing();
  assert.ok(before.y - after.y > 80, "the wings go up with the body");
  assert.ok(after.rotation > before.rotation + 0.3, "and point down at the foe");
  it.step(1, {}); me.drawnX = me.x = it.bodies.get(3).x + 5; it.step(1);
  assert.ok(it.drawn.every((part) => Number.isFinite(part.rotation)));
});

test("while a sheet is still loading the battle keeps its older pictures, for that cast and its blow", () => {
  let here = false;
  const it = battle(543, { loaded: () => here });
  it.step(29); it.launch.phase = "PRIMARY"; it.view.specialPrelude = null; it.step(3); here = true;
  assert.equal(it.step(10, {}), false); assert.equal(it.drawn.length, 0);
  assert.equal(it.shows.owns({ slot: 0, moveId: 543 }), false);
});

test("less motion: the blow is one still picture", () => {
  for (const id of IDS) {
    const it = battle(id, { reducedMotion: true }); it.launch.phase = "PRIMARY"; it.view.specialPrelude = null; it.step(2); it.step(1, {});
    const first = JSON.stringify(it.drawn.filter((part) => part.x > 480)); it.step(1);
    if (!AUTO_MOVE_SHOWS[id].shot) assert.equal(JSON.stringify(it.drawn.filter((part) => part.x > 480)), first, `${id} holds still`);
  }
});

test("the ground ring a move's script lays down knows whose move it is", () => {
  const effects = createBattleImpactEffects(), point = { x: 0, y: 0, z: 0 };
  effects.spawn({ owner: 1, target: 2, type: 4, point, origin: { slot: 0, moveId: 158 } }); effects.spawn({ owner: 1, target: 2, type: 4, point });
  assert.deepEqual(effects.snapshot().map((effect) => effect.origin ?? null), [{ slot: 0, moveId: 158 }, null]);
});
