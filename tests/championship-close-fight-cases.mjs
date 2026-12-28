// Close fights that can be read, and streams that push by distance (Owner 2026-12-29).
import test from "node:test";
import assert from "node:assert/strict";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { FIRE_BREATH, pb324Move, streamPush } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { brawlHome, brawlLook, brawlPose } from "../src/championship/presentation/dataArena/dataArenaBrawl.js";
import { BEAM_DRESS, createBeamDress } from "../src/championship/presentation/dataArena/dataArenaBeamDress.js";
import { castTurn, openMoveShows, resetMoveShows } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";
import { REVIEWED_DIRECTIONS, createReviewedArenaPlayback, reviewedDirection } from "../src/championship/presentation/reviewedCharacterAnimation.js";
import { pbMoveBody } from "../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js";

/** One cast across `gap` px, by the player's side or by the rival's: how far the struck body slid, and what it lost. */
function shoot(id, gap, by = "player") {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard",
    controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false });
  for (let i = 0; i < 200; i++) sim.step({});
  const st = sim.getState(), P = st.player, R = st.rivals[0]; st.reviewPuppetRivals = true;
  for (const b of [P, R]) Object.assign(b, { y: 480, vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, followThrough: 0, playOut: 0, cooldowns: {}, energy: 100,
    invulnerable: 0, hitstun: 0, guardTimer: 0, tagShield: 0, ccImmune: 0, maxHp: 9000, hp: 9000 });
  P.x = 420; R.x = 420 + gap; sim.drainEvents();
  const [me, foe] = by === "player" ? [P, R] : [R, P], from = foe.x;
  assert.notEqual(sim.internals.beginCast(me, id, foe.x, foe.y), false, id);
  for (let i = 0; i < 200; i++) sim.step({});
  return { push: Math.abs(foe.x - from), lost: 9000 - foe.hp };
}

test("fire burns and moves nobody; the exploding cannon still throws", () => {
  for (const by of ["player", "rival"]) {
    for (const id of FIRE_BREATH) { const hit = shoot(id, 130, by); assert.ok(hit.lost > 0, `${id} lands (${by})`); assert.ok(hit.push < 1, `${id} pushed ${hit.push} (${by})`); }
    assert.ok(shoot("pb-065", 130, by).push > 30, `pb-065 is a blast (${by})`);
  }
});

test("a water column and a ray push further from near than from afar, for both sides", () => {
  for (const by of ["player", "rival"]) for (const id of ["pb-138", "pb-139", "pb-309", "pb-265", "pb-317"]) {
    const near = shoot(id, 130, by), far = shoot(id, 300, by);
    assert.ok(near.lost > 0 && far.lost > 0, `${id} lands (${by})`);
    assert.ok(near.push > far.push * 1.4 && near.push > 40, `${id}: ${near.push} near, ${far.push} far (${by})`);
    assert.ok(near.push < 200, `${id} does not throw the foe off the screen: ${near.push}`);
  }
  assert.equal(streamPush("pb-001", 200, 100), 200, "other moves keep their push");
  assert.ok(streamPush("pb-276", 440, 90) === 440, "the strongest cannon is not made stronger");
});

test("a brawl runs one lap round its foe, looking at it, larger in front and smaller behind", () => {
  for (const facing of [1, -1]) for (const [bx, by] of [[70, 0], [-70, 0], [0, 70], [0, -70], [50, 50], [-50, -50]]) {
    const sides = []; let turned = 0, angle = null;
    for (let index = 1; index < 8; index++) {
      let before = null;
      for (let ph = 0; ph <= 1.0001; ph += 0.05) {
        const p = brawlPose({ index, count: 8, ph, beat: 0.15, bx, by, facing });
        for (const key of ["x", "y", "lift", "tilt", "scaleX"]) assert.ok(Number.isFinite(p[key]), key);
        assert.ok(p.lift >= 0 && Math.hypot(p.x, p.y) < 240, `${index} ${ph}: ${p.x} ${p.y}`);
        if (before) assert.ok(Math.hypot(p.x - before.x, p.y - before.y) < 60, "a step, not a jump");
        if (index > 1) {
          const now = Math.atan2((p.y - by) / 0.72, p.x - bx), away = Math.hypot((p.y - by) / 0.72, p.x - bx);
          assert.ok(away > 25 && away < 100, `round the foe, not on it: ${away}`);
          if (angle !== null) turned += Math.atan2(Math.sin(now - angle), Math.cos(now - angle));
          angle = now;
          if (Math.abs(p.y - by) > 8) assert.equal(p.scale > 1, p.y > by, "nearer is larger");
          if (Math.abs(p.x - bx) > 4) assert.equal(p.scaleX, (bx - p.x) * facing < 0 ? -1 : 1, "it looks at the foe all the way, it never turns on its spot");
        }
        before = p;
      }
      sides.push(Math.round(Math.atan2(before.y - by, before.x - bx) * 10));
      assert.equal(before.scaleX, (bx - before.x) * facing < 0 ? -1 : 1, "the blow is thrown at the foe");
    }
    assert.ok(new Set(sides).size >= 5, `${sides}`);
    assert.ok(Math.abs(turned) > Math.PI * 1.6 && Math.abs(turned) < Math.PI * 2.05, `one lap: ${turned}`);
  }
  for (const id of ["pb-037", "pb-043"]) assert.equal(pbMoveBody(id).combo.brawl, true, id);
});

