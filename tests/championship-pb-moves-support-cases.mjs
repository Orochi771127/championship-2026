// Owner 2026-12-22: 「該催眠的就催眠，然後要睡多久之類的這些都規劃好」, 「頭目免疫催眠」, 「頭目也不受天氣影響」. Seventeen moves had a
// picture and no effect at all. These cases cast each one in the real rules, from both sides, and look at what it did.
import test from "node:test";
import assert from "node:assert/strict";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { PB324_MOVES, PB_MOVE_TUNING } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { resolveMoveSpecV2 } from "../src/championship/modes/dataArena/dataArenaMoveCatalogV2.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";
import { arenaDuel } from "./lib/arenaDuel.mjs";

const TEAM = { partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard" };
/** A fight with both bodies standing still, the foe `gap` away. `side` casts. */
function bout(side = "player", { gap = 200, casterHp = 1500, foeHp = 3000 } = {}) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false });
  for (let i = 0; i < 200; i++) sim.step({});
  const st = sim.getState(); st.reviewPuppetRivals = true;
  const me = side === "player" ? st.player : st.rivals[0], foe = side === "player" ? st.rivals[0] : st.player, events = [];
  const stand = () => {
    for (const body of [me, foe]) Object.assign(body, { y: 480, vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, followThrough: 0, playOut: 0, cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0, guardTimer: 0, tagShield: 0, ccImmune: 0, maxHp: 3000 });
    me.x = 520; foe.x = 520 + gap;
  };
  stand(); me.hp = casterHp; foe.hp = foeHp; sim.drainEvents();
  const run = (seconds, input = {}) => { for (let i = 0; i < seconds * 60; i++) { sim.step(typeof input === "function" ? input(i) : input); events.push(...sim.drainEvents()); } };
  const cast = (id, wait = 0.5) => { events.length = 0; const began = sim.internals.beginCast(me, id, foe.x, foe.y); run(wait); return began; };
  return { sim, st, me, foe, events, run, cast, stand, seen: (type) => events.filter((event) => event.type === type) };
}
const both = (name, body) => { for (const side of ["player", "rival"]) test(`${name} (${side})`, () => body(side)); };

test("no move is an empty shell: whatever deals no damage says what it does instead", () => {
  const works = "support refreshAilments selfHeal clearHazards encore taunt windCone soundCone summonHail returnDamage nightWell confuseLight fateBondSeconds magnetRiseSeconds veilSeconds venomCast sleepTalk onHit counterGuard zoneHits".split(" ");
  const empty = PB324_MOVES.filter((move) => {
    const rule = relayMove(move.id, Boolean(move.ultimate));
    if (!PB_MOVE_TUNING[move.id] || resolveMoveSpecV2(move.id, rule).laysHazard) return false; // an archetype acts, or it lays its own trap
    return rule.type === "NOVA" && !rule.damage && !Object.values(rule.selfBuff ?? {}).some(Boolean) && !works.some((key) => rule[key]);
  }).map((move) => move.id);
  assert.deepEqual(empty, []);
});

both("祈雨強化 and 沙暴回復 change the weather; the sandstorm also gives back 15 %", (side) => {
  const rain = bout(side);
  assert.ok(rain.cast("pb-221"));
  assert.equal(rain.st.weather.kind, "RAIN");
  const sand = bout(side);
  sand.cast("pb-240");
  assert.equal(sand.st.weather.kind, "SAND");
  assert.equal(sand.seen("SUPPORT_HEAL")[0].amount, 450);
  sand.run(18.5);
  assert.equal(sand.st.weather.kind, null, "it blows over");
});

both("浮石岩陣 lays stones that hurt whoever comes in, two layers at most", (side) => {
  const b = bout(side), theirs = side === "player" ? "rival" : "player";
  for (const layers of [1, 2, 2]) { b.stand(); b.cast("pb-275"); assert.equal(b.st.hazards[theirs], layers); }
  assert.equal(b.seen("SUPPORT_FAILED").length, 1);
  if (theirs === "player") { b.sim.step({ switchPartner: 2 }); b.run(1.5); assert.ok(b.seen("HAZARD_TRIGGERED")[0]?.amount > 0); }
});

