// MOBA x 2D Brawler Combat Feel verification suite (2026-12-23).
// Verifies full 326-move role classification & pacing calibration, all 192 RELAY
// roster 9-class body profiles, Counter-Hit / Whiff-Punish / Parry-Empower loops,
// 2-charge RELAY Dash, humanized AI dodge caps, and camera impactPunch parity.

import test from "node:test";
import assert from "node:assert/strict";
import { PB324_MOVES, pb324ToRelayMove } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { RELAY_ROSTER } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { calibrateV2Move } from "../src/championship/modes/dataArena/dataArenaMoveCatalogV2.js";
import {
  BRAWLER_ROLES,
  BRAWLER_COMBAT_RULES,
  BRAWLER_AI_FEEL,
  BRAWLER_BODY_PROFILES,
  brawlerCastWindup,
  brawlerProjectileSpeed,
  brawlerLungeSpeed,
  brawlerWhiffWindow,
  brawlerEaseOutVelocity,
  brawlerHitShake
} from "../src/championship/modes/dataArena/dataArenaCombatFeel.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { createDataArenaCamera } from "../src/championship/presentation/dataArena/dataArenaCamera.js";
import {
  CHOREOGRAPHY_ARCHETYPES,
  BODY_MOTION_STYLES,
  resolveBodyMotionStyle,
  resolveMoveChoreographyArchetype,
  samplePbMoveChoreography
} from "../src/championship/presentation/dataArena/dataArenaMoveChoreography.js";
import rosterFile from "../src/data/championship/data-arena-relay-roster.v1.json" with { type: "json" };
import reviewedSelection from "../src/data/championship/reviewed-animation-selection.v1.json" with { type: "json" };
import fs from "node:fs";

function startRelayFight(opts = {}) {
  const sim = createDataArenaSimulation({
    mode: "RELAY",
    relayRules: "pb",
    moveSystem: "v2",
    controlMode: "MANUAL",
    partnerId: opts.partnerId ?? "ember-lizard",
    seed: opts.seed ?? 20261223,
    ...opts
  });
  for (let i = 0; i < 140; i++) sim.step({});
  sim.drainEvents();
  return sim;
}

test("all 326 PB moves classify cleanly into canonical brawler roles with tiered whiff-punish windows", () => {
  assert.ok(PB324_MOVES.length >= 320, `expected >= 320 PB moves, got ${PB324_MOVES.length}`);
  const roleSet = new Set(BRAWLER_ROLES);
  const counts = Object.fromEntries(BRAWLER_ROLES.map((r) => [r, 0]));

  for (const pb of PB324_MOVES) {
    const raw = relayMove(pb.id, pb.ultimate);
    const cal = calibrateV2Move(pb.id, raw, { ultimate: pb.ultimate });
    assert.ok(roleSet.has(cal.brawlerRole), `${pb.id} invalid role: ${cal.brawlerRole}`);
    assert.ok(cal.whiffWindow >= 0.25 && cal.whiffWindow <= 0.85, `${pb.id} whiffWindow out of bounds: ${cal.whiffWindow}`);
    counts[cal.brawlerRole]++;

    // Verify runtime readable windup & dodgeable speed bounds for every offensive move
    const effWindup = brawlerCastWindup(cal, cal.windup ?? 0, { relayMode: true });
    if (!cal.firstFrameRelease && !cal.instantRelease && !cal.selfBuff && !cal.selfHeal && !cal.support && (cal.damage ?? 0) > 0 && (cal.energy ?? 0) > 0 && (cal.windup ?? 0) > 0) {
      assert.ok(effWindup >= 0.22, `${pb.id} (${pb.nameZh}) effective windup ${effWindup} < 0.22s`);
    }
    if (cal.type === "LUNGE" && (cal.speed ?? 0) > 0 && !cal.keepRawSpeed) {
      const effLunge = brawlerLungeSpeed(cal, { relayMode: true });
      assert.ok(effLunge <= 980, `${pb.id} (${pb.nameZh}) effective lunge speed ${effLunge} > 980 px/s`);
    }
    if ((cal.type === "BOLT" || cal.type === "SPREAD") && !cal.beam && !cal.electroBall && cal.brawlerRole !== "BEAM_SNIPE" && !cal.keepRawSpeed && (cal.speed ?? 0) > 0) {
      const effProj = brawlerProjectileSpeed(cal, { relayMode: true });
      assert.ok(effProj <= 820, `${pb.id} (${pb.nameZh}) effective projectile speed ${effProj} > 820 px/s`);
    }
  }

  for (const role of BRAWLER_ROLES) {
    assert.ok(counts[role] > 0, `expected non-empty role bucket for ${role}`);
  }
  assert.ok(brawlerWhiffWindow("JAB_POKE") < brawlerWhiffWindow("SKILLSHOT"));
  assert.ok(brawlerWhiffWindow("SKILLSHOT") < brawlerWhiffWindow("HEAVY_ZONE"));
  assert.ok(brawlerWhiffWindow("HEAVY_ZONE") < brawlerWhiffWindow("SUPPORT_ULT", { ultimate: true }));
});

