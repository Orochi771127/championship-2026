// World map survival (2026-12-01): the HUD for batch 3's map events (worldEventHud.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { worldEventAction, worldWareOpen, WORLD_WARE_VIEW } from '../src/championship/worldMap/worldEventHud.js';
import { WORLD_EVENT_RULES } from '../src/championship/worldMap/worldEvents.js';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the action key says what an event does, a shrine its price in life; a merchant or a used event has none', () => {
  assert.match(worldEventAction({ kind: 'SHRINE', status: 'READY', cost: 0.25 }).words, /25%/);
  for (const kind of ['SPRING', 'CURSED', 'TRIAL']) assert.ok(worldEventAction({ kind, status: 'READY' })?.words, kind);
  assert.equal(worldEventAction({ kind: 'MERCHANT', status: 'READY' }), null, 'a merchant opens its stall instead');
  assert.equal(worldEventAction({ kind: 'SPRING', status: 'DONE' }), null);
  assert.equal(worldEventAction(null), null);
});

test('every ware a merchant can stock has a name and a picture; a ware opens only when unsold and affordable', () => {
  for (const ware of WORLD_EVENT_RULES.merchant.stock) assert.ok(WORLD_WARE_VIEW[ware.id]?.name(), ware.id);
  assert.equal(worldWareOpen({ price: 40, sold: false }, 40), true);
  assert.equal(worldWareOpen({ price: 40, sold: false }, 39), false);
  assert.equal(worldWareOpen({ price: 40, sold: true }, 999), false);
});

test('the session hands the event HUD its frames and the F key; the boon panel names each kind of offer', () => {
  const session = source('src/championship/worldMap/worldMapSession.js');
  assert.match(session, /eventHud\.frame\(state, events\)/);
  assert.match(session, /eventHud\.key\(key\)/);
  const pick = source('src/championship/worldMap/worldBoonPick.js');
  for (const reason of ['LEVEL', 'ELITE', 'BOSS', 'SHRINE', 'CURSED', 'TRIAL', 'MERCHANT']) assert.match(pick, new RegExp(`${reason}: \\(\\) => T\\(`), reason);
});
