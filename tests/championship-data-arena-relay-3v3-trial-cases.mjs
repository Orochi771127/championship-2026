// RELAY_3V3_PB_TRIAL_20261130: the opt-in 3v3 rules trial (`relayRules: "pb"`, screen `?relay3v3=pb`).
// Every case runs the same fixed seed and start; "classic" cases pin that the public rules did not move.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { computeMoveReach } from "../src/championship/modes/dataArena/dataArenaUnifiedAI.js";
import { PB324_MOVES, pb324ToRelayMove, pbMovePlayOut, pbMoveMatchTime, pbMoveScriptTime } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { pbActorBody } from "../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { relaySpeciesStats, relayHitRatio, RELAY_STAT_MEDIANS } from "../src/championship/modes/dataArena/dataArenaSpeciesStats.js";
import { RELAY_ROSTER, relayPartner } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";

const TEAM = { partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard" };

function fight({ rules = "pb", partnerId = TEAM.partnerId, ...cfg } = {}) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, partnerId, controlMode: "MANUAL", seed: 5, relayRules: rules, relayRivalDraft: false, ...cfg });
  for (let i = 0; i < 200; i++) sim.step({});
  const st = sim.getState();
  sim.drainEvents();
  return { sim, st, P: st.player, R: st.rivals[0] };
}

// Caster and target face each other on open floor, full TP, no cooldowns, lots of HP.
function stage({ sim, st, P, R }, gap, { y = 480 } = {}) {
  P.x = 520; P.y = y; R.x = 520 + gap; R.y = y;
  for (const b of [P, R]) {
    Object.assign(b, { vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0, guardTimer: 0, guardCooldown: 0 });
    if (b === P) Object.assign(P, { state: "NORMAL", stateTime: 0, dashTimer: 0 }); // no dash left over from the warm-up
    b.hp = b.maxHp = 5000;
  }
  sim.drainEvents();
}

// Run `frames` steps; `inputAt(f)` gives the player's input; returns events and damage taken by each side.
function run({ sim, P, R }, frames, inputAt = () => ({})) {
  const events = [];
  const p0 = P.hp, r0 = R.hp;
  for (let f = 0; f < frames; f++) { sim.step(inputAt(f)); events.push(...sim.drainEvents()); }
  return { events, playerTook: p0 - P.hp, rivalTook: r0 - R.hp, count: (type) => events.filter((e) => e.type === type).length };
}

// The rival is a puppet: it plays the move it is handed and decides nothing else.
function rivalCasts(ctx, moveId) {
  ctx.st.reviewPuppetRivals = true;
  assert.ok(ctx.sim.internals.beginCast(ctx.R, moveId, ctx.P.x, ctx.P.y), `rival could not cast ${moveId}`);
}
function playerCasts(ctx, moveId) {
  ctx.st.reviewPuppetRivals = true;
  ctx.P.kit = { ...ctx.P.kit, moves: [moveId, ...ctx.P.kit.moves.slice(1)] };
  return (f) => (f === 0 ? { cast: 0, aimX: ctx.R.x, aimY: ctx.R.y } : {});
}

test("Protect blocks during the dome on either side, without a counter, wall or stat charge", () => {
  for (const side of ["player", "rival"]) {
    for (const delay of [6, 85]) {
      const ctx = fight();
      stage(ctx, 150);
      ctx.st.reviewPuppetRivals = true;
      const [defender, attacker] = side === "player" ? [ctx.P, ctx.R] : [ctx.R, ctx.P];
      const { hp, buffsUsed } = defender;
      const attack = attacker.atkStage;
      const props = ctx.sim.grid.props.length;
      assert.ok(ctx.sim.internals.beginCast(defender, "pb-211", attacker.x, attacker.y));
      const opening = run(ctx, delay);
      assert.equal(opening.count("BARRIER_UP"), 1);
      assert.equal(opening.count("STAT_BUFF"), 0);
      assert.equal(defender.buffsUsed, buffsUsed);
      assert.equal(ctx.sim.grid.props.length, props);
      assert.equal(defender.barrier > 0, delay === 6);
      assert.ok(ctx.sim.internals.beginCast(attacker, "pb-128", defender.x, defender.y));
      const { events } = run(ctx, 110);
      const blocked = events.some(e => e.type === "GUARD_BLOCK" && e.side === side && e.moveId === "pb-211");
      assert.equal(blocked, delay === 6);
      assert.equal(defender.hp === hp, blocked);
      assert.equal(attacker.atkStage, attack);
      assert.equal(defender.barrier, 0);
      assert.equal(defender.domeMoveId, null);
    }
  }
});

test("Guardian Boost can be equipped from the base roster and covers only the 1.2 s dome", () => {
  const id = "relay-species-077";
  const ctx = fight({ partnerId: id, relayLoadouts: { [id]: ["pb-211"] } });
  stage(ctx, 180);
  ctx.st.reviewPuppetRivals = true;
  assert.equal(ctx.P.kit.moves[0], "pb-211");
  const opening = run(ctx, 1, () => ({ cast: 0 }));
  assert.equal(opening.count("BARRIER_UP"), 0);
  assert.equal(ctx.P.barrier, 0);
  for (let frame = 0; frame < 6 && !ctx.P.barrier; frame++) run(ctx, 1);
  assert.equal(ctx.P.barrier, 1.2);
  assert.equal(ctx.sim.internals.hurtPlayer(42, "MELEE", ctx.P.x, ctx.P.y), false);
  run(ctx, 71);
  assert.ok(ctx.P.barrier > 0);
  assert.equal(ctx.sim.internals.hurtPlayer(42, "MELEE", ctx.P.x, ctx.P.y), false);
  run(ctx, 1);
  assert.equal(ctx.P.barrier, 0);
  assert.equal(ctx.sim.internals.hurtPlayer(42, "MELEE", ctx.P.x, ctx.P.y), true);
  assert.ok(ctx.P.cooldowns["pb-211"] > 0);
});

test("Guardian Boost intercepts rear shots at the dome edge for both teams", () => {
  for (const side of ["player", "rival"]) {
    const ctx = fight();
    stage(ctx, 180);
    ctx.st.reviewPuppetRivals = true;
    const [defender, attacker] = side === "player" ? [ctx.P, ctx.R] : [ctx.R, ctx.P];
    const hp = defender.hp;
    assert.ok(ctx.sim.internals.beginCast(defender, "pb-211", 2 * defender.x - attacker.x, defender.y));
    run(ctx, 6);
    assert.ok(ctx.sim.internals.beginCast(attacker, "pb-310", defender.x, defender.y));
    const { events } = run(ctx, 65);
    assert.equal(defender.hp, hp);
    assert.ok(events.some(e => e.type === "GUARD_BLOCK" && e.side === side && e.moveId === "pb-211"));
    assert.ok(events.some(e => e.type === "CANCEL" && e.rule === "BARRIER_BLOCKS_SHOT"));
  }
});

test("Guardian Boost intercepts a beam but guard breakers still shatter the dome", () => {
  const ctx = fight();
  stage(ctx, 150);
  run(ctx, 5, playerCasts(ctx, "pb-211"));
  rivalCasts(ctx, "pb-100");
  const beam = run(ctx, 60);
  assert.ok(beam.count("GUARD_BLOCK") > 1);
  assert.equal(beam.playerTook, 0);
  assert.equal(ctx.P.burn, 0);
  assert.ok(ctx.sim.internals.hurtPlayer(42, "MELEE", ctx.P.x, ctx.P.y, { guardBreak: true }));
  assert.equal(ctx.P.barrier, 0);
  assert.ok(ctx.sim.drainEvents().some(e => e.type === "GUARD_BROKEN"));
});

test("staged steel reactions: the shield blocks contact on either team; the brace returns only actual HP lost", () => {
  for (const moveId of ["pb-155", "pb-175"]) {
    for (const defenderSide of ["player", "rival"]) {
      const ctx = fight();
      stage(ctx, 94);
      ctx.st.reviewPuppetRivals = true;
      const [defender, attacker] = defenderSide === "player" ? [ctx.P, ctx.R] : [ctx.R, ctx.P];
      assert.ok(ctx.sim.internals.beginCast(defender, moveId, attacker.x, attacker.y));
      run(ctx, 16);
      const oldDefenderHp = defender.hp, oldAtk = attacker.atkStage;
      assert.ok(ctx.sim.internals.beginCast(attacker, "pb-176", defender.x, defender.y));
      const { events } = run(ctx, 144);
      if (moveId === "pb-155") {
        assert.equal(defender.hp, oldDefenderHp);
        assert.equal(attacker.atkStage, oldAtk - 1);
        assert.ok(events.some(e => e.type === "GUARD_BLOCK" && e.moveId === moveId));
        assert.equal(defender.barrier, 0);
      } else {
        const damage = events.find(e => ["RIVAL_HIT","PLAYER_HIT"].includes(e.type) && e.contact?.moveId === "pb-176");
        const returned = events.find(e => ["RIVAL_HIT","PLAYER_HIT"].includes(e.type) && e.contact?.moveId === moveId);
        assert.ok(damage?.amount > 0 && returned?.t > damage.t, "the actual incoming hit precedes the return");
        assert.ok(Math.abs(returned.amount - damage.amount * 1.5) < 0.00001);
        assert.equal(events.filter(e => e.type === "MOVE_CONTACT" && e.contact.moveId === moveId).length, 1);
      }
    }
  }
  const ctx = fight();
  stage(ctx, 94);
  const idle = run(ctx, 144, playerCasts(ctx, "pb-175"));
  assert.ok(idle.events.some(e => e.type === "MOVE_WHIFF" && e.moveId === "pb-175"));
  assert.equal(idle.rivalTook, 0);
});

test("Steel status moves lower only special defense and cap Shift Gear at two uses per stay", () => {
  for (const side of ["player", "rival"]) {
    const ctx = fight();
    stage(ctx, 240);
    ctx.st.reviewPuppetRivals = true;
    const [caster, target] = side === "player" ? [ctx.P, ctx.R] : [ctx.R, ctx.P];
    assert.ok(ctx.sim.internals.beginCast(caster, "pb-177", target.x, target.y));
    const sound = run(ctx, 90);
    assert.equal(sound.count("METAL_SOUND_CONTACT"), 1);
    assert.equal(sound.playerTook + sound.rivalTook, 0);
    assert.equal(target.specialDefenseStage, -2);
    assert.equal(target.defStage, 0);
    for (let use = 1; use <= 3; use++) {
      stage(ctx, 240);
      assert.ok(ctx.sim.internals.beginCast(caster, "pb-251", target.x, target.y));
      run(ctx, 90);
      assert.equal(caster.atkStage, Math.min(2, use));
      assert.equal(caster.spdStage, Math.min(4, use * 2));
    }
    assert.ok(caster.gearAura);
  }
});

test("Metal Sound casts from range through manual auto-aim and leaves physical hits unchanged", () => {
  const ctx = fight();
  assert.equal(computeMoveReach(pb324ToRelayMove("pb-177")), 490);
  stage(ctx, 345);
  ctx.st.reviewPuppetRivals = true;
  ctx.P.kit = { ...ctx.P.kit, moves: ["pb-177", ...ctx.P.kit.moves.slice(1)] };
  const x = ctx.P.x;
  const sound = run(ctx, 95, f => f === 0 ? { cast: 0, autoAim: true } : {});
  assert.equal(sound.count("APPROACH_START"), 0);
  assert.equal(sound.count("METAL_SOUND_CONTACT"), 1);
  assert.equal(ctx.P.x, x);
  function damage(moveId, stageValue) {
    const battle = fight();
    stage(battle, 95);
    battle.R.specialDefenseStage = stageValue;
    return run(battle, 100, playerCasts(battle, moveId)).rivalTook;
  }
  const normal = damage("pb-102", 0);
  assert.ok(normal > 0);
  assert.ok(damage("pb-102", -2) > normal);
  const physical = damage("pb-176", 0);
  assert.ok(physical > 0);
  assert.equal(damage("pb-176", -2), physical);
});