both("催眠暗渦 and 歌聲催眠 put the foe to sleep; a blow wakes it and it cannot be put back at once", (side) => {
  for (const [id, seconds] of [["pb-142", 3], ["pb-254", 2.6]]) {
    const b = bout(side);
    b.cast(id, 0.2);
    assert.ok(b.foe.sleep > seconds - 0.3 && b.foe.sleep <= seconds, `${id} ${b.foe.sleep}`);
    assert.equal(b.sim.internals.beginCast(b.foe, b.foe.kit.moves[0], b.me.x, b.me.y), false, "asleep, it casts nothing");
    b.run(seconds + 0.1);
    assert.equal(b.foe.sleep, 0);
    b.me.cooldowns = {}; b.me.recovery = b.me.playOut = b.me.followThrough = 0;
    b.cast(id, 0.2);
    assert.equal(b.foe.sleep, 0, "no second sleep straight after");
    assert.equal(b.seen("SUPPORT_FAILED").length, 1);
    const far = bout(side, { gap: 420 });
    far.cast(id);
    assert.equal(far.foe.sleep, 0, "out of reach");
  }
});

both("催眠花粉, 孢子漩渦 and 哈欠光渦 put what they hit to sleep", (side) => {
  for (const [id, seconds] of [["pb-261", 2], ["pb-274", 2], ["pb-323", 2.4]]) {
    const b = bout(side); let deepest = 0;
    b.events.length = 0; b.sim.internals.beginCast(b.me, id, b.foe.x, b.foe.y);
    for (let i = 0; i < 90; i++) { b.run(1 / 60); deepest = Math.max(deepest, b.foe.sleep); }
    assert.ok(deepest > seconds - 0.1 && deepest <= seconds, `${id} ${deepest}`);
  }
});

both("音波漩渦 confuses: the foe walks the wrong way and casts to one side for 2.5 s", (side) => {
  const b = bout(side);
  b.cast("pb-284", 0.2);
  assert.ok(b.foe.dazedUntil - b.st.time > 2.2);
  assert.equal(b.seen("SPECTRAL_CONFUSED").length, 1);
  const straight = Math.atan2(b.me.y - b.foe.y, b.me.x - b.foe.x);
  const shot = PB324_MOVES.find((move) => PB_MOVE_TUNING[move.id]?.type === "BOLT" && PB_MOVE_TUNING[move.id].damage > 0).id;
  Object.assign(b.foe, { cooldowns: {}, energy: 100, recovery: 0 });
  assert.ok(b.sim.internals.beginCast(b.foe, shot, b.me.x, b.me.y));
  const off = Math.abs(Math.atan2(Math.sin(b.foe.cast.angle - straight), Math.cos(b.foe.cast.angle - straight)));
  assert.ok(Math.abs(off - 0.6) < 0.01, `${off}`);
  if (side === "rival") {
    b.foe.cast = null; const x = b.foe.x; b.run(0.4, { moveX: 1 });
    assert.ok(b.foe.x < x - 10, "the stick goes right, the partner goes left");
  }
  b.run(3); assert.ok(b.foe.dazedUntil < b.st.time);
});

both("睡眠回復 fills HP and sleeps 3.6 s, once a battle", (side) => {
  const b = bout(side, { casterHp: 300 });
  b.me.poison = 3; b.me.burn = 2;
  b.cast("pb-228", 0.2);
  assert.ok(b.me.hp >= b.me.maxHp - 1);
  assert.ok(b.me.sleep > 3.3 && b.me.sleep <= 3.6);
  assert.deepEqual([b.me.poison, b.me.burn], [0, 0]);
  b.run(3.8); b.stand();
  assert.equal(b.cast("pb-228"), false);
});

both("紮根回復 stands rooted and gives back 10 % a second for 3 s", (side) => {
  const b = bout(side, { casterHp: 1000 });
  b.cast("pb-150", 0.5);
  assert.ok(b.me.regen);
  assert.equal(b.me.root, 0, "its own roots do not look like the foe's ice");
  assert.equal(b.sim.internals.beginCast(b.me, b.me.kit.moves[1], b.foe.x, b.foe.y), false, "rooted: it only heals");
  b.run(3.2);
  assert.equal(b.seen("SUPPORT_HEAL").length, 3);
  assert.ok(b.me.hp >= 1900 && b.me.hp < 1960, `${b.me.hp} (a team's own slow regeneration may add a little)`);
  assert.equal(b.me.regen, null);
});

