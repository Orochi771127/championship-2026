// AI audit 2026-12-21 (Claude + Codex): the 3v3 rival is "a pretend player" (Owner 2026-11-30), so the auto player and
// the rival play under the same rules with the same quality of brain. Each case pins one asymmetry the audit measured
// and fixed, plus the harbor shooter and the online event pile found in the same audit.
import test from "node:test";
import assert from "node:assert/strict";

import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { createArenaTimeline } from "../src/championship/modes/dataArena/dataArenaRemote.js";
import { relayKit } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { relayPartner } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { arenaPersonality } from "../src/championship/modes/dataArena/dataArenaPersonality.js";
import { createFlowField } from "../src/championship/modes/dataArena/dataArenaNav.js";
import { CHAIN_ROUTES, chainLinkTag } from "../src/championship/modes/dataArena/dataArenaChain.js";
import { arenaDuel } from "./lib/arenaDuel.mjs";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";

const NEUTRAL = arenaPersonality(0);
// The rival team is the player's own three with the same four moves (a mirror match).
function mirror(ids, cfg = {}) {
  const relayRivals = ids.map((id, i) => {
    const p = relayPartner(id);
    return { id, speciesId: p.speciesId, kit: "draft", moves: relayKit(id, [], 4).moves, hp: 720, speed: p.speed, radius: 26, preferredRange: 340, champion: i === 2 };
  });
  return createDataArenaSimulation({ mode: "RELAY", relayRules: "pb", moveSystem: "v2", partnerId: ids[0], relayReserveId: ids[1], relayThirdId: ids[2],
    controlMode: "AUTO", relayRivals, relayRivalDraft: false, relayRivalRaising: 0, relayAiSkill: 1, aiDifficulty: "hard",
    relayRivalEase: "none", // the same rules for both; what a rival leaves out for a person is dataArenaRivalEase.js
    relayManualBurst: true, relayFieldControls: true, seed: 5, ...cfg });
}
const TEAM = ["ember-lizard", "corona-cub", "frost-drake"];
const STAGE_SIX = ["relay-species-187", "relay-species-188", "relay-species-189"];

function toFight(sim) {
  const s = sim.getState();
  for (let i = 0; i < 400 && s.tournament.status !== "FIGHT"; i++) sim.step({});
  assert.equal(s.tournament.status, "FIGHT");
  return s;
}
// Both fighters on open floor, face to face, full TP, no cooldowns; `patch` goes on both.
function face(sim, gap, patch = {}) {
  const s = toFight(sim), p = s.player, r = s.rivals[0];
  for (const [b, x] of [[p, 520], [r, 520 + gap]]) {
    Object.assign(b, { x, y: 480, vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, cooldowns: {}, energy: 100,
      invulnerable: 0, hitstun: 0, guardTimer: 0, guardCooldown: 0, attackDelay: 0, dashCooldown: 0, dashCharges: 1 }, patch);
  }
  r.persona = NEUTRAL;
  p.ai.attackDelay = 0;
  if (s.relay.meters) s.relay.meters.player.gauge = s.relay.meters.rival.gauge = 100; // the power key's price in the 3v3
  sim.drainEvents();
  return { s, p, r };
}

test("a rival of a late stage has the HP and hit scale of the player's own fighter of that species", () => {
  for (const ids of [TEAM, STAGE_SIX]) {
    const s = mirror(ids).getState();
    assert.deepEqual(s.relay.rivals.map((r) => r.maxHp), s.relay.team.map((e) => e.maxHp), `${ids[0]}: same HP both sides`);
    for (const r of s.relay.rivals) assert.equal(r.damageScale, 1, `${r.speciesId}: no extra stage factor`);
  }
});

test("the rival's body is the player's size", () => {
  const s = mirror(TEAM).getState();
  for (const r of s.relay.rivals) assert.equal(r.radius, s.player.radius);
});

test("auto play casts its own power move with the field keys on, as the rival does", () => {
  // One side's meter is full at a time: a fighter whose foe has just started a special gets out of its way first.
  for (const side of ["player", "rival"]) {
    const sim = mirror(TEAM), { s } = face(sim, 80);
    s.relay.meters[side === "player" ? "rival" : "player"].gauge = 0;
    sim.step({});
    const ults = sim.drainEvents().filter((e) => e.type === "ULT_CAST").map((e) => e.team);
    assert.deepEqual(ults, [side], `${side}: ${JSON.stringify(ults)}`);
  }
});