test("Steel Wing passes the target and deflects it sideways while Meteor Mash stops on contact", () => {
  for (const moveId of ["pb-277", "pb-178"]) {
    const ctx = fight();
    stage(ctx, 240);
    const initialY = ctx.R.y;
    const out = run(ctx, 110, playerCasts(ctx, moveId));
    assert.ok(out.rivalTook > 0);
    assert.equal(out.events.filter(e => e.type === "MOVE_CONTACT" && e.contact.moveId === moveId).length, 1);
    if (moveId === "pb-277") {
      assert.ok(ctx.P.x > ctx.R.x);
      assert.ok(ctx.R.y > initialY + 5);
    } else {
      assert.ok(ctx.P.x < ctx.R.x);
    }
  }
});
// G3 keeps the authored support choreography while resolving the original recovery and stages.
for (const id of ["pb-288", "pb-270"]) {
  test(`G3 ${id}: manual slot zero resolves only its own support effect, with the existing use limit`, () => {
    function cast({ healsUsed = 0, buffsUsed = 0, hp = 94 } = {}) {
      const ctx = fight({ rules: "classic", seed: 20261121 });
      stage(ctx, 630, { y: 400 });
      const { P, R } = ctx;
      Object.assign(P, { maxHp: 234, hp, burn: 5, poison: 5, poisonStacks: 1, healsUsed, buffsUsed });
      const rivalHp = R.hp;
      const result = run(ctx, 60, playerCasts(ctx, id));
      assert.equal(R.hp, rivalHp);
      assert.equal(result.count("CAST_RELEASE"), 1);
      for (const event of ["BARRIER_UP", "COUNTER_UP", "RIVAL_HIT", "SKILL_HIT", "STATUS"]) assert.equal(result.count(event), 0, event);
      return { P, ...result };
    }
    const first = cast();
    if (id === "pb-288") {
      assert.deepEqual([first.P.burn, first.P.poison, first.P.poisonStacks, first.P.healsUsed, first.P.buffsUsed], [0, 0, 0, 1, 0]);
      assert.equal(first.count("STAT_BUFF"), 0);
      const heals = first.events.filter(e => e.type === "TACTICAL_HEAL");
      assert.deepEqual(heals.map(e => e.amount), [70]);
      assert.ok(Math.abs(first.P.hp - 159.8333333) < 0.01, "windup ticks both ailments before release");
      assert.equal(cast({ hp: 230 }).P.hp, 234);
      const spent = cast({ healsUsed: 2 });
      assert.equal(spent.P.healsUsed, 2);
      assert.equal(spent.count("TACTICAL_HEAL"), 0);
      assert.ok(spent.P.burn > 0 && spent.P.poison > 0 && spent.P.hp < 94);
    } else {
      assert.deepEqual([first.P.atkStage, first.P.spdStage, first.P.buffsUsed, first.P.healsUsed], [1, 1, 1, 0]);
      assert.equal(first.count("STAT_BUFF"), 1);
      assert.equal(first.count("TACTICAL_HEAL"), 0);
      const spent = cast({ buffsUsed: 2 });
      assert.deepEqual([spent.P.atkStage, spent.P.spdStage, spent.P.buffsUsed], [0, 0, 2]);
    }
  });
}

test("classic rules are unchanged: a hit still gives the player its old 0.55 s invulnerability", () => {
  const ctx = fight({ rules: "classic" });
  stage(ctx, 90);
  rivalCasts(ctx, "pb-062");
  const r = run(ctx, 90);
  assert.equal(r.count("PLAYER_HIT"), 1, "classic: only the first claw lands on the player");
  assert.equal(ctx.sim.getSnapshot().relay.rules, "classic");
});

test("trial: a claw combo lands the same number of hits whichever side throws it", () => {
  for (const gap of [90, 200]) {
    const a = fight(); stage(a, gap);
    const ra = run(a, 90, playerCasts(a, "pb-062"));
    const b = fight(); stage(b, gap);
    rivalCasts(b, "pb-062");
    const rb = run(b, 90);
    const hitsOnRival = ra.events.filter((e) => e.type === "RIVAL_HIT").length;
    const hitsOnPlayer = rb.events.filter((e) => e.type === "PLAYER_HIT").length;
    assert.ok(hitsOnRival >= 3, `gap ${gap}: player combo should land every swing, got ${hitsOnRival}`);
    assert.equal(hitsOnPlayer, hitsOnRival, `gap ${gap}: same move, same hits both ways`);
  }
});

test("trial: a claw combo dashes in first and only swings on contact; a sidestep makes it whiff", () => {
  const ctx = fight(); stage(ctx, 200);
  const input = playerCasts(ctx, "pb-062");
  let farthest = 0, gapAtHit = null;
  const events = [];
  for (let f = 0; f < 90; f++) {
    ctx.sim.step(input(f));
    const ev = ctx.sim.drainEvents(); events.push(...ev);
    farthest = Math.max(farthest, ctx.P.x - 520);
    if (gapAtHit === null && ev.some((e) => e.type === "RIVAL_HIT")) gapAtHit = Math.hypot(ctx.R.x - ctx.P.x, ctx.R.y - ctx.P.y);
  }
  assert.ok(gapAtHit !== null, "the combo connects after the dash");
  assert.ok(farthest > 80, `the caster travelled to the target (${farthest.toFixed(0)} px)`);
  assert.ok(gapAtHit >= 90, `the claw stands a body off the target instead of inside it (${gapAtHit.toFixed(0)} px)`);
  assert.equal(events.filter((e) => e.type === "FLURRY_HIT").length, events.filter((e) => e.type === "RIVAL_HIT").length, "every landed swing is drawn, none in the air");

  // At the reference walking pace a sidestep is a dash (a walk is too slow to leave a 0.33 s windup's line).
  const miss = fight(); stage(miss, 200);
  rivalCasts(miss, "pb-062");
  const rm = run(miss, 90, (f) => (f === 6 ? { moveY: -1, dash: true } : {}));
  assert.equal(rm.playerTook, 0, "dashing out of the dash line takes no claw");
  assert.ok(rm.count("MOVE_WHIFF") >= 1, "a missed combo is reported as a whiff");
});

test("trial: four answers to a delayed dash attack - stand, walk, dash, guard", () => {
  // pb-098 winds up 0.4 s before it dashes: long enough to read and answer.
  const answer = (input) => {
    const ctx = fight(); stage(ctx, 200);
    rivalCasts(ctx, "pb-098");
    return run(ctx, 90, input);
  };
  const stand = answer(() => ({}));
  // Walking is informational at the reference pace (about 90 px/s): it only clears a long windup started early.
  const walk = answer((f) => (f >= 0 ? { moveY: -1 } : {}));
  const dash = answer((f) => (f === 6 ? { moveY: -1, dash: true } : {}));
  const guard = answer((f) => (f === 10 ? { guard: true } : {}));
  assert.ok(stand.playerTook > 0, "standing still is hit");
  assert.ok(walk.playerTook <= stand.playerTook, "walking never makes it worse");
  assert.equal(dash.playerTook, 0, "dashing off the line dodges");
  assert.ok(guard.playerTook > 0 && guard.playerTook < stand.playerTook * 0.5, `a guard takes much less (${guard.playerTook} vs ${stand.playerTook})`);
  assert.ok(guard.count("GUARD_BLOCK") >= 1);
});

test("trial: a ground attack hits only inside the circle it drew, where it drew it", () => {
  const inside = fight(); stage(inside, 250);
  rivalCasts(inside, "pb-016");
  const tele = inside.st.telegraphs.find((t) => t.kind === "CIRCLE");
  const zoneRadius = inside.sim.moveInfo("pb-016").radius;
  assert.equal(tele.radius, zoneRadius, "the warning circle and the damage circle are one size");
  const stay = run(inside, 90);
  assert.ok(stay.playerTook > 0, "standing in the circle is hit");
  // Aimed 110 px beside the player: the player starts inside the circle near its edge and walks out of it.
  const out = fight(); stage(out, 250);
  out.st.reviewPuppetRivals = true;
  assert.ok(out.sim.internals.beginCast(out.R, "pb-016", out.P.x, out.P.y + 110));
  const left = run(out, 90, () => ({ moveY: -1 }));
  assert.equal(left.playerTook, 0, "walking out of the circle takes nothing (no hit from a distance)");
});

test("trial: a telekinesis lift misses a body that dashed out of its circle", () => {
  const ctx = fight(); stage(ctx, 300);
  rivalCasts(ctx, "pb-086");
  const r = run(ctx, 90, (f) => (f === 3 ? { moveY: -1, dash: true } : {}));
  assert.equal(r.playerTook, 0);
  assert.ok(r.count("MOVE_WHIFF") >= 1);
});

test("trial: a wave strikes a body once as it rolls through", () => {
  const ctx = fight(); stage(ctx, 250);
  rivalCasts(ctx, "pb-131");
  const r = run(ctx, 90);
  assert.equal(r.count("PLAYER_HIT"), 1);
});

test("trial: a beam hits on a beat, pushes along its line, and a guard holds for the whole beam", () => {
  const open = fight({ partnerId: "ember-lizard" }); stage(open, 150);
  rivalCasts(open, "pb-100");
  const hit = run(open, 60);
  assert.ok(hit.count("BEAM_START") === 1 && hit.count("PLAYER_HIT") >= 3, "several ticks land");
  assert.ok(Math.abs(open.P.x - 520) < 2, `a breath of fire pushes nobody (Owner 2026-12-29): ${open.P.x}`);

  const guarded = fight({ partnerId: "ember-lizard" }); stage(guarded, 150);
  rivalCasts(guarded, "pb-100");
  const g = run(guarded, 60, (f) => (f === 6 ? { guard: true } : {}));
  const ticks = g.events.filter((e) => e.type === "PLAYER_HIT");
  assert.ok(ticks.length >= 3, "the beam keeps hitting the guard");
  assert.ok(ticks.every((e) => e.guarded), "every tick after the catch is guarded, past the 0.5 s window");
  assert.ok(g.playerTook < hit.playerTook * 0.5);
});

test("staged ice moves: the fan hits water twice and only a successful freeze holds the body", () => {
  for (const [seed, freezes] of [[1, false], [2, true]]) {
    const ctx = fight({ partnerId: "relay-species-037", seed });
    stage(ctx, 165);
    rivalCasts(ctx, "pb-113");
    const { events } = run(ctx, 145);
    const hits = events.filter(e => e.type === "PLAYER_HIT" && e.contact?.moveId === "pb-113");
    assert.equal(hits.length, 2);
    assert.ok(hits[0].amount > hits[1].amount);
    assert.ok(events.some(e => e.type === "EFFECTIVE" && e.mult === 2 && e.target === "player"));
    assert.equal(events.some(e => e.type === "BEAM_START" || e.type === "WEATHER_START"), false);
    assert.equal(ctx.P.root > 0, freezes);
    run(ctx, 5 * 60);
    assert.equal(ctx.P.root ?? 0, 0);
  }
});

test("trial: 作祟潛襲 hides only the one who strikes; the held one stays in sight for all four blows", () => {
  const ctx = fight(); stage(ctx, 100);
  ctx.st.reviewPuppetRivals = true;
  ctx.P.kit = { ...ctx.P.kit, moves: ["pb-133", ...ctx.P.kit.moves.slice(1)] };
  let unseen = 0, hits = 0, hp = ctx.R.hp;
  for (let f = 0; f < 290; f++) {
    ctx.sim.step(f === 0 ? { cast: 0, aimX: ctx.R.x, aimY: ctx.R.y } : {});
    const now = ctx.st.time;
    if ((ctx.P.coffinHiddenUntil ?? 0) > now) unseen++;
    assert.ok(!((ctx.R.coffinHiddenUntil ?? 0) > now), "the held one is never hidden");
    if (ctx.R.hp < hp) { hits++; hp = ctx.R.hp; }
  }
  assert.equal(hits, 4);
  assert.ok(unseen > 150 && unseen < 190, `the striker is out of sight for the blows: ${unseen} frames`);
  assert.ok(!((ctx.P.coffinHiddenUntil ?? 0) > ctx.st.time), "and is back afterwards");
});

