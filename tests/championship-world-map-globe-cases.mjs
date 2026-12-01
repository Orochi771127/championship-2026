// World map survival (2026-12-01): the mode's own globe (worldGlobe.js), separate from the hunt's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { worldGlobeLinks, WORLD_GLOBE_HOP_MS } from '../src/championship/worldMap/worldGlobe.js';
import { ZONES } from '../src/championship/worldMap/worldLayoutPlanner.js';
import { gateWorldRegion } from '../src/championship/presentation/vs2/gateWorldLayout.js';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('every zone of the world has a place on the globe, by its biome', () => {
  for (const zone of ZONES) assert.ok(gateWorldRegion(zone.biomeId), `${zone.mapId} ${zone.biomeId}`);
});

test('a trip\'s paths are each joined pair once', () => {
  const world = { zones: [
    { mapId: 'a', exits: [{ toMap: 'b' }, { toMap: 'c' }] },
    { mapId: 'b', exits: [{ toMap: 'a' }] },
    { mapId: 'c', exits: [{ toMap: 'a' }, { toMap: 'b' }] }
  ] };
  assert.deepEqual(worldGlobeLinks(world).map(pair => pair.slice().sort().join('-')).sort(), ['a-b', 'a-c', 'b-c']);
});

test('the globe is the mode\'s own: it reads the hunt\'s world parts and never mounts or changes the hunt\'s globe', () => {
  const globe = source('src/championship/worldMap/worldGlobe.js');
  assert.doesNotMatch(globe, /mountGateSelectThreePresentation/);
  assert.match(globe, /disposeThreeRenderer\(renderer\)/, 'its renderer is released with the trip');
  assert.doesNotMatch(globe, /requestAnimationFrame|setAnimationLoop/, 'it draws on the mode\'s ticker');
  assert.ok(WORLD_GLOBE_HOP_MS >= 900 && WORLD_GLOBE_HOP_MS <= 1600, 'a hop is short and covers the next map\'s loading');
  const session = source('src/championship/worldMap/worldMapSession.js');
  assert.match(session, /globe\.hop\(\{ from, to: step\.exit\.toMap, work/);
  assert.match(session, /else await crossWorldGate\(/, 'without WebGL the hunt\'s gate carries the change');
  assert.match(session, /globe\?\.dispose\(\); globe = null;/);
});