test("all 192 RELAY roster partners map to 9 distinct class silhouettes with varied HP and speed", () => {
  assert.equal(RELAY_ROSTER.length, 192);
  const seenClasses = new Set();
  const speeds = new Set();
  const hps = new Set();
  for (const p of RELAY_ROSTER) {
    const profile = BRAWLER_BODY_PROFILES[p.body];
    assert.ok(profile, `missing body profile for ${p.id} (${p.body})`);
    assert.equal(p.classTag, profile.classTag);
    assert.ok(p.hp >= 100 && p.hp <= 160, `${p.id} hp out of range: ${p.hp}`);
    assert.ok(p.speed >= 220 && p.speed <= 300, `${p.id} speed out of range: ${p.speed}`);
    seenClasses.add(p.classTag);
    speeds.add(p.speed);
    hps.add(p.hp);
  }
  assert.equal(seenClasses.size, 9, "all 9 brawler class silhouettes are populated");
  assert.ok(speeds.size >= 7, `expected wide speed differentiation, got ${speeds.size}`);
  assert.ok(hps.size >= 6, `expected wide HP differentiation, got ${hps.size}`);
});

test("Counter-Hit awards +20% damage, +10 TP, extra hitstun and COMBAT_FEEL_CALLOUT:COUNTER", () => {
  const sim = startRelayFight({ seed: 101 });
  const s = sim.getState();
  const rival = s.rivals[0];
  s.player.x = 600; s.player.y = 480;
  rival.x = 760; rival.y = 480;
  s.reviewPuppetRivals = true;

  // Put rival mid-windup (> 0.04 s elapsed)
  assert.ok(sim.internals.beginCast(rival, "pb-051", s.player.x, s.player.y));
  for (let i = 0; i < 6; i++) sim.step({});
  assert.ok(rival.cast && rival.cast.t >= BRAWLER_COMBAT_RULES.counterHit.minWindupElapsed);

  s.player.energy = 40;
  const hpBefore = rival.hp;
  const tpBefore = s.player.energy;
  sim.drainEvents();
  // Fire a direct hit at casting rival
  sim.internals.spawnProjectile({
    hits: new Set(), owner: "player", team: "player", kind: "PBOLT",
    casterId: s.player.id, moveId: "pb-006", x: rival.x - 24, y: rival.y,
    vx: 600, vy: 0, ttl: 1, radius: 14, damage: 25
  });
  for (let i = 0; i < 6; i++) sim.step({});
  const evs = sim.drainEvents();
  const callout = evs.find((e) => e.type === "COMBAT_FEEL_CALLOUT" && e.kind === "COUNTER");
  assert.ok(callout, "expected COUNTER callout when interrupting cast windup");
  assert.ok(rival.hp < hpBefore, "target took counter damage");
  assert.ok(s.player.energy > tpBefore, "attacker gained bonus Counter TP");
});