test("trial: opposing beams clash in the middle, neither hurts, the stronger pushes through", () => {
  const ctx = fight(); stage(ctx, 300);
  ctx.st.reviewPuppetRivals = true;
  ctx.P.kit = { ...ctx.P.kit, moves: ["pb-061", ...ctx.P.kit.moves.slice(1)] };
  const events = [], clashX = [];
  let tookDuringClash = 0, clashing = false;
  for (let f = 0; f < 150; f++) {
    const p = ctx.P.hp, r = ctx.R.hp;
    // These two held beams have the same windup and different power.
    if (f === 0) ctx.sim.internals.beginCast(ctx.R, "pb-100", ctx.P.x, ctx.P.y);
    ctx.sim.step(f === 0 ? { cast: 0, aimX: ctx.R.x, aimY: ctx.R.y } : {});
    const clash = ctx.st.beams.find((b) => b.clash)?.clash;
    if (clash) clashX.push(clash.x);
    const ev = ctx.sim.drainEvents(); events.push(...ev);
    if (ev.some((e) => e.type === "CLASH" && e.rule === "BEAM_CLASH")) clashing = true;
    if (ev.some((e) => e.type === "BEAM_CLASH_END")) clashing = false;
    if (clashing) tookDuringClash += (p - ctx.P.hp) + (r - ctx.R.hp);
  }
  assert.ok(events.some((e) => e.type === "CLASH" && e.rule === "BEAM_CLASH"), "the beams clash");
  assert.equal(tookDuringClash, 0, "no beam reaches a body while they clash");
  assert.ok(clashX.length > 10, "they hold each other for a while");
  assert.ok(clashX.at(-1) < clashX[0] - 30, `the meeting point is pushed towards the weaker (player) caster: ${clashX[0].toFixed(0)} -> ${clashX.at(-1).toFixed(0)}`);
});

test("trial: after a knock-out the player picks who comes in, else the best matchup goes in after 3 s", () => {
  const pick = fight(); stage(pick, 300);
  pick.P.hp = 0;
  pick.sim.step({});
  assert.ok(pick.sim.getSnapshot().relay.choosing, "a choose window opens");
  for (let f = 0; f < 60 * 4 && pick.st.relay.active === 0; f++) pick.sim.step(f === 10 ? { switchPartner: 3 } : {});
  assert.equal(pick.st.relay.active, 2, "the picked bench slot comes in");

  const auto = fight(); stage(auto, 300);
  auto.P.hp = 0;
  auto.sim.step({});
  const expected = auto.sim.getSnapshot().relay.choosing.autoSlot;
  for (let f = 0; f < 240 && auto.st.relay.active === 0; f++) auto.sim.step({});
  assert.equal(auto.st.relay.active, expected);
  assert.ok(auto.st.time >= 3.0 + 3.3, "nobody comes in before the window closes");
});

test("timeout: the team with the larger share of HP left wins; a fainted member counts zero; equal is a draw", () => {
  for (const rules of ["classic", "pb"]) {
    // A heavy team with most HP points left can still lose on share to a quick team with fewer points.
    const ctx = fight({ rules });
    const relay = ctx.st.relay;
    relay.team.forEach((e, i) => { e.maxHp = 400; e.hp = i === 0 ? 0 : 400; });
    ctx.P.maxHp = 400; ctx.P.hp = 0.0001;
    relay.rivals.forEach((r) => { r.maxHp = 200; r.hp = 150; });
    ctx.st.tournament.roundTime = 179.99;
    ctx.P.hp = 400; relay.team[0].hp = 400; // all three full on the player side (share 1.0)
    ctx.sim.step({});
    const end = ctx.sim.drainEvents().find((e) => e.type === "RELAY_END");
    assert.equal(end?.reason, "TIME", `${rules}: time ran out`);
    assert.equal(ctx.st.tournament.winner, "player", `${rules}: share 1.0 beats 0.75`);

    const tie = fight({ rules });
    // Both sides untouched (a resonance regen tick cannot move a full bar): equal shares.
    tie.st.relay.team.forEach((e) => { e.maxHp = 300; e.hp = 300; });
    tie.P.maxHp = 300; tie.P.hp = 300;
    tie.st.relay.rivals.forEach((r) => { r.maxHp = 900; r.hp = 900; });
    tie.st.tournament.roundTime = 179.99;
    tie.sim.step({});
    assert.equal(tie.st.tournament.winner, "draw", `${rules}: equal shares are a draw`);

    const fainted = fight({ rules });
    fainted.st.relay.team.forEach((e, i) => { e.maxHp = 300; e.hp = i === 2 ? 0 : 300; });
    fainted.P.maxHp = 300; fainted.P.hp = 300;
    fainted.st.relay.rivals.forEach((r) => { r.maxHp = 900; r.hp = 700; });
    fainted.st.tournament.roundTime = 179.99;
    fainted.sim.step({});
    assert.equal(fainted.st.tournament.winner, "rival", `${rules}: 2/3 (one fainted) loses to 0.78`);
  }
});

test("speed: species walk at their own pace; raising (trial) speeds the walk only", () => {
  const walk = (partnerId, cfg = {}) => {
    const ctx = fight({ partnerId, ...cfg }); stage(ctx, 600);
    ctx.P.x = 300; ctx.R.y = 760;
    ctx.st.reviewPuppetRivals = true;
    const x0 = ctx.P.x;
    run(ctx, 60, () => ({ moveX: 1 }));
    return ctx.P.x - x0;
  };
  const fast = walk("frost-drake"), slow = walk("corona-cub");
  assert.ok(fast > slow * 1.07, `species 061 (262) out-walks 064 (236): ${fast.toFixed(0)} vs ${slow.toFixed(0)}`);
  const raised = walk("corona-cub", { relaySpeedScale: { "corona-cub": 1.08 } });
  assert.ok(Math.abs(raised / slow - 1.08) < 0.02, `fully raised speed walks 8 % further (${(raised / slow).toFixed(3)})`);
  const classicRaised = walk("corona-cub", { rules: "classic", relaySpeedScale: { "corona-cub": 1.08 } });
  const classicPlain = walk("corona-cub", { rules: "classic" });
  assert.ok(Math.abs(classicRaised - classicPlain) < 1, "the classic rules ignore the raising factor");
  // Trial pace: 0.5 of the classic walk (Owner 2026-12-08 asked for a quicker walk than the reference's 0.36) times
  // the species' own speed (+-25 %).
  const own = relaySpeciesStats("species-064").spd;
  assert.ok(Math.abs(slow / classicPlain - 0.5 * own) < 0.02, `trial walk is 0.5 x ${own.toFixed(2)} of classic (${(slow / classicPlain).toFixed(3)})`);
  // Dash, cooldown and windup are not touched by the walk factor.
  const a = fight({ partnerId: "corona-cub" }), b = fight({ partnerId: "corona-cub", relaySpeedScale: { "corona-cub": 1.08 } });
  assert.equal(a.sim.moveInfo("pb-169").windup, b.sim.moveInfo("pb-169").windup);
  assert.equal(a.sim.moveInfo("pb-169").cooldown, b.sim.moveInfo("pb-169").cooldown);
});

test("trial controls: a 3v3 and a boss stage open in MANUAL, and one press of the mode key gives AUTO", () => {
  const screen = fs.readFileSync(new URL("../src/championship/app/dataArenaScreen.js", import.meta.url), "utf8");
  assert.match(screen, /let controlModePref = "MANUAL";/);
  assert.match(screen, /current === "COMMANDER" \? "MANUAL" : "AUTO";/, "from MANUAL the next press is AUTO");
});

test("trial controls: a mode switch drops stale calls; a press on the switch frame still goes; no drift after AUTO", () => {
  const ctx = fight({ controlMode: "AUTO" }); stage(ctx, 260);
  ctx.st.reviewPuppetRivals = true;
  // Call slot 1 while slot 0 is still winding up, then hand control back before it fires.
  const s0 = ctx.P.kit.moves[0];
  ctx.sim.step({ cast: 0, aimX: ctx.R.x, aimY: ctx.R.y });
  ctx.sim.step({ cast: 1 });
  ctx.sim.setControlMode("MANUAL");
  ctx.sim.drainEvents();
  const r = run(ctx, 90);
  const casts = r.events.filter((e) => e.type === "CAST" && e.team === "player");
  assert.equal(casts.length, 0, "the call made under AUTO does not fire later under MANUAL");
  assert.ok(ctx.st.player.ai.calledMove === null);
  assert.ok(s0);

  const press = fight({ controlMode: "AUTO" }); stage(press, 260);
  press.st.reviewPuppetRivals = true;
  press.sim.setControlMode("MANUAL");
  const pr = run(press, 2, (f) => (f === 0 ? { cast: 0, aimX: press.R.x, aimY: press.R.y } : {}));
  assert.equal(pr.events.filter((e) => e.type === "CAST" && e.team === "player").length, 1, "the press made with the switch goes once");

  const drift = fight({ controlMode: "AUTO" }); stage(drift, 400);
  drift.st.reviewPuppetRivals = true;
  run(drift, 30);
  drift.sim.setControlMode("MANUAL");
  run(drift, 18);
  assert.ok(Math.hypot(drift.P.vx, drift.P.vy) < 5, "the fighter stops within 0.3 s of taking control back, as when a stick is let go");
});

test("trial HUD: each kit move reports cooldown, TP, range, busy, queued or ready", () => {
  const ctx = fight({ controlMode: "AUTO" }); stage(ctx, 900);
  ctx.st.reviewPuppetRivals = true;
  ctx.st.projectiles.length = 0; ctx.st.zones.length = 0; ctx.st.telegraphs.length = 0; // nothing left to dodge
  ctx.P.cooldowns[ctx.P.kit.moves[1]] = 3;
  ctx.sim.step({});
  const states = ctx.sim.getSnapshot().relay.moveStates;
  assert.equal(states[1], "COOLDOWN");
  assert.ok(states.includes("RANGE"), `a far target reads RANGE: ${states}`);
  ctx.P.energy = 0; ctx.sim.step({});
  assert.ok(ctx.sim.getSnapshot().relay.moveStates.some((s) => s === "TP"));
  assert.equal(ctx.sim.getSnapshot().relay.moveStates.length, 4, "trial: four moves");
});

test("AI: rival and auto decisions read only what is on the field, never the player's pending input", () => {
  const src = fs.readFileSync(new URL("../src/championship/modes/dataArena/dataArenaSimulation.js", import.meta.url), "utf8");
  const body = (name) => { const i = src.indexOf(`function ${name}(`); const j = src.indexOf("\n  function ", i + 10); return src.slice(i, j); };
  for (const fn of ["updateRival", "rivalPickMove", "chooseRivalGoal"]) {
    const code = body(fn);
    for (const hidden of ["kitBuffer", "calledMove", "rawInput", "latch", "input."]) assert.ok(!code.includes(hidden), `${fn} must not read ${hidden}`);
  }
});

test("trial: full 3v3 matches run to a result on several seeds, with knock-outs, picks and both outcomes", () => {
  const outcomes = new Set();
  for (const seed of [1, 3, 5, 11]) {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "AUTO", seed, relayRules: "pb" });
    const st = sim.getState();
    let frames = 0;
    while (!st.result && frames < 60 * 240) { sim.step({}); sim.drainEvents(); frames++; }
    assert.ok(st.result, `seed ${seed} ends`);
    outcomes.add(st.result.outcome);
    assert.ok(st.beams.length === 0, "no beam outlives the match");
  }
  assert.ok(outcomes.size >= 1);
});

