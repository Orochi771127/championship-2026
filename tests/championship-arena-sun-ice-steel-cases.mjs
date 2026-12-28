// The sun cannon boils water away, water that meets ice hangs in the air as ice, and steel carries lightning on (3v3, Owner 2026-12-29).
import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { BOIL, CONDUCT, FREEZE, ICE_BOLTS, LEAVES, STEEL, SUN_STREAM, WATER_STREAM, WAYS, streamDuelResult } from "../src/championship/modes/dataArena/dataArenaReactions.js";
import { TURN_NAMES, castTurn, openMoveShows, resetMoveShows } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";
import { createReactionShow } from "../src/championship/presentation/dataArena/dataArenaReactionShow.js";
import { fightSoundOf } from "../src/championship/presentation/dataArena/dataArenaFightSounds.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";
import { arenaDuel } from "./lib/arenaDuel.mjs";
import { meet } from "./lib/arenaMeeting.mjs";

const SUN = "pb-266", SIDES = ["player", "rival"], sum = (list) => list.reduce((n, e) => n + e.amount, 0);
const THROWN = { "pb-265": "snipebow", "pb-311": "pulsehoops", "pb-187": "muddyfront" };
const BOLTS = { "pb-300": "boltlance", "pb-296": "cagebars", "pb-080": "grow", "pb-317": null };
/** The first of these moments that brings the two together. */
const until = (kind, set) => { let r = null; for (const late of [0, 2, 4, 6, 9, 12, 15, 18, 22, 26, 30, 35, 40, -4, -8, -15, -22, -30, -40]) { r = meet({ ...set, late }); if (r.of(kind).length) return r; } return r; };

// ---------------------------------------------------------------- the sun
test("the sun cannon is told and drawn the same way: it sweeps or it pours", () => {
  assert.deepEqual(Object.keys(WAYS[SUN]), [...TURN_NAMES[SUN]]); assert.deepEqual(Object.keys(SUN_STREAM[SUN]), [...TURN_NAMES[SUN]]);
  resetMoveShows(); openMoveShows(null, (actionId) => ({ 71: "pour", 72: "pour", 73: "sweep" })[actionId] ?? null);
  assert.deepEqual([71, 72, 73].map((id) => castTurn(SUN, "a", id)), [1, 1, 0], "the fight says it, the picture follows");
  resetMoveShows(); assert.notEqual(castTurn(SUN, "a", 81), castTurn(SUN, "a", 82), "without a fight it takes turns");
  resetMoveShows();
});
test("the sun boils a jet away from its front to its mouth, then strikes as hard as ever; a very strong jet holds a moment first", () => {
  assert.ok(streamDuelResult("pb-138", SUN).brace > streamDuelResult("pb-139", SUN).brace); assert.ok(BOIL.push + BOIL.brace < 0.6, "it does not hold up the fight");
  for (const by of SIDES) for (const way of TURN_NAMES[SUN]) for (const jet of Object.keys(WATER_STREAM)) {
    const name = `${jet} ${way} by ${by}`, as = { [SUN]: way }, r = until("DUEL_START", { mine: jet, theirs: SUN, gap: 260, by, as });
    const [start] = r.of("DUEL_START"), [end] = r.of("DUEL_END");
    assert.ok(start?.sun && end?.sun, name); assert.equal(end.winner, "fire", name); assert.ok(!start.melt, name);
    assert.equal(r.theirsTook.filter((e) => e.f > start.f).length, 0, `${name}: no water comes through`);
    const alone = meet({ mine: SUN, theirs: "pb-211", gap: 260, late: 235, by, as }).theirsTook;
    assert.equal(r.mineTook.length, 1, `${name}: one blow`); assert.ok(r.mineTook[0].f >= end.f, name); assert.ok(sum(r.mineTook) > 0 && sum(r.mineTook) <= sum(alone) * 1.6, `${name}: ${sum(r.mineTook)}, ${sum(alone)} alone`);
    assert.ok(!r.events.some((e) => e.type === "CLASH"), `${name}: no words`); assert.ok(r.st.projectiles.every((shot) => !shot.held), `${name}: nothing hangs in the air`);
    const line = r.heads.map((head) => head.s); assert.ok(Math.abs(line.at(-1) - line[0]) > 0.1, `${name}: it is pushed back`);
  }
});
test("the sun melts ice and boils thrown water without stopping, and sets no leaf alight", () => {
  for (const by of SIDES) for (const way of TURN_NAMES[SUN]) {
    const as = { [SUN]: way, ...THROWN }, ray = until("DUEL_START", { mine: "pb-113", theirs: SUN, gap: 280, by, as }); // the held ray melts
    assert.ok(ray.of("DUEL_START")[0]?.melt && ray.of("DUEL_START")[0].sun, `${way} by ${by}`); assert.equal(ray.of("DUEL_END")[0].winner, "fire"); assert.equal(ray.mineTook.length, 1);
    for (const shot of ["pb-146", "pb-311", "pb-265", "pb-187"]) {
      const r = until("STEAM", { mine: shot, theirs: SUN, gap: 300, by, as }); if (!r.of("STEAM").length) { assert.notEqual(shot, "pb-146"); continue; }
      assert.equal(r.mineTook.length, 1, `${shot} ${way} by ${by}: the ray strikes`); assert.ok(!r.events.some((e) => e.type === "CLASH"), shot);
    }
    for (const leaf of Object.keys(LEAVES)) for (const late of [0, 15]) assert.equal(meet({ mine: leaf, theirs: SUN, gap: 260, late, by, as }).of("LEAF_BURN").length, 0, leaf);
  }
});