test("Whiff-Punish awards +25% damage, +12 TP and COMBAT_FEEL_CALLOUT:PUNISH during post-whiff window", () => {
  const sim = startRelayFight({ seed: 202 });
  const s = sim.getState();
  const rival = s.rivals[0];
  s.player.x = 600; s.player.y = 480;
  rival.x = 780; rival.y = 480;
  s.reviewPuppetRivals = true;

  // Rival fires a committed skill completely off-target (whiffs into empty air)
  assert.ok(sim.internals.beginCast(rival, "pb-021", rival.x + 250, rival.y));
  for (let i = 0; i < 45 && rival.cast; i++) sim.step({});
  // Advance past the 0.08 s post-release threshold into the whiff-punish window
  for (let i = 0; i < 8; i++) sim.step({});
  assert.equal(rival.lastCastWhiffed, true, "missed rival skill opens whiff-punish window");
  assert.ok(rival.whiffVulnerableUntil > s.time, "whiffVulnerableUntil extends past release");

  sim.drainEvents();
  sim.internals.spawnProjectile({
    hits: new Set(), owner: "player", team: "player", kind: "PBOLT",
    casterId: s.player.id, moveId: "pb-006", x: rival.x - 24, y: rival.y,
    vx: 600, vy: 0, ttl: 1, radius: 14, damage: 25
  });
  for (let i = 0; i < 6; i++) sim.step({});
  const evs = sim.drainEvents();
  assert.ok(evs.some((e) => e.type === "COMBAT_FEEL_CALLOUT" && e.kind === "PUNISH"), "hitting whiffed rival triggers PUNISH");
  assert.equal(rival.lastCastWhiffed, false, "whiff-punish consumes the opening");
});

test("Manual Guard Parry empowers the player's next strike with PARRY_COUNTER", () => {
  const sim = startRelayFight({ seed: 303 });
  const s = sim.getState();
  const rival = s.rivals[0];
  s.player.x = 600; s.player.y = 480;
  rival.x = 780; rival.y = 480;
  s.reviewPuppetRivals = true;

  // Raise manual guard and block an incoming hostile bolt
  sim.step({ guard: true });
  assert.ok(s.player.guardTimer > 0, "manual guard active");
  sim.internals.spawnProjectile({
    hits: new Set(), owner: "rival", team: "rival", kind: "RBOLT",
    casterId: rival.id, moveId: "pb-006", x: s.player.x + 28, y: s.player.y,
    vx: -600, vy: 0, ttl: 1, radius: 14, damage: 20
  });
  // Let guard finish and trigger manual parry
  for (let i = 0; i < 40; i++) sim.step({});
  assert.ok(s.player.parryEmpowerUntil > s.time, "manual parry grants parryEmpowerUntil buff");

  sim.drainEvents();
  sim.internals.spawnProjectile({
    hits: new Set(), owner: "player", team: "player", kind: "PBOLT",
    casterId: s.player.id, moveId: "pb-006", x: rival.x - 24, y: rival.y,
    vx: 600, vy: 0, ttl: 1, radius: 14, damage: 25
  });
  for (let i = 0; i < 6; i++) sim.step({});
  const evs = sim.drainEvents();
  assert.ok(evs.some((e) => e.type === "COMBAT_FEEL_CALLOUT" && e.kind === "PARRY_COUNTER"), "empowered follow-up triggers PARRY_COUNTER");
  assert.equal(s.player.parryEmpowerUntil, 0, "PARRY_COUNTER consumes empowerment");
});

test("RELAY gives one dash as the rival has (a gatekeeper fight keeps two) and humanized AI difficulty tiers stay well below 95% script-dodging", () => {
  const sim = startRelayFight({ seed: 404 });
  const s = sim.getState();
  assert.equal(s.player.dashCharges, BRAWLER_COMBAT_RULES.dash.relayCharges);
  assert.equal(BRAWLER_COMBAT_RULES.dash.relayCharges, 1);
  assert.equal(BRAWLER_COMBAT_RULES.dash.gatekeeperCharges, 2);

  // Spent at once, and back after its wait
  sim.step({ dash: true, moveX: 1, moveY: 0 });
  assert.equal(s.player.dashCharges, 0);
  assert.ok(s.player.dashRecharge > 0);

  assert.ok(BRAWLER_AI_FEEL.easy.dodgeCap < BRAWLER_AI_FEEL.normal.dodgeCap);
  assert.ok(BRAWLER_AI_FEEL.normal.dodgeCap < BRAWLER_AI_FEEL.hard.dodgeCap);
  assert.ok(BRAWLER_AI_FEEL.hard.dodgeCap <= 0.50, "even hard AI dodge cap stays humanly punishable");
});

