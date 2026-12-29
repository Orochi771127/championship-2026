// SHOW_PACE_20261229: every kind of move is shown at its own pace, the next one waits for it, and a stagger can be dashed or
// guarded out of (Owner 2026-12-29).
import test from "node:test";
import assert from "node:assert/strict";
import { PB324_MOVES } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { RELAY_SHOW_PACE, relayShowPace } from "../src/championship/modes/dataArena/dataArenaRelay.js";

function duel(moves, gap = 110, options = {}) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", relayRules: "pb", relayFilms: true, seed: 5, controlMode: "MANUAL", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard", ...options });
  const s = sim.getState(), P = s.player;
  for (let i = 0; i < 600 && s.tournament.status !== "FIGHT"; i++) sim.step({});
  for (let i = 0; i < 120 && s.relay.performance; i++) sim.step({});
  const R = s.rivals[0];
  sim.reviewPuppetRivals?.(true);
  P.kit = { ...P.kit, moves: [...moves, "pb-005", "pb-008", "pb-017"].slice(0, 4) };
  const still = { vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, playOut: 0, followThrough: 0, cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0, guardTimer: 0, guardCooldown: 0, maxHp: 5000, hp: 5000 };
  Object.assign(P, still, { x: 520, y: 480, state: "NORMAL" }); Object.assign(R, still, { cooldowns: {}, x: 520 + gap, y: 480 });
  s.projectiles.length = 0; sim.drainEvents();
  return { sim, s, P, R };
}
const aim = (R, cast) => ({ cast, aimX: R.x, aimY: R.y });

test("every move has its own pace: a quick combo is slowed until it reads, one that runs round the foe is not; a rush and a flying shot never are", () => {
  // Owner 2026-12-29 of 狂怒亂衝 (pb-193): 「他那個繞行的速度就有點慢，所以我覺得每一招可能都還是要分開調整」.
  for (const id of ["pb-193", "pb-236", "pb-232", "pb-222", "pb-305"]) assert.equal(relayShowPace(id), 1, id);
  for (const id of ["pb-025", "pb-072", "pb-087"]) assert.equal(relayShowPace(id), RELAY_SHOW_PACE.combo, id);
  for (const { id } of PB324_MOVES) assert.ok(relayShowPace(id) >= RELAY_SHOW_PACE.combo && relayShowPace(id) <= 1, id);
  const seen = {};
  for (const id of ["pb-025", "pb-193"]) {
    const combo = duel([id]);
    combo.sim.step(aim(combo.R, 0));
    let running = 1, rush = 1, wall = 0, landed = 0;
    for (let i = 0; i < 400; i++) {
      combo.sim.step({});
      if (combo.P.lunge?.combo) { wall++; if (++landed > 8) running = Math.min(running, combo.s.relay.clock.now); }
      else if (combo.P.lunge && !combo.P.lunge.pending && !landed) rush = Math.min(rush, combo.s.relay.clock.now);
    }
    assert.ok(Math.abs(running - relayShowPace(id)) < 1e-6, `${id}: ${running}`); assert.equal(rush, 1);
    seen[id] = wall / 60;
  }
  assert.ok(seen["pb-193"] < 1.35 && seen["pb-025"] > 0.7, JSON.stringify(seen));
  const shot = duel(["pb-013"], 320);
  shot.sim.step(aim(shot.R, 0));
  let flying = 0;
  for (let i = 0; i < 200; i++) { shot.sim.step({}); if (shot.s.projectiles.length) { flying++; assert.equal(shot.s.relay.clock.now, 1); } }
  assert.ok(flying > 3);
});

test("a volley of leaves takes shape in view and then flies at full speed", () => {
  const { sim, s, P, R } = duel(["pb-160"], 300);
  sim.step(aim(R, 0));
  let shaping = 0, flying = 0;
  for (let i = 0; i < 200; i++) { sim.step({}); if (P.cast) shaping++; else if (s.projectiles.length && !P.burstShots) { flying++; assert.equal(s.relay.clock.now, 1); } }
  assert.ok(shaping / 60 > 0.27, `${(shaping / 60).toFixed(2)} s`); assert.ok(flying > 0);
});

test("the next move waits for the end of the last one and then goes out at once", () => {
  const { sim, P, R } = duel(["pb-002", "pb-013"]);
  sim.step(aim(R, 0));
  let tapped = false, wentAt = null, homeAt = null;
  for (let i = 0; i < 400 && wentAt === null; i++) {
    const tap = !tapped && P.playOut > 0 && !P.lunge && !P.cast; tapped ||= tap;
    sim.step(tap ? aim(R, 1) : {});
    if (tapped && homeAt === null && P.playOut <= 0 && P.recovery <= 0) homeAt = i;
    if (sim.drainEvents().some(e => e.type === "CAST" && e.casterId === P.id && e.moveId === "pb-013")) wentAt = i;
  }
  assert.ok(tapped && wentAt !== null && homeAt !== null, `${tapped} ${homeAt} ${wentAt}`);
  assert.ok(wentAt - homeAt <= 4, `${homeAt} -> ${wentAt}`);
});

