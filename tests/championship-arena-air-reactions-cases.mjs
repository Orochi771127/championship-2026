// Wind, the mind, and wood that meets water (3v3, Owner 2026-12-29). The first half: championship-arena-move-reactions-cases.mjs.
import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { AIR_WORDS, CATCHABLE, GAS, GUSTS, LOG, MIND, MINDS, SPORES, gustResult } from "../src/championship/modes/dataArena/dataArenaAirReactions.js";
import { LEAVES, movePower } from "../src/championship/modes/dataArena/dataArenaReactions.js";
import { pb324Move } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";
import { createAirShow } from "../src/championship/presentation/dataArena/dataArenaAirShow.js";
import { fightSoundOf } from "../src/championship/presentation/dataArena/dataArenaFightSounds.js";
import { arenaDuel, sameEnd } from "./lib/arenaDuel.mjs";
import { meet } from "./lib/arenaMeeting.mjs";

const SIDES = ["player", "rival"], EIGHT = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
const AS = { "pb-115": "vinelash", "pb-307": "lash", "pb-199": "petalcards", "pb-160": "ring", "pb-035": "scalechime" }; // the ways of showing in which these cross the floor
const aimOf = (by, angle) => (by === "player" ? angle : angle + Math.PI), OPEN = [430, 400];
/** What one blow is worth, without the extra that any hit on somebody who is casting gets. */
const blow = (hits) => Math.min(...hits.map((e) => e.amount));

test("every move named here exists and hits like the rest of the table says", () => {
  for (const id of [...GUSTS, ...SPORES, ...GAS, ...MINDS, LOG, ...Object.keys(CATCHABLE)]) assert.ok(pb324Move(id), id);
  for (const id of Object.keys(CATCHABLE)) assert.ok(!GUSTS.includes(id) && !MINDS.includes(id), id);
  assert.equal(gustResult(50, 40), "OUT"); assert.equal(gustResult(48, 40), "FAN"); assert.equal(gustResult(20, 90), "FAN");
});

test("wind carries leaves off, from either side and in all eight directions, the way the wind blows", () => {
  for (const by of SIDES) for (const angle of EIGHT) {
    const m = meet({ mine: "pb-004", theirs: "pb-171", late: 14, by, angle, at: OPEN, frames: 110 }), blown = m.of("BLOWN"), name = `${by} ${angle.toFixed(2)}`;
    assert.ok(blown.length, name);
    for (const e of blown) { assert.equal(e.leaf, "LEAF"); assert.equal(e.wet, false); assert.ok(e.dirX * Math.cos(aimOf(by, angle)) + e.dirY * Math.sin(aimOf(by, angle)) > 0.8, `${name}: ${e.dirX} ${e.dirY}`); }
  }
});

test("a gust puts a weaker flame out and feeds a stronger one, and adds no damage", () => {
  let fanned = 0, out = 0;
  for (const by of SIDES) for (const wind of GUSTS) for (const fire of ["pb-061", "pb-067", "pb-100"]) {
    const m = meet({ mine: wind, theirs: fire, by, frames: 200 }), should = gustResult(movePower(wind), movePower(fire));
    assert.equal(m.of(should === "OUT" ? "FANNED" : "SNUFFED").length, 0, `${wind} ${fire} ${by}`);
    fanned += m.of("FANNED").length; out += m.of("SNUFFED").length;
    const alone = meet({ mine: wind, theirs: fire, by, late: -300, frames: 200 });
    assert.ok(alone.mineTook.length && m.mineTook.length <= alone.mineTook.length, `${wind} ${fire} ${by}: no more hits`);
    if (m.mineTook.length > 2) assert.ok(Math.abs(blow(m.mineTook) - blow(alone.mineTook)) < 0.01, `${wind} ${fire} ${by}: ${blow(m.mineTook)}, alone ${blow(alone.mineTook)}`);
  }
  assert.ok(fanned > 0 && out > 0, `${fanned} fed, ${out} put out`);
});

