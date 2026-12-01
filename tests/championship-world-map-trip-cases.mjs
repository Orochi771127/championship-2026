// World map survival, batch 1: one trip's random world and moving between its zones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildTripWorld, checkLayout, START_MAP, TRIP_RULES } from '../src/championship/worldMap/worldLayoutPlanner.js';
import { createWorldRun, exitPoint, onExit } from '../src/championship/worldMap/worldRun.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';

const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
const worlds = [11, 22].map(seed => buildTripWorld(expansions, { seed }));

test('each trip is a valid world, and different seeds give different worlds', () => {
  for (const world of worlds) {
    assert.deepEqual(checkLayout(world.layout, expansions), []);
    assert.equal(world.zones.find(zone => zone.mapId === START_MAP).stepsFromStart, 0);
    assert.ok(world.zones.every(zone => zone.stepsFromStart >= 0));
  }
  const cells = world => world.zones.map(zone => zone.cell.join(',')).join(' ');
  assert.notEqual(cells(worlds[0]), cells(worlds[1]));
  assert.deepEqual(buildTripWorld(expansions, { seed: 11 }).zones.map(z => z.spawns), worlds[0].zones.map(z => z.spawns), 'same seed, same world');
});

test('bosses, extraction points, packs and chests stand on open ground', () => {
  for (const world of worlds) {
    const bosses = world.zones.filter(zone => zone.spawns.boss), exits = world.zones.filter(zone => zone.spawns.extraction);
    assert.equal(bosses.length, TRIP_RULES.bossZones);
    assert.equal(exits.length, TRIP_RULES.extractionZones);
    assert.ok(exits.some(zone => zone.stepsFromStart >= 1 && zone.stepsFromStart <= TRIP_RULES.nearExtractionSteps), 'one way out near the start');
    assert.equal(world.zones.find(zone => zone.mapId === START_MAP).spawns.boss, null);
    for (const zone of world.zones) {
      const terrain = createWorldZoneTerrain(expansions.environments[zone.fieldId]);
      const points = [...zone.spawns.packs, ...zone.spawns.chests, zone.spawns.boss, zone.spawns.extraction].filter(Boolean);
      for (const point of points) assert.ok(terrain.fits(point.x, point.y, 6), `${zone.mapId} ${point.x},${point.y}`);
      assert.ok(zone.spawns.packs.length >= TRIP_RULES.packsBase - 2, `${zone.mapId} has packs`);
    }
  }
});

test('crossing an exit enters the neighbour through its return exit, and back again', () => {
  const world = worlds[0], run = createWorldRun(world);
  assert.equal(run.zone.mapId, START_MAP);
  const exit = run.zone.exits[0], here = exitPoint(exit, 0.5);
  assert.ok(onExit(exit, here.x, here.y));
  assert.equal(run.check(here.x, here.y), null, 'not armed until the tamer has stood off every exit');
  run.check(1440, 1440);
  const step = run.check(here.x, here.y);
  assert.equal(step.type, 'EXIT');
  const { zone, entry } = run.cross(step.exit);
  assert.equal(zone.mapId, exit.toMap);
  const back = zone.exits.find(candidate => candidate.toMap === START_MAP);
  assert.ok(back && !onExit(back, entry.x, entry.y), 'the tamer arrives just inside, not on the strip');
  assert.equal(run.check(entry.x, entry.y), null);
  assert.deepEqual(run.visited().sort(), [START_MAP, exit.toMap].sort());
  const returnAt = exitPoint(back, 0.5);
  assert.equal(run.check(returnAt.x, returnAt.y)?.to.mapId, START_MAP);
});

test('a warp point carries the tamer to the other piece of a split map', () => {
  const world = worlds[0], split = world.zones.find(zone => zone.warps.length);
  const run = createWorldRun({ ...world, layout: { ...world.layout, startMap: split.mapId } });
  const [tx, ty] = split.warps[0].a;
  run.check(1, 1);
  const step = run.check(tx * 16 + 8, ty * 16 + 8);
  assert.equal(step.type, 'WARP');
  assert.deepEqual(step.at, { x: split.warps[0].b[0] * 16 + 8, y: split.warps[0].b[1] * 16 + 8 });
});