test("the sunlight cannon is told in two ways, one after the other, the same on both devices", () => {
  const cast = pb324Move("pb-266"); assert.ok(cast);
  openMoveShows((id) => (id === "a7" || id === "b2" ? "seat" : id));
  assert.deepEqual([11, 12, 13].map((action) => castTurn("pb-266", "a7", action)), [0, 1, 0]);
  assert.equal(castTurn("pb-266", "a7", 12), 1, "asked again, the same answer");
  openMoveShows((id) => (id === "a7" || id === "b2" ? "seat" : id));
  assert.deepEqual([95, 99].map((action) => castTurn("pb-266", "b2", action)), [0, 1]);
  assert.equal(castTurn("pb-266", null, null), 0);
  resetMoveShows();
});

/** The dressing alone: what is drawn on each frame of a 60 fps clock. */
function dressing() {
  const heroes = [], frames = [];
  const dress = createBeamDress((life, draw) => heroes.push({ life, draw, age: 0 }));
  const play = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) {
    const drawn = [], g = { part: (pack, clip, phase, x, y, o) => { assert.equal(pack, "shared-ink", "only art every match has loaded"); for (const n of [phase, x, y]) assert.ok(Number.isFinite(n), clip); drawn.push({ clip, x, y, ...o }); return true; } };
    for (const h of heroes) if (h.age < h.life) { h.age += 1 / 60; if (h.age < h.life) h.draw(h, h.age / h.life, 1 / 60, g); }
    frames.push(drawn); } return frames.splice(0); };
  return { dress, play };
}

test("every beam is told in four beats, in all eight directions", () => {
  for (const id of Object.keys(BEAM_DRESS)) assert.ok(pb324Move(id), id);
  for (let turn = 0; turn < 8; turn++) {
    const angle = turn * Math.PI / 4, ux = Math.cos(angle), uy = Math.sin(angle), { dress, play } = dressing(), it = dress["pb-143"];
    const body = () => ({ x: 400, y: 400, waistX: 400, waistY: 390, footY: 430 }), far = (p) => Math.hypot(p.x - 400, p.y - 390);
    it.cast({ follow: body, angle, windup: 0.4 });
    const charge = play(0.5).filter((f) => f.length), mean = (f) => { const s = f.filter((p) => p.clip === "streak"); return s.reduce((n, p) => n + far(p), 0) / s.length; };
    assert.ok(charge.length > 15 && Number.isFinite(mean(charge[5])), "energy is drawn in");
    it.release({ follow: body, angle });
    const rings = play(0.4).flat().filter((p) => p.clip === "arc");
    assert.ok(rings.length && rings.every((p) => (p.x - 400) * ux + (p.y - 388) * uy < 0), "the recoil goes backwards");
    let on = true; const tip = { x: 400 + ux * 260, y: 390 + uy * 260 };
    it.beam({ followStart: () => ({ x: 400, y: 390 }), followEnd: () => (on ? tip : null), durationSec: 0.8 });
    const running = play(0.5).flat();
    assert.ok(running.length > 40 && running.every((p) => p.clip === "arc" && Math.abs((p.x - 400) * uy - (p.y - 390) * ux) < 1), "fronts run on the line of the beam");
    on = false;
    const after = play(0.8);
    assert.ok(after[6].length > 6 && after[6].every((p) => p.clip !== "arc"), "then only its embers hang there");
    assert.equal(after.at(-1).length, 0, "and they go out");
  }
});

