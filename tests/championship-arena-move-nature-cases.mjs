// Ice melts in a flame, lightning runs along water and stops at stone, light cannons blow stone apart, and only what is seen to touch reacts (3v3, Owner 2026-12-29).
import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { CANNONS, CONDUCT, ICE_STREAM, LEAVES, PILLARS, STONE, WATER_STREAM, WAYS, streamDuelResult } from "../src/championship/modes/dataArena/dataArenaReactions.js";
import { MOVE_SHOWS, TURN_NAMES, moveShow, openMoveShows, resetMoveShows, showAt } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";
import { MEETING_PACKS, createReactionShow } from "../src/championship/presentation/dataArena/dataArenaReactionShow.js";
import { fightSoundOf } from "../src/championship/presentation/dataArena/dataArenaFightSounds.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";
import { arenaDuel } from "./lib/arenaDuel.mjs";
import { meet } from "./lib/arenaMeeting.mjs";

const SIDES = ["player", "rival"], sum = (list) => list.reduce((n, e) => n + e.amount, 0);
const ways = (id, want) => Object.keys(WAYS[id] ?? {}).filter((way) => WAYS[id][way] === want);
const BOLTS = { "pb-300": "boltlance", "pb-296": "cagebars", "pb-080": "grow", "pb-317": null };

// ---------------------------------------------------------------- only what is seen to touch
test("the rules and the picture name the same way, for every move that has several", () => {
  for (const [id, own] of Object.entries(WAYS)) assert.deepEqual(Object.keys(own), [...(MOVE_SHOWS[id]?.shows ?? TURN_NAMES[id])], id);
  for (const id of [...Object.keys(LEAVES), ...Object.keys(BOLTS), ...Object.keys(PILLARS), ...CANNONS]) assert.ok(id in WAYS || !MOVE_SHOWS[id], `${id} is shown in several ways: which of them touch?`);
  // The fight counts its own casts, and the picture asks it: five in a row, never the same twice running.
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", controlMode: "MANUAL", seed: 5, relayRules: "pb" }), st = sim.getState(), seen = [];
  for (let i = 0; i < 200; i++) sim.step({});
  openMoveShows(null, (actionId) => st.shows?.get(actionId) ?? null);
  for (let i = 0; i < 5; i++) {
    Object.assign(st.player, { cast: null, recovery: 0, cooldowns: {}, energy: 100, playOut: 0, followThrough: 0 });
    assert.ok(sim.internals.beginCast(st.player, "pb-160", st.rivals[0].x, st.rivals[0].y));
    const { actionId } = st.player.cast, name = st.shows.get(actionId); seen.push(name);
    assert.equal(name, showAt("pb-160", i)); assert.equal(moveShow("pb-160", st.player.id, actionId).name, name);
  }
  // Online: a cast that was told but not played here is counted as well, or every later one is shown another way than on the other device.
  sim.internals.reactions.missed(st.player, "pb-160"); Object.assign(st.player, { cast: null, recovery: 0, cooldowns: {}, energy: 100, playOut: 0, followThrough: 0 });
  assert.ok(sim.internals.beginCast(st.player, "pb-160", st.rivals[0].x, st.rivals[0].y)); assert.equal(st.shows.get(st.player.cast.actionId), showAt("pb-160", 6));
  resetMoveShows();
  assert.ok(new Set(seen).size === 3 && seen.every((name, i) => name !== seen[i - 1]), seen.join());
});

test("leaves that fall from the sky and vines from below the floor never touch the flame: they hit as ever", () => {
  let tried = 0;
  for (const by of SIDES) for (const leaf of Object.keys(LEAVES)) for (const way of ways(leaf, 0)) for (const late of [-12, 0, 12]) {
    const r = meet({ mine: leaf, theirs: "pb-061", by, late, as: { [leaf]: way } }); tried++;
    assert.equal(r.of("LEAF_BURN").length, 0, `${leaf} ${way}`); assert.ok(r.theirsTook.length > 0, `${leaf} ${way} by ${by}, ${late}: it lands`);
  }
  assert.ok(tried >= 24, `${tried}`);
});