// ---------------------------------------------------------------- ice
test("a jet that meets ice is ice back to its mouth: nobody is struck by it, its holder is free, the ray waits until it breaks", () => {
  for (const by of SIDES) for (const jet of Object.keys(WATER_STREAM)) for (const ice of ["pb-143", "pb-113", "pb-146"]) {
    const name = `${jet} ${ice} by ${by}`, r = until("FREEZE", { mine: jet, theirs: ice, gap: 230, by }), [went] = r.of("FREEZE");
    if (jet === "pb-138" && ice === "pb-146") { assert.ok(!went); assert.ok(until("FROZEN", { mine: jet, theirs: ice, gap: 230, by }).of("FROZEN")[0].swept, "an icicle is carried off by the strongest"); continue; }
    assert.ok(went, name); assert.equal(r.of("NUMB").length, 0, `${name}: nobody is numb`);
    assert.equal(r.theirsTook.filter((e) => e.f > went.f).length, 0, `${name}: the water is gone`);
    const stands = went.f + (went.seconds + went.stand) * 60;
    assert.equal(r.mineTook.filter((e) => e.f > went.f && e.f < stands - 2).length, 0, `${name}: the ice is in the way`);
    if (ice !== "pb-143") assert.equal(r.mineTook.filter((e) => e.f > went.f).length, 0, `${name}: it is spent`);
    assert.ok(!r.events.some((e) => e.type === "CLASH"), `${name}: no words`); assert.ok(r.st.projectiles.every((shot) => !shot.held), `${name}: nothing hangs in the air`);
    assert.ok(went.seconds <= FREEZE.most && went.seconds >= FREEZE.least);
  }
  const on = until("FREEZE", { mine: "pb-139", theirs: "pb-143", gap: 260 }); assert.ok(on.mineTook.some((e) => e.f > on.of("FREEZE")[0].f), "a held ray goes on when it has broken");
});
test("water and ice find each other from all eight directions, and thrown water comes down as a lump", () => {
  for (let i = 0; i < 8; i++) for (const ice of ["pb-143", ...ICE_BOLTS]) assert.ok(until("FREEZE", { mine: "pb-139", theirs: ice, gap: 240, angle: i * Math.PI / 4, at: [430, 400] }).of("FREEZE").length, `${ice} at ${i * 45} degrees`);
  for (const by of SIDES) for (const water of Object.keys(THROWN)) for (const ice of ["pb-143", "pb-113", "pb-146"]) {
    const r = until("FROZEN", { mine: water, theirs: ice, gap: 260, by, as: THROWN }), [lump] = r.of("FROZEN"), name = `${water} ${ice} by ${by}`;
    assert.ok(lump && !lump.swept, name); assert.equal(lump.moveId, water, name); assert.ok(!r.events.some((e) => e.type === "CLASH"), name);
    if (ice === "pb-146") assert.equal(r.mineTook.filter((e) => e.f > lump.f).length, 0, `${name}: the icicle is spent`);
  }
});