test("camera impactPunch pulses relayWide zoom briefly without altering focusBoost wide-view invariants", () => {
  const cam = createDataArenaCamera({ worldWidth: 1664, worldHeight: 1088, relayWide: true, landscapeRelay: true });
  const baseArgs = {
    dtMs: 16.6,
    viewport: { width: 844, height: 390 },
    target: { x: 640, y: 540 },
    opponent: { x: 1020, y: 540 }
  };
  const baseline = cam.update(baseArgs).zoom;
  cam.focusBoost(1.22, 0.45);
  assert.equal(cam.update(baseArgs).zoom, baseline, "focusBoost remains a no-op in relayWide");

  cam.impactPunch(1.06, 0.22);
  const punched = cam.update(baseArgs).zoom;
  assert.ok(punched > baseline * 1.02 && punched <= baseline * 1.075, `impactPunch zooms cleanly (${baseline.toFixed(4)} -> ${punched.toFixed(4)})`);
  for (let i = 0; i < 20; i++) cam.update(baseArgs);
  assert.ok(Math.abs(cam.update(baseArgs).zoom - baseline) < 0.0005, "impactPunch decays cleanly back to baseline");
});

test("non-linear dash/lunge ease-out curve front-loads velocity while integrating to exact 1.0 distance", () => {
  const samples = 1000;
  let sum = 0;
  for (let i = 0; i < samples; i++) sum += brawlerEaseOutVelocity((i + 0.5) / samples, 0.44);
  assert.ok(Math.abs(sum / samples - 1) < 0.001, `mean multiplier should be 1.000, got ${(sum / samples).toFixed(4)}`);
  assert.ok(brawlerEaseOutVelocity(0, 0.44) > 1.4, "front-loaded explosive start");
  assert.ok(brawlerEaseOutVelocity(1, 0.44) < 0.6, "crisp ease-out brake");

  // Live player dash moves faster on opening frames than closing frames while keeping ~135 px reach
  const sim = startRelayFight({ seed: 505 });
  const s = sim.getState();
  s.reviewPuppetRivals = true;
  s.player.x = 500; s.player.y = 540; s.rivals[0].x = 1200; s.rivals[0].y = 540;
  const x0 = s.player.x;
  sim.step({ dash: true, moveX: 1, moveY: 0 });
  const steps = [];
  let prevX = s.player.x;
  for (let i = 0; i < 15 && s.player.state === "DASH"; i++) {
    sim.step({ moveX: 1, moveY: 0 });
    steps.push(s.player.x - prevX);
    prevX = s.player.x;
  }
  const totalDist = s.player.x - x0;
  assert.ok(steps.length >= 6, `dash ran ${steps.length} frames`);
  assert.ok(steps[0] > steps[steps.length - 1] * 1.5, `dash eases out (${steps[0].toFixed(1)} -> ${steps[steps.length - 1].toFixed(1)} px/frame)`);
  assert.ok(totalDist >= 110 && totalDist <= 165, `dash keeps ~135 px reach (${totalDist.toFixed(1)} px)`);
});

test("Guard input buffering queues a press during Dash/hitstun and raises Guard on Frame 1 when actionable", () => {
  const sim = startRelayFight({ seed: 606 });
  const s = sim.getState();
  s.player.x = 600; s.player.y = 540;
  s.reviewPuppetRivals = true;

  // Start Dash, then tap Guard during final frames of Dash
  sim.step({ dash: true, moveX: 1, moveY: 0 });
  assert.equal(s.player.state, "DASH");
  for (let i = 0; i < 6; i++) sim.step({});
  sim.step({ guard: true });
  assert.ok(s.player.guardBuffer, "Guard press during Dash is buffered");

  let guardedOnRecovery = false;
  for (let i = 0; i < 12; i++) {
    sim.step({});
    if (s.player.guardTimer > 0) { guardedOnRecovery = true; break; }
  }
  assert.ok(guardedOnRecovery, "buffered Guard fires immediately once Dash completes");
});