test("a storm that burns gives back only what has not struck yet", () => {
  const way = ways("pb-160", 1)[0], back = (late) => {
    const wait = [], r = meet({ mine: "pb-160", theirs: "pb-061", late, as: { "pb-160": way }, setup: (f, { me }) => wait.push(me.cooldowns["pb-160"] ?? 0) }), [burn] = r.of("LEAF_BURN");
    return burn && { landed: r.theirsTook.filter((e) => e.f <= burn.f).length, gave: wait[burn.f] - wait[burn.f + 1] - 1 / 60 };
  };
  const seen = [0, 6, 12, 30, 36, 40, 42, 44, 46, 48].map(back).filter(Boolean);
  const whole = seen.filter((one) => one.landed === 0), late = seen.filter((one) => one.landed >= 3);
  assert.ok(whole.length && late.length, JSON.stringify(seen)); assert.ok(Math.max(...late.map((one) => one.gave)) < Math.min(...whole.map((one) => one.gave)) * 0.6, JSON.stringify(seen));
});

// ---------------------------------------------------------------- ice and fire
test("ice melts: the flame wins unless the ice is far stronger, and has little left afterwards", () => {
  assert.equal(streamDuelResult("pb-113", "pb-061").winner, "fire"); assert.equal(streamDuelResult("pb-143", "pb-100").winner, "fire");
  for (const by of SIDES) for (const [ice, fire, winner] of [["pb-143", "pb-100", "fire"], ["pb-143", "pb-066", "fire"], ["pb-113", "pb-061", "fire"], ["pb-113", "pb-066", "fire"], ["pb-143", "pb-061", null], ["pb-143", "pb-067", null]]) for (const first of ["ice", "fire"]) {
    let r = null; // who fires a little later answers from its own mouth: some moment has to bring them together
    for (const late of [0, 12, -12, 24, -24]) { r = first === "ice" ? meet({ mine: ice, theirs: fire, by, late }) : meet({ mine: fire, theirs: ice, by, late }); if (r.of("DUEL_START").length) break; }
    const name = `${ice} ${fire} by ${by}, ${first} named first`;
    const [start] = r.of("DUEL_START"), [end] = r.of("DUEL_END"), cold = first === "ice" ? r.mineTook : r.theirsTook, hot = first === "ice" ? r.theirsTook : r.mineTook;
    assert.ok(start?.melt && end?.melt, name); assert.equal(end.winner, winner, name);
    assert.equal(hot.filter((e) => e.f > start.f).length, 0, `${name}: no ice comes through`);
    const after = cold.filter((e) => e.f >= end.f); assert.ok(winner ? after.length <= 3 : after.length === 0, `${name}: ${after.length} blows of what is left`);
    assert.ok(!r.events.some((e) => e.type === "CLASH"), `${name}: no words`); assert.equal(r.st.zones.length + r.st.beams.length, 0, `${name}: nothing stays behind`);
  }
});
test("a thrown icicle is water before it is through a flame", () => {
  for (const by of SIDES) { const r = meet({ mine: "pb-061", theirs: "pb-146", gap: 300, late: 10, by }); assert.ok(r.of("STEAM").some((e) => e.melt)); assert.equal(r.mineTook.length, 0); assert.ok(r.theirsTook.length > 2, "the flame burns on"); }
});

