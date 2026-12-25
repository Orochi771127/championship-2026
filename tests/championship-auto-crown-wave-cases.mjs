// 潮冠巨浪 (record 394) in the normal battle: one wave from the whale to the foe, on the battle's own clock.
// And 巨浪推進 (pb-285) on the world map, where the blow is told as the rush starts.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CROWN_WAVE_MOVE, CROWN_WAVE_PACK, createCrownWaves } from "../src/championship/presentation/battleFx/autoCrownWave.js";
import { createMoveShowEffects, resetMoveShows, setNextMoveShow } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";
import { realAtlas } from "./helpers/auto-atlas.mjs";

const RECT = { x: 0, y: 0 }, STEP = 1000 / 60;
const body = (x, y, team, more = {}) => ({ x, groundY: y, top: y - 80, width: 120, height: 80, facing: team ? -1 : 1, team, down: false, ...more });
/** Plays one cast; hitAfter = ms from the release to the battle's hit, null = it never comes. */
function cast({ hitAfter = 900, reducedMotion = false, ready = true, foe = body(700, 420, 1), whale = body(300, 400, 0) } = {}) {
  const drawn = [], parts = { ready: () => ready, draw: (pack, clip, t, x, y, look) => { drawn.push({ now, pack, clip, t, x, y, ...look }); return true; } };
  const waves = createCrownWaves({ parts, reducedMotion }), bodies = new Map([[0, whale], [3, foe]]), poses = [];
  let now = 0, claimed = 0;
  const step = (view) => { waves.update(view, bodies, STEP, RECT, 1); const pose = waves.body(0); if (pose) poses.push(pose); now += STEP; };
  const launch = (phase) => ({ object: 77, ownerSlot: 0, moveId: CROWN_WAVE_MOVE, phase });
  for (let frame = 0; frame < 84; frame++) step({ specialPrelude: { slot: 0, frame, endFrame: 84 }, nativeLifecycle: { active: [launch("PRELUDE")], effectActors: [] } });
  const released = now; let struck = null;
  for (let i = 0; i < 300; i++) {
    const alive = hitAfter == null ? i < 60 : now - released < hitAfter + 100;
    if (hitAfter != null && struck == null && now - released >= hitAfter) { struck = now; if (waves.contact({ slot: 0, targetSlot: 3, moveId: CROWN_WAVE_MOVE }, bodies)) claimed++; }
    step({ specialPrelude: null, nativeLifecycle: { active: alive ? [launch("RUNNING")] : [], effectActors: [] } });
  }
  return { drawn, poses, released, struck, claimed, waves, foe, whale };
}

test("the wave swells before the release, runs to the foe and breaks on the battle's own hit, however soon that comes", () => {
  for (const hitAfter of [100, 500, 900, 1200]) {
    const { drawn, released, struck, claimed, foe, whale, waves } = cast({ hitAfter });
    assert.equal(claimed, 1, "the hit is the wave's: no plain explosion on top of it");
    assert.ok(drawn[0].now < released && drawn[0].clip === "rise", "it begins while the whale still gathers itself");
    assert.ok(Math.abs(drawn[0].x - whale.x) < whale.width, "in front of the whale");
    const broken = drawn.filter((d) => d.clip === "crash");
    assert.ok(broken.length && Math.abs(broken[0].now - struck) <= STEP + 0.01, `${hitAfter} ms: it breaks as the blow lands, not before or after`);
    assert.ok(!drawn.some((d) => d.clip !== "crash" && d.now > struck), "and never stands up again");
    const there = broken.find((d) => d.now - struck > 170); assert.ok(Math.abs(there.x - foe.x) < foe.width * 0.5, `${hitAfter} ms: over the foe within 0.17 s`);
    assert.ok(broken.at(-1).now - struck < 1100, "it dries up soon"); assert.equal(waves.size(), 0, "nothing is left behind");
    let last = -Infinity; for (const d of drawn) { assert.ok(d.x >= last - 0.01, "it never runs backwards"); last = d.x; }
  }
});

test("a foe on the left gets the mirrored wave; a miss breaks where it is; the flat foam lies under the fighters", () => {
  const left = cast({ whale: body(700, 400, 0, { facing: -1 }), foe: body(300, 420, 1) });
  assert.ok(left.drawn.every((d) => d.flip === -1) && left.drawn.at(-1).x < 460);
  const miss = cast({ hitAfter: null }); assert.ok(miss.drawn.some((d) => d.clip === "crash")); assert.equal(miss.waves.size(), 0);
  assert.equal(cast().drawn.at(-1).layer, "under");
});

