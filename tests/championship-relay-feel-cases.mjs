// Owner 2026-12-28: 3v3 should feel like a top-down fighting game. A tap is remembered while the fighter is busy, a long
// ending is told faster, the next key of a combo is lit, and every partner can be given a kit whose moves follow on.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { DATA_ARENA_RELAY, RELAY_LOADOUTS, RELAY_TRIAL_KIT_SIZE, relayKit } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { chainLinkTag, chainStarterTag, kitCombo, suggestedKit } from "../src/championship/modes/dataArena/dataArenaChain.js";
import { PB324_MOVES, PB_TAIL_PACE, pb324ToRelayMove, relayHeldBeam, pbMoveMatchTime, pbMovePlayOut, pbMoveScriptTail, pbMoveScriptTime } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";
import { MOVE_SHOWS } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";

const TEAM = { partnerId: "relay-species-121", relayReserveId: "relay-species-120", relayThirdId: "relay-species-119" };
/** The first partner against a rival that stands still, 150 apart on open floor. */
function duel(moves, gap = 150) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false });
  for (let i = 0; i < 200; i++) sim.step({});
  const st = sim.getState(), P = st.player, R = st.rivals[0];
  st.reviewPuppetRivals = true;
  P.kit = { ...P.kit, moves };
  Object.assign(P, { x: 520, y: 480, state: "NORMAL", stateTime: 0, dashTimer: 0 }); Object.assign(R, { x: 520 + gap, y: 480 });
  for (const b of [P, R]) Object.assign(b, { vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, playOut: 0, followThrough: 0, cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0, guardTimer: 0, guardCooldown: 9, hp: 5000, maxHp: 5000 });
  sim.drainEvents();
  return { sim, st, P, R };
}
const casts = (sim, P) => sim.drainEvents().filter((e) => e.type === "CAST" && e.casterId === P.id).map((e) => e.moveId);
const aimAt = (R, cast) => ({ cast, aimX: R.x, aimY: R.y });

test("a long ending is told faster, never cut and never slower; moves with shows of their own keep their length", () => {
  let faster = 0; const asWritten = [];
  for (const { id } of PB324_MOVES) {
    const script = pbMoveScriptTail(id), held = pbMovePlayOut(id);
    assert.ok(held <= script + 1e-9, `${id}: ${script} -> ${held}`);
    const row = pb324ToRelayMove(id);
    if (MOVE_SHOWS[id]) { assert.equal(held, script, `${id} has shows of its own`); continue; }
    if (row.burstShots || relayHeldBeam(row)) { assert.equal(held, script, `${id} goes on firing after the release`); continue; }
    if (script <= PB_TAIL_PACE.free) { assert.equal(held, script, id); continue; }
    if ((row.recovery ?? 0) >= script) { assert.equal(held, script, `${id}: its own recovery holds the feet that long`); continue; }
    if (held === script) { asWritten.push(id); continue; }
    assert.ok(held < script && held >= PB_TAIL_PACE.free && held <= Math.max((['BOLT', 'WAVE', 'SPREAD', 'LANCE'].includes(row.type) ? PB_TAIL_PACE.shot : PB_TAIL_PACE).most, row.recovery ?? 0), `${id}: ${script} -> ${held}`);
    assert.ok(Math.abs(pbMoveScriptTime(id, held) - script) < 1e-9, `${id}: the script runs out as the feet are freed`);
    assert.ok([0, 0.1, PB_TAIL_PACE.free].every((t) => pbMoveScriptTime(id, t) === t), `${id}: a blow in the first moments is drawn as it lands`);
    assert.ok([0.2, 0.5, script].every((s) => Math.abs(pbMoveScriptTime(id, pbMoveMatchTime(id, s)) - s) < 1e-9), `${id}: both ways agree`);
    faster++;
  }
  assert.ok(faster > 140, `${faster} endings are faster`);
  assert.ok(asWritten.length <= 24, `only the moves with a late blow stay as written: ${asWritten}`);
});

test("no faster move lets go of the feet before its own last blow or slam", () => {
  const early = [];
  for (const { id } of PB324_MOVES) {
    const script = pbMoveScriptTail(id), held = pbMovePlayOut(id);
    if (held === script) continue;
    for (const gap of [45, 150, 320]) {
      const { sim, P, R } = duel([id, "pb-029", "pb-003", "pb-018"], gap);
      sim.step(aimAt(R, 0));
      let released = null, hp = R.hp;
      for (let f = 1; f < 200 && (released == null || f - released <= script * 60 + 1); f++) {
        sim.step({}); sim.drainEvents();
        if (released == null && P.playOut > 0 && !P.lunge) released = f;
        const t = released == null ? 0 : (f - released) / 60;
        if (t > held + 0.02 && (R.hp < hp - 0.5 || P.metalBrace || P.flurry || P.backstab || P.grabSlam || P.tkSlam || P.leapSlam || P.burrow)) { early.push(`${id} at ${gap}: ${t.toFixed(2)} s, free at ${held.toFixed(2)} s`); break; }
        hp = R.hp;
      }
    }
  }
  assert.deepEqual(early, []);
});