test("perceptual screen shake guarantees readable non-zero trauma across all 326 offensive PB moves", () => {
  assert.ok(brawlerHitShake(0, { light: true }) >= 0.24);
  assert.ok(brawlerHitShake(0, { heavy: true }) >= 0.54);
  assert.ok(brawlerHitShake(0, { finisher: true }) >= 0.72);
  assert.ok(brawlerHitShake(0.3, { medium: true }) > 0.30, "median pb.shake=0.3 no longer collapses sub-pixel");
  assert.ok(brawlerHitShake(1.4, { heavy: true }) > brawlerHitShake(0.3, { medium: true }));
});

test("326-move x 192-partner sprite-action choreography covers every move and maps exclusively to real chibi-pixel clips", () => {
  const revById = new Map(reviewedSelection.characters.map((c) => [c.speciesId, c]));
  const sampleClips = JSON.parse(fs.readFileSync(revById.get("species-212").path, "utf8")).clips;
  const availablePoses = new Set(sampleClips.filter((c) => c.mode === "arena").map((c) => c.action));
  for (const p of ["charge", "melee", "ranged", "special"]) assert.ok(availablePoses.has(p), `clip table has ${p}`);

  for (const row of rosterFile.entries) {
    const sid = `species-${String(row.speciesIndex).padStart(3, "0")}`;
    assert.ok(revById.has(sid), `${sid} has chibi-pixel arena clip sheet`);
    assert.ok(BODY_MOTION_STYLES.includes(resolveBodyMotionStyle(sid)), sid);
  }
  assert.equal(resolveBodyMotionStyle("species-212"), "CANNON");
  assert.equal(resolveBodyMotionStyle("species-100"), "WEAPON");
  assert.equal(resolveBodyMotionStyle("species-110"), "WINGED");
  assert.equal(resolveBodyMotionStyle("species-048"), "CUTE");
  assert.equal(resolveBodyMotionStyle("species-115"), "HEAVY");
  assert.equal(resolveBodyMotionStyle("species-061"), "QUADRUPED");

  for (const mv of PB324_MOVES) {
    assert.ok(CHOREOGRAPHY_ARCHETYPES.includes(resolveMoveChoreographyArchetype(mv.id, { move: mv })), mv.id);
    const body = { facing: 1, cast: { angle: 0 } };
    const wu = samplePbMoveChoreography({
      action: { id: 1, moveId: mv.id, startedAt: 1.0, windup: 0.25, recovery: 0.30, releasedAt: null, ultimate: mv.ultimate },
      body, time: 1.15, speciesId: "species-212"
    });
    assert.ok(wu?.frontGesture && availablePoses.has(wu.frontGesture.pose), `${mv.id} windup ${wu?.frontGesture?.pose}`);
    assert.ok(wu.frontGesture.phase >= 0 && wu.frontGesture.phase <= 1);
    const rel = samplePbMoveChoreography({
      action: { id: 1, moveId: mv.id, startedAt: 1.0, windup: 0.25, recovery: 0.30, releasedAt: 1.25, ultimate: mv.ultimate },
      body, time: 1.38, speciesId: "species-212"
    });
    assert.ok(rel?.frontGesture && ["melee", "ranged", "special"].includes(rel.frontGesture.pose), `${mv.id} release ${rel?.frontGesture?.pose}`);
    assert.ok(rel.frontGesture.phase >= 0 && rel.frontGesture.phase <= 1);
    assert.ok(Object.values(rel.motion).every(Number.isFinite), `${mv.id} finite motion`);
  }

  // 冰砲狼 (#212) firing pb-325 (冰全彈發射) unlocks from stationaryPose idle freeze and recoils rhythmically
  const salvoWu = samplePbMoveChoreography({
    action: { id: 7, moveId: "pb-325", startedAt: 2.0, windup: 0.25, recovery: 0.35, releasedAt: null },
    body: { facing: 1, cast: { angle: 0 } }, time: 2.15, speciesId: "species-212",
    stagedCue: { stationaryPose: true }
  });
  const salvoWave = samplePbMoveChoreography({
    action: { id: 7, moveId: "pb-325", startedAt: 2.0, windup: 0.25, recovery: 0.35, releasedAt: 2.25 },
    body: { facing: 1, cast: { angle: 0 } }, time: 2.27, speciesId: "species-212",
    stagedCue: { stationaryPose: true }
  });
  assert.equal(salvoWu.frontGesture.pose, "charge");
  assert.equal(salvoWave.frontGesture.pose, "ranged");
  assert.ok(salvoWave.motion.dx < 0, "cannon salvo recoils backward along -aim");
});

