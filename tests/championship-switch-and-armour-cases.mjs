// A switch that is shown, a burst that waits on the bench, and charges with armour (Owner 2026-12-29).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { BRAWLER_COMBAT_RULES } from "../src/championship/modes/dataArena/dataArenaCombatFeel.js";
import { DATA_ARENA_RELAY, RELAY_SWITCH_SHOW } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { CALL_LINE, createCallLine } from "../src/championship/presentation/dataArena/dataArenaCallLine.js";
import { actionPortraitFit } from "../src/championship/presentation/juicy/actionPortrait.js";

const LEAD = "relay-species-087", PLAN = { [LEAD]: { form: 178, tier: 1 } };
function fight(options = {}) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: LEAD, relayReserveId: "corona-cub", relayThirdId: "ember-lizard",
    controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false, relayBurstPlans: PLAN, ...options });
  for (let i = 0; i < 200; i++) sim.step({});
  const s = sim.getState(), P = s.player, R = s.rivals[0];
  s.reviewPuppetRivals = true;
  for (const b of [P, R]) Object.assign(b, { y: 480, vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, followThrough: 0, playOut: 0, cooldowns: {}, energy: 100,
    invulnerable: 0, hitstun: 0, guardTimer: 0, tagShield: 0, ccImmune: 0, maxHp: 9000, hp: 9000 });
  P.x = 420; R.x = 550; sim.drainEvents();
  return { sim, s, P, get R() { return s.rivals[0]; } };
}
const until = (sim, done, steps = 900, input = {}) => { const events = []; for (let i = 0; i < steps && !done(events); i++) { sim.step(input); events.push(...sim.drainEvents()); } return events; };
const seen = type => events => events.some(e => e.type === type);
const burstOf = (s, slot) => s.relay.team[slot].burst;

test("a burst waits on the bench: its seconds stand still, and it comes back in its form without a second film", () => {
  const { sim, s, P } = fight();
  Object.assign(burstOf(s, 0), { gauge: 100, phase: "READY" });
  if (s.relay.meters) s.relay.meters.player.gauge = 100;
  until(sim, seen("BURST"), 400, { burst: true });
  assert.equal(burstOf(s, 0).phase, "BURST");
  until(sim, () => !s.relay.performance, 600);
  const form = P.burstPartnerId;
  assert.ok(form);
  s.relay.switchCooldown = 0;
  sim.step({ switchPartner: 2 });
  until(sim, seen("RELAY_LANDED"));
  assert.equal(s.relay.active, 1);
  assert.equal(P.burstPartnerId, null, "the one who came in is itself");
  const left = burstOf(s, 0).left;
  assert.ok(left > 1);
  for (let i = 0; i < 240; i++) sim.step({});
  assert.equal(burstOf(s, 0).left, left, "four seconds on the bench cost nothing");
  assert.equal(sim.getSnapshot().relay.team[0].burst.left != null, true, "the key can show them");
  s.relay.switchCooldown = 0;
  P.cast = P.lunge = null; P.recovery = P.playOut = P.followThrough = 0;
  sim.step({ switchPartner: 1 });
  const back = until(sim, seen("RELAY_LANDED"));
  assert.equal(s.relay.active, 0);
  assert.equal(P.burstPartnerId, form, "it comes back as what it was");
  assert.equal(back.filter(e => e.type === "BURST").length, 0, "no second show");
  assert.ok(Math.abs(burstOf(s, 0).until - s.time - left) < .3, "with the seconds it had left, and they run again");
});

test("an over-limit is paid for on the field: no switch while it is exhausted", () => {
  const { sim, s } = fight();
  Object.assign(burstOf(s, 0), { phase: "EXHAUSTED", left: 3, phaseLeft: 3 });
  s.relay.switchCooldown = 0;
  sim.step({ switchPartner: 2 });
  assert.equal(s.player.recall ?? null, null);
  assert.equal(s.relay.active, 0);
});