test("the 3v3 picture counts every ending on the same clock as the rules", () => {
  const scene = readFileSync(new URL("../src/championship/presentation/dataArena/dataArenaPixiScene.js", import.meta.url), "utf8");
  assert.equal(scene.split("state.time - stage.endAt").length - 1, 0, "no ending is counted in match seconds");
  assert.ok(scene.split("sinceBlow(stage, state.time)").length - 1 >= 6); assert.match(scene, /pacedMove: tailPaced\(state\) \? sa\.moveId : null/); assert.match(scene, /tailPaced: tailPaced\(state\),/);
});

test("a move tapped right at the start of another one follows it; one tapped while staggered is forgotten", () => {
  const { sim, P, R } = duel(["pb-029", "pb-003", "pb-018", "pb-050"]);
  sim.step(aimAt(R, 0));
  assert.deepEqual(casts(sim, P), ["pb-029"]);
  sim.step(aimAt(R, 1)); // the very next frame, far earlier than a quarter of a second before the end
  let went = null;
  for (let f = 0; f < 200 && went == null; f++) { sim.step({}); if (casts(sim, P).includes("pb-003")) went = f; }
  assert.ok(went != null && went > 20, `remembered, and it went after the first move (frame ${went})`);

  const hurt = duel(["pb-029", "pb-003", "pb-018", "pb-050"]);
  hurt.P.hitstun = 0.8; hurt.P.recovery = 0.8;
  hurt.sim.step(aimAt(hurt.R, 0));
  for (let f = 0; f < 120; f++) hurt.sim.step({});
  assert.deepEqual(casts(hurt.sim, hurt.P), [], "a tap made while being struck does not fire late");
});

test("an ordinary blow, shorter than a quarter of a second, ends the remembering", () => {
  const { sim, P, R } = duel(["pb-029", "pb-003", "pb-018", "pb-050"]);
  P.recovery = 0.9;
  sim.step(aimAt(R, 1)); P.hitstun = 0.12;
  for (let f = 0; f < 90; f++) sim.step({});
  assert.deepEqual(casts(sim, P), [], "the tap does not come out long after the blow");
});

test("a tap during a held beam waits for the beam, it is not refused", () => {
  const beam = PB324_MOVES.map((m) => m.id).find((id) => relayHeldBeam(pb324ToRelayMove(id)));
  const { sim, P, R } = duel([beam, "pb-003", "pb-018", "pb-050"]);
  sim.step(aimAt(R, 0));
  let tapped = false, refused = 0, went = false;
  for (let f = 0; f < 300 && !went; f++) {
    const tap = !tapped && P.beam && !(P.recovery > 0);
    tapped ||= tap; P.energy = 100;
    sim.step(tap ? aimAt(R, 1) : {});
    for (const e of sim.drainEvents()) { if (e.type === "CAST_REFUSED") refused++; if (e.type === "CAST" && e.casterId === P.id && e.moveId === "pb-003") went = true; }
  }
  assert.ok(tapped && went, `tapped ${tapped}, went ${went}`); assert.equal(refused, 0);
});

test("a tap on a move that is still cooling is refused at once and leaves the good tap alone", () => {
  const { sim, P, R } = duel(["pb-029", "pb-003", "pb-018", "pb-050"]);
  P.recovery = 0.6; P.cooldowns = { "pb-018": 5 };
  sim.step(aimAt(R, 1)); sim.drainEvents();
  sim.step(aimAt(R, 2));
  assert.deepEqual(sim.drainEvents().filter((e) => e.type === "CAST_REFUSED").map((e) => [e.reason, e.slot]), [["COOLDOWN", 2]]);
  for (let f = 0; f < 60; f++) sim.step({});
  assert.deepEqual(casts(sim, P), ["pb-003"]);
});

test("a tap waits until the move that is on has been shown, a blow taken in between ends it, and a newer tap replaces it", () => {
  const { sim, P, R } = duel(["pb-029", "pb-003", "pb-018", "pb-050"]);
  P.playOut = DATA_ARENA_RELAY.tapMemory + 1;
  sim.step(aimAt(R, 0));
  for (let f = 0; f < 60 * (DATA_ARENA_RELAY.tapMemory + 0.9); f++) sim.step({});
  assert.deepEqual(casts(sim, P), [], "not before the end");
  for (let f = 0; f < 30; f++) sim.step({});
  assert.deepEqual(casts(sim, P), ["pb-029"], "then it goes out");
  for (let f = 0; f < 240; f++) sim.step({});
  P.cooldowns = {}; P.recovery = 1; sim.step(aimAt(R, 0)); P.hitstun = 0.1;
  for (let f = 0; f < 90; f++) sim.step({});
  assert.deepEqual(casts(sim, P), [], "struck in between");
  P.recovery = 0.5;
  sim.step(aimAt(R, 0)); sim.step(aimAt(R, 1));
  for (let f = 0; f < 60; f++) sim.step({});
  assert.deepEqual(casts(sim, P), ["pb-003"], "only the last tap counts");
});