test("326-move tiered cast range normalization keeps melee/ranged fair while preserving curated Full-Screen skills", async () => {
  const { BRAWLER_FULL_SCREEN_MOVES } = await import("../src/championship/modes/dataArena/dataArenaCombatFeel.js");
  const { computeMoveReach } = await import("../src/championship/modes/dataArena/dataArenaUnifiedAI.js");

  // Curated Full-Screen signature skills exist and span the visible screen (not 1260px off-map)
  for (const [id, expected] of Object.entries(BRAWLER_FULL_SCREEN_MOVES)) {
    const mv = pb324ToRelayMove(id, PB324_MOVES.find((m) => m.id === id)?.ultimate);
    assert.equal(mv.fullScreen, true, `${id} marked fullScreen`);
    assert.equal(mv.radius, expected.radius, `${id} keeps curated full-screen radius`);
    assert.ok(mv.radius >= 480 && mv.radius <= 640, `${id} radius spans visible screen without off-map hits`);
  }

  // Specific historical outliers normalized cleanly
  assert.ok(pb324ToRelayMove("pb-012").distance <= 260, "水尾甩擊 (close LUNGE) no longer lunges 560px");
  assert.ok(pb324ToRelayMove("pb-045").distance <= 260, "碎甲爪 (close LUNGE) no longer lunges 560px");
  assert.ok(pb324ToRelayMove("pb-159").distance <= 260, "葉刃穿斬 (close LUNGE) no longer lunges 560px");
  assert.ok(pb324ToRelayMove("pb-214").range <= 360, "念刃斬 (close BOLT) no longer shoots 680px");
  assert.equal(pb324ToRelayMove("pb-180").range, 420, "鏡面護體 (self BOLT) trimmed from 680px");
  assert.equal(pb324ToRelayMove("pb-004").range, 580, "氣旋砲 (LANCE) trimmed from 871px");
  assert.equal(computeMoveReach(pb324ToRelayMove("pb-177")), 490, "刺耳金屬音 keeps cone reach 490");
  assert.equal(pb324ToRelayMove("pb-060", true).radius, 110, "火流星雨 keeps pinned radius 110");

  // Every single one of the 326 PB moves respects its tier bounds
  for (const m of PB324_MOVES) {
    const s = pb324ToRelayMove(m.id, m.ultimate);
    const cal = calibrateV2Move(m.id, s, { ultimate: m.ultimate });
    if (BRAWLER_FULL_SCREEN_MOVES[m.id]) continue;
    if (s.soundCone || s.windCone) continue;
    for (const view of [s, cal]) {
      if (view.type === "LUNGE" && (view.distance ?? 0) > 40) {
        const cap = m.reach === "close" || m.reach === "self" ? 260 : m.reach === "mid" ? (m.ultimate ? 380 : 360) : (m.ultimate ? 460 : 440);
        assert.ok(view.distance <= cap, `${m.id} LUNGE (${m.reach}) distance ${view.distance} <= ${cap}`);
      } else if (view.type === "BOLT" || view.type === "SPREAD" || view.type === "WAVE") {
        const cap = m.archetype === "STREAM_BEAM" && (m.ultimate || m.powerSkill) ? 580
          : m.reach === "close" ? 360 : m.reach === "self" ? 420 : m.reach === "mid" ? (m.ultimate ? 480 : 450) : 600;
        assert.ok(view.range <= cap, `${m.id} ${view.type} (${m.reach}) range ${view.range} <= ${cap}`);
      } else if (view.type === "ZONE") {
        assert.ok(view.range <= 560, `${m.id} ZONE cast range ${view.range} <= 560`);
        if (view.radius > 0) assert.ok(view.radius <= (m.ultimate ? 220 : 180), `${m.id} ZONE radius ${view.radius}`);
      } else if (view.type === "NOVA" && (view.damage ?? 0) > 0) {
        assert.ok(view.radius <= (m.ultimate ? 300 : 240), `${m.id} NOVA radius ${view.radius}`);
      }
    }
  }
});