test("the whale goes down with the swell and comes up with the blow; with reduced motion nothing moves", () => {
  const { poses } = cast(); assert.ok(Math.min(...poses.map((p) => p.squashY)) < 0.8 && Math.max(...poses.map((p) => p.squashY)) > 1.02);
  const still = cast({ reducedMotion: true }); assert.equal(still.poses.length, 0); assert.ok(still.drawn.every((d) => d.clip !== "rise") && still.drawn.some((d) => d.clip === "crash"));
  assert.equal(cast({ ready: false }).drawn.length, 0, "without its art the plain effect stays");
});

test("the pack holds the three clips the wave plays", () => {
  const data = JSON.parse(fs.readFileSync(`assets/production/data-arena/pb-pixel-parts/${CROWN_WAVE_PACK}.json`, "utf8"));
  for (const clip of ["rise", "roll", "crash"]) assert.ok(data.clips[clip]?.length >= 8, clip);
});

/** The same cast with the battle's two counters: `clock` rests while its own special is shown, `ticks` only when nothing moves. */
function counted({ stands = null, other = null, hitAt = 1150, speed = 1, stays = 400 } = {}) {
  const drawn = [], parts = { ready: () => true, draw: (pack, clip, t, x) => { drawn.push({ wall, clip, x }); return true; } }, waves = createCrownWaves({ parts });
  const whale = body(300, 400, 0), foe = body(700, 420, 1), bodies = new Map([[0, whale], [3, foe]]), claims = [];
  let wall = 0, ticks = 0, clock = 0, fought = -433;
  for (; wall < 40000; wall += STEP) {
    const frozen = stands && wall >= stands[0] && wall < stands[1], held = other && wall >= other[0] && wall < other[1];
    if (!frozen) { ticks += speed; if (held) clock += 0; else fought += STEP * speed; if (other && !held) clock += speed; }
    const flying = fought >= 0, over = fought > hitAt + stays, cue = held ? { slot: 5, frame: 9, endFrame: 84 } : other && flying ? null : over ? null : { slot: 0, frame: Math.min(84, 84 + fought / STEP), endFrame: 84 };
    if (!claims.length && fought >= hitAt) claims.push([wall, waves.contact({ slot: 0, targetSlot: 3, moveId: CROWN_WAVE_MOVE }, bodies)]);
    waves.update({ animationFrame: ticks, clock: { frames: clock }, specialPrelude: cue, nativeLifecycle: { active: over ? [] : [{ object: 77, ownerSlot: 0, moveId: CROWN_WAVE_MOVE, phase: flying ? "PRIMARY" : "PRELUDE" }], effectActors: [] } }, bodies, STEP, RECT, 1);
    if (over && !waves.size()) break;
  }
  return { drawn, claims, foe, waves, runs: drawn.filter((d, i) => d.clip === "crash" && drawn[i - 1]?.clip !== "crash").length, rises: drawn.filter((d, i) => d.clip === "rise" && drawn[i - 1]?.clip !== "rise").length };
}

test("one cast is one wave: a room battle that waits, or somebody else's special, holds it where it is", () => {
  const plain = counted(); assert.deepEqual([plain.rises, plain.runs, plain.claims[0][1]], [1, 1, true]);
  const slow = counted({ stays: 3000 }); assert.deepEqual([slow.rises, slow.runs], [1, 1], "no second wave while the battle has not closed the special yet");
  for (const [what, given] of [["a friend away for 22 s", { stands: [900, 22900] }], ["another special", { other: [900, 7900] }]]) {
    const { drawn, claims, rises, runs } = counted(given), [from, to] = given.stands ?? given.other;
    assert.deepEqual([rises, runs, claims[0][1]], [1, 1, true], what);
    const during = drawn.filter((d) => d.wall > from + 40 && d.wall < to); assert.ok(during.length > 100 && during.every((d) => d.clip === "roll"), `${what}: it keeps rolling`);
    assert.ok(Math.max(...during.map((d) => d.x)) - Math.min(...during.map((d) => d.x)) < 1, `${what}: on the spot`);
  }
});

test("the wave is at the foe when the blow falls at every speed of the battle", () => {
  for (const speed of [0.5, 1, 2]) { const { drawn, claims, foe } = counted({ speed }), before = drawn.filter((d) => d.wall < claims[0][0]).at(-1); assert.ok(foe.x - before.x < foe.width, `speed ${speed}: ${Math.round(foe.x - before.x)} px short`); }
});