test("the combo a kit plays is read off its moves: every key follows on from the one before", () => {
  let three = 0; const pools = Object.entries(RELAY_LOADOUTS);
  for (const [partnerId, pool] of pools) {
    const kit = relayKit(partnerId, suggestedKit(pool, { size: RELAY_TRIAL_KIT_SIZE }), RELAY_TRIAL_KIT_SIZE).moves;
    assert.equal(new Set(kit).size, RELAY_TRIAL_KIT_SIZE, `${partnerId}: four different moves`);
    assert.ok(kit.every((id) => pool.includes(id)), `${partnerId}: only its own moves`);
    const order = kitCombo(kit);
    assert.ok(order.length >= 2 && new Set(order).size === order.length, `${partnerId} has a combo`);
    let tag = chainStarterTag(kit[order[0]]);
    for (const slot of order.slice(1)) { const link = chainLinkTag(tag, kit[slot]); assert.ok(link, `${partnerId}: ${kit[slot]} follows on`); tag = chainStarterTag(kit[slot]) === "LAUNCH" ? "LAUNCH" : link; }
    if (order.length === 3) three++;
  }
  assert.ok(three >= pools.length * 0.9, `${three} of ${pools.length} play three moves`);
  assert.deepEqual(kitCombo([]), []);
});

test("one key at most is lit, only while a combo is open, and pressing it carries the combo on", () => {
  const kit = suggestedKit(RELAY_LOADOUTS[TEAM.partnerId], { size: RELAY_TRIAL_KIT_SIZE });
  const { sim, P, R } = duel(kit);
  assert.equal(sim.getSnapshot().relay.comboSlot, null, "nothing is lit before the first blow");
  sim.step(aimAt(R, kitCombo(kit)[0])); sim.drainEvents();
  let lit = null, links = 0;
  for (let f = 0; f < 240 && !links; f++) {
    R.vx = R.vy = 0;
    const slot = sim.getSnapshot().relay.comboSlot;
    if (slot != null) { assert.ok(Number.isInteger(slot) && slot !== kitCombo(kit)[0]); lit ??= slot; }
    sim.step(slot == null ? {} : { ...aimAt(R, slot), autoAim: true });
    links += sim.drainEvents().filter((e) => e.type === "CHAIN" && e.count >= 2).length;
  }
  assert.ok(lit != null, "a key is lit"); assert.ok(links > 0, "and it carries the combo on");
});

test("a gatekeeper fight keeps the pace it was tuned at: whole endings, and an early tap is not remembered", () => {
  const long = PB324_MOVES.map((m) => m.id).find((id) => !MOVE_SHOWS[id] && pbMoveScriptTail(id) > 0.9 && ["ZONE", "NOVA"].includes(pb324ToRelayMove(id).type) && pbMoveScriptTail(id) - pbMovePlayOut(id) > 0.2);
  const team = ["ember-lizard", "frost-drake", "corona-cub"];
  const held = (boss) => {
    const sim = createDataArenaSimulation({ seed: 19, mode: "RELAY", relayRules: "pb", moveSystem: "v2", relayFieldControls: true, partnerId: team[0], relayReserveId: team[1], relayThirdId: team[2], relayPlayerSide: "left",
      ...(boss ? { relayArenaId: "field_bm02_01", relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6) } : { relayRivalDraft: false }) });
    const st = sim.getState(), P = st.player;
    for (let i = 0; i < 1200 && st.tournament?.status !== "FIGHT"; i++) sim.step({});
    assert.equal(Boolean(st.relay.boss), boss);
    P.kit = { ...P.kit, moves: [long, "pb-029", ...P.kit.moves.slice(2)] };
    Object.assign(P, { hp: 5000, maxHp: 5000, energy: 100, cooldowns: {}, state: "NORMAL", cast: null, lunge: null, recovery: 0, playOut: 0, hitstun: 0, invulnerable: 9 });
    const R = st.rivals.find((r) => r.active) ?? st.rivals[0]; sim.drainEvents();
    let most = 0, second = false;
    sim.step(aimAt(R, 0)); sim.step(aimAt(R, 1));
    for (let f = 0; f < 150; f++) { most = Math.max(most, P.playOut ?? 0); P.hp = 5000; P.hitstun = 0; P.energy = 100; sim.step({}); second ||= casts(sim, P).includes("pb-029"); }
    return { most, second };
  };
  const boss = held(true), open = held(false);
  assert.ok(boss.most > pbMovePlayOut(long) + 0.05 && boss.most <= pbMoveScriptTail(long) + 1e-9, `gatekeeper: ${boss.most} of ${pbMoveScriptTail(long)} s`);
  assert.ok(open.most <= pbMovePlayOut(long) + 1e-9 && open.most > 0, `open 3v3: ${open.most} s`);
  assert.equal(boss.second, false, "not remembered against a gatekeeper"); assert.equal(open.second, true, "remembered in an open 3v3");
});