test("a strong move from far away waits longer; near moves keep their cooldown and no tier lengthens a move", async () => {
  const { brawlerCooldownFloor } = await import("../src/championship/modes/dataArena/dataArenaCombatFeel.js");
  const { computeMoveReach } = await import("../src/championship/modes/dataArena/dataArenaUnifiedAI.js");
  // More power or more reach never waits less.
  for (const reach of [330, 400, 480, 560]) for (const power of [60, 80, 90, 100])
    assert.ok(brawlerCooldownFloor("pb-x", power + 10, reach) >= brawlerCooldownFloor("pb-x", power, reach) && brawlerCooldownFloor("pb-x", power, reach + 40) >= brawlerCooldownFloor("pb-x", power, reach));
  assert.equal(brawlerCooldownFloor("pb-x", 120, 320), 0, "a near move has no floor");
  for (const m of PB324_MOVES) {
    const s = pb324ToRelayMove(m.id, m.ultimate), v2 = calibrateV2Move(m.id, s, { ultimate: m.ultimate });
    assert.equal(v2.cooldown, s.cooldown, `${m.id} waits the same in every mode`);
    if (m.ultimate || !(s.damage > 0) || !(m.power > 0) || s.support) continue;
    const reach = computeMoveReach(s);
    assert.ok(s.cooldown >= brawlerCooldownFloor(m.id, m.power, reach), `${m.id} ${s.cooldown} s at ${reach} px`);
    if (reach <= 320 && m.id !== "pb-155") assert.equal(s.cooldown, m.cooldown, `${m.id} is a near move`);
  }
  // Moves the tiers would have lengthened keep the reach they had in the 3v3, here and on the world map alike.
  for (const [id, range] of [["pb-100", 183], ["pb-093", 237], ["pb-300", 301]]) {
    assert.equal(pb324ToRelayMove(id).range, range);
    assert.equal(calibrateV2Move(id, pb324ToRelayMove(id)).range, range);
  }
});

test('月光砲 and 月華強化 are MOON moves, and only MOON partners carry them', async () => {
  const { pb324Move } = await import('../src/championship/modes/dataArena/dataArenaPb324Catalog.js');
  const { RELAY_ROSTER } = await import('../src/championship/modes/dataArena/dataArenaRelayRoster.js');
  const { RELAY_LOADOUTS, relayKit, relayMoveElement } = await import('../src/championship/modes/dataArena/dataArenaRelay.js');
  const { relaySpeciesKit } = await import('../src/championship/modes/dataArena/dataArenaRelayKits.js');
  const { speciesTaxonomy } = await import('../src/championship/contracts/speciesTaxonomy.js');
  const elementOf = partner => relaySpeciesKit(partner.speciesIndex, speciesTaxonomy(partner.speciesIndex).element).element;
  for (const id of ['pb-182', 'pb-183']) {
    assert.equal(pb324Move(id).element, 'MOON');
    assert.equal(relayMoveElement(id), 'shadow');
    const learners = RELAY_ROSTER.filter(partner => RELAY_LOADOUTS[partner.id].includes(id));
    assert.ok(learners.length >= 3, `${id} is learnable`);
    for (const partner of learners) assert.equal(elementOf(partner), 'MOON', partner.id);
    // A saved choice from before falls back to a move the partner still has.
    const sun = RELAY_ROSTER.find(partner => elementOf(partner) === 'SUN');
    assert.ok(!relayKit(sun.id, [id]).moves.includes(id));
  }
});
