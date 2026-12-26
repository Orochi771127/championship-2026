import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BAMBOO_GROVE, bambooGroveBody, drawBambooGrove } from "../src/championship/presentation/signatureShows/bambooGrove.js";
import { SUN_FIST, drawSunFist } from "../src/championship/presentation/signatureShows/sunFist.js";
import { createSignatureShows } from "../src/championship/presentation/battleFx/autoSignatureShow.js";
import { SIGNATURE_SHOW_MOVES, signatureShow, signatureShowMovesOf, signatureShowPacks, loadSignatureShows } from "../src/championship/presentation/signatureShows/index.js";

await Promise.all(SIGNATURE_SHOW_MOVES.map(loadSignatureShows));
const packs = Object.fromEntries([BAMBOO_GROVE, SUN_FIST].map(({ pack }) => [pack, JSON.parse(readFileSync(new URL(`../assets/production/data-arena/pb-pixel-parts/${pack}.json`, import.meta.url), "utf8"))]));
function paper(pack = BAMBOO_GROVE.pack) {
  const calls = [];
  return { calls, ready: () => true, draw(name, clip, phase, x, y, look) {
    assert.equal(name, pack); assert.ok(packs[pack].clips[clip], `no clip ${clip}`);
    assert.ok(phase >= 0 && phase < 1 && Number.isFinite(x) && Number.isFinite(y) && look.scale > 0, `${clip} ${phase}`);
    calls.push({ clip, phase, x, y, ...look }); return true;
  } };
}
const panda = { x: 100, y: 200, width: 60, height: 90 }, foe = { x: 220, y: 190, width: 70, height: 80 };
const show = (tick, more = {}) => ({ from: panda, to: foe, side: 1, tick, struck: tick >= 86 ? 86 : null, ...more });
const picture = (tick, more) => { const p = paper(); drawBambooGrove(p, show(tick, more)); return p.calls; };
const stands = (calls) => calls.filter((c) => /^(grow|sway|fall)/.test(c.clip));

test("the grove: signs first, then culms round the foe, then nothing is left", () => {
  assert.ok(picture(14).every((c) => c.clip.startsWith("shoot")) && picture(14).length > 2);
  assert.equal(stands(picture(60)).length, 10);
  assert.ok(stands(picture(86)).some((c) => c.clip.startsWith("fall-") && Math.floor(c.phase * 12) === 4), "the blow is on the tick of the hit");
  assert.equal(stands(picture(86 + 40)).length, 0, "broken and gone");
  assert.equal(picture(BAMBOO_GROVE.ticks - 1).length, 0); assert.ok(picture(150, { since: 12 }).length > 5, "the mode hurried on, the picture did not"); assert.equal(picture(-1).length, 0);
  assert.deepEqual(picture(73), picture(73), "one tick, one picture");
});

test("the culms lean and wait for a hit that comes late", () => {
  for (const tick of [90, 100, 111]) assert.ok(stands(picture(tick, { struck: null })).every((c) => !c.clip.startsWith("fall-") || c.phase * 12 < 4));
  assert.ok(stands(picture(101, { struck: 100 })).some((c) => c.phase * 12 >= 4));
});

test("the foe and the panda stay in sight: no culm in front of either, on both sides", () => {
  for (const side of [1, -1]) for (const tick of [40, 60, 80]) {
    const to = { ...foe, x: panda.x + side * 120 }, front = stands(picture(tick, { side, to })).filter((c) => c.layer === "top");
    assert.ok(front.length > 0 && front.every((c) => (c.x - to.x) * side > to.width * 0.5), `${side} ${tick}`);
  }
});

test("the panda comes down beside its foe and goes back to where the battle has it", () => {
  for (const side of [1, -1]) {
    const to = { ...foe, x: panda.x + side * 160 }, at = (tick, more) => bambooGroveBody(show(tick, { side, to, ...more }));
    assert.ok(Math.abs(at(0).offsetX) < 1);
    const up = at(58), down = at(86);
    assert.ok(up.lift > panda.height * 0.5 && down.lift < 1);
    const gap = (to.x - (panda.x + down.offsetX)) * side;
    assert.ok(gap > to.width * 0.5 && gap < to.width * 0.5 + panda.width, "beside it, on its own side");
    assert.equal(at(154), null, "back"); assert.ok(Math.abs(at(153).offsetX) < 2);
    assert.equal(at(86 + 30, { leave: 100 }), null, "called away: its body is free at once");
    assert.equal(at(60, { reducedMotion: true }), null);
  }
});