both("治癒祈願 gives the caster up and the next one comes in whole; refused with nobody left", (side) => {
  const b = bout(side), relay = b.st.relay, party = side === "player" ? relay.team : relay.rivals, mine = side === "player" ? relay.active : relay.enemyIndex;
  const bench = party.filter((_, i) => i !== mine);
  for (const body of bench) body.hp = Math.round(body.maxHp * 0.3);
  assert.ok(b.cast("pb-129", 0.3));
  assert.equal(b.me.hp, 0);
  b.st.reviewPuppetRivals = false;
  for (let i = 0; i < 900 && !b.seen("SUPPORT_HEAL").length; i++) b.run(1 / 60);
  const next = side === "player" ? b.st.player : b.st.rivals[0];
  assert.ok(b.seen("SUPPORT_HEAL")[0].amount > next.maxHp * 0.6);
  assert.ok(next.hp > next.maxHp * 0.5);
  assert.equal(relay.wish[side], null, "one wish, one partner");
  const alone = bout(side), others = (side === "player" ? alone.st.relay.team : alone.st.relay.rivals).filter((_, i) => i !== (side === "player" ? alone.st.relay.active : alone.st.relay.enemyIndex));
  for (const body of others) body.hp = 0;
  assert.equal(alone.cast("pb-129"), false);
});

both("痛苦分擔 adds the two HP bars and splits them", (side) => {
  const b = bout(side, { casterHp: 400, foeHp: 2400 });
  b.cast("pb-195", 0.2);
  assert.deepEqual([b.me.hp, b.foe.hp], [1400, 1400]);
  assert.deepEqual(b.seen("HP_SHARED").map((event) => event.change), [1000, -1000]);
});

both("替身回復 pays a quarter for a decoy that takes the blows, once a battle", (side) => {
  const b = bout(side, { casterHp: 3000 });
  b.cast("pb-280", 0.3);
  assert.equal(b.me.hp, 2250);
  assert.equal(b.me.decoy.hp, 750);
  b.stand();
  assert.equal(b.cast("pb-280"), false);
  Object.assign(b.foe, { cooldowns: {}, energy: 100, recovery: 0 });
  b.sim.internals.beginCast(b.foe, "pb-142", b.me.x, b.me.y); b.run(0.3);
  assert.equal(b.me.sleep, 0, "sleep does not pass it");
  const weak = bout(side, { casterHp: 900 });
  assert.equal(weak.cast("pb-280"), false, "too weak to pay");
});

both("鎖定光圈: the next move's target can neither walk nor dash until it has come", (side) => {
  const b = bout(side);
  b.cast("pb-166", 0.3);
  assert.ok(b.me.lockOnUntil > b.st.time + 5);
  Object.assign(b.me, { cooldowns: {}, energy: 100, recovery: 0, playOut: 0, followThrough: 0 });
  const shot = PB324_MOVES.find((move) => PB_MOVE_TUNING[move.id]?.type === "BOLT" && PB_MOVE_TUNING[move.id].damage > 0).id;
  assert.ok(b.sim.internals.beginCast(b.me, shot, b.foe.x, b.foe.y));
  assert.ok(b.foe.pinnedUntil > b.st.time + 0.3);
  assert.equal(b.me.lockOnUntil, 0, "one move only");
  if (side === "rival") {
    const y = b.foe.y, hp = b.foe.hp;
    b.run(1.2, (i) => ({ moveY: 1, dash: i === 5 }));
    assert.ok(b.foe.hp < hp, "it hit");
    assert.ok(b.foe.pinnedUntil < b.st.time || Math.abs(b.foe.y - y) < 120);
  }
});

both("鎖定光圈 holds for a sleep move too, belongs to one foe and ends with a broken attack", (side) => {
  const again = (b) => Object.assign(b.me, { cooldowns: {}, energy: 100, recovery: 0, playOut: 0, followThrough: 0 });
  const b = bout(side);
  b.cast("pb-166", 0.3); again(b);
  b.sim.internals.beginCast(b.me, "pb-005", b.foe.x, b.foe.y); b.run(0.2);
  assert.ok(b.me.lockOnUntil > b.st.time, "strengthening itself does not use the mark up");
  b.stand(); again(b);
  assert.ok(b.sim.internals.beginCast(b.me, "pb-261", b.foe.x, b.foe.y));
  assert.ok(b.foe.pinnedUntil > b.st.time, "held for the powder");
  Object.assign(b.foe, { cooldowns: {}, energy: 100, recovery: 0 });
  assert.ok(b.sim.internals.beginCast(b.foe, "pb-142", b.me.x, b.me.y)); b.run(0.14);
  assert.ok(b.me.sleep > 0 && !b.me.cast, "put to sleep before the powder left");
  assert.equal(b.foe.pinnedUntil, 0, "so the foe is free again");
  const other = bout(side);
  other.cast("pb-166", 0.3); again(other);
  other.me.lockOnMark = "someone else";
  other.sim.internals.beginCast(other.me, "pb-261", other.foe.x, other.foe.y);
  assert.ok(!(other.foe.pinnedUntil > other.st.time), "the mark was on another partner");
});

