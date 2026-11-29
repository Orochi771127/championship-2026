// World map survival, batch 0: the layout draft, zone ground, fog and prototype rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildLayout, checkLayout, ZONES, GRID, START_MAP } from '../scripts/world-map/plan-world-layout.mjs';
import { createWorldZoneTerrain, WORLD_TILE, WORLD_ZONE_SIZE, WORLD_WATER_SPEED } from '../src/championship/worldMap/worldZoneTerrain.js';
import { createWorldFog, FOG_UNSEEN, FOG_SEEN, FOG_VISIBLE, WORLD_SIGHT_TILES } from '../src/championship/worldMap/worldFog.js';
import { createWorldPrototypeSim, WORLD_PROTOTYPE_RULES } from '../src/championship/worldMap/worldPrototypeSim.js';

const EXPANSIONS_FILE = new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url);
const expansions = JSON.parse(readFileSync(EXPANSIONS_FILE, 'utf8'));
const draft = JSON.parse(readFileSync(new URL('../docs/reports/world-map-2026-11-30/world-layout.draft.json', import.meta.url), 'utf8'));
const terrainOf = mapId => createWorldZoneTerrain(expansions.environments[`field_${mapId}_01`]);

test('the layout draft places all sixteen hunt maps, joined from the start zone', () => {
  assert.equal(draft.zones.length, 16);
  assert.deepEqual(draft.zones.map(zone => zone.mapId).sort(), ZONES.map(zone => zone.mapId).sort());
  assert.equal(new Set(draft.zones.map(zone => zone.cell.join(','))).size, 16, 'one zone per cell');
  for (const zone of draft.zones) {
    assert.ok(zone.cell[0] >= 0 && zone.cell[0] < GRID.cols && zone.cell[1] >= 0 && zone.cell[1] < GRID.rows);
    assert.ok(zone.stepsFromStart >= 0, `${zone.mapId} is reachable from the start`);
    assert.ok(zone.exits.length >= 1);
  }
  assert.equal(draft.zones.find(zone => zone.mapId === START_MAP).stepsFromStart, 0);
  assert.equal(draft.zones.find(zone => zone.mapId === START_MAP).bossThrone, null, 'no boss in the start zone');
});

test('every exit is reachable border ground with a return, and every warp end is walkable', () => {
  assert.deepEqual(checkLayout(draft, expansions), []);
});

test('the planner is deterministic and the committed draft is its current output', () => {
  assert.deepEqual(buildLayout(expansions), draft);
});

test('maps that cliffs split get warp points; walled sides get no exit', () => {
  const byMap = new Map(draft.zones.map(zone => [zone.mapId, zone]));
  for (const mapId of ['hm09', 'hm13', 'hm14', 'hm15']) assert.ok(byMap.get(mapId).warps.length >= 2, `${mapId} needs warps`);
  for (const mapId of ['hm02', 'hm16', 'hm03']) assert.equal(byMap.get(mapId).warps.length, 0);
  for (const mapId of ['hm08', 'hm09', 'hm10', 'hm11']) assert.deepEqual(byMap.get(mapId).openSides, ['N', 'W']);
  assert.deepEqual(byMap.get('hm03').openSides, ['S', 'W']);
});

test('zone ground: blocked cells stop a body, water slows it, bodies slide along walls', () => {
  const terrain = terrainOf('hm16');
  assert.equal(terrain.walkableAt(-1, 40), false, 'outside the zone is blocked');
  assert.equal(terrain.walkableAt(WORLD_ZONE_SIZE + 1, 40), false);
  let blocked = null, open = null;
  for (let ty = 40; ty < 140 && !(blocked && open); ty++) for (let tx = 40; tx < 140; tx++) {
    if (terrain.valueAtTile(tx, ty) === 1 && terrain.valueAtTile(tx - 1, ty) !== 1 && terrain.valueAtTile(tx - 2, ty) !== 1
      && terrain.valueAtTile(tx - 1, ty - 1) !== 1 && terrain.valueAtTile(tx - 1, ty + 1) !== 1) blocked ??= [tx, ty];
    if (terrain.fits(tx * WORLD_TILE + 8, ty * WORLD_TILE + 8, 6)) open ??= [tx, ty];
  }
  assert.ok(blocked && open);
  // Walking east into a wall stops at it; adding a little southward push slides along it.
  const fromX = (blocked[0] - 1) * WORLD_TILE + 8, fromY = blocked[1] * WORLD_TILE + 8;
  const stopped = terrain.slide(fromX, fromY, 40, 0, 4);
  assert.ok(stopped.x < blocked[0] * WORLD_TILE, 'never inside the wall');
  const slid = terrain.slide(fromX, fromY, 40, 6, 4);
  assert.ok(slid.x < blocked[0] * WORLD_TILE && slid.y > fromY, 'slides along the wall');
  assert.equal(terrain.speedAt(open[0] * WORLD_TILE + 8, open[1] * WORLD_TILE + 8), 1);
  const swamp = terrainOf('hm05');
  let water = null;
  for (let i = 0; i < swamp.cells.length && !water; i++) if (swamp.cells[i] === 2) water = [i % swamp.width, Math.floor(i / swamp.width)];
  assert.equal(swamp.speedAt(water[0] * WORLD_TILE + 8, water[1] * WORLD_TILE + 8), WORLD_WATER_SPEED);
  assert.equal(swamp.walkableAt(water[0] * WORLD_TILE + 8, water[1] * WORLD_TILE + 8), true, 'water is walkable in this mode');
});