test("less motion: the grove stands and falls, nothing sways, flies or drifts", () => {
  const calls = picture(60, { reducedMotion: true });
  assert.ok(calls.length === 10 && calls.every((c) => c.clip.startsWith("sway-") && c.phase === 0));
  assert.deepEqual(picture(60, { reducedMotion: true }), picture(70, { reducedMotion: true }));
  assert.equal(picture(130, { reducedMotion: true }).length, 0);
});

const body = (slot, x, more = {}) => ({ slot, x, standX: x, standY: 200, y: 200, groundY: 200, top: 110, width: 60, height: 90, team: slot, facing: slot ? -1 : 1, down: false, ...more });
function field(options) {
  const parts = paper(), shows = createSignatureShows({ parts, ...options }), rect = { x: 0, y: 0 };
  let bodies = new Map([[0, body(0, 100)], [1, body(1, 240)], [2, body(2, 160, { team: 1 })]]);
  return { parts, shows, bodies, step(frame, { start = 10, prelude = true, target = 1, active = true, scale = 2, dt = 1000 / 60 } = {}) {
    parts.calls.length = 0;
    shows.update({ animationFrame: frame, specialPrelude: prelude ? { slot: 0, moveId: 380, startFrame: start } : null,
      nativeLifecycle: { active: active ? [{ ownerSlot: 0, moveId: 380, object: 7, phase: prelude ? "PRELUDE" : "ACTIVE", targetSlot: target }] : [] } }, bodies, dt, rect, scale);
    return parts.calls;
  } };
}

test("each partner has its show, and the normal battle has it ready before the first cast", async () => {
  for (const move of SIGNATURE_SHOW_MOVES) { await loadSignatureShows(move); assert.ok(signatureShowPacks(move).length > 0); }
  assert.deepEqual(signatureShowPacks(584), ["sun-fist"]); assert.equal(signatureShow(584, "species-220").pack, "sun-fist"); assert.equal(signatureShow(1, "species-220"), null);
  assert.deepEqual(signatureShowMovesOf("species-220"), [584]); assert.deepEqual(signatureShowMovesOf("species-001"), []);
});

test("the normal battle: it is staged round the one it aims at and falls on the battle's own hit", () => {
  const { shows, step } = field();
  step(10); assert.equal(shows.size(), 1);
  const middle = stands(step(70)).reduce((n, c, _, all) => n + c.x / all.length, 0);
  assert.ok(Math.abs(middle - 240) < 40, "round slot 1, not round the nearer slot 2");
  assert.equal(shows.owns({ slot: 0, moveId: 380 }), true); assert.equal(shows.owns({ slot: 1, moveId: 380 }), false); assert.equal(shows.owns(undefined), false);
  assert.equal(shows.contact({ slot: 1, moveId: 380 }), false); assert.equal(shows.contact({ slot: 0, moveId: 171 }), false);
  assert.ok(stands(step(110, { prelude: false })).every((c) => !c.clip.startsWith("fall-") || c.phase * 12 < 4));
  assert.equal(shows.contact({ slot: 0, moveId: 380 }), true);
  assert.ok(stands(step(111, { prelude: false })).some((c) => c.phase * 12 >= 4));
  step(10 + BAMBOO_GROVE.ticks, { prelude: false }); assert.equal(shows.size(), 1, "the last joints still fly");
  step(11 + BAMBOO_GROVE.ticks, { prelude: false, dt: 1500 }); assert.equal(shows.size(), 0); assert.equal(shows.body(0), null);
  assert.equal(shows.owns({ slot: 0, moveId: 380 }), true, "its plain sprites stay hidden after the show"); assert.equal(shows.owns({ slot: 0, moveId: 378 }), false);
});

test("the camera may zoom while it plays; a new cast starts anew; a hit that never comes ends it", () => {
  const { shows, step, bodies } = field();
  step(10); const wide = stands(step(70)).map((c) => c.x);
  for (const b of bodies.values()) { b.x *= 1.5; b.standX *= 1.5; }
  const near = stands(step(70, { scale: 3 })).map((c) => c.x);
  assert.ok(wide.every((x, i) => Math.abs(x * 1.5 - near[i]) < 0.01));
  step(10 + BAMBOO_GROVE.latest, { prelude: false }); assert.ok(stands(step(10 + BAMBOO_GROVE.latest + 4, { prelude: false, dt: 60 })).some((c) => c.phase * 12 >= 4));
  step(400, { start: 400 }); assert.equal(shows.size(), 1); assert.ok(step(412, { start: 400 }).every((c) => c.clip.startsWith("shoot")));
  shows.clear(); assert.equal(shows.size(), 0);
});

