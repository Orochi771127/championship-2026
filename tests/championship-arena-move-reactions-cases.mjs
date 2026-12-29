// Moves that meet behave like what they are made of (3v3, Owner 2026-12-29): water jet against fire stream, fire against leaves.
import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { FIRE_STREAM, ICE_STREAM, LEAVES, STREAM_DUEL, WATER_STREAM, WAYS, movePower, segmentGap, streamDuelAt, streamDuelResult, sweptGap } from "../src/championship/modes/dataArena/dataArenaReactions.js";
import { ARENA_NET_VERSION, createCastLedger } from "../src/championship/modes/dataArena/dataArenaRemote.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";
import { NO_INK, STREAM_CLOCK, burnTint, createReactionShow, meetClock } from "../src/championship/presentation/dataArena/dataArenaReactionShow.js";
import { fightSoundOf } from "../src/championship/presentation/dataArena/dataArenaFightSounds.js";
import { arenaDuel, sameEnd } from "./lib/arenaDuel.mjs";
import { meet } from "./lib/arenaMeeting.mjs";
import { createCardScripts } from "../src/championship/presentation/dataArena/dataArenaMoveActKit.js";
import { SHOT_CARDS } from "../src/championship/presentation/dataArena/dataArenaMoveActsShots.js";
import { createMoveActEffects } from "../src/championship/presentation/dataArena/dataArenaMoveActs.js";
import { moveShow } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";

test("the winner follows from the two moves, the same whichever device asks", () => {
  for (const water of Object.keys(WATER_STREAM)) for (const fire of Object.keys(FIRE_STREAM)) {
    const { winner, push } = streamDuelResult(water, fire), diff = movePower(water) - movePower(fire);
    assert.equal(winner, Math.abs(diff) <= STREAM_DUEL.even ? null : diff > 0 ? "water" : "fire", `${water} ${fire}`);
    assert.ok(push >= STREAM_DUEL.push.fast && push <= STREAM_DUEL.push.slow);
  }
  const line = (t, from) => streamDuelAt({ t, from, gap: 200, winner: "water", push: 0.6 });
  assert.equal(line(0.3, 0.1).s, 0.5); assert.equal(line(0.3, 0.9).s, 0.5);
  assert.deepEqual(line(3, 0.1), { phase: "OVER", s: 1 });
  assert.equal(streamDuelAt({ t: 3, from: 0.5, gap: 200, winner: "fire", push: 0.6, fireReach: 150 }).s, 0.25, "a flame wins no more ground than it can reach");
});

test("a jet of water and a stream of fire push at each other from either side; the beaten one is hit, the winner is not", () => {
  for (const by of ["player", "rival"]) for (const [water, fire, winner] of [["pb-139", "pb-061", "water"], ["pb-138", "pb-067", "water"], ["pb-309", "pb-100", "fire"]]) for (const order of ["water", "fire"]) {
    const name = `${water} ${fire} by ${by}, ${order} named first`;
    const r = order === "water" ? meet({ mine: water, theirs: fire, by }) : meet({ mine: fire, theirs: water, by });
    const wet = order === "water" ? r.mineTook : r.theirsTook, hot = order === "water" ? r.theirsTook : r.mineTook;
    const [start] = r.of("DUEL_START"), [end] = r.of("DUEL_END");
    assert.ok(start && end, name); assert.equal(end.winner, winner, name);
    const during = (list) => list.filter((e) => e.f > start.f && e.f < end.f).length;
    assert.equal(during(wet) + during(hot), 0, `${name}: nothing gets past the head while they push`);
    assert.ok((winner === "water" ? hot : wet).some((e) => e.f >= end.f), `${name}: the winner lands`);
    assert.equal((winner === "water" ? wet : hot).filter((e) => e.f > start.f).length, 0, `${name}: the winner takes nothing`);
    assert.ok(r.heads.some((h) => h.phase === "BRACE"), `${name}: they hold each other for a moment`);
    assert.ok(end.f - start.f >= 40 && end.f - start.f <= 80, `${name}: long enough to read, short enough for a fight (${end.f - start.f} steps)`);
    assert.ok(!r.events.some((e) => e.type === "CLASH"), `${name}: no words over the fighters`);
  }
});