test("asleep, rooted or behind a guard, neither side starts its power move", () => {
  for (const patch of [{ sleep: 2 }, { root: 2 }, { guardTimer: 0.4 }]) {
    const sim = mirror(TEAM);
    face(sim, 80, patch);
    sim.step({});
    const ults = sim.drainEvents().filter((e) => e.type === "ULT_CAST").map((e) => e.team);
    assert.deepEqual(ults, [], `${JSON.stringify(patch)}: ${JSON.stringify(ults)}`);
  }
});

test("asleep, rooted or staggered, neither side side-steps an incoming shot", () => {
  const dodged = (side, status) => {
    let count = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const sim = mirror(TEAM, { seed });
      const { p, r } = face(sim, 180, { energy: 40, attackDelay: 10 });
      p.ai.attackDelay = 10;
      const b = side === "player" ? p : r, foe = b === p ? r : p, dir = b === p ? -1 : 1;
      if (status) b[status] = 2;
      sim.internals.spawnProjectile({ hits: new Set(), owner: foe.team, team: foe.team, kind: "BOLT", casterId: foe.id, x: b.x - dir * 110, y: b.y, vx: dir * 550, vy: 0, ttl: 2, radius: 9, damage: 2 });
      for (let f = 0; f < 3; f++) {
        sim.step({});
        if (b === p ? p.state === "DASH" : (r.dashTimer ?? 0) > 0) { count++; break; }
      }
    }
    return count;
  };
  for (const side of ["player", "rival"]) {
    assert.ok(dodged(side, null) > 0, `${side}: awake it does side-step (control)`);
    for (const status of ["sleep", "root", "hitstun"]) assert.equal(dodged(side, status), 0, `${side} ${status}`);
  }
});

test("a guard is not raised asleep, by either side", () => {
  for (const side of ["player", "rival"]) {
    const sim = mirror(TEAM);
    const { p, r } = face(sim, 180, { sleep: 2 });
    assert.equal(sim.internals.tryStartGuard(side === "player" ? p : r), false);
  }
});

test("sleep cuts a held beam short", () => {
  const sim = mirror(TEAM);
  const { p, r } = face(sim, 180, { attackDelay: 10 });
  p.ai.attackDelay = 10;
  r.hp = r.maxHp = 10000;
  assert.ok(sim.internals.beginCast(p, "pb-100", r.x, r.y), "beam cast");
  for (let i = 0; i < 100 && !p.beam; i++) sim.step({});
  assert.ok(p.beam, "the beam is out");
  p.sleep = 2;
  const ends = [];
  for (let f = 0; f < 3; f++) { sim.step({}); ends.push(...sim.drainEvents().filter((e) => e.type === "BEAM_END").map((e) => e.reason)); }
  assert.equal(p.beam, null);
  assert.deepEqual(ends, ["INTERRUPTED"]);
});

test("the rival's wait before its next move runs on through its own side-step", () => {
  const sim = mirror(TEAM);
  // Low TP and a long auto wait: no power-move film stops the fight clock during the check.
  const { p, r } = face(sim, 300, { attackDelay: 0.5, energy: 20 });
  p.ai.attackDelay = 10;
  r.dashTimer = 0.19; r.dashX = 0; r.dashY = 1;
  for (let f = 0; f < 6; f++) sim.step({});
  assert.ok(r.attackDelay < 0.45, `wait after 6 frames of dash: ${r.attackDelay}`);
});

test("a harbor shooter behind a wall walks round it instead of waiting", () => {
  for (const kind of ["ember", "sentinel"]) {
    const sim = createDataArenaSimulation({ seed: 5, mode: "HARBOR" }), s = sim.getState(), p = s.player, grid = sim.grid;
    const x = 13.5 * grid.cell, y = 12.5 * grid.cell;
    Object.assign(p, { x: 15.5 * grid.cell, y, vx: 0, vy: 0 });
    s.enemies.length = 0; s.spawnTimer = 999; s.mate.jetTimer = 100;
    // The fixture: a wall stands between them inside the shooter's range, and the flow field can go round it.
    assert.ok(grid.raycast(x, y, 1, 0, p.x - x) < p.x - x - 1, "no clear line at the start");
    const field = createFlowField(grid, "walker"); field.update(p.x, p.y, 1);
    assert.ok(field.direction(x, y), "a way round exists");
    const enemy = sim.internals.spawnEnemy(kind, x, y);
    let moved = 0, shots = 0;
    for (let i = 0; i < 900 && !enemy.dead; i++) {
      sim.step({});
      shots += sim.drainEvents().filter((e) => e.type === "ENEMY_SHOT").length;
      moved = Math.max(moved, Math.hypot(enemy.x - x, enemy.y - y));
    }
    assert.ok(moved > 24 || shots > 0, `${kind}: moved ${moved.toFixed(1)} px, ${shots} shots`);
  }
});

