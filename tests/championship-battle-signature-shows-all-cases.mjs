import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SIGNATURE_SHOW_MOVES, signatureShow, signatureShowMovesOf, loadSignatureShows } from "../src/championship/presentation/signatureShows/index.js";
import animations from "../src/data/championship/signature-animations.v1.json" with { type: "json" };

// What holds for the special of EVERY partner, whatever is on the stage. A new show only needs its row in the registry.
await Promise.all(SIGNATURE_SHOW_MOVES.map(loadSignatureShows));
const species = Array.from({ length: 260 }, (_, i) => `species-${String(i + 1).padStart(3, "0")}`);
const shows = species.flatMap((id) => signatureShowMovesOf(id).map((move) => [`${id} ${move}`, signatureShow(move, id), id]));
const clipsOf = Object.fromEntries([...new Set(shows.map(([, s]) => s.pack))].map((pack) => [pack, JSON.parse(readFileSync(new URL(`../assets/production/data-arena/pb-pixel-parts/${pack}.json`, import.meta.url), "utf8")).clips]));

const from = { x: 300, y: 300, width: 80, height: 100 };
const foes = [{ width: 40, height: 50 }, { width: 80, height: 100 }, { width: 170, height: 190 }];
const at = (turn, foe, far = 190) => ({ ...foe, x: from.x + Math.cos(turn * Math.PI / 4) * far, y: from.y + Math.sin(turn * Math.PI / 4) * far * 0.6 });
function played(name, show, tick, { turn = 0, foe = foes[1], ...more } = {}) {
  const to = at(turn, foe), calls = [], where = `${name} tick ${tick} direction ${turn}`;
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
  assert.ok(shows.length >= 2);
  for (const [name, show] of shows) assert.ok(show.strike > 40 && show.strike <= show.latest && show.latest < show.ticks && show.after > 20 && show.strike + show.after <= show.ticks + 4, name);
  assert.ok(JSON.stringify(animations).length > 2);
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
    assert.equal(played(name, show, show.strike + 34, still).length, 0, name);
  }
});

test("a body that a show moves is given back", () => {
  for (const [name, show] of shows) if (show.body) for (let turn = 0; turn < 8; turn++) {
    const to = at(turn, foes[1]), side = to.x >= from.x - 1 ? 1 : -1, input = (tick, more) => ({ from, to, side, tick, struck: tick >= show.strike ? show.strike : null, ...more });
    for (let tick = 0; tick < show.ticks; tick += 2) { const b = show.body(input(tick)); if (b) for (const v of [b.offsetX, b.offsetY ?? 0, b.lift]) assert.ok(Number.isFinite(v) && Math.abs(v) < 900, `${name} ${tick}`); }
    assert.equal(show.body(input(show.ticks)), null, name); assert.equal(show.body(input(60, { reducedMotion: true })), null, name);
  }
});