// ---------------------------------------------------------------- lightning and water
test("lightning runs along a jet to whoever holds it: its own damage once, numb for a moment, and the jet is over", () => {
  for (const by of SIDES) for (const jet of Object.keys(WATER_STREAM)) for (const [bolt, way] of Object.entries(BOLTS)) {
    const as = way ? { [bolt]: way } : {}, name = `${jet} ${bolt} by ${by}`; let r = null;
    for (const late of [0, -10, -20, 10, -30, -40, -50]) { r = meet({ mine: jet, theirs: bolt, gap: 280, late, by, as }); if (r.of("CONDUCT").length) break; }
    const [went] = r.of("CONDUCT"), [numb] = r.of("NUMB");
    assert.ok(went && numb, name); assert.equal(numb.targetId, r.me.id, name);
    assert.ok(numb.f - went.f <= Math.ceil(CONDUCT.most * 60) + 1, `${name}: there at once`);
    if (bolt !== "pb-317" && bolt !== "pb-080") {
      const alone = sum(meet({ mine: bolt, theirs: "pb-211", gap: 280, late: 235, by, as }).theirsTook);
      assert.ok(sum(r.mineTook) > 0 && sum(r.mineTook) <= alone * 1.26, `${name}: ${sum(r.mineTook)}, ${alone} alone`); // 1.25: a wet body, as ever
    }
    assert.ok(r.st.projectiles.every((shot) => !shot.held), `${name}: nothing hangs in the air`);
  }
});
test("lightning finds the water from all eight directions; a bolt from above does not", () => {
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4, at = [430, 400], r = meet({ mine: "pb-139", theirs: "pb-317", angle, gap: 240, at });
    assert.ok(r.of("CONDUCT").length === 1 && r.of("NUMB").length === 1, `${i * 45} degrees`);
  }
  for (const by of SIDES) { const r = meet({ mine: "pb-139", theirs: "pb-300", gap: 210, late: -10, by, as: { "pb-300": "boltsky" } }); assert.equal(r.of("CONDUCT").length, 0); assert.ok(r.mineTook.length > 0, "it strikes from the cloud"); }
});

