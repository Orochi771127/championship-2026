// OWN_SPECIALS_20261226: in the 3v3 the power key casts the partner's own special of the normal battle, with the same
// show, and shares one team meter with the burst evolution.
import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { RELAY_ROSTER } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { TEAM_METER, isOwnSpecial, ownSpecialMove, ownSpecialOf, ownSpecialRecord, withOwnSpecial } from "../src/championship/modes/dataArena/dataArenaSignature.js";
import { SIGNATURE_SHOW_MOVES, loadSignatureShows, signatureShow, signatureShowMovesOf } from "../src/championship/presentation/signatureShows/index.js";
import { SHOW_PICTURES, castTick, createArenaSignatureShows, fieldedFighters, fieldedSpecials } from "../src/championship/presentation/dataArena/dataArenaSignatureShow.js";
import { createMoveSounds, moveSoundKeys } from "../src/championship/presentation/dataArena/dataArenaMoveSounds.js";
import { createDataArenaCamera, relayPerformanceShot } from "../src/championship/presentation/dataArena/dataArenaCamera.js";
import { battleMoveName } from "../src/championship/text/battleMoveNames.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";

const TEAM = ["ember-lizard", "frost-drake", "corona-cub"];
function match(cfg = {}) {
  const sim = createDataArenaSimulation({ mode: "RELAY", relayRules: "pb", moveSystem: "v2", partnerId: TEAM[0], relayReserveId: TEAM[1], relayThirdId: TEAM[2],
    relayFieldControls: true, relayFilms: true, relayManualBurst: true, relayRivalDraft: false, seed: 5, controlMode: "MANUAL", ...cfg });
  const s = sim.getState();
  for (let i = 0; i < 400 && s.tournament.status !== "FIGHT"; i++) sim.step({});
  sim.reviewHoldRivals(true);
  const p = s.player, r = s.rivals[0];
  for (const [b, x] of [[p, 460], [r, 620]]) Object.assign(b, { x, y: 480, vx: 0, vy: 0, cast: null, recovery: 0, cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0 });
  sim.drainEvents();
  return { sim, s, p, r };
}
const run = (sim, seconds, input = {}) => { const all = []; for (let i = 0; i < Math.round(seconds * 60); i++) { sim.step(input); all.push(...sim.drainEvents()); } return all; };

test("every partner has exactly the special of its show, with a name", () => {
  for (let index = 1; index <= 260; index++) {
    const species = `species-${String(index).padStart(3, "0")}`, shows = signatureShowMovesOf(species);
    assert.ok(shows.length <= 1, `${species}: ${shows}`);
    assert.equal(ownSpecialRecord(ownSpecialOf(species)), shows[0] ?? null, species);
  }
  for (const partner of RELAY_ROSTER) {
    const id = ownSpecialOf(partner.speciesId);
    assert.ok(id && ownSpecialMove(id) && battleMoveName(ownSpecialRecord(id)), partner.id);
    assert.equal(withOwnSpecial({ moves: ["a"], ultimate: "pb-001" }, partner.speciesId).ultimate, id);
  }
  assert.equal(ownSpecialMove("special-9999"), null);
  assert.equal(isOwnSpecial("pb-001"), false);
});

test("the key waits for a full team meter, empties it, and the bench reads the same one", () => {
  const { sim, s, p, r } = match();
  assert.equal(p.kit.ultimate, ownSpecialOf(p.speciesId));
  assert.equal(sim.getSnapshot().kit.powerReady, false);
  assert.ok(!run(sim, 0.1, { ult: true, autoAim: true }).some((e) => e.type === "ULT_CAST"));
  s.relay.meters.player.gauge = TEAM_METER.full;
  assert.equal(sim.getSnapshot().relay.meter.own, 100);
  const energy = p.energy, hp = r.hp;
  sim.step({ ult: true, autoAim: true });
  const cast = sim.drainEvents().find((e) => e.type === "ULT_CAST");
  assert.equal(cast?.moveId, p.kit.ultimate);
  assert.equal(p.energy, energy, "no TP");
  assert.equal(s.relay.meters.player.gauge, 0);
  const cue = s.relay.performance.cues[0];
  assert.ok(Math.abs(cue.show.x - r.x) < 2 && Math.abs(cue.show.y - r.y) < 2, "the camera knows where the blow comes down");
  const after = run(sim, 3), burst = after.filter((e) => e.type === "ZONE_BURST" && e.moveId === cast.moveId);
  assert.equal(burst.length, 1, "one blow");
  assert.equal(burst[0].actionId, cast.actionId);
  assert.ok(r.hp < hp, "it lands");
});