test("a reaction adds no damage: the winner deals what the same move deals alone", () => {
  const sum = (list) => list.reduce((n, e) => n + e.amount, 0);
  for (const [winner, loser] of [["pb-139", "pb-061"], ["pb-138", "pb-067"], ["pb-100", "pb-309"], ["pb-061", "pb-309"]]) {
    const alone = sum(meet({ mine: winner, theirs: "pb-211", late: 235 }).theirsTook), met = meet({ mine: winner, theirs: loser });
    assert.ok(sum(met.theirsTook) > 0 && sum(met.theirsTook) <= alone * 1.26, `${winner}: ${sum(met.theirsTook)} after the push, ${alone} alone`); // 1.25: a wet or burning body, as ever
  }
});

test("moves of about the same power put each other out", () => {
  const r = meet({ mine: "pb-241", theirs: "pb-066", late: -15 }), [end] = r.of("DUEL_END");
  assert.equal(end.winner, null);
  assert.equal([...r.mineTook, ...r.theirsTook].filter((e) => e.f > end.f).length, 0);
  assert.equal(r.st.projectiles.length + r.st.beams.length, 0);
});

test("all eight directions, and a jet that answers a flame already on its caster", () => {
  for (let i = 0; i < 8; i++) for (const late of [0, 20]) {
    const angle = i * Math.PI / 4, r = meet({ mine: "pb-061", theirs: "pb-139", angle, late, at: [430, 400], setup: (f, { foe }) => { if (late) foe.hitstun = 0; } }), [start] = r.of("DUEL_START"), [end] = r.of("DUEL_END");
    assert.ok(start && end, `${i * 45} degrees, ${late} late`); assert.equal(end.winner, "water");
    for (const h of r.heads) assert.ok(Math.abs((h.x - 430) * Math.sin(angle) - (h.y - 400) * Math.cos(angle)) < 16, "the head stays between the two (the first drop may have shoved one aside)");
    assert.ok(Math.cos(angle) * (end.x - start.x) + Math.sin(angle) * (end.y - start.y) < 0 || late, "towards the beaten one");
  }
});

test("a stream whose caster goes down, sleeps or is thrown lets the other through at once", () => {
  for (const [cut, winner] of [[{ sleep: 2 }, "water"], [{ hp: 0 }, "water"]]) {
    let from = null;
    const r = meet({ mine: "pb-139", theirs: "pb-061", setup: (f, { st, foe }) => { if (st.duel && from === null) from = f; if (from !== null && f === from + 12) Object.assign(foe, cut); } });
    const [end] = r.of("DUEL_END");
    assert.ok(end && end.f <= from + 14, JSON.stringify(cut)); assert.equal(end.winner, winner);
  }
  // Nothing is left standing in the field afterwards, whatever the ending was.
  const r = meet({ mine: "pb-138", theirs: "pb-061", frames: 300 });
  assert.equal(r.st.duel, null); assert.ok(!r.st.projectiles.some((shot) => shot.held)); assert.equal(r.st.beams.length, 0);
  assert.equal(r.me.playOut, 0); assert.equal(r.foe.playOut, 0);
});

/** The ways a move is shown in that go straight across, or [null] when it has only one. */
const straight = (id) => (WAYS[id] ? Object.keys(WAYS[id]).filter((way) => WAYS[id][way] === 1) : [null]);
test("leaves, petals and vines burn in a flame and in front of a fireball; the fire goes on", () => {
  for (const by of ["player", "rival"]) for (const leaf of Object.keys(LEAVES)) for (const way of straight(leaf)) for (const order of ["leaf", "fire"]) {
    const as = way ? { [leaf]: way } : {}, r = order === "leaf" ? meet({ mine: leaf, theirs: "pb-061", by, as }) : meet({ mine: "pb-061", theirs: leaf, by, as });
    const burnt = r.of("LEAF_BURN"), name = `${leaf} ${way} by ${by}, ${order} first`;
    assert.ok(burnt.length > 0, name); assert.equal(burnt[0].leaf, LEAVES[leaf]);
    assert.equal((order === "leaf" ? r.theirsTook : r.mineTook).length, 0, `${name}: no leaf comes through`);
    assert.ok((order === "leaf" ? r.mineTook : r.theirsTook).length >= 3, `${name}: the flame burns as long as ever`);
    if (["STORM", "PETALS"].includes(LEAVES[leaf])) assert.ok(burnt.length === 1 && burnt[0].whole, `${name}: one whirl, one fire`);
  }
  const ball = meet({ mine: "pb-020", theirs: "pb-223", late: 26, gap: 260, as: { "pb-020": "trio" } });
  assert.ok(ball.of("LEAF_BURN").length >= 2, "a fireball burns every leaf in its way"); assert.ok(ball.theirsTook.length > 0, "and still arrives");
});