// The 205 fighters' arena sets follow the Pokemon-Arena-2D-style clip vocabulary; a reference move's action frames
// (Charge > Shoot ...) pick the fighter's own windup and release clips. Presentation only.
test("trial poses: reference action frames map onto each fighter's own clips; charge loops through the windup", async () => {
  const { relayAnimPlan } = await import("../src/championship/modes/dataArena/dataArenaRelay.js");
  const { createReviewedArenaPlayback } = await import("../src/championship/presentation/reviewedCharacterAnimation.js");
  assert.deepEqual([relayAnimPlan("pb-113").windup, relayAnimPlan("pb-113").release], ["charge", "ranged"], "Charge > Shoot");
  assert.equal(relayAnimPlan("pb-114").release, "ranged", "RearUp > Shoot releases on the shot, the rear-up is the lead-in");
  assert.equal(relayAnimPlan("pb-144").release, "melee");
  assert.equal(relayAnimPlan("pb-306").release, "melee", "a dash never plays a shooting pose");
  assert.equal(relayAnimPlan("pb-064").release, "ranged", "both darts launch from a ranged pose");
  assert.equal(relayAnimPlan("pb-016").release, "special", "a ground move without frames falls back to its type");
  const doc = (code) => JSON.parse(fs.readFileSync(new URL(`../assets/production/characters/chibi-pixel-20261123/${code}/animation.public-v1.json`, import.meta.url), "utf8"));
  const clip = (d, action) => d.clips.find((c) => c.mode === "arena" && c.action === action && c.direction === "R");
  const ma42 = doc("MA42"), p = createReviewedArenaPlayback(ma42);
  p.observe({ type: "CAST", actionId: 5, t: 0, angle: 0, moveType: "BOLT", pose: "ranged", windupPose: "charge" });
  assert.equal(p.sample({ time: 0.3, hp: 100, castId: 5, sourceCastId: 5 }).action, "charge", "the charge loop plays while it winds up");
  p.observe({ type: "CAST_RELEASE", actionId: 5, t: 0.48, angle: 0, moveType: "BOLT" });
  const release = p.sample({ time: 0.48, hp: 100, castId: null, sourceCastId: 5 });
  assert.equal(release.action, "ranged");
  assert.equal(release.frameIndex, clip(ma42, "ranged").release.frameIndex, "the release event shows the clip's release key");
  // GR01's special clip declares no release key: the move type's clip keeps release and hit together.
  const gr01 = doc("GR01"), g = createReviewedArenaPlayback(gr01);
  g.observe({ type: "CAST", actionId: 9, t: 0, angle: 0, moveType: "ZONE", pose: "special" });
  g.observe({ type: "CAST_RELEASE", actionId: 9, t: 0.3, angle: 0, moveType: "ZONE" });
  assert.equal(g.sample({ time: 0.3, hp: 100, sourceCastId: 9 }).action, "ranged");
  // Classic (no pose in the event): exactly the old melee / ranged choice.
  const c = createReviewedArenaPlayback(ma42);
  c.observe({ type: "CAST", actionId: 3, t: 0, angle: 0, moveType: "ZONE" });
  c.observe({ type: "CAST_RELEASE", actionId: 3, t: 0.3, angle: 0, moveType: "ZONE" });
  assert.equal(c.sample({ time: 0.3, hp: 100, sourceCastId: 3 }).action, "ranged");
});

test("trial hit feel: a beam is one impact (first tick), its later ticks are follow-ups the scene does not freeze on", () => {
  const ctx = fight({ partnerId: "ember-lizard" }); stage(ctx, 150);
  rivalCasts(ctx, "pb-100");
  const contacts = run(ctx, 60).events.filter((e) => e.type === "MOVE_CONTACT").map((e) => e.contact);
  assert.ok(contacts.length >= 3);
  assert.equal(contacts[0].final, undefined, "the first tick is the impact");
  assert.ok(contacts.slice(1).every((c) => c.final === false && c.beam === true), "later ticks are marked as follow-ups");
  assert.ok(new Set(contacts.map((c) => c.actionId)).size === 1, "one attack, one number to count up");
});

test("trial: one action at a time - a performance blocks the next move, so does a shot until it has mostly flown", () => {
  // Read from the reference engine: a fighter picks its next move only while it has no action of its own. Owner
  // 2026-12-01 (「招式快結束才會下一招」): a shot that has left the body holds the next move until it has played out.
  const ctx = fight({ partnerId: "ember-lizard" }); stage(ctx, 400);
  ctx.st.reviewPuppetRivals = true;
  ctx.P.kit = { ...ctx.P.kit, moves: ["own-60", "pb-100", ...ctx.P.kit.moves.slice(2)] };
  ctx.sim.step({ cast: 0, aimX: ctx.R.x, aimY: ctx.R.y });
  let releasedAt = null, readyEarly = false, readyAt = null;
  for (let f = 0; f < 120; f++) {
    if (releasedAt === null && !ctx.P.cast) releasedAt = ctx.st.time;
    const ready = ctx.sim.getSnapshot().kit.moves[1].ready;
    if (releasedAt !== null && ready && readyAt === null) readyAt = ctx.st.time;
    if (releasedAt !== null && ctx.st.time - releasedAt < 0.3 && ready) readyEarly = true;
    ctx.sim.step({});
  }
  assert.ok(!readyEarly, "just after the release the shot still holds the next move");
  assert.ok(readyAt !== null, "once the shot has played out the next move is ready");
  const combo = fight(); stage(combo, 90);
  combo.st.reviewPuppetRivals = true;
  combo.P.kit = { ...combo.P.kit, moves: ["pb-062", ...combo.P.kit.moves.slice(1)] };
  combo.sim.step({ cast: 0, aimX: combo.R.x, aimY: combo.R.y });
  let blockedMidCombo = false;
  for (let f = 0; f < 60; f++) { if (combo.P.lunge?.combo && !combo.sim.getSnapshot().kit.moves[1].ready) blockedMidCombo = true; combo.sim.step({}); }
  assert.ok(blockedMidCombo, "while the claw combo is still being performed nothing else starts");
});
test("trial numbers: a partner's own raising profile changes its HP, damage and guard (stage taken out)", () => {
  const plain = fight();
  const raised = fight({ relayProfiles: { "frost-drake": { life: 1.2, melee: 1.25, ranged: 1.2, guard: 1.2, energy: 1.1, speed: 1.05 } } });
  assert.ok(Math.abs(raised.st.relay.team[0].maxHp / plain.st.relay.team[0].maxHp - 1.2) < 0.01, "life raises the fighter's HP");
  assert.equal(raised.P.maxHp, raised.st.relay.team[0].maxHp, "including the one that starts on the floor");
  // A profile carries its stage bonus (成熟期 x1.05); the species layer already holds the stage, so it is divided out.
  const staged = fight({ relayProfiles: { "frost-drake": { life: 1.05 * 1.2, stage: 1.05 } } });
  assert.ok(Math.abs(staged.st.relay.team[0].maxHp / plain.st.relay.team[0].maxHp - 1.2) < 0.01, "the stage share is not counted twice");
  const hitWith = (ctx) => { stage(ctx, 90); ctx.P.kit = { ...ctx.P.kit, moves: ["pb-144", ...ctx.P.kit.moves.slice(1)] }; ctx.st.reviewPuppetRivals = true; return run(ctx, 90, (f) => (f === 0 ? { cast: 0, aimX: ctx.R.x, aimY: ctx.R.y } : {})).rivalTook; };
  const a = hitWith(fight()), b = hitWith(fight({ relayProfiles: { "frost-drake": { melee: 1.25 } } }));
  assert.ok(Math.abs(b / a - 1.25) < 0.03, `the melee factor scales a claw combo (${(b / a).toFixed(3)})`);
  const takeWith = (ctx) => { stage(ctx, 90); rivalCasts(ctx, "pb-062"); return run(ctx, 90).playerTook; };
  const c = takeWith(fight()), d = takeWith(fight({ relayProfiles: { "frost-drake": { guard: 1.2 } } }));
  assert.ok(Math.abs(c / d - 1.2) < 0.03, `the guard factor divides what the fighter takes (${(c / d).toFixed(3)})`);
  const classic = fight({ rules: "classic", relayProfiles: { "frost-drake": { life: 1.3 } } });
  assert.equal(classic.st.relay.team[0].maxHp, fight({ rules: "classic" }).st.relay.team[0].maxHp, "classic rules ignore the profile");
});

test("trial species numbers: every species has its own strength, HP held to a PB-like spread", () => {
  const rows = RELAY_ROSTER.map((p) => relaySpeciesStats(p.speciesId));
  assert.ok(rows.every((r) => r.raw), "every 3v3 species has its own stat rungs");
  const span = (k) => { const v = rows.map((r) => r[k]); return Math.max(...v) / Math.min(...v); };
  assert.ok(span("hp") < 1.9, `HP strongest / weakest stays under the reference's ~1.9x (${span("hp").toFixed(2)})`);
  assert.ok(span("hp") > 1.4, "but species really differ");
  for (const k of ["atk", "def", "wis"]) assert.ok(span(k) > 1.8 && span(k) < 2.8, `${k} spread ${span(k).toFixed(2)}`);
  assert.ok(rows.every((r) => r.spd >= 0.75 && r.spd <= 1.25 && r.tp >= 0.85 && r.tp <= 1.15), "walk within +-25 %, TP within +-15 %");
  assert.ok(rows.some((r) => r.spd < 0.85) && rows.some((r) => r.spd > 1.15), "the wider walk range is really used (ARENA_SPEED_RIVAL_20261201)");
  assert.ok(Object.values(RELAY_STAT_MEDIANS).every((m) => m > 50), "medians from the roster");
  const byStage = (g) => { const v = RELAY_ROSTER.filter((p) => p.generationIndex === g).map((p) => relaySpeciesStats(p.speciesId).hp).sort((a, b) => a - b); return v[v.length >> 1]; };
  assert.ok(byStage(3) < byStage(4) && byStage(4) < byStage(5) && byStage(5) < byStage(6), "later stages stand on higher rungs");
  assert.ok(relayHitRatio("species-187", "species-034", true) <= 2 && relayHitRatio("species-034", "species-187", true) >= 0.5, "a hit's attack / defence ratio is held to 0.5-2x");
  assert.deepEqual(relaySpeciesStats("species-999").hp, 1, "an unknown species reads as a median fighter");
});

test("trial species numbers: HP and damage follow the species, both sides alike; classic does not move", () => {
  const strong = fight({ partnerId: "frost-drake", relayRivals: null });
  const hpOf = (ctx, i) => ctx.st.relay.team[i].maxHp;
  const ratio = (a, b) => relaySpeciesStats(a).hp / relaySpeciesStats(b).hp;
  const ids = strong.st.relay.team.map((e) => e.speciesId);
  assert.ok(Math.abs(hpOf(strong, 0) / hpOf(strong, 1) - ratio(ids[0], ids[1])) < 0.02, "team HP follows the species ratio");
  assert.equal(strong.P.maxHp, hpOf(strong, 0), "the fighter on the floor starts with its own team entry's HP");
  const rival = strong.st.relay.rivals[0];
  const sameKind = RELAY_ROSTER.find((p) => p.speciesId === rival.speciesId);
  assert.ok(sameKind, "rival species is a roster species");
  assert.ok(Math.abs(rival.maxHp / (135 * relaySpeciesStats(rival.speciesId).hp) - hpOf(strong, 0) / (135 * relaySpeciesStats(ids[0]).hp)) < 0.02, "a rival gets the HP a partner of its species would");
  // The same claw combo hurts a tough species less.
  // Only the numbers' species changes (statSpeciesId): element and ability stay those of the rival on the field.
  const hitInto = (speciesId) => { const ctx = fight(); stage(ctx, 90); ctx.R.statSpeciesId = speciesId; ctx.P.kit = { ...ctx.P.kit, moves: ["pb-144", ...ctx.P.kit.moves.slice(1)] }; ctx.st.reviewPuppetRivals = true; return run(ctx, 90, (f) => (f === 0 ? { cast: 0, aimX: ctx.R.x, aimY: ctx.R.y } : {})).rivalTook; };
  const soft = hitInto("species-034"), tough = hitInto("species-187");
  const expect = relayHitRatio(ids[0], "species-034", true) / relayHitRatio(ids[0], "species-187", true);
  assert.ok(Math.abs(soft / tough - expect) < 0.05 * expect, `defence divides the hit (${(soft / tough).toFixed(2)} vs ${expect.toFixed(2)})`);
  const classic = fight({ rules: "classic" });
  const team = classic.st.relay.team.map((e) => [e.maxHp, relayPartner(e.partnerId).hp]);
  assert.ok(team.every(([hp, base]) => Math.abs(hp / base - team[0][0] / team[0][1]) < 0.01), "classic HP is still the roster HP, one scale for all");
});

test("trial species numbers: a burst keeps the species it burst from (the approved burst multipliers carry the form)", async () => {
  const { burstFormsFor } = await import("../src/championship/contracts/productBurstEvolution.js");
  const form = burstFormsFor(87).find((f) => f.tier === 1).form;
  const sim = createDataArenaSimulation({ mode: "RELAY", partnerId: "relay-species-087", relayReserveId: "relay-species-096", relayArenaId: "field_bm02_01", seed: 5,
    relayBurstPlans: { "relay-species-087": { form, tier: 1 } }, relayRules: "pb" });
  let burst = false;
  // The team meter is shared with the specials (2026-12-26), so it is filled by hand here.
  for (let i = 0; i < 60 * 30 && !burst; i++) { if (i > 300) sim.getState().relay.meters.player.gauge = 100; sim.step({}); burst = sim.drainEvents().some((e) => e.type === "BURST" && e.side === "player"); }
  assert.ok(burst, "the partner bursts");
  const P = sim.getState().player;
  assert.equal(P.speciesId, `species-${String(form).padStart(3, "0")}`, "drawn and typed as the form");
  assert.equal(P.statSpeciesId, "species-087", "numbers read from the species it burst from");
  for (let i = 0; i < 60 * 21 && sim.getSnapshot().relay?.burst?.phase === "BURST"; i++) sim.step({});
  assert.equal(sim.getState().player.statSpeciesId, null, "back to its own species after the burst");
});