test('fog: unseen, then in sight, then remembered', () => {
  const fog = createWorldFog();
  const here = { x: 1440, y: 1440 }, far = { x: 400, y: 400 };
  assert.equal(fog.stateAt(here.x, here.y), FOG_UNSEEN);
  fog.update([here]);
  assert.equal(fog.stateAt(here.x, here.y), FOG_VISIBLE);
  assert.equal(fog.stateAt(here.x + (WORLD_SIGHT_TILES - 1) * WORLD_TILE, here.y), FOG_VISIBLE);
  assert.equal(fog.stateAt(here.x + (WORLD_SIGHT_TILES + 2) * WORLD_TILE, here.y), FOG_UNSEEN);
  const seen = fog.explored;
  fog.update([far]);
  assert.equal(fog.stateAt(here.x, here.y), FOG_SEEN, 'a place left behind is remembered, not in sight');
  assert.equal(fog.visibleAt(far.x, far.y), true);
  assert.ok(fog.explored > seen);
  assert.equal(fog.stateAt(-5, -5), FOG_UNSEEN);
});

function prototype({ packs = [], boss = null, chests = [] } = {}) {
  const terrain = terrainOf('hm16');
  const throne = draft.zones.find(zone => zone.mapId === 'hm16').bossThrone.cell.map(v => v * WORLD_TILE + 8);
  const sim = createWorldPrototypeSim({ terrain, start: { x: throne[0], y: throne[1] }, seed: 5,
    packs: packs.map(([dx, dy, minions, elite]) => ({ x: throne[0] + dx, y: throne[1] + dy, minions, elite })),
    boss: boss ? { x: throne[0] + boss[0], y: throne[1] + boss[1], minions: 2 } : null,
    chests: chests.map(([dx, dy]) => ({ x: throne[0] + dx, y: throne[1] + dy })) });
  return { sim, run(seconds, input = { x: 0, y: 0 }) { const seen = []; for (let i = 0; i < seconds * 60; i++) { sim.step(1 / 60, input); seen.push(...sim.takeEvents()); } return seen; } };
}

test('a pack wakes together and the tamer going down ends the trip', () => {
  const { sim, run } = prototype({ packs: [[60, 0, 5, true]] });
  sim.state.partner.hp = 0;   // nobody to protect the tamer
  const events = run(60);
  assert.equal(events.filter(event => event.type === 'ALERT').length, 6, 'the whole pack is alerted at once');
  assert.equal(sim.state.status, 'DEFEATED');
  assert.equal(events.at(-1).type, 'RUN_END');
  const time = sim.state.time;
  run(1);
  assert.equal(sim.state.time, time, 'nothing moves after the trip has ended');
});

test('the partner fights for the tamer; strategy and the move button change what it does', () => {
  const guard = prototype({ packs: [[150, 0, 2, false]] });
  guard.sim.setStrategy('GUARD');
  guard.run(2);
  const g = guard.sim.state;
  assert.ok(Math.hypot(g.partner.x - g.tamer.x, g.partner.y - g.tamer.y) < 60, 'GUARD keeps the partner at the tamer');
  assert.equal(g.kills, 0);
  const attack = prototype({ packs: [[150, 0, 2, false]] });
  attack.sim.setStrategy('ATTACK');
  attack.run(12);
  assert.equal(attack.sim.state.kills, 2, 'ATTACK goes out to the pack');
  assert.ok(attack.sim.state.coins > 0);
  const skill = prototype({ packs: [[50, 0, 4, false]] });
  skill.run(0.5);
  assert.equal(skill.sim.castSkill(), true);
  assert.equal(skill.sim.castSkill(), false, 'the move is on cooldown');
  assert.ok(skill.sim.takeEvents().filter(event => event.type === 'HIT').length >= 2, 'an area move hits several bodies');
  attack.sim.setStrategy('NONSENSE');
  assert.equal(attack.sim.state.strategy, 'ATTACK');
});

test('a boss marks the ground first; standing outside the mark is safe', () => {
  const { sim, run } = prototype({ boss: [120, 0] });
  sim.state.partner.hp = 0;
  const marks = [];
  let hitInside = 0, hitOutside = 0;
  for (let i = 0; i < 60 * 14 && sim.state.status === 'RUNNING'; i++) {
    // Walk a wide circle so some marks are left behind and some catch the tamer.
    const angle = i / 60 * 1.3;
    sim.step(1 / 60, { x: Math.cos(angle), y: Math.sin(angle) });
    for (const event of sim.takeEvents()) {
      if (event.type === 'TELEGRAPH') marks.push(event.shape);
      if (event.type === 'TELEGRAPH_HIT') {
        const before = sim.state.tamer.hitUntil;
        assert.ok(event.mark.hitsAt - event.mark.startedAt >= WORLD_PROTOTYPE_RULES.boss.warn * 0.8, 'the warning lasts before the hit');
        if (before >= sim.state.time) hitInside++; else hitOutside++;
      }
    }
  }
  assert.ok(marks.length >= 3);
  assert.ok(new Set(marks).size >= 2, 'more than one shape of area attack');
  assert.ok(hitOutside >= 1, 'a mark the tamer has left does no harm');
});

test('danger rises with time and makes new monsters stronger; chests need the tamer to stay', () => {
  const { sim, run } = prototype({ chests: [[10, 0], [400, 400]] });
  const events = run(2);
  assert.equal(events.filter(event => event.type === 'CHEST_OPEN').length, 1, 'only the chest the tamer stands by opens');
  assert.ok(sim.state.coins >= 80);
  assert.equal(sim.state.danger, 1);
  const up = run(WORLD_PROTOTYPE_RULES.danger.every);
  assert.equal(sim.state.danger, 2);
  assert.equal(up.filter(event => event.type === 'DANGER_UP').length, 1);
  assert.ok(sim.state.dangerProgress >= 0 && sim.state.dangerProgress <= 1);
});