test("two fast shots do not jump through each other", () => {
  const at = (x, vx, y = 0) => ({ x, y, vx, vy: 0 });
  assert.equal(sweptGap(at(20, 2600), at(-20, -2600), 1 / 60), 0, "they crossed within the step");
  assert.ok(sweptGap(at(20, 2600), at(200, -100), 1 / 60) > 150);
  assert.equal(sweptGap(at(20, 2600, 50), at(-20, -2600), 1 / 60), 50);
  assert.equal(segmentGap(0, 0, 10, 0, 5, -5, 5, 5).gap, 0); assert.equal(segmentGap(0, 0, 10, 0, 12, 0, 20, 0).gap, 2); assert.equal(segmentGap(0, 0, 10, 0, 0, 3, 10, 3).gap, 3);
  // The fastest vine against a fireball: 3200 px/s and more between them.
  for (let gap = 180; gap <= 300; gap += 17) {
    const shot = (st, over) => st.projectiles.push({ id: 90000 + st.projectiles.length, life: 0, hp: 0, dead: false, hits: new Set(), range: 900, travelled: 0, pierce: 0, damage: 1, radius: 12, burstIndex: 0, ...over });
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", controlMode: "MANUAL", seed: 5, relayRules: "pb" });
    for (let i = 0; i < 200; i++) sim.step({});
    const st = sim.getState(); st.reviewPuppetRivals = true; st.projectiles.length = 0; st.player.x = 300; st.rivals[0].x = 900; sim.drainEvents();
    shot(st, { owner: "player", casterId: st.player.id, moveId: "pb-115", actionId: 90001, x: 600 - gap / 2, y: 300, vx: 3200, vy: 0, arenaElement: "nature" });
    shot(st, { owner: "rival", casterId: st.rivals[0].id, moveId: "pb-020", actionId: 90002, x: 600 + gap / 2, y: 300, vx: -1500, vy: 0, arenaElement: "fire" });
    const events = []; for (let i = 0; i < 8; i++) { sim.step({}); events.push(...sim.drainEvents()); }
    assert.ok(events.some((e) => e.kind === "LEAF_BURN"), `${gap} px apart`);
    assert.ok(st.projectiles.some((p) => p.moveId === "pb-020"), "the fire flies on");
  }
});

test("gatekeeper fights keep their rules", () => {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard", controlMode: "MANUAL", seed: 5, relayRules: "pb",
    relayArenaId: "field_bm02_01", relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6) });
  const st = sim.getState(); for (let i = 0; i < 400; i++) sim.step({});
  const events = []; st.reviewPuppetRivals = true;
  sim.internals.beginCast(st.player, "pb-061", st.rivals[0].x, st.rivals[0].y); sim.internals.beginCast(st.rivals[0], "pb-139", st.player.x, st.player.y);
  for (let i = 0; i < 200; i++) { sim.step({}); events.push(...sim.drainEvents()); }
  assert.ok(!events.some((e) => e.type === "REACTION"));
});