test("a beam that never found an end leaves nothing behind", () => {
  const { dress, play } = dressing();
  dress["pb-061"].beam({ followStart: () => null, followEnd: () => null, durationSec: 0.6 });
  assert.equal(play(1.5).flat().length, 0);
});

function duel(mover, id, gap = 110) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard", controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false });
  for (let i = 0; i < 100; i++) sim.step({});
  const state = sim.getState(), P = state.player, R = state.rivals[0];
  state.reviewPuppetRivals = true;
  for (const body of [P, R]) Object.assign(body, { y: 480, vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, followThrough: 0, playOut: 0, cooldowns: {}, energy: 100, maxHp: 9000, hp: 9000, hitstun: 0, invulnerable: 0, guardTimer: 0, tagShield: 0 });
  P.x = 420; R.x = 420 + gap; P.dashCharges = 2;
  const [caster, foe] = mover === "player" ? [P, R] : [R, P];
  assert.ok(sim.internals.beginCast(caster, id, foe.x, foe.y), `${id} by ${mover}`);
  return { sim, caster, foe };
}

test("whoever is taken hold of can do nothing until it is let go, and is free when the grip breaks off", () => {
  for (const mover of ["player", "rival"]) for (const id of ["pb-243", "pb-279", "pb-137", "pb-220", "pb-259"]) {
    const { sim, caster, foe } = duel(mover, id);
    let from = null, free = 0, held = 0;
    for (let i = 0; i < 260; i++) {
      sim.step({});
      if (from === null && foe.hp < 9000) from = i;
      const gripped = (foe.gripUntil ?? 0) > sim.getState().time;
      if (from !== null && (gripped || caster.lunge?.combo)) { held++; if (!(foe.hitstun > 0)) free++; }
    }
    assert.ok(held > 25, `${id} by ${mover} holds: ${held}`);
    assert.equal(free, 0, `${id} by ${mover}: the held one was free for ${free} ticks`);
  }
  const { sim, caster, foe } = duel("player", "pb-243");
  for (let i = 0; i < 260 && !caster.lunge?.combo; i++) sim.step({});
  for (let i = 0; i < 25; i++) sim.step({});
  caster.lunge = null;
  for (let i = 0; i < 25; i++) sim.step({});
  assert.ok(!(foe.hitstun > 0), "the throw was broken off: nobody is held by nothing");
});

test("a flame burns whoever stays in it, and lets out whoever dashes", () => {
  const burnt = (dash) => {
    const { sim, foe } = duel("rival", "pb-100", 120);
    let first = null;
    for (let i = 0; i < 200; i++) {
      if (first === null && foe.hp < 9000) first = i;
      sim.step(dash && first !== null && i > first + 8 && i < first + 14 ? { dash: true, moveX: 0, moveY: 1 } : {});
    }
    return 9000 - foe.hp;
  };
  assert.ok(burnt(false) > 20 && burnt(true) < burnt(false) * 0.5, `${burnt(false)} ${burnt(true)}`);
});

test("a held player presses every key and still takes the whole move, and is free again after it", () => {
  const taken = (id, mash) => {
    const { sim, caster, foe } = duel("rival", id);
    let started = 0, acted = 0, after = false;
    const move = Object.keys(foe.kit?.moves ?? {})[0] ?? "pb-061";
    for (let i = 0; i < 260; i++) {
      const before = (foe.gripUntil ?? 0) > sim.getState().time;
      sim.step(mash && before ? { dash: i % 2 === 0, guard: i % 3 === 0, tactical: i % 5 === 0, cast: 0, moveX: 0, moveY: 1 } : {});
      if (before && (foe.gripUntil ?? 0) > sim.getState().time) {
        started++;
        if (foe.dashTimer > 0 || foe.cast || foe.lunge || foe.beam || foe.guardTimer > 0) acted++;
        if (sim.internals.beginCast(foe, move, caster.x, caster.y)) acted++;
      }
      if (started && !before) after = true;
    }
    assert.ok(started > 15 && after, `${id}: held ${started}, let go ${after}`);
    assert.equal(acted, 0, `${id}: acted ${acted} times while held`);
    return 9000 - foe.hp;
  };
  for (const id of ["pb-243", "pb-279", "pb-137", "pb-220", "pb-259"]) {
    const still = taken(id, false), mash = taken(id, true);
    assert.ok(mash > still * 0.9, `${id}: ${mash} pressing, ${still} standing`);
  }
});

