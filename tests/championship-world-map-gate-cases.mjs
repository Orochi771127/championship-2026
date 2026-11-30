// World map survival (2026-12-01): the hunt's way in, gate and result, borrowed (worldGateFx.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { worldResultCard } from '../src/championship/worldMap/worldGateFx.js';
import { createHuntGateCurtain } from '../src/championship/app/ui/huntGateCurtain.js';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the result plate says what came home, what the trip did, and what a fall or walking away lost', () => {
  const home = worldResultCard('EXTRACTED', { banked: { coins: 240 }, carried: { coins: 0 }, level: 4, kills: 31, time: 412 });
  assert.equal(home.count, '◆240');
  assert.equal(home.tone, 'good');
  assert.ok(home.notes.some(note => /4/.test(note) && /31/.test(note)));
  assert.ok(home.notes.some(note => /6:52/.test(note)));
  assert.equal(home.notes.filter(Boolean).length, 2, 'nothing lost on an extraction');
  const fell = worldResultCard('DEFEATED', { banked: { coins: 50 }, carried: { coins: 130 }, level: 2, kills: 9, time: 95 });
  assert.equal(fell.count, '◆50', 'what was banked is kept');
  assert.equal(fell.tone, 'bad');
  assert.ok(fell.notes.some(note => note && /130/.test(note)), 'what was carried is lost');
  assert.notEqual(worldResultCard('ABANDONED', {}).kicker, fell.kicker);
});

test('the gate carries any mode\'s result, and the hunt keeps its own empty result', () => {
  const curtain = createHuntGateCurtain({ doc: null });
  assert.equal(typeof curtain.showResult, 'function');
  assert.equal(typeof curtain.showEmptyResult, 'function');
  const gate = source('src/championship/app/ui/huntGateCurtain.js');
  assert.match(gate, /showEmptyResult\(\{ autoMs = 0, find = null \} = \{\}\)/, 'the hunt\'s call is unchanged');
});

test('the session goes in through the portal, between zones through the gate, and out on the result', () => {
  const session = source('src/championship/worldMap/worldMapSession.js');
  assert.match(session, /openWorldPortal\(\{ host: root, zoneName: zoneName\(START_MAP\) \}\)/);
  assert.match(session, /crossWorldGate\(/);
  assert.match(session, /closeWorldTrip\(\{ result, summary, leave: \(\) => close\(\) \}\)/);
  assert.match(session, /settleTrip\('ABANDONED'\); endTrip\('ABANDONED'/, 'walking away also ends on the result');
});
