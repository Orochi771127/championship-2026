import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SIGNATURE_SHOW_MOVES, signatureShow, signatureShowMovesOf, loadSignatureShows } from "../src/championship/presentation/signatureShows/index.js";
import { landsAt, showTick } from "../src/championship/presentation/signatureShows/stage.js";
import { createSignatureShows, SHOW_PICTURES } from "../src/championship/presentation/battleFx/autoSignatureShow.js";
import { listMoveRecordsForSpecies } from "../src/championship/battle/battleCatalogs.js";
import animations from "../src/data/championship/signature-animations.v1.json" with { type: "json" };

// What holds for the special of EVERY partner, whatever is on the stage. A new show only needs its row in the registry.
await Promise.all(SIGNATURE_SHOW_MOVES.map(loadSignatureShows));
const species = Array.from({ length: 260 }, (_, i) => `species-${String(i + 1).padStart(3, "0")}`);
const shows = species.flatMap((id) => signatureShowMovesOf(id).map((move) => [`${id} ${move}`, signatureShow(move, id), id]));
const clipsOf = Object.fromEntries([...new Set(shows.map(([, s]) => s.pack))].map((pack) => [pack, JSON.parse(readFileSync(new URL(`../assets/production/data-arena/pb-pixel-parts/${pack}.json`, import.meta.url), "utf8")).clips]));

const from = { x: 300, y: 300, width: 80, height: 100 };
const foes = [{ width: 40, height: 50 }, { width: 80, height: 100 }, { width: 170, height: 190 }];
const PARTNERS = [34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 229, 230, 231, 232, 234, 235, 236, 237, 238, 239, 240];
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
    const n = played(name, show, tick, { turn, foe }).length; assert.ok(n <= SHOW_PICTURES, `${name} tick ${tick}: ${n} parts at once`);
  }
});

test("near, far, waiting for a late hit or hit many times: never more than the 48 pictures of one ultimate", () => {
  for (const [name, show] of shows) for (const far of [20, 260]) for (const turn of [0, 1, 6]) for (let tick = show.strike; tick <= show.ticks; tick += 2) for (const more of [{ struck: null }, { again: [8, 16, 24].map((late) => tick - show.strike - late).filter((age) => age >= 0) }]) {
    const n = played(name, show, tick, { turn, far, ...more }).length; assert.ok(n <= SHOW_PICTURES, `${name} tick ${tick}, ${far} px: ${n}`);
  }
  assert.equal(SHOW_PICTURES, 48);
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

// The ticks at which the battle's own rules take the health, measured in whole battles (at the earliest, at the latest;
// then how near and how far the foe stood in those two samples, where that was not about 10 and 165).
const DAMAGE = { 180: [123, 123], 221: [146, 146], 205: [133, 139], 215: [127, 151], 211: [85, 132], 229: [85, 132], 202: [85, 105], 222: [73, 86], 230: [85, 99], 189: [91, 132], 190: [87, 151], 191: [131, 131], 192: [73, 73], 216: [85, 134], 197: [88, 144], 200: [115, 115], 204: [91, 131], 219: [94, 170], 207: [91, 136], 209: [109, 109], 213: [85, 140], 34: [86, 100], 36: [95, 130], 37: [88, 113], 38: [74, 74], 39: [90, 130], 43: [50, 84], 44: [85, 140], 45: [86, 135], 46: [87, 109], 47: [107, 149], 48: [89, 124], 49: [86, 124], 66: [87, 159], 67: [85, 104], 69: [178, 179], 50: [94, 133], 63: [85, 91], 51: [85, 165], 52: [85, 116], 53: [87, 107], 55: [87, 135], 56: [90, 144], 58: [96, 129], 59: [86, 109], 60: [161, 161], 61: [93, 117], 65: [90, 127], 62: [85, 120], 237: [128, 128], 239: [74, 74], 127: [85, 85], 133: [86, 113], 131: [85, 91], 72: [85, 85], 73: [116, 139], 74: [96, 96], 75: [85, 85], 76: [88, 106], 77: [85, 96], 78: [85, 114], 79: [85, 85], 80: [114, 131], 84: [86, 120], 81: [85, 85], 82: [107, 134], 83: [107, 130], 85: [86, 162], 86: [89, 104, 17, 91], 135: [85, 85], 128: [85, 85], 87: [85, 85], 89: [107, 107], 90: [85, 131], 91: [76, 76], 129: [87, 124], 92: [85, 95], 123: [85, 89], 124: [85, 90], 93: [85, 88], 94: [85, 133], 95: [107, 136], 97: [71, 71], 96: [85, 88], 98: [85, 115], 99: [118, 118], 132: [164, 165], 130: [118, 118], 101: [85, 90], 100: [85, 85], 102: [85, 96], 103: [85, 85], 104: [85, 85], 105: [85, 85], 107: [85, 104], 106: [85, 106], 108: [90, 128], 110: [85, 104], 109: [85, 140], 121: [85, 110], 134: [73, 73], 111: [85, 138], 112: [76, 76], 113: [85, 85], 114: [89, 129], 115: [85, 85], 116: [85, 85], 117: [85, 122], 118: [85, 133], 119: [88, 115], 120: [93, 117], 125: [85, 85], 126: [156, 155], 122: [90, 125], 232: [85, 85], 234: [85, 89], 235: [85, 117], 240: [91, 99], 236: [113, 113], 136: [107, 107], 138: [85, 85], 139: [87, 111, 20, 112], 140: [85, 117], 141: [91, 91], 143: [85, 125], 142: [106, 106], 181: [85, 85], 183: [90, 123, 28, 145], 144: [92, 121, 47, 132], 145: [92, 132, 51, 155], 146: [90, 132], 147: [85, 85], 184: [85, 85], 148: [76, 76, 24, 42], 150: [85, 96, 20, 40], 151: [96, 120, 46, 130], 152: [85, 85], 153: [85, 85], 154: [90, 128, 49, 164], 155: [87, 104], 157: [85, 147], 158: [85, 85], 159: [92, 122], 185: [92, 152], 186: [85, 113], 182: [76, 76], 160: [85, 126], 162: [164, 172], 161: [88, 104], 163: [76, 79], 164: [86, 85], 165: [85, 85], 166: [153, 153], 167: [85, 141], 168: [86, 112], 169: [86, 102, 28, 89], 170: [86, 109], 171: [85, 89], 172: [85, 85], 173: [85, 85], 174: [86, 121], 175: [86, 98], 176: [150, 159], 178: [85, 85], 177: [94, 154], 187: [88, 124], 212: [87, 97], 238: [89, 116] };
test("the blow of the show and the damage of the battle fall together", () => {
  for (const [name, show, id] of shows) {
    const [first, last, close = 10, away = 165] = DAMAGE[Number(id.slice(8))] ?? [85, 85], near = landsAt(show, close), far = landsAt(show, away);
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