test("in the battle's own atlas the wave is drawn, takes the hit and the old effect sprites, and moves the whale", async (t) => {
  const { player, step, shown, settle } = await realAtlas(t), whale = { ...body(300, 400, 0), slot: 0, y: 360 }, foe = { ...body(700, 420, 1), slot: 3, y: 380 }, bodies = new Map([[0, whale], [3, foe]]);
  const origin = { slot: 0, moveId: CROWN_WAVE_MOVE, actionId: 7, selector: 1 }, launch = (phase) => ({ object: 77, ownerSlot: 0, moveId: CROWN_WAVE_MOVE, phase });
  const view = (frame, phase) => ({ animationFrame: frame, clock: { frames: 9 }, specialPrelude: { slot: 0, frame: Math.min(84, frame), endFrame: 84 }, nativeLifecycle: { active: [launch(phase)], effectActors: phase === "PRIMARY" ? [{ id: 5, origin, point: [500 * 4096, 410 * 4096, 0] }] : [] } });
  step({ view: view(0, "PRELUDE"), bodies, events: [{ type: "LAUNCH", moveId: CROWN_WAVE_MOVE, slot: 0 }] }); await settle();
  let low = 1; const seen = new Set();
  for (let frame = 1; frame < 150; frame++) { step({ view: view(frame, frame < 84 ? "PRELUDE" : "PRIMARY"), bodies }); low = Math.min(low, player.body(0)?.squashY ?? 1); for (const s of shown("front")) seen.add(s.clip); }
  assert.deepEqual([...seen], ["crown-wave/rise", "crown-wave/roll"]); assert.ok(low < 0.8, "the whale sinks with the swell"); assert.equal(player.ownsActor(5), true, "the plain sprite does not show beside it");
  const point = [700 * 4096, 420 * 4096, 0];
  step({ view: view(150, "PRIMARY"), bodies, events: [{ type: "MOVE_CONTACT", contact: { actionId: 7, id: 12, moveId: CROWN_WAVE_MOVE, actorId: null, slot: 0, targetSlot: 3, casterPoint: point, targetPoint: point, sourcePoint: point } }] });
  assert.equal(player.ownsContact(12), true, "no plain explosion on top"); assert.deepEqual(shown("front").map((s) => s.clip), ["crown-wave/crash"]);
});

test("巨浪推進 on the world map: the blow comes with the start, the wave runs with the body and breaks at the foe", () => {
  for (const name of ["wavecrest", "waterlane", "waveset"]) for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 4]) {
    const effects = [], script = createMoveShowEffects((life, draw) => effects.push({ life, draw, age: 0 }))["pb-285"], rows = [];
    resetMoveShows(); setNextMoveShow(name);
    const me = { x: 0, y: 0 }, foe = { x: Math.cos(angle) * 150, y: Math.sin(angle) * 150 }, at = (b) => () => ({ x: b.x, y: b.y - 32, footY: b.y });
    script.cast({ follow: at(me), foe: at(foe), angle, windup: 0.08 });
    for (let i = -5; i < 120; i++) {
      if (i === 0) { script.release({ follow: at(me), foe: at(foe), angle }); script.hit({ x: foe.x, y: foe.y - 32, groundY: foe.y, angle, final: true, caster: at(me) }); }
      if (i >= 0) { const q = Math.min(1, i / 60 / 0.3); me.x = Math.cos(angle) * 130 * q; me.y = Math.sin(angle) * 130 * q; }
      const now = new Set(), g = { part: (pack, clip) => { if (pack === "great-wave") now.add(clip.split("-")[0]); }, under: null, top: { rect() { return this; }, fill() { return this; } } };
      for (const e of effects) { e.age += 1 / 60; if (e.age < e.life) e.draw(e, e.age / e.life, 1 / 60, g); }
      rows.push({ i, gone: Math.hypot(me.x, me.y), clips: now });
    }
    const crash = rows.find((r) => r.clips.has("crash")), way = `${name} at ${angle.toFixed(1)}`;
    assert.ok(crash && crash.gone > 80, `${way}: it breaks after ${Math.round(crash?.gone ?? 0)} of 130`);
    assert.ok(rows.filter((r) => r.i >= 0 && r.i < crash.i).every((r) => r.clips.has("rise") || r.clips.has("roll")), `${way}: there is a wave all the way`);
    assert.equal(rows.at(-1).clips.size, 0, `${way}: it ends`);
  }
});
