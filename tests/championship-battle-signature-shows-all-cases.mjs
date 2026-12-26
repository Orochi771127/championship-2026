import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SIGNATURE_SHOW_MOVES, signatureShow, signatureShowMovesOf, loadSignatureShows } from "../src/championship/presentation/signatureShows/index.js";
import { landsAt, showTick } from "../src/championship/presentation/signatureShows/stage.js";
import { createSignatureShows } from "../src/championship/presentation/battleFx/autoSignatureShow.js";
import { listMoveRecordsForSpecies } from "../src/championship/battle/battleCatalogs.js";
import animations from "../src/data/championship/signature-animations.v1.json" with { type: "json" };

// What holds for the special of EVERY partner, whatever is on the stage. A new show only needs its row in the registry.
await Promise.all(SIGNATURE_SHOW_MOVES.map(loadSignatureShows));
const species = Array.from({ length: 260 }, (_, i) => `species-${String(i + 1).padStart(3, "0")}`);
const shows = species.flatMap((id) => signatureShowMovesOf(id).map((move) => [`${id} ${move}`, signatureShow(move, id), id]));
const clipsOf = Object.fromEntries([...new Set(shows.map(([, s]) => s.pack))].map((pack) => [pack, JSON.parse(readFileSync(new URL(`../assets/production/data-arena/pb-pixel-parts/${pack}.json`, import.meta.url), "utf8")).clips]));

const from = { x: 300, y: 300, width: 80, height: 100 };
const foes = [{ width: 40, height: 50 }, { width: 80, height: 100 }, { width: 170, height: 190 }];
const PARTNERS = [34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 64, 66, 67, 68, 69, 71, 88, 137, 149, 156, 179, 180, 188, 189, 190, 191, 192, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 229, 230];
const at = (turn, foe, far = 190) => ({ ...foe, x: from.x + Math.cos(turn * Math.PI / 4) * far, y: from.y + Math.sin(turn * Math.PI / 4) * far * 0.6 });
function played(name, show, tick, { turn = 0, foe = foes[1], far, ...more } = {}) {
  const to = at(turn, foe, far), calls = [], where = `${name} tick ${tick} direction ${turn}`;
  show.draw({ ready: () => true, draw(pack, clip, phase, x, y, look) {
    assert.equal(pack, show.pack, where); assert.ok(clipsOf[pack][clip]?.length, `${where}: no clip ${clip}`);
    assert.ok(phase >= 0 && phase < 1 && Number.isFinite(x) && Number.isFinite(y), `${where} ${clip}: ${phase} ${x} ${y}`);
    assert.ok(look.scale > 0 && look.scale < 6 && Math.abs(look.flip) === 1 && ["under", "top"].includes(look.layer), `${where} ${clip}: ${JSON.stringify(look)}`);
    assert.ok(look.alpha === undefined || (look.alpha >= 0 && look.alpha <= 1), `${where} ${clip}: alpha ${look.alpha}`);
    calls.push([clip, phase, x, y, look.layer]); return true;
  } }, { from, to, side: to.x >= from.x - 1 ? 1 : -1, tick, struck: tick >= show.strike ? show.strike : null, ...more });
  return calls;
}

test("there is a row for each, with its drawings and its times in order", () => {
  assert.deepEqual(shows.map(([, , id]) => Number(id.slice(8))), PARTNERS);
  for (const [name, show] of shows) assert.ok(show.strike > 40 && show.strike <= show.latest && show.latest < show.ticks && show.after > 20 && show.strike + show.after <= show.ticks + 4, name);
  let drawn = 0;
  for (const [name, , id] of shows) {
    const row = animations.characters.find((c) => c.speciesId === id);
    for (const move of signatureShowMovesOf(id)) assert.ok(listMoveRecordsForSpecies(Number(id.slice(8))).some((m) => m.recordIndex === move && m.kind === 1), `${name}: not a special of this partner`);
    if (!row) continue; // it acts with its ordinary attack
    drawn += 1;
    const own = JSON.parse(readFileSync(new URL(`../${row.path}`, import.meta.url), "utf8")); assert.equal(own.speciesId, id);
    assert.deepEqual(own.clips.map((c) => c.moveId), signatureShowMovesOf(id), name);
  }
  assert.equal(drawn, animations.characters.length); // special drawings without a show would never be seen
});

test("in all eight directions, against small and huge foes, every picture exists and the crowd of parts stays small", () => {
  for (const [name, show] of shows) for (let turn = 0; turn < 8; turn++) for (const foe of foes) for (let tick = 0; tick <= show.ticks; tick += 3) {
    const n = played(name, show, tick, { turn, foe }).length; assert.ok(n <= 90, `${name} tick ${tick}: ${n} parts at once`);
  }
});

