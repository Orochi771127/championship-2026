// Owner 2026-12-28: the moves of the normal battle whose name could not be seen are drawn from the 3v3's pixel parts. The
// battle keeps its launches, hits and damage; these cases hold what the player sees to what the battle reports.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { layersOf } from "../src/championship/presentation/dataArena/dataArenaPbReadableInk.js";
import { AUTO_MOVE_SHOWS, AUTO_MOVE_SHOW_CASTERS } from "../src/championship/presentation/battleFx/autoMoveShowRows.js";
import { autoMoveShowPacks, autoMoveShowPacksOf, createAutoMoveShows, isAutoMoveSheet } from "../src/championship/presentation/battleFx/autoMoveShows.js";
import { autoMoveBindings } from "../src/championship/presentation/battleFx/autoMoveBindings.js";
import { CROWN_WAVE_MOVE } from "../src/championship/presentation/battleFx/autoCrownWave.js";
import { createBattleImpactEffects } from "../src/championship/battle/battleImpactEffects.js";
import { listMoveRecordsForSpecies } from "../src/championship/battle/battleCatalogs.js";
import { battleSpecialPreludeInputs } from "../src/championship/battle/battleSpecialPrelude.js";

const IDS = Object.keys(AUTO_MOVE_SHOWS).map(Number), TICK = 1000 / 60;
/** Most moves have one caster, one has two. */
const casters = (id) => [AUTO_MOVE_SHOW_CASTERS[id]].flat();
/** Launched with the pause that announces a special? The battle decides it from the move's own record. */
const announced = (id) => Boolean(battleSpecialPreludeInputs(casters(id)[0], listMoveRecordsForSpecies(casters(id)[0]).find((move) => move.recordIndex === id)));
const read = (path) => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

