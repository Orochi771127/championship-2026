// World map survival (2026-12-01): plain fodder monsters as minions (CC0 sheets, worldFodderArt.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { FODDER_ZONES, FODDER_BASE, createFodderSkins, fodderFacing, fodderRow, fodderKeys, fodderAttackPose } from '../src/championship/worldMap/worldFodderArt.js';
import { START_MAP, ZONES } from '../src/championship/worldMap/worldLayoutPlanner.js';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url));
const minion = (speciesId, id = 1) => ({ kind: 'MINION', speciesId, id });

test('each minion species in a zone wears its own skin, kept for the trip and shuffled between trips', () => {
  const skins = createFodderSkins(START_MAP, 11);
  const a = skins.of(minion('species-038')), b = skins.of(minion('species-036')), again = skins.of(minion('species-038', 9));
  assert.ok(FODDER_ZONES[START_MAP].KITE.includes(a), 'a shooter wears a shooter look');
  assert.notEqual(a, b, 'two species, two looks');
  assert.equal(again, a, 'the same species keeps its look');
  const firstSkins = new Set(Array.from({ length: 12 }, (_, seed) => createFodderSkins(START_MAP, seed).of(minion('species-038'))));
  assert.ok(firstSkins.size >= 3, 'different trips dress the same species differently');
  assert.equal(createFodderSkins(START_MAP, 5).of(minion('species-038')), createFodderSkins(START_MAP, 5).of(minion('species-038')), 'one seed, one answer');
});

test('a biter wears a charging beast, a shooter something that spits', () => {
  const skins = createFodderSkins(START_MAP, 7);
  const biter = skins.of({ kind: 'MINION', speciesId: 'species-050', id: 3, style: 'RUSH' });
  const shooter = skins.of({ kind: 'MINION', speciesId: 'species-051', id: 4, style: 'KITE' });
  assert.ok(FODDER_ZONES[START_MAP].RUSH.includes(biter));
  assert.ok(FODDER_ZONES[START_MAP].KITE.includes(shooter));
  assert.equal(new Set([...FODDER_ZONES[START_MAP].RUSH, ...FODDER_ZONES[START_MAP].KITE]).size, 6, 'no look is shared between the two');
});

test('a biter rears back then lunges at its prey; a shooter puffs and recoils; rest otherwise', () => {
  const biter = { style: 'RUSH', hp: 5, attackAngle: 0, attackUntil: 10.47, bite: { at: 10.32 } };
  const rear = fodderAttackPose(biter, 10.25), lunge = fodderAttackPose(biter, 10.34);
  assert.ok(rear.dx < 0 && rear.sy < 1, 'rears back, crouched');
  assert.ok(lunge.dx > 4 && lunge.sy > 1, 'lunges forward along its aim');
  const shooter = fodderAttackPose({ style: 'KITE', hp: 5, attackAngle: Math.PI, attackUntil: 5.3 }, 5.05);
  assert.ok(shooter.dx > 0 && shooter.sx > 1, 'recoils away from a shot to the left');
  assert.deepEqual(fodderAttackPose(biter, 11), { dx: 0, dy: 0, sx: 1, sy: 1 });
  assert.deepEqual(fodderAttackPose({ ...biter, hp: 0 }, 10.34), { dx: 0, dy: 0, sx: 1, sy: 1 });
});

test('every zone of the world has three biter looks and three shooter looks, none shared inside a zone', () => {
  for (const zone of ZONES) {
    const lists = FODDER_ZONES[zone.mapId];
    assert.ok(lists, `${zone.mapId} has fodder`);
    assert.equal(lists.RUSH.length, 3, zone.mapId); assert.equal(lists.KITE.length, 3, zone.mapId);
    assert.equal(new Set([...lists.RUSH, ...lists.KITE]).size, 6, `${zone.mapId}: a biter never looks like a shooter`);
  }
});

test('only minions change, and only in zones that have fodder', () => {
  const skins = createFodderSkins(START_MAP, 3);
  for (const kind of ['ELITE', 'BOSS', 'PARTNER', 'TAMER', 'RIVAL_PARTNER']) assert.equal(skins.of({ kind, speciesId: 'species-038', id: 2 }), null, kind);
  assert.equal(createFodderSkins('hm99', 3).of(minion('species-038')), null);
});

test('a moving fodder monster faces where it goes and walks; standing holds the first row', () => {
  assert.equal(fodderFacing({ vx: 40, vy: 5 }), 'R');
  assert.equal(fodderFacing({ vx: -40, vy: 5 }), 'L');
  assert.equal(fodderFacing({ vx: 3, vy: -50 }), 'U');
  assert.equal(fodderFacing({ vx: 0, vy: 0 }, 'L'), 'L', 'keeps its facing when it stops');
  assert.equal(fodderRow({ vx: 0, vy: 0 }, 3.3), 0);
  const rows = new Set(Array.from({ length: 20 }, (_, i) => fodderRow({ vx: 50, vy: 0 }, i * 0.07)));
  assert.equal(rows.size, 4, 'all four walking frames');
});

test('every sheet ships with its licence, manifest hash, art-index record and build-list row', () => {
  const manifest = JSON.parse(read('assets/production/characters/field-minions-cc0-r1/manifest.json'));
  assert.equal(manifest.rightsStatus, 'LICENSED');
  assert.equal(manifest.license, 'CC0-1.0');
  assert.match(read(manifest.licenseFile).toString('utf8'), /CC0 1\.0 Universal/);
  const index = JSON.parse(read('assets/production/ART_PRODUCTION_INDEX.json'));
  assert.ok(index.entries.some(entry => entry.assetId === manifest.id && entry.rightsStatus === 'LICENSED' && entry.manifestPath.endsWith('field-minions-cc0-r1/manifest.json')));
  assert.equal(index.summary.registeredRuntimeBundles, index.entries.length);
  const inputs = read('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json').toString('utf8');
  const byKey = new Map(manifest.files.map(file => [file.key, file]));
  for (const mapId of Object.keys(FODDER_ZONES)) for (const key of fodderKeys(mapId)) {
    const file = byKey.get(key);
    assert.ok(file, `${key} is in the manifest`);
    assert.equal(file.path, `${FODDER_BASE}${key}.png`);
    assert.ok(existsSync(new URL(`../${file.path}`, import.meta.url)));
    assert.equal(createHash('sha256').update(read(file.path)).digest('hex'), file.sha256, `${key} unchanged since import`);
    assert.ok(inputs.includes(file.path), `${key} is published`);
  }
  assert.ok(!inputs.includes('field-minions-cc0-r1/manifest.json'), 'the provenance manifest stays out of the published lists');
});