test("there is a sign before the blow and a blow; then the field is empty", () => {
  for (const [name, show] of shows) {
    assert.ok(played(name, show, 60).length > 0, `${name}: a sign`); assert.ok(played(name, show, show.strike + 2).length > 0, `${name}: a blow`);
    assert.equal(played(name, show, -1).length, 0, name); assert.equal(played(name, show, show.strike + show.after).length, 0, `${name}: something is left`);
    assert.equal(played(name, show, 150, { since: show.after }).length, 0, name);
  }
});

test("one tick, one picture; a hit that comes late is waited for", () => {
  for (const [name, show] of shows) {
    assert.deepEqual(played(name, show, 73), played(name, show, 73), name);
    const wait = JSON.stringify(played(name, show, show.strike + 2)), late = JSON.stringify(played(name, show, show.latest - 1, { struck: null }));
    assert.notEqual(wait, late, name); assert.ok(played(name, show, show.latest - 1, { struck: null }).length > 0, `${name}: empty while it waits`);
  }
});

test("less motion: few parts, standing still, and gone soon after the blow", () => {
  for (const [name, show] of shows) {
    const still = { reducedMotion: true };
    assert.ok(played(name, show, 60, still).length > 0 && played(name, show, 60, still).length <= 24, name);
    assert.deepEqual(played(name, show, 74, still), played(name, show, 82, still), `${name}: it moves`);
    assert.equal(played(name, show, show.strike + (show.settles ?? 34), still).length, 0, name);
  }
});

test("a body that a show moves is given back", () => {
  for (const [name, show] of shows) if (show.body) for (let turn = 0; turn < 8; turn++) {
    const to = at(turn, foes[1]), side = to.x >= from.x - 1 ? 1 : -1, input = (tick, more) => ({ from, to, side, tick, struck: tick >= show.strike ? show.strike : null, ...more });
    for (let tick = 0; tick < show.ticks; tick += 2) { const b = show.body(input(tick)); if (b) for (const v of [b.offsetX, b.offsetY ?? 0, b.lift]) assert.ok(Number.isFinite(v) && Math.abs(v) < 900, `${name} ${tick}`); }
    assert.equal(show.body(input(show.ticks)), null, name); assert.equal(show.body(input(60, { reducedMotion: true })), null, name);
  }
});

test("caster and foe on the same spot: still a picture", () => {
  for (const [name, show] of shows) for (let tick = 0; tick <= show.ticks; tick += 3) for (const reducedMotion of [false, true]) { played(name, show, tick, { far: 0, reducedMotion }); if (show.body) assert.ok(Number.isFinite(show.body({ from, to: { ...foes[1], x: from.x, y: from.y }, side: 1, tick, reducedMotion })?.offsetX ?? 0), name); }
});

// The ticks at which the battle's own rules take the health, measured in whole battles (at the earliest, at the latest).
const DAMAGE = { 180: [123, 123], 221: [146, 146], 205: [133, 139], 215: [127, 151], 211: [85, 132], 229: [85, 132], 202: [85, 105], 222: [73, 86], 230: [85, 99], 189: [91, 132], 190: [87, 151], 191: [131, 131], 192: [73, 73], 216: [85, 134], 197: [88, 144], 200: [115, 115], 204: [91, 131], 219: [94, 170], 207: [91, 136], 209: [109, 109], 213: [85, 140], 34: [86, 100], 36: [95, 130], 37: [88, 113], 38: [74, 74], 39: [90, 130], 43: [50, 84], 44: [85, 140], 45: [86, 135], 46: [87, 109], 47: [107, 149], 48: [89, 124], 49: [86, 124], 66: [87, 159], 67: [85, 104], 69: [178, 179] };
test("the blow of the show and the damage of the battle fall together", () => {
  for (const [name, show, id] of shows) {
    const [first, last] = DAMAGE[Number(id.slice(8))] ?? [85, 85], near = landsAt(show, 10), far = landsAt(show, 165);
    assert.ok(Math.abs(near - first) <= 5 && Math.abs(far - last) <= show.latest - 84 && far >= near, `${name}: ${near}-${far}, the battle ${first}-${last}`);
    for (const lands of [near, far]) {
      const late = lands - 85; assert.equal(showTick(0, late), 0); assert.equal(showTick(lands + 1, late), show.strike, name);
      for (let t = 1; t < 240; t++) { const step = showTick(t, late) - showTick(t - 1, late); assert.ok(step >= 0 && step <= 2, `${name} ${t}`); }
    }
  }
});