test("blows of both sides fill the meters; a partner sent in brings no new one", () => {
  const { sim, s, p, r } = match();
  s.reviewPuppetRivals = true;
  for (let i = 0; i < 60 * 12 && !(s.relay.meters.player.gauge > 5); i++) { p.energy = 100; sim.step({ autoAim: true, fire: true, cast: i % 4, moveX: Math.sign(r.x - p.x) }); }
  const own = s.relay.meters.player.gauge;
  assert.ok(own > 0 && s.relay.meters.rival.gauge > 0, "striking and being struck both count");
  for (const member of s.relay.team) if (member.burst) assert.equal(member.burst.gauge, own);
  sim.drainEvents();
  sim.step({ switchPartner: true });
  run(sim, 3);
  assert.notEqual(s.relay.active, 0);
  assert.ok(s.relay.meters.player.gauge >= own);
});

test("a rival spends its meter once, on its burst or on its special, never on both", () => {
  let specials = 0, bursts = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const sim = createDataArenaSimulation({ mode: "RELAY", relayRules: "pb", moveSystem: "v2", partnerId: "relay-species-087", relayReserveId: "relay-species-096", relayThirdId: "relay-species-088",
      relayFieldControls: true, relayFilms: true, relayManualBurst: true, seed, controlMode: "AUTO" });
    const s = sim.getState();
    let last = 0;
    for (let i = 0; i < 60 * 90 && s.mode !== "ENDED"; i++) {
      const before = s.relay.meters?.rival.gauge ?? 0;
      sim.step({});
      for (const e of sim.drainEvents()) {
        const spent = e.type === "ULT_CAST" && e.team !== "player" ? "special" : e.type === "BURST" && e.side === "rival" ? "burst" : null;
        if (!spent) continue;
        if (spent === "special") specials++; else bursts++;
        // The heavy blow of this very step may be what fills it: up to about 19.
        assert.ok(before >= TEAM_METER.full - 20, `${spent} at ${before}`);
        assert.ok(s.relay.meters.rival.gauge < 50, "spent");
        assert.notEqual(last, i); last = i;
      }
    }
  }
  assert.ok(specials + bursts > 0, "rivals use it");
});

test("a zone boss keeps the old price of the power key: TP and a cooldown, no team meter", () => {
  const sim = createDataArenaSimulation({ seed: 1, mode: "RELAY", relayRules: "pb", moveSystem: "v2", relayArenaId: "field_bm02_01", relayMechanic: campaignMechanic(4, 6, "NORMAL"),
    relayRivals: campaignRivals(4, 6), relayFieldControls: true, relayManualBurst: true, partnerId: TEAM[0], relayReserveId: TEAM[1], relayThirdId: TEAM[2], controlMode: "MANUAL" });
  const s = sim.getState();
  assert.equal(s.relay.meters ?? null, null);
  assert.equal(sim.getSnapshot().relay.meter, null);
  const own = ownSpecialMove(s.player.kit.ultimate, { boss: true });
  assert.ok(own.energy === 80 && own.cooldown === 12 && own.damage < ownSpecialMove(s.player.kit.ultimate).damage);
});

