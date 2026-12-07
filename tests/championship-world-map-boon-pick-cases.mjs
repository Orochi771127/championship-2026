// World map survival (2026-12-01): the boon pick screen and the Owner's controls (dodge, recall, focus).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { WORLD_BOONS } from '../src/championship/worldMap/worldBoons.js';
import { WORLD_BOON_VIEW } from '../src/championship/worldMap/worldBoonPick.js';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('every boon the rules can offer has a name, a line and a picture on its card', () => {
  for (const boon of WORLD_BOONS) {
    const view = WORLD_BOON_VIEW[boon.id];
    assert.ok(view, boon.id);
    assert.ok(view.name().length > 0 && view.line().length > 0, boon.id);
    assert.match(view.art, /^assets\/production\/ui\//, boon.id);
  }
  assert.deepEqual(Object.keys(WORLD_BOON_VIEW).sort(), WORLD_BOONS.map(boon => boon.id).sort(), 'no card for a boon that does not exist');
});

test('the numbers on a card are the rules\' own numbers', () => {
  const percent = value => `${Math.round(Math.abs(value) * 100)}%`;
  const checks = { 'partner.might': ['partnerDamage'], 'partner.swift': ['basicHaste'], 'partner.vital': ['partnerHp', 'guardAura'], 'partner.ultimate': ['ultimateDamage', 'energyRegen'],
    'tamer.vital': ['tamerHp'], 'tamer.swift': ['tamerSpeed'], 'tamer.roll': ['dodgeCooldown'], 'tamer.ward': ['bulletWard'], 'supply.strong': ['itemPower'],
    'trip.magnet': ['magnet'], 'trip.greed': ['coin'], 'trip.curse': ['coin', 'enemyHp'], 'trip.glass': ['partnerDamage', 'tamerHp'] };
  for (const [id, keys] of Object.entries(checks)) {
    const boon = WORLD_BOONS.find(row => row.id === id), line = WORLD_BOON_VIEW[id].line();
    for (const key of keys) assert.ok(line.includes(percent(boon.mods[key])), `${id}: ${line} shows ${key} ${percent(boon.mods[key])}`);
  }
  assert.ok(WORLD_BOON_VIEW['tamer.nearMiss'].line().includes(String(WORLD_BOONS.find(row => row.id === 'tamer.nearMiss').mods.nearMissEnergy)));
});

test('the fight waits for the choice, and the controls are the Owner\'s: dodge, recall, tap to focus, no strategy key', () => {
  const session = source('src/championship/worldMap/worldMapSession.js');
  assert.match(session, /boonChoice: 'PAUSE'/);
  assert.match(session, /boonPick\.frame\(state\)/);
  assert.match(session, /data-action="dodge"/);
  assert.match(session, /data-action="recall"/);
  assert.match(session, /battle\.dodge\(way\.x, way\.y\)/);
  assert.match(session, /battle\.recall\(\)/);
  assert.match(session, /battle\.focus\(/);
  assert.doesNotMatch(session, /data-action="strategy"|setStrategy\(STRATEGIES/);
});