/** A battle of two: one partner casts `moveId`, the other stands at `angle`. */
function battle(moveId, { angle = 0, loaded = () => true, reducedMotion = false } = {}) {
  const drawn = [], body = (slot, team, x, y) => ({ slot, team, x, drawnX: x, groundY: y, top: y - 80, height: 80, width: 80, down: false });
  const bodies = new Map([[0, body(0, 0, 400, 400)], [3, body(3, 1, 400 + 170 * Math.cos(angle), 400 + 170 * Math.sin(angle))]]);
  const parts = { ready: (pack) => loaded(pack), draw: (pack, clip, t, x, y, o) => { drawn.push({ pack, clip, t, x, y, ...o }); return true; } };
  const shows = createAutoMoveShows({ parts, reducedMotion }), launch = { object: 7, cast: 1, ownerSlot: 0, targetSlot: 3, moveId, phase: "PRELUDE" };
  const view = { nativeLifecycle: { active: [launch] }, specialPrelude: announced(moveId) ? { slot: 0, startFrame: 0, frame: 0, endFrame: 30 } : null };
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

const sheets = new Map(), sheetOf = (id) => sheets.get(id) ?? sheets.set(id, read(`assets/production/data-arena/pb-pixel-parts/auto-${id}.json`)).get(id);

test("every part these moves name is on the move's own sheet, with the pixels of the pack it comes from", () => {
  const packs = new Map(), pack = (name) => packs.get(name) ?? packs.set(name, read(`assets/production/data-arena/pb-pixel-parts/${name}.json`)).get(name);
  const missing = [], record = read("tests/fixtures/auto-move-sheets.v1.json");
  assert.equal(IDS.length, 150); assert.equal(Object.keys(record).length, 150);
  for (const id of IDS) {
    assert.deepEqual(autoMoveShowPacks(id), [`auto-${id}`]); assert.ok(isAutoMoveSheet(`auto-${id}`));
    const { clips, frames } = sheetOf(id), from = new Set();
    for (const [part, size] of layersOf(AUTO_MOVE_SHOWS[id])) {
      assert.ok(size > 0);
      if (!part.startsWith("shared-ink/")) for (const clip of part.includes("*") ? ["start", "loop", "end"].map((stage) => part.replace("*", stage)) : [part]) if (!clips[clip]) missing.push(`${id} ${clip}`);
    }
    for (const [part, cels] of Object.entries(clips)) {
      const [name, clip] = part.split("/"), source = pack(name); from.add(name);
      assert.deepEqual(cels.map((n) => frames[n].slice(2)), source.clips[clip].map((n) => source.frames[n].slice(2)), `${id} ${part}: run build_auto_move_sheets.py again`);
    }
    assert.deepEqual(record[`auto-${id}`], [...from].sort());
  }
  assert.deepEqual(missing, []);
});

test("a fielded partner costs a phone little picture memory", () => {
  let all = 0;
  for (const id of IDS) {
    const png = fs.readFileSync(new URL(`../assets/production/data-arena/pb-pixel-parts/auto-${id}.png`, import.meta.url)), mb = png.readUInt32BE(16) * png.readUInt32BE(20) * 4 / 1e6;
    all += mb; assert.ok(mb < 10, `${id}: ${mb.toFixed(1)} MB`);
  }
  assert.ok(all / IDS.length < 4, `${(all / IDS.length).toFixed(1)} MB each`);
});

test("each move is loaded with the partner that casts it", () => {
  assert.deepEqual(Object.keys(AUTO_MOVE_SHOW_CASTERS).map(Number), IDS);
  for (const id of IDS) {
    for (const species of casters(id)) {
    assert.ok(listMoveRecordsForSpecies(species).some((move) => move.recordIndex === id), `species ${species} casts ${id}`);
    for (const pack of autoMoveShowPacks(id)) assert.ok(autoMoveShowPacksOf(`species-${String(species).padStart(3, "0")}`).includes(pack));
    }
  }
  assert.deepEqual(autoMoveShowPacksOf("species-019"), []);
});

test("wind-up, flight and blow follow the battle in all eight directions, and nothing is left behind", () => {
  assert.equal(IDS.filter((id) => !announced(id)).length, 36, "launched without the pause that announces the others");
  for (const id of IDS) for (let turn = 0; turn < 8; turn++) {
    const it = battle(id, { angle: turn * Math.PI / 4 }), name = `${id} at ${turn}/8`;
    it.step(29);
    if (AUTO_MOVE_SHOWS[id].cast) assert.ok(it.drawn.length, `${name}: the wind-up shows`);
    it.launch.phase = "PRIMARY"; it.view.specialPrelude = null; it.step(12);
    if (AUTO_MOVE_SHOWS[id].release || AUTO_MOVE_SHOWS[id].shot) assert.ok(it.drawn.length, `${name}: the release shows`);
    assert.equal(it.step(20, {}), true, `${name}: the blow is this show's`);
    const foe = it.bodies.get(3), near = it.drawn.filter((part) => Math.hypot(part.x - foe.x, part.y - (foe.top + 40)) < 230);
    assert.ok(near.length, `${name}: the blow is on the foe`);
    assert.ok(it.drawn.every((part) => part.pack === "shared-ink" || (part.pack === `auto-${id}` && (sheetOf(id).clips[part.clip] || part.clip.endsWith("-shine")))), `${name}: only from its own sheet`);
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

test("the same partner casts again with the same object number, and each cast has its picture", () => {
  for (const id of IDS) for (const pause of [0, 1, 40]) {
    const it = battle(id), first = {};
    for (const turn of [1, 2, 3]) {
      const name = `${id}, cast ${turn}, ${pause} frames apart`;
      Object.assign(it.launch, { cast: turn, phase: "PRELUDE" });
      it.view.specialPrelude = announced(id) ? { slot: 0, startFrame: 0, frame: 0, endFrame: 30 } : null;
      it.view.nativeLifecycle.active = [it.launch]; it.step(29); first[turn] = [it.drawn.length];
      it.launch.phase = "PRIMARY"; it.view.specialPrelude = null; it.step(12); first[turn].push(it.drawn.length);
      assert.equal(it.step(4, {}), true); first[turn].push(it.drawn.length);
      if (AUTO_MOVE_SHOWS[id].cast) assert.ok(first[turn][0] > 0, `${name}: wind-up`);
      if (AUTO_MOVE_SHOWS[id].release || AUTO_MOVE_SHOWS[id].shot) assert.ok(first[turn][1] >= first[1][1] * .8, `${name}: release`);
      assert.ok(first[turn][2] > 0, `${name}: blow`);
      it.view.nativeLifecycle.active = []; it.step(pause);
    }
  }
});

test("a partner that casts again while its last launch is still under way gets one picture for each cast, not one a frame", () => {
  for (const id of IDS) {
    const alone = battle(id); let most = 0;
    for (const [frames, phase] of [[29, "PRELUDE"], [40, "PRIMARY"]]) { alone.launch.phase = phase; if (phase === "PRIMARY") alone.view.specialPrelude = null; for (let i = 0; i < frames; i++) { alone.step(1); most = Math.max(most, alone.shows.size()); } }
    const it = battle(id); it.step(29); it.launch.phase = "PRIMARY"; it.view.specialPrelude = announced(id) ? { slot: 0, startFrame: 0, frame: 0, endFrame: 30 } : null;
    const again = { ...it.launch, cast: 2, phase: "PRELUDE" };
    for (const active of [[it.launch, again], [again, it.launch]]) {
      it.view.nativeLifecycle.active = active;
      for (let i = 0; i < 30; i++) { it.step(1); assert.ok(it.shows.size() <= most * 2 + 1, `${id}: ${it.shows.size()} pictures, ${most} for one cast`); }
    }
  }
});

test("a blow at arm's length shows its fist or blade on the partner: a flight would be over before it is seen", () => {
  for (const id of IDS) if (autoMoveBindings.get(id)?.family === "melee") assert.equal(AUTO_MOVE_SHOWS[id].shot, undefined, String(id));
});

test("the whale's wave keeps its own show: two pictures of one move would play at once", () => assert.equal(AUTO_MOVE_SHOWS[CROWN_WAVE_MOVE], undefined));

test("a sheet that came too late for one cast is there for the next", () => {
  let here = false;
  const it = battle(364, { loaded: () => here }); it.launch.phase = "PRIMARY"; it.step(2); here = true; it.step(5);
  assert.equal(it.shows.owns({ slot: 0, moveId: 364 }), false);
  Object.assign(it.launch, { cast: 2, phase: "PRELUDE" }); it.step(3);
  assert.ok(it.shows.owns({ slot: 0, moveId: 364 }) && it.drawn.length);
});

test("a shot ends at its hit and never hangs still while it waits for one", () => {
  const it = battle(562), waves = () => it.drawn.filter((part) => part.clip.endsWith("/roll-r"));
  it.step(29); it.launch.phase = "PRIMARY"; it.view.specialPrelude = null;
  it.step(30); const early = waves().at(-1).x; it.step(30); assert.ok(waves().at(-1).x > early, "it creeps on");
  assert.ok(waves().at(-1).x < it.bodies.get(3).x, "but not past the foe");
  it.step(1, {}); it.step(1); assert.equal(waves().length, 0);
});

test("a picture rises and turns with a partner that leaves the ground, and keeps its way once it struck", () => {
  const it = battle(251), me = it.bodies.get(0), wing = () => it.drawn.findLast((part) => part.clip.endsWith("/pinion"));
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
    assert.equal(JSON.stringify(it.drawn.filter((part) => part.x > 480)), first, `${id} holds still`);
  }
});

test("the ground ring a move's script lays down knows whose move it is", () => {
  const effects = createBattleImpactEffects(), point = { x: 0, y: 0, z: 0 };
  effects.spawn({ owner: 1, target: 2, type: 4, point, origin: { slot: 0, moveId: 158 } }); effects.spawn({ owner: 1, target: 2, type: 4, point });
  assert.deepEqual(effects.snapshot().map((effect) => effect.origin ?? null), [{ slot: 0, moveId: 158 }, null]);
});