// ---------------------------------------------------------------- the show
function stageShow(look, { dx, dy, reduced = false, height = 70 }) {
  const drawn = [], parts = { held: () => [], release() {}, ready: () => true, preparePack() {}, beginFrame() { drawn.length = 0; }, dispose() {},
    draw: (...picture) => { drawn.push(picture); return true; } };
  const shows = createArenaSignatureShows({ parts, place: (b) => ({ x: b.x, y: b.y, width: height * 0.8, height }), reducedMotion: reduced });
  return { shows, drawn };
}
test("all shows play in the 3v3: eight directions, struck with the blow, never more than 48 pictures, gone afterwards", async () => {
  await Promise.all(SIGNATURE_SHOW_MOVES.map((move) => loadSignatureShows(move)));
  for (const partner of [...new Set(Array.from({ length: 240 }, (_, i) => `species-${String(i + 1).padStart(3, "0")}`))]) {
    const id = ownSpecialOf(partner); if (!id) continue;
    const look = signatureShow(ownSpecialRecord(id), partner);
    assert.ok(look, `${partner}: its show loads`);
    for (let d = 0; d < 8; d++) for (const reduced of d === 0 ? [false, true] : [false]) {
      const dx = Math.cos(d * Math.PI / 4) * 190, dy = Math.sin(d * Math.PI / 4) * 150, { shows, drawn } = stageShow(look, { dx, dy, reduced });
      const caster = { id: "p", team: "player", speciesId: partner, x: 500, y: 500, hp: 1, facing: 1, cast: { actionId: 7, aimX: 500 + dx, aimY: 500 + dy, t: 0, windup: 0.3 } };
      const foe = { id: "r", team: "rival", x: 500 + dx, y: 500 + dy, hp: 1 }, film = { elapsed: 0, duration: 2 };
      assert.equal(shows.event({ type: "ULT_CAST", moveId: id, actionId: 7 }, caster, foe), true);
      let before = 0, after = 0, most = 0, frames = 0;
      const look1 = () => { most = Math.max(most, drawn.length); for (const p of drawn) for (const n of p.slice(2, 5)) assert.ok(Number.isFinite(n), `${partner} ${p}`); return drawn.length; };
      for (; film.elapsed < 2; film.elapsed += 1 / 60) { shows.update(0, film); if (film.elapsed > 1.2) before = Math.max(before, look1()); }
      for (; caster.cast.t < 0.3; caster.cast.t += 1 / 60) { shows.update(1 / 60, null); look1(); }
      caster.cast = null;
      for (let i = 0; i < 3; i++) { shows.update(1 / 60, null); look1(); }
      assert.equal(shows.event({ type: "ZONE_BURST", moveId: id, actionId: 7 }, caster, foe), true);
      for (; shows.size() && frames < 400; frames++) { shows.update(1 / 60, null); after = Math.max(after, look1()); }
      assert.ok(before > 0 && after > 0, `${partner} direction ${d} reduced ${reduced}: ${before} before the blow, ${after} after`);
      assert.ok(most <= SHOW_PICTURES && frames < 400, `${partner}: ${most} pictures, over after ${frames} frames`);
      shows.update(1 / 60, null);
      assert.equal(drawn.length, 0, `${partner}: nothing stays`);
    }
  }
});

test("the show counts back from the blow, waits with the held fight and ends with a cut cast", () => {
  const look = { strike: 86 }, cast = { t: 0, windup: 0.3 };
  assert.ok(castTick(look, cast, { duration: 2, elapsed: 0.5 }) < 0, "the banner first");
  assert.ok(Math.abs(castTick(look, cast, { duration: 2, elapsed: 2 }) - 65) <= 1);
  assert.equal(castTick(look, { t: 0.3, windup: 0.3 }, null), 83);
  const id = ownSpecialOf("species-180"), { shows, drawn } = stageShow(null, {});
  const caster = { id: "p", team: "player", speciesId: "species-180", x: 0, y: 0, hp: 1, facing: 1, cast: { actionId: 3, aimX: 150, aimY: 0, t: 0.2, windup: 0.3 } };
  assert.equal(shows.event({ type: "ULT_CAST", moveId: id, actionId: 3 }, caster, { x: 150, y: 0, hp: 1 }), true);
  shows.update(1 / 60, null);
  assert.ok(drawn.length > 0);
  shows.event({ type: "CAST_INTERRUPTED", moveId: id, actionId: 3 }, caster, null);
  shows.update(1 / 60, null);
  assert.equal(shows.size() + drawn.length, 0);
  // A second film in the middle of the wind-up (the rival's special, a swap) stops the show; it does not start over.
  assert.equal(shows.event({ type: "ULT_CAST", moveId: id, actionId: 3 }, caster, { x: 150, y: 0, hp: 1 }), true);
  shows.update(1 / 60, null);
  const stopped = JSON.stringify(drawn);
  for (let elapsed = 0; elapsed < 2; elapsed += 0.25) { shows.update(0, { elapsed, duration: 2 }); assert.equal(JSON.stringify(drawn), stopped, `${elapsed}`); }
  shows.clear(); shows.update(1 / 60, null);
  assert.equal(shows.event({ type: "ULT_CAST", moveId: "pb-001", actionId: 4 }, caster, null), false, "any other move keeps its own drawing");
});

test("only the fielded fighters' pictures are asked for, their burst forms with them", () => {
  assert.deepEqual(fieldedSpecials([{ speciesId: "species-087", burst: { form: 189 } }, { speciesId: "species-088", burst: null }, null]).map(([species]) => species),
    ["species-087", "species-189", "species-088"]);
  // The player's burst evolution is kept on its place in the team, a rival's on its body.
  const state = { player: { speciesId: "species-088" }, rivals: [{ speciesId: "species-061", burst: { form: 180 } }, { speciesId: "species-064", active: false }],
    relay: { active: 1, team: [{ burst: null }, { burst: { form: 156 } }] } };
  assert.deepEqual(fieldedSpecials(fieldedFighters(state)).map(([species]) => species), ["species-088", "species-156", "species-061", "species-180"]);
});

