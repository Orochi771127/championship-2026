// Owner 2026-12-23 visual-intuition elements, strict body-fit rules & per-species muzzle anchors.
import test from "node:test";
import assert from "node:assert/strict";
import rosterFile from "../src/data/championship/data-arena-relay-roster.v1.json" with { type: "json" };
import { speciesTaxonomy } from "../src/championship/contracts/speciesTaxonomy.js";
import { PB324_BODY_NEEDS, pb324BodyTraits, pb324FitsBody } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { RELAY_LOADOUTS, relayKit } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import {
  DATA_ARENA_LAUNCH_ANCHORS,
  resolveSpeciesLaunchAnchor,
  resolveSpeciesSalvoAnchors,
  projectLaunchAnchorToWorld,
  projectSpeciesLaunchPoint,
  projectSpeciesSalvoMuzzles
} from "../src/championship/presentation/dataArena/dataArenaLaunchAnchors.js";

test("intuitive elements: 大耳仔 is WIND, 月亮兔/月宮兔/血嚎狼/老千皇 are MOON, 海島鯨 is WATER, 土豪豆/抱抱熊 are SUN", () => {
  const expected = {
    48: "WIND", 65: "MOON", 126: "MOON", 161: "WATER", 171: "SUN",
    179: "MOON", 180: "WIND", 186: "FIRE", 199: "THUNDER", 200: "MOON",
    205: "SUN", 211: "MOON", 72: "EARTH", 63: "WOOD", 40: "ICE", 131: "FIRE"
  };
  for (const [idx, el] of Object.entries(expected)) {
    assert.equal(speciesTaxonomy(Number(idx))?.element, el, `species #${idx} should be ${el}`);
  }
});

test("strict body-fit: unarmed/cute/leg-only partners NEVER learn bone club, drill, wood hammer, or claws", () => {
  // 大耳仔 (#48) has no weapon, no drill, no sharp claws
  const d48Pool = RELAY_LOADOUTS["relay-species-048"];
  for (const forbidden of ["pb-025", "pb-054", "pb-073", "pb-045", "pb-176", "pb-246", "pb-260", "pb-321", "pb-239"]) {
    assert.ok(!d48Pool.includes(forbidden), `大耳仔 pool must not contain ${forbidden}`);
    assert.equal(pb324FitsBody(48, forbidden), false, `大耳仔 cannot physically perform ${forbidden}`);
  }
  const d48Kit = relayKit("relay-species-048");
  assert.ok(d48Kit.moves.every(id => pb324FitsBody(48, id)));

  // Global sweep across all 192 RELAY partners: zero weapons without S, zero drills without D, zero claws without C
  const weaponMoves = ["pb-025", "pb-157", "pb-159", "pb-239", "pb-287", "pb-321"];
  const drillMoves = ["pb-054", "pb-073"];
  const clawMoves = Object.entries(PB324_BODY_NEEDS).filter(([, need]) => need === "C").map(([id]) => id);
  for (const row of rosterFile.entries) {
    const pid = `relay-species-${String(row.speciesIndex).padStart(3, "0")}`;
    const traits = pb324BodyTraits(row.speciesIndex) ?? "";
    const pool = RELAY_LOADOUTS[pid] ?? [];
    if (!traits.includes("S")) {
      for (const id of weaponMoves) assert.ok(!pool.includes(id), `${pid} [${traits}] must not carry weapon move ${id}`);
    }
    if (!traits.includes("D")) {
      for (const id of drillMoves) assert.ok(!pool.includes(id), `${pid} [${traits}] must not carry drill move ${id}`);
    }
    if (!traits.includes("C")) {
      for (const id of clawMoves) assert.ok(!pool.includes(id), `${pid} [${traits}] must not carry claw move ${id}`);
    }
  }
});

test("all 192 RELAY partners have valid normalized launch anchors in data-arena-launch-anchors.v1.json", () => {
  assert.equal(Object.keys(DATA_ARENA_LAUNCH_ANCHORS).length, rosterFile.entries.length);
  for (const row of rosterFile.entries) {
    const sid = `species-${String(row.speciesIndex).padStart(3, "0")}`;
    const entry = DATA_ARENA_LAUNCH_ANCHORS[sid];
    assert.ok(entry, `missing launch anchor entry for ${sid}`);
    const resolved = resolveSpeciesLaunchAnchor(sid, { moveId: "pb-146", moveType: "BOLT" });
    assert.ok(resolved.fx >= -0.5 && resolved.fx <= 0.5, `${sid} fx out of bounds: ${resolved.fx}`);
    assert.ok(resolved.fy >= 0 && resolved.fy <= 1, `${sid} fy out of bounds: ${resolved.fy}`);
  }
});