// ---------------------------------------------------------------- lightning and stone
/** Tries a few moments until the two really cross. */
const against = (rock, bolt, by, as, more = {}) => { let r = null; for (const late of [0, 10, 20, 30]) { r = meet({ mine: rock, theirs: bolt, gap: 300, late, by, as, ...more }); if (r.of("GROUNDED").length) break; } return r; };
test("a pillar that rises from the floor takes lightning; its thrower takes nothing", () => {
  for (const by of SIDES) for (const [rock, { way = null }] of Object.entries(PILLARS)) for (const [bolt, shown] of [...Object.entries(BOLTS), ["pb-055", null], ["pb-252", null]]) {
    const r = against(rock, bolt, by, { ...(way && { [rock]: way }), ...(shown && { [bolt]: shown }) }, bolt === "pb-055" ? { gap: 250 } : {}), name = `${rock} ${bolt} by ${by}`, [hit] = r.of("GROUNDED");
    if (!hit && !PILLARS[rock].ring) continue; // two quick ones may miss each other: 278 has to stop them all
    assert.ok(hit, name); assert.equal(hit.moveId, bolt); assert.equal(hit.rock, rock);
    if (bolt !== "pb-317") assert.equal(r.mineTook.length, 0, `${name}: nothing gets past`);
    assert.ok(!r.events.some((e) => e.type === "CLASH"), `${name}: no words`); assert.ok(r.theirsTook.length > 0, `${name}: the stones go on`);
  }
  for (const [rock, { way = null }] of Object.entries(PILLARS)) assert.ok(Object.keys(BOLTS).some((bolt) => against(rock, bolt, "player", { ...(way && { [rock]: way }), ...(BOLTS[bolt] && { [bolt]: BOLTS[bolt] }) }).of("GROUNDED").length), `${rock} stops something`);
});
test("what falls from above strikes behind the stones, and stones that only run below the floor stop nothing", () => {
  for (const by of SIDES) {
    for (const [bolt, as] of [["pb-300", { "pb-300": "boltsky" }], ["pb-295", {}]]) for (const late of [0, 20]) { const r = meet({ mine: "pb-278", theirs: bolt, gap: 300, late, by, as }); assert.equal(r.of("GROUNDED").length, 0, bolt); assert.ok(r.mineTook.length > 0, `${bolt}, ${late} late: it lands`); }
    const r = meet({ mine: "pb-077", theirs: "pb-300", gap: 300, late: 0, by, as: { "pb-077": "powerswell", "pb-300": "boltlance" } }); assert.equal(r.of("GROUNDED").length, 0);
  }
});
test("a cannon of light blows the whole row apart, from any side, and strikes who raised it", () => {
  for (const by of SIDES) for (const [rock, { way = null }] of Object.entries(PILLARS)) for (const light of CANNONS) {
    const as = way ? { [rock]: way } : {}; let r = null;
    for (const late of [0, 10, 20, 30, -10]) { r = meet({ mine: rock, theirs: light, gap: 300, late, by, as }); if (r.of("SHATTER").some((e) => !e.ring)) break; }
    const hit = r.of("SHATTER").find((e) => !e.ring), name = `${rock} ${light} by ${by}`;
    if (!hit && rock !== "pb-278") continue; // two quick ones may miss each other
    assert.ok(hit, name); assert.equal(hit.moveId, light); assert.equal(hit.rock, rock); assert.ok(hit.stones.length >= 1 && hit.stones.length <= 6, name);
    assert.ok(r.mineTook.some((e) => e.f >= hit.f), `${name}: the light goes on`);
    assert.equal(r.theirsTook.filter((e) => e.f > hit.f).length, 0, `${name}: no stone comes through`);
    assert.ok(!r.events.some((e) => e.type === "CLASH"), `${name}: no words`);
  }
  for (let i = 0; i < 8; i++) { let r = null; for (const late of [10, 20, 30]) { r = meet({ mine: "pb-278", theirs: "pb-276", gap: 280, late, angle: i * Math.PI / 4, at: [430, 400] }); if (r.of("SHATTER").length) break; } assert.ok(r.of("SHATTER").length, `${i * 45} degrees`); }
  // Stones that stand round the body while it gathers are blown away as well.
  const early = meet({ mine: "pb-278", theirs: "pb-276", gap: 260, late: -16 }); assert.ok(early.of("SHATTER").some((e) => e.ring)); assert.ok(early.mineTook.length > 0);
});
test("stone stops lightning in all eight directions, also the fastest; it stands only a moment and never against its own side", () => {
  for (let i = 0; i < 8; i++) for (const bolt of ["pb-300", "pb-317"]) {
    const angle = i * Math.PI / 4, r = against("pb-278", bolt, "player", { "pb-300": "boltlance" }, { angle, at: [430, 400], gap: 280 });
    assert.ok(r.of("GROUNDED").length >= 1, `${bolt} at ${i * 45} degrees`);
  }
  const field = (vx, gap, owner = "rival") => {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", controlMode: "MANUAL", seed: 5, relayRules: "pb" });
    for (let i = 0; i < 200; i++) sim.step({});
    const st = sim.getState(); st.reviewPuppetRivals = true; st.projectiles.length = 0; st.player.x = 300; st.rivals[0].x = 900; sim.drainEvents();
    const shot = (over) => st.projectiles.push({ id: 90000 + st.projectiles.length, life: 0, hp: 0, dead: false, hits: new Set(), range: 900, travelled: 0, pierce: 0, damage: 1, radius: 12, burstIndex: 0, vy: 0, y: 300, ...over });
    shot({ owner: "player", casterId: st.player.id, moveId: "pb-278", actionId: 90001, x: 600 - gap / 2, vx: 620, arenaElement: "earth" });
    shot({ owner, casterId: st.rivals[0].id, moveId: "pb-296", actionId: 90002, x: 600 + gap / 2, vx: -vx, arenaElement: "storm" });
    const events = []; for (let i = 0; i < 20; i++) { sim.step({}); events.push(...sim.drainEvents()); }
    return events.filter((e) => e.kind === "GROUNDED").length;
  };
  for (let gap = 150; gap <= 260; gap += 13) assert.equal(field(3200, gap), 1, `${gap} px apart, 3200 px/s`);
  assert.equal(field(1200, 200, "player"), 0, "its own side's lightning goes by");
  assert.ok(Object.values(PILLARS).every(({ stand }) => stand > 0.2 && stand <= 0.8)); assert.ok(STONE.radius <= 26);
});