test("the online event pile never grows past its cap", () => {
  const line = createArenaTimeline({ waitingEvents: 3 });
  assert.equal(line.receive([0, ["g"], ["g"], ["g"]], 0), true);
  assert.equal(line.receive([0.016, ["g"], ["g"], ["g"]], 0.016), false, "a full pile refuses a frame that would overflow it");
  assert.equal(line.waiting, 3);
  assert.equal(line.receive([0.033], 0.033), true, "an empty frame still counts its lag");
});

test("a mirror match: both sides cast power moves and neither stands idle", () => {
  for (const side of ["left", "right"]) {
    const sim = mirror(TEAM, { seed: 1, relayPlayerSide: side }), s = sim.getState();
    for (const r of s.relay.rivals) r.persona = NEUTRAL;
    const ult = { player: 0, rival: 0 }, cast = { player: 0, rival: 0 };
    for (let i = 0; i < 60 * 250 && s.mode !== "ENDED"; i++) {
      sim.step({});
      for (const e of sim.drainEvents()) {
        if (e.type === "ULT_CAST") ult[e.team]++;
        if (e.type === "CAST") cast[e.team]++;
      }
    }
    assert.ok(ult.player > 0 && ult.rival > 0, `${side} power moves ${JSON.stringify(ult)}`);
    assert.ok(cast.player > 10 && cast.rival > 10, `${side} moves ${JSON.stringify(cast)}`);
  }
});

// Review of the first round (independent reviewer, 5 findings): each case below failed on that round.
test("the classic rules keep auto play off its own power move when the field keys are on", () => {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", relayRules: "classic", partnerId: TEAM[0], relayReserveId: TEAM[1], relayThirdId: TEAM[2],
    controlMode: "AUTO", relayFieldControls: true, relayRivalDraft: false, aiDifficulty: "normal", seed: 5 });
  face(sim, 80, { attackDelay: 10 });
  for (let f = 0; f < 3; f++) sim.step({});
  assert.deepEqual(sim.drainEvents().filter((e) => e.type === "ULT_CAST" && e.team === "player").length, 0);
});

test("auto play does not raise its guard and start its power move in the same frame", () => {
  let guarded = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const sim = mirror(TEAM, { seed });
    const { p, r } = face(sim, 80, { dashCharges: 0, attackDelay: 10 });
    p.ai.attackDelay = 0;
    sim.internals.spawnProjectile({ hits: new Set(), owner: "rival", team: "rival", kind: "BOLT", casterId: r.id, x: p.x + 60, y: p.y, vx: -550, vy: 0, ttl: 2, radius: 9, damage: 2 });
    sim.step({});
    const events = sim.drainEvents();
    const guard = events.some((e) => e.type === "GUARD_START" && e.side === "player"), ult = events.some((e) => e.type === "ULT_CAST" && e.team === "player");
    if (guard) guarded++;
    assert.ok(!(guard && ult), `seed ${seed}: guard and power move in one frame`);
  }
  assert.ok(guarded > 0, "the auto guard did rise in some seeds (control)");
});

test("the rival does not link a chain move from behind its guard", () => {
  const linked = (guard) => {
    const sim = mirror(TEAM);
    const { s, p, r } = face(sim, 80, { attackDelay: 10 });
    p.ai.attackDelay = 10;
    let route = null;
    for (const tag of Object.keys(CHAIN_ROUTES)) { const id = r.kit.moves.find((m) => chainLinkTag(tag, m)); if (id) { route = tag; break; } }
    assert.ok(route, "a chain route for the rival's kit");
    r.chain = { count: 1, tag: route, actionId: -1, linkActionId: null, until: s.time + 0.6, targetId: p.id };
    r.guardTimer = guard ? 0.4 : 0;
    sim.step({});
    return sim.drainEvents().filter((e) => e.type === "CAST" && e.team === "rival").length;
  };
  assert.ok(linked(false) > 0, "without a guard it links (control)");
  assert.equal(linked(true), 0);
});