both("a raised guard keeps sleep out", (side) => {
  for (const id of ["pb-142", "pb-261"]) {
    const b = bout(side); let deepest = 0;
    b.sim.internals.beginCast(b.me, id, b.foe.x, b.foe.y);
    for (let i = 0; i < 60; i++) { b.foe.guardTimer = 0.3; b.run(1 / 60); deepest = Math.max(deepest, b.foe.sleep); }
    assert.equal(deepest, 0, id);
  }
});

test("a nap cannot be skipped by switching out, and a used-up move says so", () => {
  const b = bout("player", { casterHp: 300 }), relay = b.st.relay, seat = relay.active;
  b.me.kit = { ...b.me.kit, moves: ["pb-228", ...b.me.kit.moves.slice(1)] };
  b.cast("pb-228", 0.3);
  const switchTo = (slot) => { relay.switchCooldown = 0; for (let i = 0; i < 240 && relay.active !== slot; i++) b.run(1 / 60, { switchPartner: slot + 1 }); };
  const other = relay.team.findIndex((entry, i) => i !== seat && entry.hp > 0);
  switchTo(other); assert.equal(relay.active, other); assert.equal(b.me.sleep, 0, "the next one is awake");
  b.run(4); switchTo(seat); assert.equal(relay.active, seat);
  assert.ok(b.me.sleep > 1, `still ${b.me.sleep} s to sleep`);
  b.run(4); assert.equal(b.me.sleep, 0);
  b.stand(); b.me.kit = { ...b.me.kit, moves: ["pb-228", ...b.me.kit.moves.slice(1)] }; b.events.length = 0;
  b.run(1 / 60, { cast: 0 });
  assert.equal(b.seen("CAST_REFUSED")[0]?.reason, "SPENT");
  const weak = bout("player", { casterHp: 700 });
  weak.me.kit = { ...weak.me.kit, moves: ["pb-280", ...weak.me.kit.moves.slice(1)] }; weak.events.length = 0;
  weak.run(1 / 60, { cast: 0 });
  assert.equal(weak.seen("CAST_REFUSED")[0]?.reason, "NO_EFFECT", "too weak for a decoy: not silent");
});

test("a partner whose support moves are used up goes on with its basic attack", () => {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "AUTO", seed: 5, relayRules: "pb" }), st = sim.getState();
  sim.reviewPuppetRivals(true);
  let basics = 0;
  for (let i = 0; i < 60 * 20; i++) {
    const me = st.player;
    me.kit = { ...me.kit, moves: ["pb-228", "pb-280", "pb-150", "pb-129"] };
    Object.assign(me, { restUsed: true, decoyUsed: true, healsUsed: 9, energy: 100, hp: me.maxHp });
    st.rivals[0].hp = st.rivals[0].maxHp;
    sim.step({});
    for (const event of sim.drainEvents()) if (/BASIC|SHOT|RIVAL_HIT/.test(event.type)) basics++;
  }
  assert.ok(basics > 3, `${basics}`);
});

both("吸引光環 takes a fifth of the foe's damage; 躍動強化 raises the caster's damage and pace", (side) => {
  const b = bout(side);
  b.cast("pb-110", 0.3);
  assert.equal(b.foe.atkStage, -1);
  b.cast("pb-273", 0.3); assert.equal(b.me.atkStage ?? 0, 0, "still playing out");
  b.stand(); b.cast("pb-273", 0.3);
  assert.deepEqual([b.me.atkStage, b.me.spdStage], [1, 1]);
});