test("two devices see the same winner and end the match alike", async () => {
  assert.ok(ARENA_NET_VERSION >= 11, "a build without reactions is not paired with one that has them");
  const wet = ["pb-139", "pb-138", "pb-309", "pb-241"], hot = ["pb-061", "pb-067", "pb-066", "pb-100"];
  const ids = [["relay-species-214", "relay-species-047", "relay-species-042"], ["relay-species-043", "relay-species-217", "relay-species-113"]]; // partners that can carry them
  let both = 0, alone = 0;
  await Promise.all([5, 6, 8, 11].map(async (seed) => {
    const match = await arenaDuel({ seed, teams: ids, cfg: [wet, hot].map((moves, i) => ({ relayLoadouts: Object.fromEntries(ids[i].map((id) => [id, moves])) })) });
    await match.meet(); await match.ready(); await match.play();
    const [a, b] = match.sides, ends = (me) => me.events.filter((e) => e.type === "REACTION" && e.kind === "DUEL_END");
    assert.ok(a.result && b.result, `seed ${seed} ends`); assert.ok(sameEnd(a, b), `seed ${seed}: one result`);
    // The same push, told on both devices within half a second: the same side wins it.
    const others = ends(b);
    for (const mine of ends(a)) {
      const i = others.findIndex((e) => Math.abs(e.t - mine.t) < 0.5);
      if (i < 0) { alone++; continue; }
      const [theirs] = others.splice(i, 1); both++; assert.equal(theirs.winner, mine.winner, `seed ${seed} at ${mine.t}`);
    }
    alone += others.length;
  }));
  assert.ok(both >= 15, `the two teams do meet head on (${both})`); assert.ok(alone <= both * 0.2, `${alone} pushes seen on one device only, ${both} on both`);
});

test("casts are counted alike on both devices, also one the other device does not play", () => {
  const mine = createCastLedger(3), theirs = createCastLedger(3);
  for (const act of [11, 12]) mine.note(0, act);
  theirs.note(1, null); theirs.note(1, 71); // the first one never played there
  assert.deepEqual(mine.nameOf(12), [0, 2]); assert.equal(theirs.actionOf(1, 2), 71); assert.equal(theirs.actionOf(1, 1), null);
  for (const act of [13, 14, 15]) mine.note(0, act);
  assert.equal(mine.nameOf(12), null, "long ago"); assert.deepEqual(mine.nameOf(15), [0, 5]); assert.equal(mine.nameOf(99), null);
});

test("who throws leaves into a flame gets most of the move back, and a computer player waits for the flame to end", () => {
  for (const by of ["player", "rival"]) {
    let last = 100, rise = 0;
    const burnt = meet({ mine: "pb-160", theirs: "pb-061", by, frames: 90, as: { "pb-160": "ring" }, setup: (f, { me }) => { rise = Math.max(rise, me.energy - last); last = me.energy; } }), landed = meet({ mine: "pb-160", theirs: "pb-211", by, late: 85, frames: 90 });
    assert.equal(burnt.of("LEAF_BURN").length, 1);
    assert.ok(landed.me.cooldowns["pb-160"] - burnt.me.cooldowns["pb-160"] > 4, `${by}: ${burnt.me.cooldowns["pb-160"]} left, ${landed.me.cooldowns["pb-160"]} when it lands`);
    assert.ok(rise > 15, `${by}: ${rise} energy back at once`);
  }
  let seen = 0;
  const asked = meet({ mine: "pb-061", theirs: "pb-211", late: 200, frames: 170, as: { "pb-160": "ring" }, setup: (f, { sim, st, me, foe }) => {
    const flame = me.cast?.moveId === "pb-061" || st.beams.some((beam) => beam.casterId === me.id && !beam.dead);
    seen += flame; assert.equal(sim.internals.reactions.wasted(me, foe, "pb-160"), false, "nobody breathes fire at the one who does");
    assert.equal(sim.internals.reactions.wasted(foe, me, "pb-160"), flame, `step ${f}`); assert.equal(sim.internals.reactions.wasted(foe, me, "pb-139"), false, "only leaves wait");
  } });
  assert.ok(asked && seen > 40);
});

// ---------------------------------------------------------------- what is seen
/** Plays a show without a browser: which parts it asks for in every frame, and what is left at its end. */
function play(seconds, still, each) {
  const heroes = [], frames = [], dt = 1 / 60;
  const show = createReactionShow((life, draw) => heroes.push({ life, draw, age: 0 }), { still });
  for (let f = 0; f < seconds * 60; f++) {
    each(show, f);
    const parts = [], g = { part: (pack, clip, phase, x, y, o = {}) => { parts.push({ pack, clip, phase, x, y, ...o }); return true; } };
    for (const h of [...heroes]) { h.age += dt; if (h.age >= h.life) heroes.splice(heroes.indexOf(h), 1); else h.draw(h, h.age / h.life, dt, g); }
    frames.push(parts);
  }
  return { frames, left: heroes.length, most: Math.max(...frames.map((parts) => parts.length)) };
}
const LEAF = { x: 300, y: 200, floor: 232, vx: 500, vy: 0, actionId: 7, moveId: "pb-223", leaf: "LEAF" };