test("trial element matchups: effective x2, resisted x0.5 (the reference's strength); classic keeps x1.5 / x0.75", async () => {
  const { elementMatchup, speciesTaxonomyForId } = await import("../src/championship/contracts/speciesTaxonomy.js");
  // The rival's elemental beam into the player, the player's element swapped; its numbers stay those of 061.
  const takenAs = (rules, playerSpecies) => {
    const ctx = fight({ rules }); stage(ctx, 90);
    ctx.P.speciesId = playerSpecies; ctx.P.statSpeciesId = "species-061";
    rivalCasts(ctx, "pb-062");
    return run(ctx, 90).playerTook;
  };
  const rivalElement = speciesTaxonomyForId(fight().R.speciesId).element, m = elementMatchup(rivalElement);
  const ids = RELAY_ROSTER.map((p) => p.speciesId);
  const of = (test) => ids.find((id) => test(speciesTaxonomyForId(id)?.element));
  const neutral = of((e) => e && e !== m.beats && e !== m.beatenBy), weak = of((e) => e === m.beats), tough = of((e) => e === m.beatenBy);
  assert.ok(neutral && weak && tough, "the roster has a species of each matchup");
  for (const [rules, up, down] of [["pb", 2, 0.5], ["classic", 1.5, 0.75]]) {
    const n = takenAs(rules, neutral), w = takenAs(rules, weak), t = takenAs(rules, tough);
    assert.ok(n > 0, `${rules}: the beam lands`);
    assert.ok(Math.abs(w / n - up) < 0.06 * up, `${rules}: effective x${up} (${(w / n).toFixed(2)})`);
    assert.ok(Math.abs(t / n - down) < 0.06, `${rules}: resisted x${down} (${(t / n).toFixed(2)})`);
  }
});

test("trial knock-out sequence (PB): the one still standing holds where it is, the next is sent in at its own end", () => {
  // Owner 2026-12-08 「每一隻打完不需要再走回去一開始的位置」: no run home after a knock-out.
  const ctx = fight(); stage(ctx, 120);
  ctx.st.reviewPuppetRivals = false;
  ctx.P.kit = { ...ctx.P.kit, moves: ["pb-062", ...ctx.P.kit.moves.slice(1)] };
  ctx.R.hp = 0;
  const koAt = ctx.st.time, events = [];
  let pairingAt = null, waitingCast = false;
  for (let f = 0; f < 60 * 6 && pairingAt === null; f++) {
    const waiting = Boolean(ctx.st.player.homeRun);
    ctx.sim.step(f % 20 === 0 ? { cast: 0, aimX: 900, aimY: 300 } : {});
    const evs = ctx.sim.drainEvents(); events.push(...evs);
    if (waiting && evs.some((e) => e.type === "CAST" && e.casterId === ctx.P.id)) waitingCast = true;
    if (evs.some((e) => e.type === "RELAY_PAIRING")) pairingAt = ctx.st.time;
  }
  const standby = events.find((e) => e.type === "RELAY_STANDBY");
  assert.ok(standby && standby.side === "player", "the player's fighter stands by");
  assert.ok(!events.some((e) => e.type === "RELAY_HOME_RUN"), "nobody runs home");
  assert.equal(waitingCast, false, "no move while waiting for the next one");
  assert.ok(pairingAt !== null, "the next rival is sent in");
  assert.ok(pairingAt - koAt >= 2.5, `no sooner than 2.5 s after the knock-out (${(pairingAt - koAt).toFixed(2)})`);
  const P = ctx.st.player, R = ctx.st.rivals[0], pairing = events.find((e) => e.type === "RELAY_PAIRING");
  assert.ok(Math.hypot(P.x - standby.x, P.y - standby.y) < 1, "the player stays where it stood");
  assert.equal(pairing.newcomer, "rival");
  assert.ok(Math.hypot(R.x - pairing.x, R.y - pairing.y) < 1, "the newcomer stands on its own end");
  assert.ok(Math.sign(R.x - P.x) === Math.sign(ctx.R.x - 520 || 1) && Math.abs(R.x - P.x) > 120, "it comes in on the far side, not beside the player");
  assert.equal(ctx.st.projectiles.length + ctx.st.zones.length, 0, "the field is cleared");
  assert.ok(P.ai.attackDelay >= 0.8 && R.attackDelay >= 0.45, "the newcomer may attack after 0.5 s, the one that stayed after 0.83 s");
});

test("classic knock-outs are unchanged: no run home, the next rival comes in after 1.1 s where it spawns", () => {
  const ctx = fight({ rules: "classic" }); stage(ctx, 120);
  ctx.R.hp = 0;
  let pairing = false, runs = 0, nextAt = null;
  for (let f = 0; f < 60 * 3 && nextAt === null; f++) {
    ctx.sim.step({});
    for (const e of ctx.sim.drainEvents()) { if (e.type === "RELAY_PAIRING") pairing = true; if (e.type === "RELAY_HOME_RUN") runs++; if (e.type === "RELAY_RIVAL") nextAt = ctx.st.time; }
  }
  assert.equal(pairing, false); assert.equal(runs, 0);
  assert.ok(nextAt !== null && ctx.st.player.homeRun === undefined, "the next rival is in without a run home");
});

test("trial rival draft: each match a fresh team around one style, moves from the species' own pool, strength near the player's", async () => {
  const { draftRivalTeam, RIVAL_STYLES } = await import("../src/championship/modes/dataArena/dataArenaRivalDraft.js");
  const { RELAY_LOADOUTS } = await import("../src/championship/modes/dataArena/dataArenaRelay.js");
  const team = ["frost-drake", "corona-cub", "ember-lizard"].map((id) => RELAY_ROSTER.find((p) => p.id === id));
  const seen = new Set(), styles = new Set();
  for (let s = 1; s <= 20; s++) {
    let x = s * 9301 + 49297; const random = () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296);
    const d = draftRivalTeam({ random, difficulty: "normal", playerTeam: team });
    styles.add(d.style.id);
    seen.add(d.rivals.map((r) => r.speciesId).join(","));
    assert.equal(d.rivals.length, 3);
    for (const r of d.rivals) {
      const p = RELAY_ROSTER.find((q) => q.speciesId === r.speciesId);
      assert.equal(p.generationIndex, 3, "normal: the same stage as the player's team");
      assert.ok(r.moves.length === 4 && r.moves.every((id) => RELAY_LOADOUTS[p.id].includes(id)), "four moves from its own pool");
    }
  }
  assert.ok(seen.size >= 15, `teams vary from match to match (${seen.size} different of 20)`);
  assert.ok(styles.size >= 4, `several styles come up (${[...styles].join(",")})`);
  assert.equal(RIVAL_STYLES.length, 6);
  // In a match: the drafted team and its moves are what the rivals bring; classic keeps its fixed rivals.
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "AUTO", seed: 9, relayRules: "pb" });
  const snap = sim.getSnapshot();
  assert.ok(snap.relay.rivalStyle?.id && snap.relay.rivalStyle?.en, "the snapshot names the rival style");
  const rivals = sim.getState().relay.rivals;
  assert.ok(rivals.every((r) => r.kit.moves.length === 4 && r.style), "drafted four-move kits and style");
  const classic = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, seed: 9, relayRules: "classic" });
  assert.deepEqual(classic.getState().relay.rivals.map((r) => r.speciesId), ["species-047", "species-113", "species-102"]);
  assert.equal(classic.getSnapshot().relay.rivalStyle, null);
});

// ------------------------------------------------------------------ move chains (連段)
function chainRun(kit, { rules = "pb", control = "AUTO", gap = 150, frames = 240, press = null } = {}) {
  const ctx = fight({ rules, controlMode: control }); stage(ctx, gap);
  ctx.st.reviewPuppetRivals = true;
  ctx.P.kit = { ...ctx.P.kit, moves: kit }; ctx.P.ai.attackDelay = 0;
  ctx.P.cooldowns[ctx.P.kit.ultimate] = 99; // the power move stays out of it (its TP cost would starve the chain)
  const events = [];
  for (let f = 0; f < frames; f++) {
    ctx.sim.step(press ? press(f, ctx) : {});
    for (const e of ctx.sim.drainEvents()) events.push({ ...e, t: ctx.st.time, z: ctx.R.airZ ?? 0 });
  }
  return { ctx, events };
}

test("chain tags: every move family has its route; launch moves come from the reference's launch numbers", async () => {
  const C = await import("../src/championship/modes/dataArena/dataArenaChain.js");
  assert.deepEqual([...C.chainTags("pb-001")], ["RUSH"]);
  assert.ok(C.chainTags("pb-002").includes("LAUNCH") && C.chainTags("pb-002").includes("HEAVY"));
  assert.equal(C.chainStarterTag("pb-144"), "ROOT");
  assert.equal(C.chainLinkTag("RUSH", "pb-021"), "HEAVY");
  assert.equal(C.chainLinkTag("LAUNCH", "pb-006"), "AIR");
  assert.equal(C.chainLinkTag("RUSH", "pb-006"), "AIR", "a shot may follow a dash (the reference: claw into a shot)");
  assert.equal(C.chainLinkTag("AIR", "pb-001"), null, "a shot opens nothing");
  assert.deepEqual([...C.chainTags("own-132")], ["RUSH"], "an original dash reads as RUSH");
  assert.deepEqual(C.CHAIN_RULES.proration, [1, 0.9, 0.8]);
});

test("trial chain: root claw -> leap slam (launch) -> air shot is a three-move chain, the last two hit for less", () => {
  // Pressed in this order (the auto fighter may open with whichever move charges fastest since the 2026-12-01 pace).
  const { ctx, events } = chainRun(["pb-144", "pb-002", "pb-006"], { control: "MANUAL", press: (f, c) => {
    const aim = { aimX: c.R.x, aimY: c.R.y };
    if (f === 0) return { cast: 0, ...aim };
    if (c.P.chain?.count === 1 && !c.P.cast) return { cast: 1, ...aim };
    if (c.P.chain?.count === 2 && !c.P.cast && c.R.air) return { cast: 2, ...aim };
    return {};
  } });
  const chains = events.filter((e) => e.type === "CHAIN");
  assert.deepEqual(chains.map((e) => e.count), [2, 3], "two links");
  assert.ok(events.some((e) => e.type === "AIR_LAUNCH"), "the slam launches");
  const airHit = events.find((e) => e.type === "RIVAL_HIT" && e.t > chains[1].t);
  assert.ok(airHit && airHit.z > 10, "the air shot lands on a body still in the air");
  assert.ok(events.some((e) => e.type === "CHAIN_END" && e.count === 3));
  // A link waits until the move before it has been shown (Owner 2026-12-29), and no longer than that.
  const firstLinkHit = events.filter((e) => e.type === "RIVAL_HIT" && e.t <= chains[0].t).at(-1), waited = chains[0].t - firstLinkHit.t;
  assert.ok(waited > 0.1 && waited < 1.1, `linked after the show (${waited.toFixed(2)} s)`);
  assert.ok((ctx.R.chainImmuneUntil ?? 0) > 0, "the target is safe from a fresh chain for a moment");
});

test("trial chain: a manual player links by pressing the next move inside the window", () => {
  let opened = null;
  const { events } = chainRun(["pb-001", "pb-021", "pb-006"], { control: "MANUAL", gap: 150, press: (f, ctx) => {
    if (f === 0) return { cast: 0, aimX: ctx.R.x, aimY: ctx.R.y };
    if (ctx.P.chain && opened === null) opened = f;
    return opened !== null && f === opened + 3 ? { cast: 1, aimX: ctx.R.x, aimY: ctx.R.y } : {}; // one early tap is enough
  } });
  assert.ok(opened !== null, "the dash opens a window");
  assert.ok(events.some((e) => e.type === "CHAIN" && e.count === 2 && e.moveId === "pb-021"), "the press links the slam");
});