test("whoever is caught in a combo is staggered until it is over, unless it dashes or guards its way out", () => {
  for (const way of ["none", "dash", "guard"]) {
    const { sim, P, R } = duel(["pb-005"], 90);
    assert.notEqual(sim.internals.beginCast(R, "pb-037", P.x, P.y), false);
    let caught = 0, free = 0, blows = 0, out = false, broke = null;
    for (let i = 0; i < 400; i++) {
      const act = R.lunge?.combo && R.lunge.combo.i === 3 && !out && way !== "none";
      if (act) out = true;
      sim.step(act ? (way === "dash" ? { dash: true, moveX: -1, moveY: 0.4 } : { guard: true }) : {});
      if (R.lunge?.combo && !out) { caught++; if (!(P.hitstun > 0)) free++; }
      if (out && broke === null && (way === "dash" ? P.state === "DASH" : P.guardTimer > 0)) broke = true;
      blows += sim.drainEvents().filter(e => e.type === "MOVE_CONTACT" && e.contact.moveId === "pb-037").length;
    }
    assert.ok(caught > 10 && free === 0, `${way}: free in ${free} of ${caught}`);
    assert.equal(broke, way === "none" ? null : true, `${way} works in a stagger`);
    if (way === "none") assert.equal(blows, 8); else if (way === "dash") assert.ok(blows < 8, `${blows}`);
  }
});

test("struck by the first leaf of a volley, a fighter dashes or guards before the rest arrive", () => {
  const hurt = {};
  for (const way of ["none", "dash", "guard"]) {
    const { sim, P, R } = duel(["pb-005"], 260);
    assert.notEqual(sim.internals.beginCast(R, "pb-160", P.x, P.y), false);
    let struck = false;
    for (let i = 0; i < 300; i++) {
      const act = !struck && P.hp < P.maxHp && P.hitstun > 0;
      if (act) struck = true;
      sim.step(act && way !== "none" ? (way === "dash" ? { dash: true, moveX: 0, moveY: -1 } : { guard: true }) : {});
    }
    assert.ok(struck, way);
    hurt[way] = P.maxHp - P.hp;
  }
  assert.ok(hurt.dash < hurt.none * 0.75 && hurt.guard < hurt.none * 0.85, JSON.stringify(hurt));
});

test("a move's card says what its rules do, in every language", async () => {
  const { moveFacts } = await import("../src/championship/modes/dataArena/dataArenaMoveFacts.js");
  const { MOVE_FACT_COPY, MOVE_FACT_KEYS, moveFactText } = await import("../src/championship/text/dataArenaMoveFactText.js");
  const { PB324_MOVES } = await import("../src/championship/modes/dataArena/dataArenaPb324Catalog.js");
  for (const copy of Object.values(MOVE_FACT_COPY)) assert.deepEqual(Object.keys(copy), [...MOVE_FACT_KEYS]);
  for (const { id } of PB324_MOVES) {
    const known = moveFacts(id);
    for (const key of [known.kind, known.reach, ...known.facts].filter(Boolean)) assert.ok(MOVE_FACT_KEYS.includes(key), `${id} ${key}`);
    if (known.power) assert.ok(known.reach && known.facts.length >= 1, id);
  }
  assert.deepEqual(moveFacts("pb-243").facts[0], "GRAB"); // the shoulder throw
  assert.ok(moveFacts("pb-257").facts.includes("LAUNCH")); // the uppercut
  assert.ok(moveFacts("pb-138").facts.includes("PUSH") && !moveFacts("pb-100").facts.includes("PUSH")); // water pushes, fire does not
  assert.equal(moveFactText("power", "zh-Hant", 42), "威力 42");
  // The charge is read off the wind-up of the fight, and a volley's single shot does not break one.
  for (const id of ["pb-020", "pb-065", "pb-084", "pb-091", "pb-093", "pb-130", "pb-131", "pb-296", "pb-300"]) {
    const { sim, P, R } = duel([id], 200); sim.step(aim(R, 0));
    assert.ok(P.cast?.armour && moveFacts(id).facts.includes("ARMOUR"), id);
  }
  for (const id of ["pb-115", "pb-138", "pb-160", "pb-313"]) assert.ok(!moveFacts(id).facts.includes("BREAKS"), id);
  for (const id of ["pb-259", "pb-274", "pb-279"]) assert.ok(moveFacts(id).facts.includes("BREAKS"), id); // two grabs and a sleep
  assert.deepEqual([moveFacts("pb-249").power, moveFacts("pb-249").facts[0]], [0, "DOWN"]); // the frost shot that knocks out
});