test("a whirl clears gas before it has closed over anyone", () => {
  for (const by of SIDES) for (const gas of GAS) {
    const m = meet({ mine: "pb-137", theirs: gas, by, late: -20, frames: 200 }), blown = m.of("BLOWN");
    assert.ok(blown.every((e) => e.leaf === "GAS" && e.radius > 0)); assert.ok(blown.length <= 1, "once");
  }
  assert.ok(GAS.some((gas) => [-40, -20, 0, 20].some((late) => meet({ mine: "pb-137", theirs: gas, late, frames: 200 }).of("BLOWN").length)));
});

test("a mind holds what comes near and throws the very same thing back, as hard as it was thrown", () => {
  for (const by of SIDES) for (const angle of EIGHT) {
    const shots = [];
    const m = meet({ mine: "pb-086", theirs: "pb-202", late: -14, by, angle, at: OPEN, frames: 160, setup: (f, { st }) => { for (const s of st.projectiles) if (!shots.includes(s)) shots.push(s); } });
    const name = `${by} ${angle.toFixed(2)}`, seized = m.of("SEIZED"), back = m.of("RETURNED");
    assert.ok(seized.length >= 1 && seized.length <= MIND.most, name); assert.equal(back.length, seized.length, name);
    assert.ok(seized.every((e) => e.look === "NEEDLE"));
    for (const e of back) {
      const was = shots.find((s) => s.id === seized.find((one) => one.x === e.x && one.y === e.y)?.shotId), now = shots.find((s) => s.id === e.shotId);
      assert.ok(was && now, name); assert.equal(now.damage, was.damage, `${name}: the same force`); assert.equal(now.casterId, m.me.id); assert.notEqual(now.owner, was.owner);
      assert.ok(Math.cos(e.angle - aimOf(by, angle)) > 0.6, `${name}: back at who threw it`);
    }
    assert.ok(back.every((e, i) => e.order === i && Math.abs(e.delay - i * MIND.next) < 1e-9));
  }
});

test("a mind that is struck lets go; nothing hangs in the air afterwards", () => {
  for (const by of SIDES) {
    let hit = false;
    const m = meet({ mine: "pb-086", theirs: "pb-202", late: -14, by, frames: 160, setup: (f, { st, me }) => {
      if (!hit && st.projectiles.some((s) => s.seized)) { hit = true; me.cast = null; me.hitstun = 0.4; }
    } });
    assert.ok(hit && m.of("DROPPED").length >= 1, by); assert.equal(m.of("RETURNED").length, 0, by);
    assert.ok(!m.st.projectiles.some((s) => s.seized && !s.dead), by);
  }
});

test("rays, sounds and streams are not things a mind can take hold of", () => {
  for (const id of ["pb-030", "pb-120", "pb-146", "pb-102", "pb-233", "pb-312", "pb-061", "pb-139"]) {
    const m = meet({ mine: "pb-118", theirs: id, late: 0, frames: 140 });
    assert.equal(m.of("SEIZED").filter((e) => !e.basic).length, 0, id);
  }
});

test("a vine and a great log drink the jet, leaves and petals are swept along by it", () => {
  for (const by of SIDES) for (const wood of ["pb-115", "pb-307", LOG]) {
    const m = meet({ mine: "pb-139", theirs: wood, by, frames: 160, as: AS }), drunk = m.of("DRINK");
    assert.equal(drunk.length, 1, `${wood} ${by}`); assert.equal(drunk[0].log, wood === LOG); assert.equal(drunk[0].waterCaster, m.me.id);
    assert.ok(!m.st.beams.some((b) => b.moveId === "pb-139" && !b.dead && b.casterId === m.me.id && m.events.at(-1).f < drunk[0].f + 5));
  }
  let washed = 0;
  for (const by of SIDES) for (const leaf of ["pb-171", "pb-223", "pb-199"]) for (const late of [0, 20]) {
    const blown = meet({ mine: "pb-139", theirs: leaf, by, late, frames: 160, as: AS }).of("BLOWN"); washed += blown.length;
    assert.ok(blown.every((e) => e.wet && LEAVES[e.moveId]), leaf);
  }
  assert.ok(washed >= 4, `${washed} washed away`);
});