// Review of 6676e42ea: the auto player's own chain link had no guard gate.
const chainRoute = (body) => Object.keys(CHAIN_ROUTES).find((tag) => body.kit.moves.some((m) => chainLinkTag(tag, m))) ?? null;
test("the auto player does not link a chain move from behind its guard, nor in the frame it guards", () => {
  const linked = (guard) => {
    const sim = mirror(TEAM);
    const { s, p } = face(sim, 80, { attackDelay: 10 });
    const route = chainRoute(p);
    assert.ok(route, "a chain route for the player's kit");
    p.chain = { count: 1, tag: route, actionId: -1, linkActionId: null, until: s.time + 0.6, targetId: s.rivals[0].id };
    p.guardTimer = guard ? 0.4 : 0;
    sim.step({});
    return sim.drainEvents().filter((e) => e.type === "CAST" && e.team === "player").length;
  };
  assert.ok(linked(false) > 0, "without a guard it links (control)");
  assert.equal(linked(true), 0);
  let guarded = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const sim = mirror(TEAM, { seed });
    const { s, p, r } = face(sim, 80, { dashCharges: 0, attackDelay: 10 });
    p.chain = { count: 1, tag: chainRoute(p), actionId: -1, linkActionId: null, until: s.time + 0.6, targetId: r.id };
    sim.internals.spawnProjectile({ hits: new Set(), owner: "rival", team: "rival", kind: "BOLT", casterId: r.id, x: p.x + 60, y: p.y, vx: -550, vy: 0, ttl: 2, radius: 9, damage: 2 });
    sim.step({});
    const events = sim.drainEvents();
    const guard = events.some((e) => e.type === "GUARD_START" && e.side === "player"), cast = events.some((e) => e.type === "CAST" && e.team === "player");
    if (guard) guarded++;
    assert.ok(!(guard && cast), `seed ${seed}: guard and chain link in one frame`);
  }
  assert.ok(guarded > 0, "the auto guard did rise in some seeds (control)");
});

// Review of 6676e42ea: a zone boss keeps the auto pace it was tuned with (the wait rests during the player's dash).
test("in a zone boss fight the auto wait keeps its old pace through a dash", () => {
  const team = ["ember-lizard", "frost-drake", "corona-cub"];
  const sim = createDataArenaSimulation({ seed: 19, mode: "RELAY", relayRules: "pb", moveSystem: "v2", relayArenaId: "field_bm02_01",
    relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6), relayFieldControls: true, relayManualBurst: true,
    partnerId: team[0], relayReserveId: team[1], relayThirdId: team[2], relayPlayerSide: "left", controlMode: "AUTO" });
  const s = toFight(sim), p = s.player;
  Object.assign(p, { dashCharges: 1, dashCooldown: 0, cast: null, lunge: null, recovery: 0, hitstun: 0 });
  p.ai.attackDelay = 0.5;
  sim.step({ dash: true, moveX: 0, moveY: 1 }); // the press frame still counts: the dash starts after the AI reads
  assert.equal(p.state, "DASH");
  const before = p.ai.attackDelay;
  sim.step({});
  assert.equal(p.state, "DASH");
  assert.equal(p.ai.attackDelay, before, "the boss fight wait rests while the player is in its dash");
});

test("the auto player's wait before its next move runs through its own dash, as the rival's does", () => {
  const sim = mirror(TEAM);
  const { p, r } = face(sim, 300, { energy: 20, attackDelay: 10 });
  p.ai.attackDelay = 0.5;
  sim.step({ dash: true, moveX: 0, moveY: 1 });
  assert.equal(p.state, "DASH");
  for (let f = 0; f < 5; f++) sim.step({});
  assert.ok(p.ai.attackDelay < 0.45, `wait after 6 frames with a dash: ${p.ai.attackDelay}`);
  assert.ok(r.attackDelay < 10);
});

test("online: a beam cut short by sleep on its caster's device stops on the other device too", async () => {
  const duel = await arenaDuel({ seed: 3, control: "MANUAL" });
  await duel.meet(); await duel.ready();
  const [a, b] = duel.sides;
  const fighting = (me) => me.sim?.getState().tournament.status === "FIGHT";
  for (let i = 0; i < 1200 && !(fighting(a) && fighting(b)); i++) await duel.frame();
  assert.ok(fighting(a) && fighting(b), "both devices fight");
  const p = a.sim.getState().player, foe = a.sim.getState().rivals[0];
  Object.assign(p, { energy: 100, cooldowns: {}, recovery: 0, cast: null, lunge: null });
  assert.ok(a.sim.internals.beginCast(p, "pb-100", foe.x, foe.y), "beam cast");
  const there = () => b.sim.getState().rivals[0];
  for (let i = 0; i < 120 && !(p.beam && there().beam); i++) await duel.frame();
  assert.ok(p.beam && there().beam, "the beam is out on both devices");
  b.events.length = 0;
  p.sleep = 2;
  for (let i = 0; i < 30; i++) await duel.frame();
  const ends = b.events.filter((e) => e.type === "BEAM_END" && e.team === "rival").map((e) => e.reason);
  assert.deepEqual(ends, ["INTERRUPTED"], "the other device ended it as cut short, not at its full length");
});