test("a gatekeeper sleeps for nobody and no weather touches it", () => {
  const team = ["ember-lizard", "frost-drake", "corona-cub"];
  const sim = createDataArenaSimulation({ seed: 19, mode: "RELAY", relayRules: "pb", moveSystem: "v2", relayArenaId: "field_bm02_01", relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6),
    relayFieldControls: true, relayManualBurst: true, partnerId: team[0], relayReserveId: team[1], relayThirdId: team[2], relayPlayerSide: "left", partnerPower: Object.fromEntries(team.map((id) => [id, 0.85])) });
  for (let i = 0; i < 200; i++) sim.step({});
  const st = sim.getState(), boss = st.rivals[0], me = st.player;
  assert.ok(boss.zoneBoss);
  const cast = (id, frames = 40) => {
    sim.drainEvents(); const seen = [];
    Object.assign(me, { hp: me.maxHp, x: boss.x - 150, y: boss.y, cast: null, lunge: null, cooldowns: {}, energy: 100, recovery: 0, playOut: 0, followThrough: 0, hitstun: 0, sleep: 0, root: 0 });
    assert.ok(sim.internals.beginCast(me, id, boss.x, boss.y), id);
    for (let i = 0; i < frames; i++) { sim.step({}); seen.push(...sim.drainEvents()); }
    return seen;
  };
  for (const id of ["pb-142", "pb-254", "pb-050", "pb-284", "pb-195", "pb-110", "pb-166", "pb-275", "pb-038"]) {
    const hp = boss.hp, seen = cast(id, 90);
    assert.ok(seen.some((event) => event.type === "SUPPORT_FAILED" && event.immune), `${id} says so`);
    assert.deepEqual([boss.sleep, boss.dazedUntil, boss.atkStage, boss.confusedUntil ?? 0, me.lockOnUntil], [0, 0, 0, 0, 0], id);
    assert.equal(boss.hp, hp, id);
  }
  for (let i = 0; i < 12; i++) { cast("pb-204", 70); assert.equal(boss.atkStage, 0, "nothing lowers its attack"); }
  for (const id of ["pb-240", "pb-125"]) {
    cast(id); const hp = boss.hp; let chips = 0;
    for (let i = 0; i < 600; i++) { sim.step({}); chips += sim.drainEvents().filter((event) => event.type === "WEATHER_CHIP" && event.side === "rival").length; if (me.hp < me.maxHp / 2) me.hp = me.maxHp; }
    assert.deepEqual([chips, boss.hp], [0, hp], id);
  }
});

test("AI fighters use them when they help, and every fight still ends", () => {
  const used = new Set();
  const ids = ["pb-110", "pb-129", "pb-142", "pb-150", "pb-166", "pb-195", "pb-221", "pb-228", "pb-240", "pb-254", "pb-261", "pb-273", "pb-274", "pb-275", "pb-280", "pb-284", "pb-323"];
  for (let k = 0; k < ids.length; k++) {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "AUTO", seed: 40 + k, relayRules: "pb" }), st = sim.getState();
    for (let i = 0; i < 60 * 400 && !st.result; i++) {
      for (const body of [st.player, st.rivals[0]]) if (body?.kit && body.kit.moves[0] !== ids[k]) body.kit = { ...body.kit, moves: [ids[k], ...body.kit.moves.slice(1)] };
      sim.step({});
      for (const event of sim.drainEvents()) if (event.type === "CAST") used.add(event.moveId);
      assert.ok([st.player.hp, st.player.x, st.player.y, st.rivals[0].hp, st.rivals[0].x, st.rivals[0].y].every(Number.isFinite), ids[k]);
    }
    assert.ok(st.result, `${ids[k]}: the fight ended`);
  }
  assert.deepEqual(ids.filter((id) => !used.has(id)), []);
});

test("online each device settles its own partner and both show the same", async () => {
  const at = async (id, check, before = () => {}) => {
    const duel = await arenaDuel({ seed: 3, control: "MANUAL" });
    await duel.meet(); await duel.ready(); await duel.play(260);
    const [a, b] = duel.sides.map((me) => me.sim.getState());
    a.player.kit = { ...a.player.kit, moves: [id, ...a.player.kit.moves.slice(1)] };
    before(a, b);
    let gap = 999;
    await duel.play(500, (i, sides) => sides.map((me) => { const st = me.sim.getState(), foe = st.rivals[0], dx = foe.x - st.player.x, dy = foe.y - st.player.y; gap = Math.hypot(dx, dy); return gap > 170 ? { moveX: dx / gap, moveY: dy / gap } : {}; }));
    for (const me of duel.sides) me.events.length = 0;
    await duel.play(1, () => [{ cast: 0 }, {}]);
    await duel.play(50, () => [{}, {}]);
    check(a, b, duel);
  };
  await at("pb-142", (a, b) => { assert.ok(b.player.sleep > 1.5, `asleep on its own device ${b.player.sleep}`); assert.ok(a.rivals[0].sleep > 1.5, `and seen asleep ${a.rivals[0].sleep}`); });
  await at("pb-195", (a, b) => { assert.ok(Math.abs(a.player.hp - b.player.hp) < 25, `${a.player.hp} ${b.player.hp}`); assert.ok(Math.abs(a.rivals[0].hp - b.player.hp) < 3 && Math.abs(b.rivals[0].hp - a.player.hp) < 3); },
    (a) => { a.player.hp = Math.round(a.player.maxHp * 0.3); });
  await at("pb-280", (a, b) => { assert.ok(a.player.decoy?.hp > 0); assert.ok(b.rivals[0].decoy?.hp > 0); });
  await at("pb-129", (a, b) => { assert.equal(a.player.hp, 0); assert.equal(b.rivals[0].hp, 0); });
});