test("wood that drank strikes no harder than wood that did not", () => {
  for (const by of SIDES) for (const wood of ["pb-115", LOG]) {
    const wet = meet({ mine: "pb-139", theirs: wood, by, frames: 160, as: AS }), dry = meet({ mine: "pb-139", theirs: wood, by, late: -300, frames: 160, as: AS });
    assert.equal(wet.of("DRINK").length, 1); assert.equal(dry.of("DRINK").length, 0);
    assert.ok(wet.mineTook.length > 0 && wet.mineTook.length <= dry.mineTook.length, `${wood} ${by} still lands, no more often`);
    assert.ok(blow(wet.mineTook) <= blow(dry.mineTook) * (wood === LOG ? 1.21 : 1) + 0.01, `${wood} ${by}: ${blow(wet.mineTook)} wet, ${blow(dry.mineTook)} dry`); // the log strikes once, so its one blow may be the one on somebody casting
  }
});

test("gatekeeper fights keep their rules: no wind, no mind, no thirst", () => {
  for (const [mine, theirs] of [["pb-137", "pb-171"], ["pb-086", "pb-202"], ["pb-139", "pb-115"]]) {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard", controlMode: "MANUAL", seed: 5, relayRules: "pb",
      relayArenaId: "field_bm02_01", relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6) });
    const st = sim.getState(), events = []; for (let i = 0; i < 400; i++) sim.step({});
    st.reviewPuppetRivals = true;
    sim.internals.beginCast(st.player, mine, st.rivals[0].x, st.rivals[0].y); sim.internals.beginCast(st.rivals[0], theirs, st.player.x, st.player.y);
    for (let i = 0; i < 200; i++) { sim.step({}); events.push(...sim.drainEvents()); }
    assert.ok(!events.some((e) => e.type === "REACTION"), `${mine} ${theirs}`);
  }
});

test("two devices see the same things happen and end the match alike", async () => {
  const ids = [["relay-species-161", "relay-species-144", "relay-species-077"], ["relay-species-044", "relay-species-111", "relay-species-122"]]; // partners that can carry them
  const moves = [[["pb-137", "pb-004", "pb-138", "pb-241"], ["pb-137", "pb-004", "pb-224"], ["pb-118", "pb-215", "pb-216", "pb-253"]], [["pb-171", "pb-115", "pb-160", "pb-199"], ["pb-223", "pb-115", "pb-206", "pb-199"], ["pb-171", "pb-223", "pb-206", "pb-199"]]];
  const KINDS = ["BLOWN", "SEIZED", "DRINK", "FANNED", "SNUFFED"];
  let both = 0, alone = 0;
  await Promise.all([5, 6, 8].map(async (seed) => {
    const match = await arenaDuel({ seed, teams: ids, cfg: ids.map((team, i) => ({ relayLoadouts: Object.fromEntries(team.map((id, k) => [id, moves[i][k]])) })) });
    await match.meet(); await match.ready(); await match.play();
    const [a, b] = match.sides, told = (me) => me.events.filter((e) => e.type === "REACTION" && KINDS.includes(e.kind) && !e.basic);
    assert.ok(a.result && b.result, `seed ${seed} ends`); assert.ok(sameEnd(a, b), `seed ${seed}: one result`);
    const others = told(b);
    for (const mine of told(a)) { const i = others.findIndex((e) => e.kind === mine.kind && e.moveId === mine.moveId && Math.abs(e.wall - mine.wall) < 0.6); if (i < 0) alone++; else { others.splice(i, 1); both++; } }
    alone += others.length;
  }));
  assert.ok(both >= 5, `${both} seen on both`); assert.ok(alone <= both * 0.35, `${alone} seen on one device only, ${both} on both`);
});