test("a holder that falls lets go", () => {
  const { sim, caster, foe } = duel("player", "pb-137");
  for (let i = 0; i < 260 && !((foe.gripUntil ?? 0) > sim.getState().time); i++) sim.step({});
  const until = foe.gripUntil;
  assert.ok(until > sim.getState().time + 1, "held");
  caster.hp = 0; sim.step({}); sim.step({});
  assert.ok(!((foe.gripUntil ?? 0) > sim.getState().time) && foe.hitstun <= 0.21, "let go");
});

test("round its foe a body is drawn from every side, and half a lap ends behind the foe and runs home (Owner 2026-12-29)", () => {
  const side = (angle) => reviewedDirection(Math.cos(angle), Math.sin(angle));
  for (const [bx, by] of [[60, 0], [-60, 0], [0, 60], [45, -45]]) {
    const seen = new Set();
    for (let index = 1; index < 8; index++) for (let ph = 0; ph <= 1.0001; ph += 0.05) {
      const p = brawlPose({ index, count: 8, ph, beat: 0.15, bx, by, facing: 1 });
      if (index > 1) seen.add(side(brawlLook(bx, by, p.x, p.y)));
    }
    assert.equal(seen.size, 8, `all eight drawings, got ${[...seen]}`);
    const last = brawlPose({ index: 1, count: 2, ph: 1, beat: 0.3, bx, by, facing: 1, lap: 0.5 });
    const from = side(brawlLook(bx, by)), behind = side(brawlLook(bx, by, last.x, last.y));
    assert.equal(behind, { R: "L", L: "R", D: "U", U: "D", UR: "DL", DL: "UR", UL: "DR", DR: "UL" }[from]);
    const end = { x: last.x, y: last.y, bx, by, angle: last.angle, base: Math.atan2(-by, -bx), half: true };
    let before = last;
    for (let t = 0; t < 0.36; t += 0.01) {
      const at = brawlHome(end, t) ?? { x: 0, y: 0 };
      assert.ok(Math.hypot(at.x - before.x, at.y - before.y) < 26, `no jump at ${t.toFixed(2)}`);
      before = at;
    }
    assert.equal(brawlHome(end, 0.36), null, "back on its own feet");
  }
});

test("the drawing of a move turns without starting the move again, and a struck body does not turn", () => {
  const frame = (id) => ({ assetId: id, durationMs: 100 });
  const clips = [];
  for (const direction of REVIEWED_DIRECTIONS) for (const action of ["move", "melee", "ranged", "charge", "hurt"])
    clips.push({ id: `${action}-${direction}`, mode: "arena", action, direction, loop: action === "move", frames: [0, 1, 2, 3].map((n) => frame(`${action}-${direction}-${n}`)),
      ...(["melee", "ranged"].includes(action) ? { release: { frameIndex: 1, alignSourceEvent: true, point: [0, 0] } } : {}) });
  const play = createReviewedArenaPlayback({ clips }, { nativeFallback: false });
  play.observe({ type: "CAST", actionId: 1, t: 0, angle: 0, moveType: "LUNGE", moveId: "pb-037" });
  play.observe({ type: "CAST_RELEASE", actionId: 1, t: 0.1 });
  assert.equal(play.sample({ time: 0.1, hp: 1 }).assetId, "melee-R-1");
  assert.equal(play.sample({ time: 0.22, hp: 1, turn: Math.PI }).assetId, "melee-L-2");
  assert.equal(play.sample({ time: 0.32, hp: 1, turn: Math.PI / 2 }).assetId, "melee-D-3");
  const gesture = { actionId: 1, pose: "melee", phase: 1, direction: "R" };
  assert.equal(play.sample({ time: 0.33, hp: 1, frontGesture: gesture, turn: -Math.PI / 2 }).assetId, "melee-U-3");
  assert.equal(play.sample({ time: 0.34, hp: 1, frontGesture: gesture }).assetId, "melee-R-3");
  assert.equal(play.sample({ time: 0.35, hp: 1, hit: true, turn: Math.PI }).direction, "R");
});