test("a caster that is thrown gets its body back at once", () => {
  const { shows, step, bodies } = field();
  step(10); step(100); shows.contact({ slot: 0, moveId: 380 }); step(104, { prelude: false });
  assert.ok(Math.abs(shows.body(0).offsetX) > 20);
  Object.assign(bodies.get(0), { standX: 40, x: 40 }); step(105, { prelude: false }); step(120, { prelude: false });
  assert.equal(shows.body(0), null);
});

test("the move's own small step after the blow does not send the caster home; walking off and evolving do", () => {
  const cast = (change) => { const f = field(); f.step(10); f.step(100); f.shows.contact({ slot: 0, moveId: 380 }); f.step(104, { prelude: false }); Object.assign(f.bodies.get(0), change); f.step(105, { prelude: false }); f.step(125, { prelude: false }); return f.shows.body(0); };
  assert.ok(Math.abs(cast({ standX: 119, x: 119, acting: true }).offsetX) > 20, "9.5 px of the battle, still in its move");
  assert.equal(cast({ acting: false }), null); assert.equal(cast({ evolving: true }), null);
});

const lion = { x: 200, y: 200, width: 80, height: 104 };
const around = (turn, far = 170) => ({ ...foe, x: lion.x + Math.cos(turn * Math.PI / 4) * far, y: lion.y + Math.sin(turn * Math.PI / 4) * far * 0.6 });
const named = (calls, start) => calls.filter((c) => c.clip.startsWith(start));

const punch = (tick, more = {}) => { const p = paper(SUN_FIST.pack); drawSunFist(p, { from: lion, to: around(0), side: 1, tick, struck: tick >= 86 ? 86 : null, ...more }); return p.calls; };

test("the lion god's fist: ring, gate, fist through the foe, then nothing is left", () => {
  assert.equal(named(punch(10), "ring").length, 1); assert.equal(named(punch(60), "gate").length, 1); assert.equal(named(punch(60), "core").length, 1);
  assert.equal(named(punch(60), "fist").length, 0); assert.equal(named(punch(85), "burst").length, 0); assert.equal(named(punch(86), "burst").length, 1);
  assert.equal(named(punch(106), "fist").length, 0); assert.equal(named(punch(125), "gate").length, 0);
  assert.equal(punch(86 + SUN_FIST.after).length, 0); assert.deepEqual(punch(73), punch(73));
  const still = punch(70, { reducedMotion: true }); assert.deepEqual(still.map((c) => c.clip.split("-")[0]).sort(), ["fist", "gate", "mark"]);
});

test("the fist flies out of the ring through the foe in all eight directions, and waits for a late hit", () => {
  for (let turn = 0; turn < 8; turn++) {
    const to = around(turn), side = Math.sign(Math.round(to.x - lion.x)) || 1, heart = to.y - to.height * 0.46;
    const at = (tick, more) => punch(tick, { to, side, ...more }).find((c) => /^(fist|grow)/.test(c.clip)), away = (c) => Math.hypot(c.x - to.x, c.y - heart);
    const first = at(81), hit = at(86), past = at(94), ring = named(punch(79, { to, side }), "gate")[0];
    assert.ok(away(hit) < 1 && away(first) > 15 && away(past) > 30, `${turn}`);
    assert.ok((past.x - to.x) * (to.x - first.x) + (past.y - heart) * (heart - first.y) > 0, `${turn}: on in the same direction`);
    const way = Math.atan2(past.y - hit.y, (past.x - hit.x) * hit.flip) * 180 / Math.PI;
    assert.ok(Math.abs(way - Number(hit.clip.slice(5))) <= 8, `${turn}: ${way} ${hit.clip}`);
    assert.ok(away(at(108, { struck: null })) < 4, "it does not go through before the hit");
    assert.ok(away(ring) > 20 && Math.hypot(ring.x - lion.x, ring.y - lion.y + 52) > 20, `${turn}: the ring stands between them`);
  }
});