test("steam and burning end by themselves, stay inside a phone's budget, and use only parts that exist", () => {
  const packs = new Map(), clips = (pack) => { if (!packs.has(pack)) packs.set(pack, JSON.parse(fs.readFileSync(`assets/production/data-arena/pb-pixel-parts/${pack}.json`, "utf8")).clips); return packs.get(pack); };
  const shows = {
    duel: (show, f) => { if (f === 0) show.duel({ head: () => (now < 66 ? { x: 300, y: 200, floor: 222, ax: 1, ay: 0 } : null) }); now = f; if (f === 66) show.over({ x: 280, y: 200, floor: 222, ax: 1, ay: 0, winner: "fire" }); },
    even: (show, f) => { if (f === 0) show.over({ x: 280, y: 200, floor: 222, ax: 0, ay: 1, winner: null }); },
    steam: (show, f) => { if (f === 0) show.steam({ x: 280, y: 200, size: 1 }); },
    leaves: (show, f) => { if (f < 30 && f % 6 === 0) show.burn({ ...LEAF, burstIndex: f / 6 }); },
    storm: (show, f) => { if (f === 0) show.burn({ ...LEAF, leaf: "STORM", whole: true }); },
    petals: (show, f) => { if (f === 0) show.burn({ ...LEAF, leaf: "PETALS", whole: true }); },
    vine: (show, f) => { if (f === 0) show.burn({ ...LEAF, leaf: "VINE", moveId: "pb-115" }); },
    whip: (show, f) => { if (f === 0) show.burn({ ...LEAF, leaf: "VINE", moveId: "pb-307" }); }
  };
  let now = 0;
  for (const [name, each] of Object.entries(shows)) {
    const full = play(4, false, each), calm = play(4, true, each);
    assert.ok(full.frames[2].length && calm.frames[2].length, `${name} is seen at once`);
    assert.equal(full.left + calm.left, 0, `${name} cleans up`);
    assert.ok(full.most <= 48, `${name}: ${full.most} pictures`); assert.ok(calm.most < full.most, `${name}: less motion is less`);
    for (const { pack, clip, phase, x, y, scale = 1 } of full.frames.flat()) assert.ok(clips(pack)[clip] && [phase, x, y, scale].every(Number.isFinite) && phase >= 0, `${name} ${pack}/${clip}`);
  }
});

test("a stream keeps running on the spot while it is held; the beaten one runs dry, the burnt one is not drawn", () => {
  for (const [move, clock] of Object.entries(STREAM_CLOCK)) {
    assert.ok(move in WATER_STREAM || FIRE_STREAM[move] > 0 || ICE_STREAM[move] > 0, move); assert.ok(clock.letGo >= clock.hold, move);
    const h = { age: 0.2, life: 1.4 }; let back = 0;
    for (let f = 0; f < 90; f++) { const was = h.age; h.age += 1 / 60; meetClock(h, "held", clock); assert.ok(h.age <= clock.hold); if (h.age < was) back++; }
    assert.ok(back > 0, `${move} goes round`);
    const won = { ...h }; meetClock(won, null, clock); assert.equal(won.age, h.age);
    meetClock(h, "over", clock); assert.ok(h.age >= clock.letGo && !h.mute);
  }
  const ash = { age: 0.3, life: 1.25 }; meetClock(ash, "burnt", { hold: Infinity });
  assert.ok(ash.mute && ash.age < ash.life && ash.age > ash.life - 0.05, "its script still runs to its end and lets go of what it holds");
  NO_INK.top.poly([1, 2]).fill({ color: 1 }).stroke({}); NO_INK.part("a", "b", 0); // takes everything
  assert.deepEqual([0, 0.3, 0.6].map((q) => burnTint(q) > 0 && burnTint(q) <= 0xffffff), [true, true, true]); assert.equal(burnTint(0), 0xffffff);
});

test("steam and fire are heard with the sounds the fight already has", () => {
  assert.deepEqual([{ kind: "DUEL_START" }, { kind: "DUEL_END" }, { kind: "STEAM" }, { kind: "LEAF_BURN" }, { kind: "LEAF_BURN", whole: true }].map((e) => fightSoundOf({ type: "REACTION", ...e })), ["steam", "steam", "steam", "burn", "boom"]);
});