test("online a split never makes HP out of nothing, dodged or not, and a full heal is told on both screens", async () => {
  for (const dashAt of [-1, 4, 8, 12]) {
    const duel = await arenaDuel({ seed: 3, control: "MANUAL", lagMs: 160 });
    await duel.meet(); await duel.ready(); await duel.play(260);
    const [a, b] = duel.sides.map((me) => me.sim.getState());
    a.player.kit = { ...a.player.kit, moves: ["pb-195", "pb-228", ...a.player.kit.moves.slice(2)] };
    a.player.hp = Math.round(a.player.maxHp * 0.3);
    await duel.play(500, (i, sides) => sides.map((me) => { const st = me.sim.getState(), foe = st.rivals[0], dx = foe.x - st.player.x, dy = foe.y - st.player.y, gap = Math.hypot(dx, dy); return gap > 170 ? { moveX: dx / gap, moveY: dy / gap } : {}; }));
    const before = a.player.hp + b.player.hp;
    await duel.play(90, (i) => [i === 0 ? { cast: 0 } : {}, i === dashAt ? { dash: true, moveX: 1 } : {}]);
    const after = a.player.hp + b.player.hp;
    assert.ok(Math.abs(after - before) < 30, `dash at ${dashAt}: ${before} -> ${after}`);
    assert.ok(Math.abs(a.rivals[0].hp - b.player.hp) < 3 && Math.abs(b.rivals[0].hp - a.player.hp) < 3, `both screens agree (${dashAt})`);
    if (dashAt >= 0) continue;
    assert.ok(Math.abs(a.player.hp - b.player.hp) < 30, "split");
    a.player.hp = Math.round(a.player.maxHp * 0.3); a.player.cooldowns = {};
    await duel.play(40, () => [{}, {}]);
    for (const me of duel.sides) me.events.length = 0;
    await duel.play(90, (i) => [i === 0 ? { cast: 1 } : {}, {}]);
    for (const me of duel.sides) assert.ok(me.events.find((event) => event.type === "SUPPORT_HEAL")?.amount > 50, "the other device says how much too");
  }
});

test("online a partner called back while its split is on the way still gets its share", async () => {
  const duel = await arenaDuel({ seed: 3, control: "MANUAL", lagMs: 700 });
  await duel.meet(); await duel.ready(); await duel.play(260);
  const [a, b] = duel.sides.map((me) => me.sim.getState()), seat = a.relay.active;
  a.player.kit = { ...a.player.kit, moves: ["pb-195", ...a.player.kit.moves.slice(1)] };
  a.player.hp = Math.round(a.player.maxHp * 0.3);
  await duel.play(500, (i, sides) => sides.map((me) => { const st = me.sim.getState(), foe = st.rivals[0], dx = foe.x - st.player.x, dy = foe.y - st.player.y, gap = Math.hypot(dx, dy); return gap > 170 ? { moveX: dx / gap, moveY: dy / gap } : {}; }));
  const mine = a.player.hp, theirs = b.player.hp;
  await duel.play(240, (i) => [i === 0 ? { cast: 0 } : i > 8 && a.relay.active === seat ? { switchPartner: ((seat + 1) % 3) + 1 } : {}, {}]);
  assert.notEqual(a.relay.active, seat, "it was called back");
  const now = a.relay.team[seat].hp;
  assert.ok(b.player.hp < theirs - 40, `the foe gave ${theirs - b.player.hp}`);
  assert.ok(Math.abs((now - mine) - (theirs - b.player.hp)) < 30, `${mine} -> ${now}, ${theirs} -> ${b.player.hp}`);
});