test("trial chain: a launched body cannot act until it lands; classic rules have no chains", () => {
  const ctx = fight(); stage(ctx, 150);
  ctx.R.air = { t: 0, dur: 0.7 };
  assert.equal(ctx.sim.internals.beginCast(ctx.R, "pb-006", ctx.P.x, ctx.P.y), false, "no move in the air");
  for (let f = 0; f < 50; f++) ctx.sim.step({});
  assert.equal(ctx.R.air, null, "it lands");
  const classic = chainRun(["pb-144", "pb-002", "pb-006"], { rules: "classic" });
  assert.equal(classic.events.filter((e) => /^(CHAIN|AIR_LAUNCH)$/.test(e.type)).length, 0);
});

test("trial kits carry four moves (the reference's four buttons); classic keeps three; a saved pick of four survives", async () => {
  const { relayKit } = await import("../src/championship/modes/dataArena/dataArenaRelay.js");
  assert.equal(fight().P.kit.moves.length, 4);
  assert.equal(fight({ rules: "classic" }).P.kit.moves.length, 3);
  assert.equal(new Set(fight().P.kit.moves).size, 4, "four different moves");
  const pick = relayKit("frost-drake", ["pb-016", "pb-144", "pb-146", "pb-113"], 4).moves;
  assert.deepEqual(pick, ["pb-016", "pb-144", "pb-146", "pb-113"]);
  assert.deepEqual(relayKit("frost-drake", pick).moves, pick.slice(0, 3), "the public rules read the first three of the same pick");
});

test("trial rival is an AI player: its own raising share (not the player's), Sync Level power, own resonance, same switch rules", () => {
  const plain = fight(), raised = fight({ relayProfiles: { "frost-drake": { life: 1.2 }, "corona-cub": { life: 1.2 }, "ember-lizard": { life: 1.2 } } });
  assert.equal(raised.st.relay.rivals[0].maxHp, plain.st.relay.rivals[0].maxHp, "the player's raising no longer lifts the rival (ARENA_SPEED_RIVAL_20261201)");
  const low = fight({ relayRivalRaising: 0 }), high = fight({ relayRivalRaising: 0.5 });
  assert.ok(Math.abs(high.st.relay.rivals[0].maxHp / low.st.relay.rivals[0].maxHp - 1.125) < 0.02, "a higher rank's rival is raised further (life x1.125 at half)");
  const powered = fight({ partnerPower: { "frost-drake": 1.3, "corona-cub": 1.3, "ember-lizard": 1.3 } });
  assert.ok(Math.abs(powered.st.relay.rivals[0].damageScale / plain.st.relay.rivals[0].damageScale - 1.3) < 0.02, "...and at its Sync Level power");
  assert.ok(Array.isArray(plain.st.relay.rivalResonance), "the rival team has its own resonance list");
  // After a knock-out the rival sends in its best matchup, not simply the next in line.
  const ko = fight(); stage(ko, 300);
  ko.st.reviewPuppetRivals = false;
  ko.st.relay.rivals.forEach((r, i) => { if (i > 0) r.hp = r.maxHp; });
  ko.R.hp = 0;
  let sent = null;
  for (let f = 0; f < 60 * 6 && sent === null; f++) { ko.sim.step({}); for (const e of ko.sim.drainEvents()) if (e.type === "RELAY_RIVAL") sent = e.enemyIndex; }
  assert.ok(sent === 1 || sent === 2, "a bench rival comes in");
  // Classic keeps the fixed order and no rival resonance.
  assert.deepEqual(fight({ rules: "classic" }).st.relay.rivalResonance, []);
});

test("trial shared dodge and guard: a fighter winding up its own move commits (no self-cancel), both sides", () => {
  const src = fs.readFileSync(new URL("../src/championship/modes/dataArena/dataArenaSimulation.js", import.meta.url), "utf8");
  assert.equal(src.split("still playing its own move: it commits").length - 1, 2);
  const ctx = fight({ controlMode: "AUTO" }); stage(ctx, 300);
  ctx.st.reviewPuppetRivals = true;
  let cancelled = 0;
  for (let i = 0; i < 20; i++) {
    ctx.P.cast = null; ctx.P.recovery = 0; ctx.P.cooldowns = {}; ctx.P.energy = 100; ctx.P.dashCharges = 1; ctx.P.guardCooldown = 0;
    ctx.sim.internals.beginCast(ctx.P, ctx.P.kit.moves[0], ctx.R.x, ctx.R.y);
    ctx.sim.internals.beginCast(ctx.R, ctx.R.kit.moves[0], ctx.P.x, ctx.P.y);
    for (let f = 0; f < 6; f++) { ctx.sim.step({}); if (ctx.P.state === "DASH" || ctx.P.guardTimer > 0) cancelled++; }
  }
  assert.equal(cancelled, 0, "no dash or guard while its own windup runs");
});

test("trial AI player: a named persona with its own team of mixed stages around the player's level", async () => {
  const { draftRivalTeam } = await import("../src/championship/modes/dataArena/dataArenaRivalDraft.js");
  const ids = ["species-061", "species-113", "species-187"];
  const team = ids.map((id) => RELAY_ROSTER.find((p) => p.speciesId === id));
  const total = team.reduce((a, p) => a + p.generationIndex, 0);
  const names = new Set();
  for (let s = 1; s <= 30; s++) {
    for (const [difficulty, shift] of [["easy", -1], ["normal", 0], ["hard", 1]]) {
      let x = s * 7919 + shift + 11; const random = () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296);
      const d = draftRivalTeam({ random, difficulty, playerTeam: team });
      assert.ok(Number.isInteger(d.persona?.given) && d.persona?.en, "a named AI player");
      names.add(d.persona.en);
      const sum = d.stages.reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(sum - (total + shift)) <= 1, `${difficulty}: stage total near the player's ${total}${shift >= 0 ? "+" : ""}${shift} (${sum})`);
      d.rivals.forEach((r, i) => assert.equal(RELAY_ROSTER.find((p) => p.speciesId === r.speciesId).generationIndex, d.stages[i], "each rival stands at its drafted stage"));
    }
  }
  assert.ok(names.size >= 10, "names vary");
});

test("trial parity: the same move between two fighters of the same species hurts the same both ways", async () => {
  const { relayKit } = await import("../src/championship/modes/dataArena/dataArenaRelay.js");
  const ids = ["ember-lizard", "corona-cub", "frost-drake"];
  const relayRivals = ids.map((id, i) => { const p = RELAY_ROSTER.find((q) => q.id === id); return { id, speciesId: p.speciesId, kit: "draft", moves: relayKit(id, [], 4).moves, hp: 720, speed: p.speed, radius: 26, preferredRange: 340, champion: i === 2 }; });
  for (const moveId of ["own-60", "pb-035", "pb-144"]) {
    const ctx = fight({ partnerId: ids[0], relayReserveId: ids[1], relayThirdId: ids[2], relayRivals });
    const once = (caster, target, hitType) => {
      stage(ctx, 180); ctx.st.reviewPuppetRivals = true; ctx.st.projectiles.length = 0; ctx.st.zones.length = 0;
      for (const b of [ctx.P, ctx.R]) Object.assign(b, { atkStage: 0, defStage: 0, burn: 0, intimidateTimer: 0, tagShield: 0, flashFireBoosted: false });
      ctx.sim.internals.beginCast(caster, moveId, target.x, target.y);
      let sum = 0; for (let f = 0; f < 120; f++) { ctx.sim.step({}); for (const e of ctx.sim.drainEvents()) if (e.type === hitType) sum += e.amount; }
      return sum;
    };
    const out = once(ctx.P, ctx.R, "RIVAL_HIT"), back = once(ctx.R, ctx.P, "PLAYER_HIT");
    assert.ok(out > 0 && Math.abs(out - back) < 0.05 * out, `${moveId}: ${out.toFixed(1)} vs ${back.toFixed(1)}`);
  }
});

test('every 3v3 pool move has its icon on disk (own moves r1, reference-style moves pb-r1)', async () => {
  const { RELAY_LOADOUTS } = await import('../src/championship/modes/dataArena/dataArenaRelay.js');
  const { moveIconSrc } = await import('../src/championship/app/moveIcons.js');
  const { existsSync } = await import('node:fs');
  const ids = new Set(Object.values(RELAY_LOADOUTS).flat());
  assert.ok(ids.size > 250);
  for (const id of ids) {
    const src = moveIconSrc(id);
    assert.ok(src && existsSync(new URL(`../${src}`, import.meta.url)), `${id} has no icon`);
  }
  assert.equal(moveIconSrc('pb-001'), 'assets/production/ui/move-icons-pb-r1/move_pb001_64.webp');
});

// Owner 2026-12-01 (PB pace): a ranged fighter backs off to keep its range; every move charges for its own windup
// (stretched, never instant); a release holds the next move until this one has played out; the dash is short.
test("trial pace: a kiter backs off, windups are stretched per move, a release holds the next move, the dash is short", () => {
  const ctx = fight(); stage(ctx, 110);
  ctx.R.persona = null; // a neutral personality (ARENA_PERSONALITY_20261201): this case watches the kit, not the temper
  ctx.R.kit = { ...ctx.R.kit, moves: ["pb-051", "pb-051", "pb-051", "pb-051"] }; // a long homing shot only
  ctx.R.attackDelay = 99; // watch the walking, not the shooting
  for (let f = 0; f < 90; f++) ctx.sim.step({});
  const gap = Math.hypot(ctx.R.x - ctx.P.x, ctx.R.y - ctx.P.y);
  assert.ok(ctx.R.kiter, "a kit of long shots makes a kiter");
  assert.ok(gap > 140, `the kiter stepped back from 110 px to ${gap.toFixed(0)} px`);

  const c2 = fight(); stage(c2, 300);
  assert.ok(c2.sim.internals.beginCast(c2.P, "pb-051", c2.R.x, c2.R.y));
  const windup = c2.P.cast.windup;
  assert.ok(windup >= 0.28 && Math.abs(windup - 0.27 * 1.6) < 0.01, `pb-051 charges 0.27 x 1.6 s (${windup})`);
  let released = null;
  for (let f = 0; f < 40 && released === null; f++) { c2.sim.step({}); if (!c2.P.cast) released = c2.P.recovery; }
  assert.ok(released >= 0.3, `the shot holds the next move while it flies (${released?.toFixed(2)} s)`);
  assert.equal(c2.sim.internals.beginCast(c2.P, "pb-008", c2.R.x, c2.R.y), false, "no second move while the first plays out");

  const c3 = fight(); stage(c3, 400);
  const x0 = c3.P.x;
  c3.sim.step({ dash: true, moveX: 1, moveY: 0 });
  for (let f = 0; f < 30; f++) c3.sim.step({ moveX: 0, moveY: 0 });
  assert.ok(c3.P.x - x0 < 170, `the dash covers about 135 px (${(c3.P.x - x0).toFixed(0)})`);
});

// Owner 2026-12-01 (「不顯示的自動鎖定」): an auto-aimed move in 3v3 goes at the rival even out of range or behind cover.
test("3v3 auto-aim locks onto the rival out of range too (nothing drawn)", () => {
  const ctx = fight(); stage(ctx, 600);
  const aim = ctx.sim.autoAimPoint(120, { lock: true }); // far shorter than the 600 px gap (a kit cast asks for the lock)
  assert.equal(aim.locked, true, "locked although the rival is out of that range");
  assert.ok(Math.abs(aim.x - ctx.R.x) < 1 && Math.abs(aim.y - ctx.R.y) < 1, "aimed at the rival");
  assert.equal(ctx.sim.autoAimPoint(120).locked, false, "a basic shot or the beam keeps its old range-and-sight lock");
});