test("a plain drop of water freezes, and the icicle flies on", () => {
  const drop = (f, { sim, st, me, foe }) => { if (f !== 12) return; const way = Math.sign(foe.x - me.x);
    st.projectiles.push({ id: 91000, owner: me === st.player ? "player" : "rival", casterId: me.id, isBasic: true, life: 0, hp: 0, dead: false, hits: new Set(), range: 900, travelled: 0, pierce: 0, damage: 1, radius: 10, x: me.x + way * 40, y: me.y, vx: way * 500, vy: 0, arenaElement: "water" }); };
  for (const by of SIDES) { const r = meet({ mine: "pb-211", theirs: "pb-146", gap: 280, late: -95, by, setup: drop, frames: 90 }); if (!r.of("FROZEN").length) assert.fail(`by ${by}: they never met`); assert.ok(r.mineTook.length > 0, `by ${by}: the icicle arrives`); }
});

// ---------------------------------------------------------------- steel
test("lightning jumps to steel, which flies on and numbs whom it hits, for no more damage", () => {
  for (const by of SIDES) for (const steel of STEEL) for (const [bolt, way] of Object.entries(BOLTS)) {
    const as = way ? { [bolt]: way } : {}, name = `${steel} ${bolt} by ${by}`, r = until("CHARGED", { mine: steel, theirs: bolt, gap: 270, by, as }), [jump] = r.of("CHARGED");
    if (!jump) { assert.notEqual(bolt, "pb-317", name); continue; } // two quick ones may miss each other
    assert.equal(jump.moveId, steel, name); assert.equal(jump.boltMove, bolt, name); assert.ok(!r.events.some((e) => e.type === "CLASH"), `${name}: no words`);
    const numb = r.of("NUMB"); assert.ok(numb.every((e) => e.targetId === r.foe.id && e.f >= jump.f && e.seconds === CONDUCT.numb), name);
    const after = r.theirsTook.filter((e) => e.f >= jump.f); if (after.length) assert.ok(numb.length >= 1, `${name}: whom it hits is numb`);
    if (bolt !== "pb-317" && r.of("CHARGED").length === 1) assert.ok(r.mineTook.length === 0 || r.mineTook.every((e) => e.f < jump.f) || bolt === "pb-296", `${name}: the bolt is spent`);
  }
  for (const steel of STEEL) { const name = `${steel} at each side of the field`; for (let i = 0; i < 8; i++) assert.ok(until("CHARGED", { mine: steel, theirs: "pb-317", gap: 280, angle: i * Math.PI / 4, at: [430, 400] }).of("CHARGED").length, `${name}, ${i * 45} degrees`); }
  const sky = meet({ mine: "pb-179", theirs: "pb-300", gap: 270, as: { "pb-300": "boltsky" } }); assert.equal(sky.of("CHARGED").length, 0, "a bolt from above touches nothing on its way");
});

// ---------------------------------------------------------------- where it does not count, and two devices
test("gatekeeper fights know nothing of it", () => {
  for (const [mine, theirs] of [["pb-139", SUN], ["pb-139", "pb-143"], ["pb-179", "pb-317"]]) {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard", controlMode: "MANUAL", seed: 5, relayRules: "pb",
      relayArenaId: "field_bm02_01", relayMechanic: campaignMechanic(1, 6), relayRivals: campaignRivals(1, 6) });
    const st = sim.getState(); for (let i = 0; i < 400; i++) sim.step({});
    const events = []; st.reviewPuppetRivals = true;
    sim.internals.beginCast(st.player, mine, st.rivals[0].x, st.rivals[0].y); sim.internals.beginCast(st.rivals[0], theirs, st.player.x, st.player.y);
    for (let i = 0; i < 200; i++) { sim.step({}); events.push(...sim.drainEvents()); }
    assert.ok(!events.some((e) => e.type === "REACTION"), `${mine} ${theirs}`);
  }
});
const team = (...numbers) => numbers.map((n) => `relay-species-${n}`);
const WET = [team("037", "042", "047"), Object.keys(WATER_STREAM)];
const DUELS = [
  ["the sun and water", (e) => e.kind === "DUEL_END" && e.sun, WET, [team("044", "049", "054"), [SUN]]],
  ["ice and water", (e) => e.kind === "FREEZE", WET, [team("040", "073", "082"), ["pb-143", "pb-113", "pb-146"]]],
  ["steel and lightning", (e) => e.kind === "CHARGED", [team("078", "138", "143"), STEEL], [team("036", "070", "080"), Object.keys(BOLTS)]]
];
for (const [name, is, mine, theirs] of DUELS) test(`two devices see ${name} alike and end the match alike`, async () => {
  let both = 0, alone = 0;
  await Promise.all([5, 8, 11, 14].map(async (seed) => {
    const match = await arenaDuel({ seed, teams: [mine[0], theirs[0]], cfg: [mine, theirs].map(([ids, moves]) => ({ relayLoadouts: Object.fromEntries(ids.map((id) => [id, moves])) })) });
    await match.meet(); await match.ready(); await match.play();
    const [a, b] = match.sides, met = (me) => me.events.filter((e) => e.type === "REACTION" && is(e));
    assert.ok(a.result && b.result, `seed ${seed} ends`); assert.equal(b.result.winner, { me: "peer", peer: "me", draw: "draw" }[a.result.winner], `seed ${seed}: one result`);
    const others = met(b);
    for (const one of met(a)) { const i = others.findIndex((e) => e.moveId === one.moveId && Math.abs(e.wall - one.wall) < 0.8); if (i < 0) { alone++; continue; } others.splice(i, 1); both++; }
    alone += others.length;
  }));
  if (process.env.TELL) console.log(name, both, alone);
  assert.ok(both >= 3, `${name}: seen on both ${both} times`); assert.ok(alone <= Math.max(2, both * 0.35), `${name}: ${alone} on one device only, ${both} on both`);
});

