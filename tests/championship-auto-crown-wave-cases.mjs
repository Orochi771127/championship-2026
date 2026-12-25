// 潮冠巨浪 (record 394) in the normal battle: one wave from the whale to the foe, on the battle's own clock.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CROWN_WAVE_MOVE, CROWN_WAVE_PACK, createCrownWaves } from "../src/championship/presentation/battleFx/autoCrownWave.js";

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