test("a switch is slow motion: the shock breaks out where the first one stood, the next one lands on its own end and cannot be hit before", () => {
  for (const perfect of [false, true]) {
    const { sim, s, P, R } = fight({ relayFilms: true });
    s.relay.switchCooldown = 0;
    R.x = 420 + (perfect ? 220 : 130);
    if (perfect) { assert.notEqual(sim.internals.beginCast(R, "pb-139", P.x, P.y), false); for (let i = 0; i < 90 && R.cast.timer > .3; i++) sim.step({}); }
    sim.step({ switchPartner: 2 });
    for (let i = 0; i < 3 && !P.recall; i++) sim.step({}); // a volley that takes shape slows the clock: the press waits for the next step
    assert.ok(P.recall && !P.recall.arriving);
    assert.equal(P.recall.perfect, perfect);
    const was = P.recall.perfect, show = was ? RELAY_SWITCH_SHOW.perfect : RELAY_SWITCH_SHOW.normal, hp = R.hp;
    let steps = 0; const events = [];
    while (!events.some(e => e.type === "RELAY_LANDED") && steps < 400) { sim.step({}); steps++; events.push(...sim.drainEvents()); }
    const real = steps / 60, whole = (show.recall + show.arrive) / show.rate;
    assert.ok(Math.abs(real - whole) < .25, `${real} s for a show of ${whole} s`);
    const shock = events.find(e => e.type === "RELAY_TAG_BURST"), landed = events.find(e => e.type === "RELAY_LANDED");
    assert.ok(Math.abs(shock.x - 420) < 30, `the shock is at ${shock.x}`);
    assert.ok(Math.hypot(landed.x - 420, landed.y - 480) > 60, "the landing is elsewhere");
    assert.equal(R.hp, hp, "without the card it only throws back");
    assert.ok(R.x > 420 + (perfect ? 220 : 130) + 10, `within its reach it throws back (${R.x})`);
    if (was) assert.ok(DATA_ARENA_RELAY.perfectShockwaveRadius > 220 && DATA_ARENA_RELAY.tagShockwaveRadius < 220);
  }
});

const take = (s, sim, id) => { s.mode = "LEVEL_UP"; s.offer = [id]; s.pendingLevels = 1; assert.equal(sim.choose(id), true); };
const untilFielded = (sim, s, slot) => { for (let i = 0; i < 200 && !(s.relay.active === slot && !s.player.recall); i++) sim.step({}); assert.equal(s.relay.active, slot); };

test("a card picked after a win is the team's: it stays through switches, and with it the wave of a switch hurts", () => {
  const { sim, s, R } = fight();
  take(s, sim, "relayThunder"); take(s, sim, "phaseDash");
  assert.equal(s.player.dashCharges, 2);
  s.relay.switchCooldown = 0; R.x = 550;
  const hp = R.hp;
  sim.step({ switchPartner: 2 });
  untilFielded(sim, s, 1);
  assert.ok(R.hp < hp, "the wave hurts now");
  assert.equal(s.upgrades.relayThunder, 1); assert.equal(s.upgrades.phaseDash, 1);
  s.relay.switchCooldown = 0;
  sim.step({ switchPartner: 1 });
  untilFielded(sim, s, 0);
  assert.equal(s.upgrades.phaseDash, 1, "not twice");
  assert.ok(s.player.dashCharges <= 2);
});

test("a dash pressed just before it is back is kept", () => {
  const { sim, s, P } = fight();
  P.dashCharges = 0; P.dashRecharge = .15;
  sim.step({ dash: true, moveX: -1 });
  let dashed = false;
  for (let i = 0; i < 20 && !dashed; i++) { sim.step({}); dashed = P.state === "DASH"; }
  assert.ok(dashed, `${s.time}: wait left ${P.dashRecharge}, charges ${P.dashCharges}`);
});

test("a light blow does not stop a heavy charge, a heavy one does, and the lost move waits four seconds at most", () => {
  const { armour } = BRAWLER_COMBAT_RULES;
  for (const [amount, broken] of [[12, false], [armour.breakerDamage + 5, true]]) {
    const { sim, s, P, R } = fight();
    assert.notEqual(sim.internals.beginCast(P, "pb-235", R.x, R.y), false);
    assert.equal(Boolean(P.cast.armour), true, "a long heavy charge");
    for (let i = 0; i < 10; i++) sim.step({});
    const hp = P.hp, x = P.x;
    s.projectiles.push({ id: 90001, owner: "rival", kind: "BOLT", moveId: "pb-001", actionId: 777, x: P.x, y: P.y, vx: -10, vy: 0, ttl: 1, radius: 14, damage: amount });
    const events = until(sim, seen(broken ? "CHARGE_BREAK" : "ARMOUR_HELD"), 12);
    assert.ok(P.hp < hp, "it hurts either way");
    assert.equal(events.some(e => e.type === "CHARGE_BREAK"), broken);
    assert.equal(events.some(e => e.type === "ARMOUR_HELD"), !broken);
    assert.equal(Boolean(P.cast), !broken);
    if (broken) assert.ok((P.cooldowns["pb-235"] ?? 0) <= armour.brokenCooldown);
    else assert.ok(Math.abs(P.x - x) < 1, "and does not move it");
  }
});