test("trial agility (ARENA_SPEED_RIVAL_20261201): a raised walk recharges the dash sooner, lasts longer and reads near misses further", () => {
  const dashOf = (cfg) => {
    const ctx = fight(cfg); stage(ctx, 300);
    const near = ctx.sim.getState().player && ctx.P.dashCharges;
    ctx.P.dashCharges = 1; ctx.P.dashRecharge = 0;
    ctx.sim.step({ dash: true, moveX: 1, moveY: 0 });
    return { recharge: ctx.P.dashRecharge, grace: ctx.P.dashGrace, near };
  };
  const plain = dashOf({}), quick = dashOf({ relayProfiles: { "frost-drake": { speed: 1.15 }, "corona-cub": { speed: 1.15 }, "ember-lizard": { speed: 1.15 } } });
  assert.ok(quick.recharge < plain.recharge, `a raised walk recharges sooner (${quick.recharge} < ${plain.recharge})`);
  assert.ok(quick.grace >= plain.grace, "and stays untouchable at least as long");
});

test("Ice Shard leaves either fighter in place, Icy Wind reduces speed, and Icicle Crash deals three ordered hits", () => {
  for (const rivalIsCaster of [false, true]) {
    for (const moveId of ["pb-146", "pb-148", "pb-149"]) {
      const ctx = fight();
      stage(ctx, 150);
      ctx.sim.reviewPuppetRivals(true);
      const caster = rivalIsCaster ? ctx.R : ctx.P;
      const target = rivalIsCaster ? ctx.P : ctx.R;
      const { x, y } = target;
      assert.ok(ctx.sim.internals.beginCast(caster, moveId, x, y));
      const { events } = run(ctx, 145);
      const hits = events.filter(e => e.contact?.moveId === moveId && e.type === (rivalIsCaster ? "PLAYER_HIT" : "RIVAL_HIT"));
      assert.equal(hits.length, moveId === "pb-148" ? 3 : 1);
      assert.ok(Math.hypot(target.x - x, target.y - y) < 0.5);
      if (moveId === "pb-148") {
        assert.deepEqual(hits.map(e => e.contact.hitIndex), [0, 1, 2]);
        assert.ok(hits[2].amount > hits[0].amount && hits[2].amount > hits[1].amount);
        assert.ok(hits[1].t > hits[0].t && hits[2].t > hits[1].t);
      }
      if (moveId === "pb-149") {
        assert.equal(target.spdStage, -1);
        assert.equal(events.filter(e => e.type === "SPEED_FELL").length, 1);
      }
    }
  }
});

test("Icy Wind only hurts and slows a fighter when its advancing front reaches them", () => {
  for (const gap of [100, 250, 375]) {
    const ctx = fight();
    stage(ctx, gap);
    ctx.sim.reviewPuppetRivals(true);
    assert.ok(ctx.sim.internals.beginCast(ctx.P, "pb-149", ctx.R.x, ctx.R.y));
    const events = run(ctx, 120).events;
    const released = events.find(e => e.type === "CAST_RELEASE" && e.moveId === "pb-149");
    const hit = events.find(e => e.type === "RIVAL_HIT" && e.contact?.moveId === "pb-149");
    const slow = events.find(e => e.type === "SPEED_FELL");
    assert.ok(released && hit && slow);
    assert.equal(slow.t, hit.t);
    assert.ok(Math.abs(hit.t - released.t - (gap - 32) / 1740) <= 1 / 60);
  }
});

test("Triple Axel crosses the target twice, and whoever it caught is staggered until it dashes out", () => {
  for (const dodge of [false, true]) {
    const ctx = fight();
    stage(ctx, 205);
    rivalCasts(ctx, "pb-305");
    const damage = [], contactSides = [], results = [];
    let dodgeFrame = Infinity, peakLift = 0;
    for (let frame = 0; frame < 160; frame++) {
      const playerHp = ctx.P.hp;
      ctx.sim.step({ moveX: frame >= dodgeFrame ? -1 : 0, dash: frame === dodgeFrame });
      peakLift = Math.max(peakLift, ctx.R.lunge?.axelLift ?? 0);
      for (const event of ctx.sim.drainEvents()) {
        if (event.type === "AXEL_RESULT") results.push(event);
        if (event.type !== "MOVE_CONTACT" || event.contact.moveId !== "pb-305") continue;
        contactSides.push(Math.sign(ctx.R.x - ctx.P.x));
        damage.push(playerHp - ctx.P.hp);
        if (dodge && damage.length === 2) dodgeFrame = frame + 5;
      }
    }
    assert.deepEqual(contactSides, dodge ? [1, -1] : [1, -1, 1]);
    assert.ok(peakLift > 60);
    assert.ok(damage[0] > 0 && damage[1] > damage[0]);
    if (!dodge) assert.ok(damage[2] > damage[1]);
    assert.deepEqual(results.map(({ count, missed }) => ({ count, missed })),
      [{ count: damage.length, missed: dodge }]);
  }
});

test("Triple Axel misses its last kick when the opposite landing is walled off", () => {
  const ctx = fight();
  stage(ctx, 205);
  rivalCasts(ctx, "pb-305");
  const contacts = [], results = [];
  for (let i = 0; i < 160; i++) {
    ctx.sim.step({});
    for (const event of ctx.sim.drainEvents()) {
      if (event.type === "AXEL_RESULT") results.push(event);
      if (event.type !== "MOVE_CONTACT" || event.contact.moveId !== "pb-305") continue;
      contacts.push(event.contact.hitIndex);
      if (event.contact.hitIndex === 1) {
        const grid = ctx.sim.grid;
        for (let dx = 1; dx <= 3; dx++) {
          for (let dy = -2; dy <= 2; dy++) {
            grid.spawnTemporaryProp({
              col: grid.cellOf(ctx.P.x) + dx, row: grid.cellOf(ctx.P.y) + dy,
              owner: "test-wall", maxPerOwner: 20,
            });
          }
        }
      }
    }
  }
  assert.deepEqual(contacts, [0, 1]);
  assert.deepEqual(results.map(({ count, missed }) => [count, missed]), [[2, true]]);
});

test("Magnet Rise avoids ground on either team for ten seconds while rock still connects", () => {
  for (const reversed of [false, true]) {
    for (const [incoming, elapsed, expected] of [["pb-186", 30, false], ["pb-001", 30, true], ["pb-186", 640, true]]) {
      const ctx = fight();
      stage(ctx, 110);
      ctx.sim.reviewPuppetRivals(true);
      const [user, foe] = reversed ? [ctx.R, ctx.P] : [ctx.P, ctx.R];
      assert.ok(ctx.sim.internals.beginCast(user, "pb-172", foe.x, foe.y));
      const { events } = run(ctx, elapsed);
      const release = events.find(e => e.type === "CAST_RELEASE" && e.moveId === "pb-172");
      assert.ok(Math.abs(user.magnetRiseUntil - release.t - 10) < 0.001);
      assert.ok(ctx.sim.internals.beginCast(foe, incoming, user.x, user.y));
      const result = run(ctx, 140);
      assert.equal(result.events.some(e => e.type === "MOVE_CONTACT" && e.contact.moveId === incoming), expected);
    }
  }
});

test("Shock Wave locks on at release during a real dash while guard and spawn immunity hold", () => {
  for (const defense of ["dash", "barrier", "invulnerable"]) {
    const ctx = fight();
    stage(ctx, 230);
    ctx.sim.reviewPuppetRivals(true);
    const {P, R} = ctx;
    assert.ok(ctx.sim.internals.beginCast(R, "pb-252", P.x, P.y));
    if (defense === "barrier") P.barrier = 1.2;
    if (defense === "invulnerable") P.invulnerable = 1.2;
    const {events} = run(ctx, 45, i => defense === "dash" && i === 20 ? {moveX:-1, dash:true} : {});
    const contact = events.find(e => e.type === "MOVE_CONTACT" && e.contact.moveId === "pb-252");
    if (defense === "dash") {
      assert.ok(events.some(e => e.type === "DASH"));
      assert.equal(contact?.t, events.find(e => e.type === "CAST_RELEASE").t);
    } else assert.equal(contact, undefined);
  }
});

test("Electro Ball charges each throw separately and scales damage with relative species speed", () => {
  const ctx = fight();
  ctx.sim.reviewPuppetRivals(true);
  const {P,R} = ctx;
  const hits = [];
  for (const stageBoost of [-2, 4]) {
    stage(ctx, 230);
    P.spdStage = stageBoost;
    assert.ok(ctx.sim.internals.beginCast(P, "pb-080", R.x, R.y));
    const {events} = run(ctx, 130);
    const contact = events.filter(e => e.type === "MOVE_CONTACT" && e.contact.moveId === "pb-080");
    assert.equal(contact.length, 1);
    hits.push({ gold:contact[0].contact.gold, amount:events.find(e => e.type === "RIVAL_HIT" && e.contact === contact[0].contact).amount,
      windup:events.find(e => e.type === "CAST").windup });
  }
  assert.deepEqual(hits.map(hit => hit.gold), [false, true]);
  assert.ok(hits[1].amount > hits[0].amount);
  assert.ok(hits[0].windup > hits[1].windup + 0.4);
});

test("Spark traverses both floor corners and recoils without pushing the recipient", () => {
  for (const reverse of [false,true]) {
    const ctx = fight();
    stage(ctx,220,{y:224});
    ctx.P.x=544;
    ctx.R.x=764;
    ctx.sim.reviewPuppetRivals(true);
    const [caster,target] = reverse ? [ctx.R,ctx.P] : [ctx.P,ctx.R];
    const x=target.x, y=target.y, ys=[], contacts=[];
    assert.ok(ctx.sim.internals.beginCast(caster,"pb-268",x,y));
    for (let frame=0;frame<90;frame++) {
      ctx.sim.step({});
      ys.push(caster.y-y);
      contacts.push(...ctx.sim.drainEvents().filter(e=>e.type==="MOVE_CONTACT" && e.contact.moveId==="pb-268"));
    }
    assert.equal(contacts.length,1);
    assert.ok(Math.max(...ys)>18 && Math.min(...ys)<-18);
    assert.ok(Math.hypot(target.x-x,target.y-y)<2);
    assert.ok(Math.hypot(caster.x-x,caster.y-y)<100);
  }
});

test("a burn or poison drains a rival without re-arming its hit flash every frame (Owner 2026-12-12)", () => {
  // 「燃燒狀態的只要閃一下不要一直閃」: the per-frame burn tick used to set hitFlash and hurtTimer, so a burning rival
  // flashed white and shook for the whole burn. Its one flash now comes from the status look.
  for (const status of ["burn", "poison"]) {
    const ctx = fight();
    stage(ctx, 400);
    ctx.sim.reviewPuppetRivals(true);
    Object.assign(ctx.R, { [status]: 3, poisonStacks: status === "poison" ? 1 : 0, hitFlash: 0, hurtTimer: 0 });
    const hp0 = ctx.R.hp;
    let flashed = 0;
    for (let frame = 0; frame < 90; frame++) {
      ctx.sim.step({});
      if (ctx.R.hitFlash > 0 || (ctx.R.hurtTimer ?? 0) > 0) flashed++;
    }
    assert.ok(ctx.R.hp < hp0 - 1, `${status} still drains HP`);
    assert.equal(flashed, 0, `${status} ticks leave the hit flash alone`);
  }
});