test("冰砲狼 (#212) fires lasers and missiles from its twin back cannons, alternating barrels & mirroring with facing", () => {
  // Laser (pb-143 / pb-146) and missile salvo (pb-325) both resolve to the 'cannon' channel with 2 barrels
  const b0 = resolveSpeciesLaunchAnchor("species-212", { moveId: "pb-146", moveType: "BOLT", burstIndex: 0 });
  const b1 = resolveSpeciesLaunchAnchor("species-212", { moveId: "pb-146", moveType: "BOLT", burstIndex: 1 });
  assert.equal(b0.channel, "cannon");
  assert.equal(b0.barrelCount, 2);
  assert.equal(b0.barrelIndex, 0);
  assert.equal(b1.barrelIndex, 1);
  assert.ok(b0.fy > 0.72 && b1.fy > 0.72, "both back cannons sit high on 冰砲狼's back");
  assert.notEqual(b0.fy, b1.fy, "twin back cannons have distinct barrel positions");

  // Bite / cold-breath uses snout ('mouth'), NOT the back cannons
  const bite = resolveSpeciesLaunchAnchor("species-212", { moveId: "pb-144", moveType: "LUNGE" });
  assert.equal(bite.channel, "mouth");
  assert.ok(bite.fx > b0.fx, "snout is farther forward than dorsal cannons");

  // Salvo muzzles returns both back cannons
  const salvoBarrels = resolveSpeciesSalvoAnchors("species-212", "pb-325");
  assert.equal(salvoBarrels.length, 2);

  // Facing flip math: sprite anchored at center-bottom (0.5, 1.0) on a 100x100 frame at container (500, 400)
  const makeSprite = (scaleX) => ({
    x: 0, y: 0, rotation: 0,
    anchor: { x: 0.5, y: 1.0 },
    scale: { x: scaleX, y: 1 },
    texture: { orig: { x: 0, y: 0, width: 100, height: 100 }, trim: { x: 0, y: 0, width: 100, height: 100 } }
  });
  const container = { x: 500, y: 400 };
  const facingLeft = projectSpeciesLaunchPoint("species-212", { sprite: makeSprite(1), container, event: { moveId: "pb-143", burstIndex: 0 } });
  const facingRight = projectSpeciesLaunchPoint("species-212", { sprite: makeSprite(-1), container, event: { moveId: "pb-143", burstIndex: 0 } });
  // Pre-mirrored chibi-pixel R clip keeps positive scaleX while direction === "R"
  const chibiRight = projectSpeciesLaunchPoint("species-212", { sprite: makeSprite(1), container, direction: "R", event: { moveId: "pb-143", burstIndex: 0 } });
  const chibiLeft = projectSpeciesLaunchPoint("species-212", { sprite: makeSprite(1), container, direction: "L", event: { moveId: "pb-143", burstIndex: 0 } });
  assert.ok(facingLeft.x < 500, "facing left places forward cannon to the left of center");
  assert.ok(facingRight.x > 500, "facing right mirrors forward cannon to the right of center");
  assert.equal(Math.round(facingLeft.x + facingRight.x), 1000, "mirroring is symmetric around container.x");
  assert.equal(Math.round(chibiRight.x), Math.round(facingRight.x), "pre-mirrored chibi-pixel R matches native mirrored right");
  assert.equal(Math.round(chibiLeft.x), Math.round(facingLeft.x), "pre-mirrored chibi-pixel L matches native left");
  assert.equal(Math.round(facingLeft.y), 310, "fy=0.90 sits 90px above ground y=400");

  const worldMuzzles = projectSpeciesSalvoMuzzles("species-212", { sprite: makeSprite(-1), container, moveId: "pb-325" });
  assert.equal(worldMuzzles.length, 2);
  assert.ok(worldMuzzles[0].y < 330 && worldMuzzles[1].y < 330);
});

test("other twin-cannon and weapon partners resolve to their visual barrels/weapons", () => {
  for (const idx of [81, 84, 173, 185, 197, 210, 212]) {
    const barrels = resolveSpeciesSalvoAnchors(idx, "pb-293");
    assert.equal(barrels.length, 2, `species #${idx} has 2 configured cannon muzzles`);
    assert.equal(barrels[0].channel, "cannon");
  }
  // Weapon users cast weapon skills from their weapon tip
  for (const idx of [74, 100, 155, 159, 183, 201, 202, 220, 223]) {
    const pt = resolveSpeciesLaunchAnchor(idx, { moveId: "pb-239", moveType: "BOLT" });
    assert.equal(pt.channel, "weapon", `species #${idx} casts sword/staff move from weapon tip`);
  }
  // Projecting with missing texture degrades cleanly to null
  assert.equal(projectLaunchAnchorToWorld({ sprite: null, container: { x: 0, y: 0 }, fx: 0, fy: 0.5 }), null);
});