test("a gatekeeper fight keeps two dashes, every other 3v3 has one", () => {
  assert.equal(fight().s.player.dashCharges, 1);
  assert.equal(fight().sim.getSnapshot().player.dashMax, 1);
  const source = fs.readFileSync("src/championship/modes/dataArena/dataArenaSimulation.js", "utf8");
  assert.match(source, /bossSpec \? BRAWLER_COMBAT_RULES\.dash\.gatekeeperCharges : BRAWLER_COMBAT_RULES\.dash\.relayCharges/);
});

test("the words beside the clock: one a side, what the picture shows has none, the weightier comes first", () => {
  const line = createCallLine(key => key);
  line.say("player", "fct.dodge", "good", 0);
  assert.equal(line.read("player", 0), null, "a dodge is seen");
  line.say("player", "fct.effective.rival", "good", 0);
  assert.equal(line.read("player", 0).message, "fct.effective.rival");
  assert.equal(line.read("player", CALL_LINE.shown + .01), null);
  line.say("player", "fct.effective.rival", "good", 3);
  assert.equal(line.read("player", 3), null, "not on every blow");
  line.say("player", "fct.effective.rival", "good", CALL_LINE.seldom + .1);
  assert.ok(line.read("player", CALL_LINE.seldom + .1));
  line.say("rival", "a", "good", 20); line.say("rival", "b", "good", 20.1);
  assert.equal(line.read("rival", 20.2).message, "a", "the first can be read");
  assert.equal(line.read("rival", 20.5).message, "b");
  line.say("rival", "c", "crit", 20.55);
  assert.equal(line.read("rival", 20.55).message, "c");
  assert.equal(line.read("player", 20.55), null, "the sides do not mix");
});

test("a face stands in the middle of its circle", () => {
  const frame = { ox: -10, oy: -50, w: 30, h: 48 }, wide = { ox: -60, oy: -90, w: 120, h: 90 };
  const motion = { density: 1, bounds: { left: -60, top: -90, right: 60, bottom: 0 }, sequences: new Map([[0, [frame, wide]]]) };
  const fit = actionPortraitFit(motion, { width: 42, height: 42, snug: 0, centred: true, crop: 1.12 });
  const middle = 42 - fit.footY + (frame.oy + frame.h / 2) * fit.scale;
  assert.ok(Math.abs(middle - 21) < .01, `${middle}`);
  assert.ok(Math.abs(fit.centerX + (frame.ox + frame.w / 2) * fit.scale) < .01);
});

test("a skill aimed by hand in slow motion goes where it was aimed", () => {
  for (let offset = 0; offset < 4; offset++) {
    const { sim, s, P } = fight({ relayFilms: true });
    s.relay.switchCooldown = 0;
    sim.step({ switchPartner: 2 });
    for (let i = 0; i < 20 + offset; i++) sim.step({});
    assert.ok(s.relay.slow, "slow motion is on");
    // Free the fighter: what is tested is the press itself, not who may cast during a switch.
    Object.assign(P, { recall: null, x: 420, y: 480, energy: 100, cooldowns: {}, cast: null, lunge: null });
    sim.step({ cast: 0, aimX: P.x, aimY: P.y - 300, autoAim: false });
    const events = until(sim, seen("CAST"), 12, { aimX: s.rivals[0].x, aimY: s.rivals[0].y, autoAim: true });
    const cast = P.cast ?? events.find(e => e.type === "CAST" && e.team !== "rival");
    assert.ok(cast, `cast (${offset})`);
    assert.ok(Math.abs(cast.angle + Math.PI / 2) < .1, `up, not at the rival: ${cast.angle} (${offset})`);
  }
});

test("a wave without the card stops at a barrier, and a new partner does not inherit the last one's protection", () => {
  const { sim, s, P, R } = fight();
  s.relay.switchCooldown = 0; P.chargeBrokenAt = s.time;
  R.barrier = 5; R.slow = 0;
  sim.step({ switchPartner: 2 });
  untilFielded(sim, s, 1);
  assert.equal(R.slow, 0, "no slow through a barrier");
  assert.equal(P.chargeBrokenAt, -Infinity);
});