// ---------------------------------------------------------------- where it does not count, and two devices
test("gatekeeper fights keep their rules here too", () => {
  for (const [mine, theirs] of [["pb-061", "pb-143"], ["pb-139", "pb-317"], ["pb-278", "pb-317"], ["pb-278", "pb-276"]]) {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard", controlMode: "MANUAL", seed: 5, relayRules: "pb",
      relayArenaId: "field_bm02_01", relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6) });
    const st = sim.getState(); for (let i = 0; i < 400; i++) sim.step({});
    const events = []; st.reviewPuppetRivals = true;
    sim.internals.beginCast(st.player, mine, st.rivals[0].x, st.rivals[0].y); sim.internals.beginCast(st.rivals[0], theirs, st.player.x, st.player.y);
    for (let i = 0; i < 200; i++) { sim.step({}); events.push(...sim.drainEvents()); }
    assert.ok(!events.some((e) => e.type === "REACTION")); assert.equal(st.shows, undefined);
  }
});

// Teams that can carry these moves.
const team = (...numbers) => numbers.map((n) => `relay-species-${n}`);
const STONE_TEAM = [team("035", "045", "072"), Object.keys(PILLARS)], VOLT_TEAM = [team("036", "070", "080"), Object.keys(BOLTS)];
const DUELS = [
  ["ice and fire", "DUEL_END", [team("040", "073", "082"), ["pb-143", "pb-113", "pb-146"]], [team("043", "217", "113"), ["pb-061", "pb-067", "pb-066", "pb-100"]]],
  ["lightning and water", "CONDUCT", [team("037", "042", "047"), Object.keys(WATER_STREAM)], VOLT_TEAM],
  ["light and stone", "SHATTER", STONE_TEAM, [team("081", "084", "173"), ["pb-276", "pb-293", "pb-107", "pb-102"]]],
  ["lightning and stone", "GROUNDED", STONE_TEAM, VOLT_TEAM]
];
for (const [name, kind, mine, theirs] of DUELS) test(`two devices see ${name} alike and end the match alike`, async () => {
  let both = 0, alone = 0;
  await Promise.all([5, 8, 11].map(async (seed) => {
    const match = await arenaDuel({ seed, teams: [mine[0], theirs[0]], cfg: [mine, theirs].map(([ids, moves]) => ({ relayLoadouts: Object.fromEntries(ids.map((id) => [id, moves])) })) });
    await match.meet(); await match.ready(); await match.play();
    const [a, b] = match.sides, met = (me) => me.events.filter((e) => e.type === "REACTION" && e.kind === kind && !e.held && !e.ring && !e.basic);
    assert.ok(a.result && b.result, `seed ${seed} ends`); assert.equal(b.result.winner, { me: "peer", peer: "me", draw: "draw" }[a.result.winner], `seed ${seed}: one result`);
    const others = met(b);
    for (const one of met(a)) { const i = others.findIndex((e) => e.moveId === one.moveId && Math.abs(e.wall - one.wall) < 0.8); if (i < 0) { alone++; continue; } const [other] = others.splice(i, 1); both++; assert.equal(other.winner, one.winner); }
    alone += others.length;
  }));
  if (process.env.TELL) console.log(name, both, alone);
  assert.ok(both >= 3, `${name}: seen on both ${both} times`); assert.ok(alone <= Math.max(2, both * 0.35), `${name}: ${alone} on one device only, ${both} on both`);
});