// ---------------------------------------------------------------- what is seen and heard
test("boiling, freezing and charged steel end by themselves, stay small, and use only parts that exist", () => {
  const packs = new Map(), clips = (pack) => { if (!packs.has(pack)) packs.set(pack, JSON.parse(fs.readFileSync(`assets/production/data-arena/pb-pixel-parts/${pack}.json`, "utf8")).clips); return packs.get(pack); };
  let now = 0; const at = { x: 300, y: 200, floor: 222 }, line = { ...at, ax: 1, ay: 0 };
  const shows = {
    boil: (show, f) => { now = f; if (f === 0) show.duel({ sun: true, head: () => (now < 30 ? line : null) }); if (f === 30) show.over({ ...line, winner: "fire", sun: true }); },
    thaw: (show, f) => { now = f; if (f === 0) show.duel({ sun: true, melt: true, head: () => (now < 30 ? line : null) }); if (f === 30) show.over({ ...line, winner: "fire", sun: true, melt: true }); },
    column: (show, f) => { if (f === 0) show.freeze({ ...at, to: { x: 560, y: 120 }, seconds: 0.16, stand: FREEZE.stand }); },
    lump: (show, f) => { if (f === 0) show.frozen({ ...at, vx: 600, vy: -200 }); },
    swept: (show, f) => { if (f === 0) show.frozen({ ...at, vx: 300, size: 0.6, swept: true }); },
    steel: (show, f) => { now = f; if (f === 0) show.charged({ radius: 26, follow: () => (now < 40 ? { x: 300 + now * 8, y: 200, vx: 480, vy: 0 } : null) }); }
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
    const full = play(false, each), calm = play(true, each); if (process.env.TELL) console.log(name, full.most, calm.most);
    assert.ok(full.frames[2].length && calm.frames[2].length, `${name} is seen at once`); assert.equal(full.left + calm.left, 0, `${name} cleans up`);
    assert.ok(full.most <= 48, `${name}: ${full.most} pictures`); assert.ok(calm.most <= full.most, `${name}: less motion is no more`);
    for (const { pack, clip, phase, x, y, scale = 1 } of full.frames.flat()) assert.ok(clips(pack)[clip] && [phase, x, y, scale].every(Number.isFinite) && phase >= 0, `${name} ${pack}/${clip}`);
  }
  // Nothing burns where the sun boils.
  assert.ok(!play(false, shows.boil).frames.flat().some((part) => part.clip === "flame")); assert.ok(!play(false, shows.thaw).frames.flat().some((part) => part.clip === "flame"));
});
test("they are heard with sounds the fight already has", () => {
  assert.deepEqual([{ kind: "FREEZE" }, { kind: "FROZEN" }, { kind: "CHARGED" }].map((e) => fightSoundOf({ type: "REACTION", ...e })), ["freeze", "freeze", "shock"]);
});