// ---------------------------------------------------------------- what is seen and heard
function play(seconds, still, start) {
  const heroes = [], frames = [], dt = 1 / 60, show = createAirShow((life, draw) => heroes.push({ life, draw, age: 0 }), { still });
  start(show);
  for (let f = 0; f < seconds * 60; f++) {
    const parts = [], g = { part: (pack, clip, phase, x, y, o = {}) => { parts.push({ pack, clip, phase, x, y, ...o }); return true; } };
    for (const h of [...heroes]) { h.age += dt; if (h.age >= h.life) heroes.splice(heroes.indexOf(h), 1); else h.draw(h, h.age / h.life, dt, g); }
    frames.push(parts);
  }
  return { frames, left: heroes.length, most: Math.max(...frames.map((parts) => parts.length)) };
}

test("the pictures end by themselves, stay inside a phone's budget, and use only parts that exist", () => {
  const packs = new Map(), clips = (pack) => { if (!packs.has(pack)) packs.set(pack, JSON.parse(fs.readFileSync(`assets/production/data-arena/pb-pixel-parts/${pack}.json`, "utf8")).clips); return packs.get(pack); };
  const at = { x: 300, y: 200, floor: 232, dirX: 1, dirY: 0, actionId: 7, burstIndex: 0 }, away = (n) => { let i = 0; return () => (i++ < n ? { x: 300 + i * 6, y: 200 } : null); };
  const shows = { gone: (s) => s.dropped(at), drink: (s) => s.drink({ ...at, mouth: { x: 100, y: 200 }, follow: away(60) }), fanned: (s) => s.fanned({ ...at, follow: away(40) }), snuffed: (s) => s.snuffed({ ...at, mouth: { x: 420, y: 200 } }),
    ...Object.fromEntries(["LEAF", "STORM", "PETALS", "SPORE", "GAS"].map((leaf) => [`blown ${leaf}`, (s) => s.blown({ ...at, leaf, whole: leaf !== "LEAF", radius: 60 })])),
    ...Object.fromEntries([...new Set(Object.values(CATCHABLE)), "DROP", "ICE"].flatMap((look) => [[`seized ${look}`, (s) => s.seized({ ...at, look, follow: away(50) })], [`returned ${look}`, (s) => s.returned({ ...at, look, angle: 1, delay: 0.1, follow: away(30) })]])) };
  for (const [name, start] of Object.entries(shows)) {
    const full = play(5, false, start), calm = play(5, true, start);
    assert.ok(full.frames.slice(0, 12).some((p) => p.length), `${name} is seen`);
    assert.equal(full.left + calm.left, 0, `${name} cleans up`); assert.ok(full.most <= 56, `${name}: ${full.most} pictures`); assert.ok(calm.most <= full.most, `${name}: less motion is not more`);
    for (const { pack, clip, phase, x, y, scale = 1 } of full.frames.flat()) assert.ok(clips(pack)?.[clip] && [phase, x, y, scale].every(Number.isFinite) && phase >= 0, `${name} ${pack}/${clip} ${phase}`);
  }
});

test("each is heard with a sound the fight already has, and the words are the ones two devices know", () => {
  const heard = (e) => fightSoundOf({ type: "REACTION", ...e });
  assert.deepEqual([{ kind: "BLOWN", whole: true }, { kind: "BLOWN", wet: true }, { kind: "FANNED" }, { kind: "RETURNED", order: 0 }, { kind: "DRINK" }, { kind: "SEIZED" }, { kind: "RETURNED", order: 2 }].map(heard), ["twister", "splash", "burn", "riposte", "root", null, null]);
  assert.ok(heard({ kind: "SNUFFED" }));
  const taken = [...fs.readFileSync("src/championship/modes/dataArena/dataArenaReactions.js", "utf8").matchAll(/say\('(.)'/g)].map((m) => m[1]);
  assert.ok(taken.length >= 6 && AIR_WORDS.every((word) => !taken.includes(word)), "no word means two things"); assert.equal(new Set(AIR_WORDS).size, 5);
});