test("every storm of leaves is drawn, also after one whose caster had no name yet", () => {
  const heroes = [], storm = createMoveActEffects((life, draw) => heroes.push({ life, draw, age: 0 }), moveShow)["pb-160"];
  const at = (named) => () => ({ x: 100, y: 100, footY: 130, ...named }), foe = () => ({ x: 300, y: 100, footY: 130 });
  for (const [i, named] of [null, { casterId: 3, actionId: 11 }, { casterId: 3, actionId: 12 }].entries()) {
    if (named) storm.cast({ follow: at(named), foe, angle: 0, windup: 0.3 });
    const before = heroes.length;
    storm.release({ follow: at(null), foe, angle: 0 });
    assert.equal(heroes.length - before, 1, `storm ${i + 1}`);
  }
});

test("the picture of the stream that wins lasts as long as the stream", () => {
  for (const met of [0.05, 0.3, 0.6]) for (const push of [20, 47, 80]) {
    const beam = { t: 0, duration: 1.1 }, h = { age: 0, life: beam.duration + 0.05 }, look = { hold: beam.duration - 0.1, at: () => beam.t }; let f = 0;
    for (; beam.t < beam.duration; f++) {
      const held = f >= met * 60 && f < met * 60 + push; if (!held) beam.t += 1 / 60;
      h.age += 1 / 60; meetClock(h, held ? "held" : null, look); assert.ok(h.age < h.life, `met ${met}, push ${push}: gone at step ${f}`);
    }
    assert.ok(h.life - h.age < 0.1, "and no longer");
  }
});

test("a fireball that pushes against water is there until the push is over, and ends as it always does", () => {
  const play = (name, push, from = 6) => {
    const heroes = [], drawn = []; let now = null, beam = 0; const last = 0.68, ink = new Proxy({}, { get: () => (drawn.push("ink"), () => NO_INK) }), g = { part: (pack, clip) => drawn.push(`${pack}/${clip}`), top: ink, under: ink };
    const live = (life, draw) => { heroes.push({ age: 0, life, draw }); return true; }, me = { x: 300, y: 300, footY: 334, casterId: "a", actionId: 1 };
    const script = createCardScripts({ live, moveShow: () => (play.show ??= { name, side: 1 }), cards: { "pb-067": SHOT_CARDS["pb-067"] } })["pb-067"]; play.show = { name, side: 1 };
    const alive = () => beam < last, event = { follow: () => me, foe: () => ({ x: 520, y: 300, footY: 334 }), angle: 0, windup: 0.2 };
    const frames = []; script.cast(event); let started = -1;
    for (let f = 0; f < 200; f++) {
      if (f === 12) { script.release(event); script.beam({ followStart: () => ({ x: 320, y: 300 }), followEnd: () => (alive() ? { x: 500, y: 300 } : null), durationSec: last, meet: { now: () => now, hold: 0.58, at: () => beam } }); started = f; }
      const k = f - 12; now = started >= 0 && k >= from && k < from + push ? "held" : null; if (started >= 0 && now == null) beam += 1 / 60;
      drawn.length = 0; for (const h of heroes) { h.age += 1 / 60; h.draw(h, h.age / h.life, 1 / 60, g); }
      if (started >= 0 && alive()) frames.push({ held: now === "held", parts: drawn.length, ends: drawn.filter((d) => /flare-burst|funnel-front/.test(d)).length });
    }
    return frames;
  };
  for (const name of ["ragegrind", "ragetwist", "rageslam"]) for (const from of [4, 14, 26]) {
    const free = play(name, 0).filter((f) => !f.parts).length, met = play(name, 50, from);
    assert.equal(met.filter((f) => f.held).length, 50); assert.ok(met.every((f) => !f.held || f.parts > 0), `${name} from ${from}: nothing to see in the push`);
    assert.ok(met.filter((f) => !f.parts).length <= free, `${name} from ${from}: gone after the push`);
    if (from < 14 && name !== "ragetwist") assert.ok(met.every((f) => !f.held || !f.ends) && met.some((f) => !f.held && f.ends), `${name} bursts when the push is over`);
  }
});