test("a cast of many hits: each of the others has its own small blow, and the field is empty in the end", () => {
  const hoard = shows.find(([, , id]) => id === "species-205"), move = 534; let calls = 0;
  const cast = createSignatureShows({ parts: { ready: () => true, draw() { calls++; return true; } } });
  const body = (slot, x) => [slot, { slot, team: slot, x, standX: x, groundY: 200, standY: 200, width: 60, height: 90, facing: 1, acting: true }], bodies = new Map([body(0, 100), body(1, 180)]);
  const drawn = []; const hits = [137, 164, 191, 218, 245, 272];
  for (let f = 0; f < 420; f++) {
    calls = 0; if (hits.includes(f)) assert.equal(cast.contact({ slot: 0, moveId: move }), true, `hit ${f}`);
    cast.update({ animationFrame: f, specialPrelude: f < 84 ? { slot: 0, moveId: move, startFrame: 0 } : null, combatants: [{ speciesId: hoard[2] }], nativeLifecycle: { active: f < 84 ? [{ ownerSlot: 0, moveId: move, targetSlot: 1, phase: "PRELUDE" }] : [] } }, bodies, 1000 / 60, { x: 0, y: 0 }, 1);
    drawn[f] = calls;
  }
  assert.equal(cast.clock(0, 5), 5); for (const f of hits) assert.ok(drawn[f + 6] > 6, `hit ${f}: ${drawn[f + 6]}`); assert.equal(drawn[330], 0); assert.equal(cast.size(), 0);
});

/** A driver with one caster of `species`, `far` px from its foe. `shift(f)`: px the battle itself has moved the caster. */
function battle(species, move, { ready = () => true, hits = [], held = () => 0, shift = () => 0, frames = 420, far = 80, active = 0 } = {}) {
  let calls = 0, f = 0; const cast = createSignatureShows({ parts: { ready: () => ready(f), draw() { calls++; return true; } } }), log = [];
  const body = (slot, x) => [slot, { slot, team: slot, x, standX: x, groundY: 200, standY: 200, width: 60, height: 90, facing: 1, acting: true }];
  for (; f < frames; f++) {
    calls = 0; if (hits.includes(f)) cast.contact({ slot: 0, moveId: move });
    for (let n = 0; n <= held(f); n++) cast.update({ animationFrame: f, specialPrelude: f < 84 ? { slot: 0, moveId: move, startFrame: 0 } : null, combatants: [{ speciesId: `species-${species}` }], nativeLifecycle: { active: f < Math.max(84, active) ? [{ ownerSlot: 0, moveId: move, targetSlot: 1, phase: f < 84 ? "PRELUDE" : "MAIN" }] : [] } }, new Map([body(0, 100 + shift(f)), body(1, 100 + far)]), 1000 / 60, { x: 0, y: 0 }, 1);
    log.push({ calls, clock: cast.clock(0, f), body: cast.body(0) });
  }
  return log;
}
test("parts that come late never turn the drawings back", () => {
  for (const [species, move] of [[221, 587], [180, 455], [205, 534], [215, 565], [88, 197]]) for (const from of [0, 20, 50, 80]) {
    const log = battle(species, move, { ready: (f) => f >= from, hits: [150], frames: 240 }).map((r) => r.clock);
    log.forEach((c, i) => assert.ok(!i || c >= log[i - 1], `${species} from ${from}: tick ${i} ${log[i - 1]} -> ${c}`));
  }
});
test("the later blows of a long cast are shown even when the battle was held in between", () => {
  const hits = [137, 164, 191, 218, 245, 272], log = battle(205, 534, { hits, held: (f) => f === 200 ? 60 : 0 });
  for (const f of hits) assert.ok(log[f + 6].calls > 6, `hit ${f}`);
});
test("the sky spear comes down on its spot wherever the battle has moved its caster", () => {
  const at = (shift) => 100 + shift + battle(180, 455, { hits: [123], shift: (f) => f < 100 ? 0 : Math.min(shift, (f - 100) * 3), frames: 126 }).at(-1).body.offsetX;
  assert.ok(Math.abs(at(0) - at(36)) < 1 && Math.abs(at(0) - at(-36)) < 1, `${at(0)} ${at(36)} ${at(-36)}`);
});
test("each further hit of a long cast has its picture, also long after the first", () => {
  const cases = { 201: [521, [85, 96, 106, 118]], 202: [524, [90, 111, 180]], 190: [488, [87, 103, 175]], 213: [559, [89, 97, 217, 241]], 208: [542, [101, 111, 124, 137, 153, 168]], 197: [509, [98, 122, 134, 160]], 219: [579, [124, 149, 173]] };
  for (const [species, [move, hits]] of Object.entries(cases)) {
    const log = battle(Number(species), move, { hits, active: 300 });
    for (const f of hits) assert.ok(log[f + 6].calls > 0, `${species}: hit ${f}`);
    assert.equal(log.at(-1).calls, 0, `${species}: the field is empty at the end`);
  }
});

test("with less motion, too, each further hit has its picture", () => {
  for (const [name, show] of shows) if (show.echo) for (const age of [2, 10]) {
    assert.ok(played(name, show, show.strike + show.after + 20, { reducedMotion: true, again: [age] }).length > 0, `${name}: ${age} ticks after a further hit`);
  }
});