test("leaving a match gives the specials' pictures back, on the way out as on a failed start", () => {
  const scene = fs.readFileSync("src/championship/presentation/dataArena/dataArenaPixiScene.js", "utf8");
  assert.match(scene, /rollback\.push\(\(\) => ownShows\.dispose\(\)\)/);
  assert.match(scene.slice(scene.lastIndexOf("    dispose() {")), /\(\) => ownShows\?\.dispose\(\)/);
});

test("the camera stays on the caster, goes over to both and holds until the fight goes on", () => {
  const cue = { kind: "POWER", x: 100, y: 200, duration: 2, show: { x: 300, y: 240 } }, at = (elapsed) => relayPerformanceShot({ elapsed, duration: 2, cues: [cue] });
  assert.equal(at(0.6).x, 100);
  assert.deepEqual([at(1.6).x, at(1.6).y, at(1.6).weight, at(1.99).weight], [200, 220, 1, 1]);
});

test("the shot does not jump when the hold ends before the blow, and lets go afterwards", () => {
  for (const [width, height, gap] of [[844, 390, 190], [844, 390, 520], [1600, 900, 190]]) for (const side of [1, -1]) {
    const camera = createDataArenaCamera({ worldWidth: 1800, worldHeight: 1200, relayWide: true, landscapeRelay: true, shake: false, stage: { width: 1200, height: 800 } });
    const target = { x: 900, y: 600 }, opponent = { x: 900 + gap * side, y: 640 }, cue = { kind: "POWER", side: "player", x: target.x, y: target.y, duration: 2, show: { x: opponent.x, y: opponent.y } };
    const at = (elapsed) => { const c = camera.update({ dtMs: 1000 / 60, viewport: { width, height }, target, opponent, performanceFocus: elapsed == null ? null : relayPerformanceShot({ elapsed, duration: 2, cues: [cue] }) });
      return [c.x + target.x * c.zoom, c.y + target.y * c.zoom, c.zoom]; };
    for (let i = 0; i < 420; i++) at(null); // two fighters this near are brought closer slowly: start from the settled shot
    const free = at(null);
    let last = free, most = 0, held = null;
    const step = (now) => { most = Math.max(most, Math.hypot(now[0] - last[0], now[1] - last[1])); last = now; };
    for (let t = 0; t < 2; t += 1 / 60) step(at(t));
    held = last;
    for (let i = 0; i < 21; i++) step(at(null));
    assert.ok(Math.hypot(last[0] - held[0], last[1] - held[1]) < 4 && Math.abs(last[2] - held[2]) < 0.01, `still there at the blow: ${held} ${last}`);
    for (let i = 0; i < 120; i++) step(at(null));
    assert.ok(most < width * 0.04, `${width} ${gap} ${side}: ${most} px in one frame`);
    assert.ok(Math.hypot(last[0] - free[0], last[1] - free[1]) < 3 && Math.abs(last[2] - free[2]) < 0.01, "back to the normal shot");
  }
});

test("a special sounds as in the normal battle: its wind-up ends on the release, one blow, no echo from the damage", () => {
  const started = [], context = { currentTime: 0 };
  const bank = { isReady: () => true, primeSample: async () => true, play: (_g, key, _o, options) => { started.push([key, options]); return { stop() {} }; } };
  const sounds = createMoveSounds({ output: { context, destination: {} }, bank }), id = ownSpecialOf("species-034");
  assert.equal(moveSoundKeys(id).length, 2);
  assert.ok(sounds.covers(id));
  assert.ok(sounds.cast({ moveId: id, actionId: 1, windup: 2.3 }));
  assert.ok(Math.abs(started[0][1].delay - (2.3 - 1.4)) < 1e-6);
  assert.ok(sounds.release({ moveId: id, actionId: 1 }));
  assert.ok(sounds.blow({ moveId: id, actionId: 1, at: 1 }) && sounds.blow({ moveId: id, actionId: 1, at: 1.2 }));
  assert.equal(started.length, 2);
  for (const partner of RELAY_ROSTER) assert.equal(moveSoundKeys(ownSpecialOf(partner.speciesId)).length, 2, partner.id);
});