test("a gatekeeper's fight keeps the beats and the chain routes it was tuned with", async () => {
  const { chainStarterTag } = await import("../src/championship/modes/dataArena/dataArenaChain.js");
  const { campaignMechanic, campaignRivals } = await import("../src/championship/contracts/productCampaign.js");
  assert.equal(chainStarterTag("pb-257"), "LAUNCH");
  assert.notEqual(chainStarterTag("pb-257", true), "LAUNCH");
  const beat = (options) => {
    const { sim, P, R } = duel(["pb-160"], 300, options);
    sim.step(aim(R, 0));
    for (let i = 0; i < 200 && !P.burstShots; i++) sim.step({});
    return P.burstShots?.dt;
  };
  assert.equal(beat({}), 0.11);
  assert.ok(beat({ relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6) }) < 0.09);
  const blows = (options) => {
    const { sim, P, R } = duel(["pb-193"], 120, options);
    sim.step(aim(R, 0));
    for (let i = 0; i < 200 && !P.lunge; i++) sim.step({});
    return P.lunge?.comboHits.slice(1).map((hit) => hit.dt);
  };
  assert.deepEqual(blows({}), [0.3, 0.27, 0.28, 0.31]);
  assert.deepEqual(blows({ relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6) }), [0.42, 0.37, 0.4, 0.38]);
});

test("two clocks compare themselves without the line's delay, and a burst is not lost on a step the fight skips", async () => {
  const { createArenaTimeline, arenaLoadout, readArenaLoadout, writeSnapshot } = await import("../src/championship/modes/dataArena/dataArenaRemote.js");
  for (const [ahead, before, after] of [[0, 0.04, 0.24], [0, 0.3, 0.04], [0.2, 0.04, 0.2]]) {
    const mine = createArenaTimeline(), theirs = createArenaTimeline();
    for (let i = 1; i < 200; i++) {
      const t = i / 20, delay = i < 60 ? before : after; // `mine` runs `ahead` seconds before `theirs`
      mine.receive([t - ahead - delay, ["n"], ...(theirs.heard === null ? [] : [["l", theirs.heard]])], t);
      theirs.receive([t + ahead - delay, ["n"], ...(mine.heard === null ? [] : [["l", mine.heard]])], t);
      assert.ok(mine.due(t + 9).every(([kind]) => kind === "n")); theirs.due(t + 9);
    }
    assert.ok(Math.abs(mine.lead - ahead) < 0.01 && Math.abs(theirs.lead + ahead) < 0.01, `${mine.lead} ${theirs.lead}`);
  }
  const team = readArenaLoadout(arenaLoadout({ teamIds: ["relay-species-072", "relay-species-076", "relay-species-081"], relayBurstPlans: { "relay-species-072": { form: 146, tier: 1 } } }));
  const { sim, s, P, R } = duel(["pb-037"], 90, { relayManualBurst: true, relayArenaId: "field_bm02_01", relayPlayerSide: "left", relayRemote: { team, host: true } });
  Object.assign(R.net, { x: R.x, y: R.y });
  sim.step(aim(R, 0));
  for (let i = 0; i < 200 && !P.lunge?.combo; i++) sim.step({});
  for (let i = 0; i < 8; i++) sim.step({});
  for (let i = 0; i < 20 && s.relay.clock.share + s.relay.clock.now >= 1; i++) sim.step({});
  assert.ok(s.relay.clock.share + s.relay.clock.now < 1, "the next step is a skipped one");
  sim.drainEvents();
  sim.remote.apply([["b", 0], writeSnapshot({ ...R, burst: null }, { slot: 0, hp: s.relay.rivals.map((r) => r.hp), energy: s.relay.rivals.map((r) => r.energy), burst: { phase: "BURST", gauge: 0 } })]);
  for (let i = 0; i < 6; i++) sim.step({});
  assert.equal(R.burst.phase, "BURST");
  assert.equal(sim.drainEvents().filter((event) => event.type === "BURST").length, 1);
});

test("a move is held as one's own for as long as it is shown, so an opener can still be followed up", () => {
  for (const [id, gap] of [["pb-101", 110], ["pb-131", 110], ["pb-243", 70], ["pb-260", 70]]) {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "relay-species-121", relayReserveId: "relay-species-120", relayThirdId: "relay-species-119", controlMode: "MANUAL", seed: 6, relayRules: "pb", relayRivalDraft: false });
    for (let i = 0; i < 200; i++) sim.step({});
    const st = sim.getState(), P = st.player, Q = st.rivals[0]; st.reviewPuppetRivals = true;
    Object.assign(P, { x: 520, y: 480, state: "NORMAL" }); Object.assign(Q, { x: 520 + gap, y: 480 });
    for (const b of [P, Q]) Object.assign(b, { vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, playOut: 0, followThrough: 0, cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0, guardTimer: 0, hp: 9000, maxHp: 9000 });
    P.kit = { ...P.kit, moves: [id, "pb-015", "pb-008", "pb-013"] };
    sim.step({ cast: 0, aimX: Q.x, aimY: Q.y });
    let opened = false, lost = 0;
    for (let i = 0; i < 300; i++) { sim.step({ aimX: Q.x, aimY: Q.y }); if (P.chain) opened = true; if (opened && !P.chain && (P.playOut > 0 || P.recovery > 0)) lost++; if (opened && !(P.playOut > 0) && !(P.recovery > 0)) break; }
    assert.ok(opened, `${id} opens`); assert.equal(lost, 0, `${id}: its chain outlives its show`); assert.ok(P.chain, `${id}: there is still time to link`);
  }
});