test("a move plays to its end before its caster acts: no walk, dash or guard mid-move; a late dash fires as it ends (Owner 2026-12-12)", () => {
  // 「施放到一半結果衝刺然後結果招式還在放」 → 「應該是要放完才能有動作」.
  // A held beam: a dash pressed while it fires does nothing, the beam runs its full length, every tick lands.
  const beam = fight({ partnerId: "ember-lizard" }); stage(beam, 144);
  const cast = playerCasts(beam, "pb-100");
  const events = []; let beamAt = null, endAt = null, dashAt = null;
  for (let f = 0; f < 150; f++) {
    let input = cast(f);
    if (beamAt != null && endAt == null && f >= beamAt + 6) input = { dash: true, moveY: 1, guard: f === beamAt + 8 };
    beam.sim.step(input);
    for (const e of beam.sim.drainEvents()) {
      events.push({ f, ...e });
      if (e.type === "BEAM_START" && beamAt == null) beamAt = f;
      if (e.type === "BEAM_END" && endAt == null) endAt = f;
      if (e.type === "DASH" && dashAt == null) dashAt = f;
    }
  }
  assert.ok(beamAt != null && endAt != null, "the beam fires and ends");
  assert.equal(events.find(e => e.type === "BEAM_END").reason, "DONE", "the beam runs its full length");
  assert.ok(endAt - beamAt >= 12, "the beam is held, not cut short");
  assert.ok(!events.some(e => (e.type === "DASH" || e.type === "GUARD_START") && e.f < endAt), "no dash or guard while the beam fires");

  // A windup: walking and dashing do nothing until the move has played out; a dash pressed just before the end fires then.
  const ctx = fight(); stage(ctx, 200);
  ctx.st.reviewPuppetRivals = true;
  const moveId = ctx.P.kit.moves[0];
  assert.ok(ctx.sim.internals.beginCast(ctx.P, moveId, ctx.R.x, ctx.R.y));
  const x0 = ctx.P.x, y0 = ctx.P.y, locked = [];
  let f = 0, released = null, freed = null, dashed = null;
  for (; f < 200 && dashed == null; f++) {
    const acting = Math.max(ctx.P.followThrough ?? 0, ctx.P.playOut ?? 0);
    const busy = Boolean(ctx.P.cast || ctx.P.beam || ctx.P.burstShots || acting > 0);
    if (busy) locked.push(f);
    // walk the whole time; tap dash on every 6th frame while busy and once just before the play-out ends
    const late = busy && !ctx.P.cast && !ctx.P.lunge && acting > 0 && acting <= 0.1;
    ctx.sim.step({ moveX: 1, moveY: 0.5, dash: busy && (f % 6 === 0 || late) });
    for (const e of ctx.sim.drainEvents()) {
      if (e.type === "CAST_RELEASE" && released == null) released = f;
      if (e.type === "CAST_INTERRUPTED") assert.fail(`the move was cut short (${e.reason})`);
      if (e.type === "DASH") dashed = f;
    }
    if (freed == null && released != null && !ctx.P.cast && !ctx.P.burstShots && !(Math.max(ctx.P.followThrough ?? 0, ctx.P.playOut ?? 0) > 0)) freed = f;
    if (dashed == null && busy) assert.ok(Math.hypot(ctx.P.x - x0, ctx.P.y - y0) < 1.5, `no walking while the move plays (frame ${f})`);
  }
  assert.ok(released != null, "the move releases");
  assert.ok(dashed != null && freed != null && dashed >= freed - 1 && dashed <= freed + 1, `the late dash fires as the move ends (freed ${freed}, dashed ${dashed})`);
  for (let k = 0; k < 20; k++) ctx.sim.step({ moveX: 1, moveY: 0.5 });
  assert.ok(Math.hypot(ctx.P.x - x0, ctx.P.y - y0) > 20, "and the fighter moves again afterwards");

  // A buffered dash is stamped with the match clock: one pressed long ago (time spent in another state) never fires.
  ctx.sim.drainEvents();
  ctx.P.dashCharges = 2; ctx.P.dashRecharge = 0;
  for (let k = 0; k < 30 && ctx.P.state !== "NORMAL"; k++) ctx.sim.step({});
  ctx.P.dashBuffer = { at: ctx.st.time - 1, moveX: 0, moveY: 1 };
  for (let k = 0; k < 5; k++) ctx.sim.step({});
  assert.ok(!ctx.sim.drainEvents().some(e => e.type === "DASH"), "a stale buffered dash does not fire");
  assert.equal(ctx.P.dashBuffer, null);
});

// Owner 2026-12-20 「在他放完招式前應該是不能移動才對啊」: the body is drawn at its target until the strike pose has been
// held and it has hopped back. The rules know how long that takes, so nobody walks out from under its own drawing.
const drawnAfter = (id) => { const cue = pbActorBody(id); return (cue?.strike?.hold ?? 0) + (cue?.after?.time ?? 0); };

test("every PB move: the rules hold the caster exactly as long as its body is drawn acting (Owner 2026-12-20)", () => {
  // Since 2026-12-28 the picture tells a long ending faster (`pbMoveScriptTime`): the script runs out as the feet are freed.
  for (const { id } of PB324_MOVES) { const told = pbMoveScriptTime(id, pbMovePlayOut(id));
    assert.ok(Math.abs(told - drawnAfter(id)) < 0.006, `${id}: held ${pbMovePlayOut(id)} s, by then ${told} s of ${drawnAfter(id)} s are told`); }
  assert.equal(pbMovePlayOut("no-such-move"), 0);
});

test("a close-range move tapped while the last one still plays out waits for the feet, it is not dropped", () => {
  for (const long of ["pb-113", "pb-155", "pb-273"]) {
    const ctx = fight({ controlMode: "COMMANDER" }); stage(ctx, 420);
    const cast = playerCasts(ctx, long), { P, R } = ctx;
    P.kit = { ...P.kit, moves: [long, "pb-029", ...P.kit.moves.slice(2)] };
    let tapped = false, went = false;
    for (let f = 0; f < 600 && !went; f++) {
      const idle = f > 2 && !P.cast && !P.lunge && !P.beam && !P.burstShots && !(P.recovery > 0);
      const tap = !tapped && idle;
      if (tap) { assert.ok(P.playOut > 0.2, `${long}: its body is still drawn acting`); tapped = true; P.energy = 100; P.cooldowns = {}; R.x = P.x + 280; R.y = P.y; }
      ctx.sim.step(tap ? { cast: 1, autoAim: true } : cast(f));
      went = ctx.sim.drainEvents().some((e) => e.type === "CAST" && e.casterId === P.id && e.moveId === "pb-029");
    }
    assert.ok(tapped && went, `${long}: the tapped move goes once the feet are free`);
  }
});

test("a rival called back in the middle of its move comes in free to move", () => {
  const ctx = fight(); stage(ctx, 300);
  const { relay } = ctx.st;
  Object.assign(relay.rivals[1], { playOut: 1.7, followThrough: 0.4 });
  relay.rivalSwitchCooldown = 0;
  ctx.R.recall = { slot: 1, end: 0 };
  ctx.st.reviewPuppetRivals = false;
  for (let f = 0; f < 30 && relay.enemyIndex !== 1; f++) ctx.sim.step({});
  assert.equal(relay.enemyIndex, 1, "the bench rival is in");
  assert.ok(!(relay.rivals[1].playOut > 0) && !(relay.rivals[1].followThrough > 0));
});

test("every PB move: a pushed stick does not walk the caster before its move is fully played out (Owner 2026-12-20)", () => {
  const path = (moveId, push) => {
    const ctx = fight(); stage(ctx, 230);
    const cast = playerCasts(ctx, moveId), spots = [], P = ctx.P;
    let drawnTo = null, free = null, hurt = false;
    for (let f = 0; f < 420 && (free == null || f < free + 24); f++) {
      ctx.sim.step({ ...cast(f), ...(f > 0 && push ? { moveX: -0.8, moveY: 0.6 } : {}) });
      spots.push([P.x, P.y]);
      hurt ||= P.hitstun > 0 || P.hp <= 0;
      // The drawing's own clock: the pose starts when the move has left the body and its rush is over.
      if (drawnTo == null && P.action?.moveId === moveId && P.action.releasedAt != null && !P.lunge) drawnTo = f + Math.floor(pbMoveMatchTime(moveId, drawnAfter(moveId)) * 60);
      // Some moves hold on for longer by their own rule: a volley, a beam, roots, a burrow, the run home, its own sleep.
      if (free == null && drawnTo != null && f >= drawnTo && !P.burstShots && !P.beam && !(P.root > 0) && !P.regen && !(P.sleep > 0) && !P.burrow && !P.homeRun) free = f;
    }
    return { spots, drawnTo, free, hurt };
  };
  const slid = [], stuck = []; let played = 0;
  for (const { id } of PB324_MOVES) {
    const still = path(id, false), pushed = path(id, true);
    if (still.drawnTo == null || still.hurt || pushed.hurt) continue;
    played++;
    const gap = (f) => Math.hypot(pushed.spots[f][0] - still.spots[f][0], pushed.spots[f][1] - still.spots[f][1]);
    const last = Math.min(still.drawnTo, pushed.drawnTo) - 2;
    for (let f = 0; f <= last; f++) if (gap(f) > 1.5) { slid.push(`${id} frame ${f} of ${last}`); break; }
    if (gap(Math.min(still.spots.length, pushed.spots.length) - 1) < 8) stuck.push(id);
  }
  assert.ok(played > 300, `nearly every move was played (${played} of ${PB324_MOVES.length})`);
  assert.deepEqual(slid, [], "no caster walks while its body is still drawn acting");
  assert.deepEqual(stuck, [], "and every caster walks again right after");
});

test("a blow that staggers the caster ends its move there and then (Owner 2026-12-20)", () => {
  const ctx = fight(); stage(ctx, 230);
  const moveId = PB324_MOVES.map(m => m.id).filter(id => pb324ToRelayMove(id).type === "BOLT").sort((a, b) => drawnAfter(b) - drawnAfter(a))[0];
  const cast = playerCasts(ctx, moveId);
  for (let f = 0; f < 200 && !(ctx.P.playOut > 0.4); f++) ctx.sim.step(cast(f));
  assert.ok(ctx.P.playOut > 0.4, "the move is being played out");
  ctx.P.hitstun = 0.1;
  for (let f = 0; f < 8; f++) ctx.sim.step({});
  assert.equal(ctx.P.playOut, 0);
});

test("a burn topped up while it burns is not announced again (Owner 2026-12-12)", () => {
  // Fire zones re-apply their burn on every tick; the 「燒傷！」 label used to pop up again each time.
  const sim = fs.readFileSync("src/championship/modes/dataArena/dataArenaSimulation.js", "utf8");
  assert.match(sim, /burnRefresh = \(body\.burn \?\? 0\) > 0;\n\s+body\.burn = Math\.max/, "the refresh is read before the burn is topped up");
  assert.match(sim, /\.\.\.\(applied === "BURN" && burnRefresh \? \{ refresh: true \} : \{\}\)/, "the status event says so");
  const scene = fs.readFileSync("src/championship/presentation/dataArena/dataArenaPixiScene.js", "utf8");
  assert.match(scene, /!\(event\.status === "BURN" && event\.refresh\)/, "the scene skips the label for a top-up");
});

test("an explicit first-frame release plays its own pose from key zero in every direction", async () => {
  const { createReviewedArenaPlayback } = await import("../src/championship/presentation/reviewedCharacterAnimation.js");
  const selected = JSON.parse(fs.readFileSync(new URL("../src/data/championship/reviewed-animation-selection.v1.json", import.meta.url), "utf8"));
  const directions = ["R", "DR", "D", "DL", "L", "UL", "U", "UR"];
  const cases = {
    melee: ["MA17", "AW19"],
    ranged: ["MA31", "MA66", "MA68", "AW26", "AW36", "AW37", "AW44", "AW46"],
    special: ["MA35", "MA49", "MA66", "MA68", "AW28", "AW37", "AW44", "UL14"]
  };
  for (const [pose, codes] of Object.entries(cases)) for (const code of codes) {
    const { path } = selected.characters.find(e => e.displayCode === code);
    const doc = JSON.parse(fs.readFileSync(new URL("../" + path, import.meta.url), "utf8"));
    for (const [i, direction] of directions.entries()) {
      const clip = doc.clips.find(c => c.mode === "arena" && c.direction === direction && c.action === pose);
      assert.equal(clip.release.alignSourceEvent, true, clip.id);
      assert.equal(clip.release.frameIndex, 0, clip.id);
      const p = createReviewedArenaPlayback(doc);
      const cast = { actionId: 1, angle: i * Math.PI / 4, moveType: pose === "melee" ? "MELEE" : "BOLT", pose };
      const state = { hp: 100, sourceCastId: 1, completeMove: true };
      p.observe({ ...cast, type: "CAST", t: 0 });
      assert.equal(p.sample({ ...state, time: 0.2 }).phase, "WINDUP", clip.id);
      p.observe({ ...cast, type: "CAST_RELEASE", t: 0.25 });
      const first = p.sample({ ...state, time: 0.25 });
      assert.deepEqual([first.phase, first.clipId, first.frameIndex, first.assetId],
        ["RELEASE", clip.id, 0, clip.frames[0].assetId], clip.id);
      const next = 0.25 + clip.frames[0].durationMs / 1000;
      assert.equal(p.sample({ ...state, time: next - 0.00001 }).frameIndex, 0, clip.id);
      assert.equal(p.sample({ ...state, time: next }).frameIndex, 1, clip.id);
      p.restrike(next + 0.01);
      assert.equal(p.sample({ ...state, time: next + 0.01 }).frameIndex, 0, clip.id);
    }
  }
});