// ---------------------------------------------------------------- what is seen and heard
test("melting, lightning in water and in stone end by themselves, stay small, and use only parts that exist", () => {
  const packs = new Map(), clips = (pack) => { if (!packs.has(pack)) packs.set(pack, JSON.parse(fs.readFileSync(`assets/production/data-arena/pb-pixel-parts/${pack}.json`, "utf8")).clips); return packs.get(pack); };
  let now = 0; const at = { x: 300, y: 200, floor: 222 }, body = () => ({ x: 420, y: 205, footY: 236 });
  const shows = {
    melt: (show, f) => { now = f; if (f === 0) show.duel({ melt: true, head: () => (now < 66 ? { ...at, ax: 1, ay: 0 } : null) }); if (f === 66) show.over({ ...at, ax: 1, ay: 0, winner: "fire", melt: true }); },
    spent: (show, f) => { if (f === 0) show.over({ ...at, ax: 0, ay: 1, winner: null, melt: true }); },
    icicle: (show, f) => { if (f === 0) show.melt({ ...at, size: 1, angle: 0.4 }); },
    current: (show, f) => { if (f === 0) show.conduct({ x: 300, y: 200, to: body, seconds: 0.12 }); if (f === 7) show.numb({ follow: body, seconds: 0.25 }); },
    stone: (show, f) => { if (f === 0) show.grounded({ ...at, angle: 0 }); },
    spike: (show, f) => { if (f === 0) show.grounded({ ...at, angle: 2.2, from: body }); },
    beam: (show, f) => { if (f % 14 === 0 && f < 60) show.grounded({ ...at, angle: 0, held: f > 0 }); },
    spark: (show, f) => { if (f === 0) show.grounded({ ...at, angle: 0, basic: true }); },
    pieces: (show, f) => { if (f === 0) show.shatter({ ...at, angle: 0.3, stones: Array.from({ length: 6 }, (_, i) => [300 + i * 34, 222 + i * 9]) }); }
  };
  const play = (still, each) => {
    const heroes = [], frames = [], dt = 1 / 60, show = createReactionShow((life, draw) => heroes.push({ life, draw, age: 0 }), { still });
    for (let f = 0; f < 240; f++) {
      each(show, f);
      const parts = [], g = { part: (pack, clip, phase, x, y, o = {}) => { parts.push({ pack, clip, phase, x, y, ...o }); return true; } };
      for (const h of [...heroes]) { h.age += dt; if (h.age >= h.life) heroes.splice(heroes.indexOf(h), 1); else h.draw(h, h.age / h.life, dt, g); }
      frames.push(parts);
    }
    return { frames, left: heroes.length, most: Math.max(...frames.map((parts) => parts.length)) };
  };
  for (const [name, each] of Object.entries(shows)) {
    const full = play(false, each), calm = play(true, each);
    assert.ok(full.frames[2].length && calm.frames[2].length, `${name} is seen at once`); assert.equal(full.left + calm.left, 0, `${name} cleans up`);
    assert.ok(full.most <= 48, `${name}: ${full.most} pictures`); assert.ok(calm.most < full.most, `${name}: less motion is less`);
    for (const { pack, clip, phase, x, y, scale = 1 } of full.frames.flat()) assert.ok(clips(pack)[clip] && [phase, x, y, scale].every(Number.isFinite) && phase >= 0, `${name} ${pack}/${clip}`);
  }
  for (const extra of Object.values(MEETING_PACKS)) for (const pack of extra) assert.ok(clips(pack), pack);
});
test("the new meetings are heard with sounds the fight already has", () => {
  const heard = (e) => fightSoundOf({ type: "REACTION", ...e });
  assert.deepEqual([{ kind: "DUEL_START", melt: true }, { kind: "DUEL_END", melt: true }, { kind: "STEAM", melt: true }, { kind: "CONDUCT" }, { kind: "NUMB" }, { kind: "GROUNDED" }, { kind: "GROUNDED", basic: true }, { kind: "GROUNDED", held: true }, { kind: "SHATTER" }].map(heard), ["steam", "splash", "splash", null, "paralyze", "shock", "paralyze", null, "wallbreak"]);
});
