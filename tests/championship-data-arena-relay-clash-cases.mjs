// RELAY stage four (Owner 2026-10-28): hitstun delays windups, opposing shots
// clash both ways, and an element wheel scales damage 1.25x / 0.8x.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { RELAY_ELEMENT_STRONG, RELAY_ELEMENTS, relayEffectiveness, relayElementWeakTo } from '../src/championship/modes/dataArena/dataArenaRelayElements.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { speciesTaxonomyForId, elementMultiplierPercent } from '../src/championship/contracts/speciesTaxonomy.js';
import { relayBattleMap } from '../src/championship/modes/dataArena/dataArenaRelayMaps.js';
import { relayMove } from '../src/championship/modes/dataArena/dataArenaRelay.js';

const run = (sim, seconds, input = {}) => { for (let i = 0; i < Math.ceil(seconds * 60); i++) sim.step(input); };
const elementOf = (speciesId) => RELAY_ROSTER.find(p => p.speciesId === speciesId)?.element;
const fight = (partnerId, seed = 7) => { const sim = createDataArenaSimulation({ mode: 'RELAY', partnerId, relayArenaId: 'field_bm01_01', seed }); run(sim, 2.1); sim.drainEvents(); return sim; };

test('the element wheel is consistent: every element but physical beats and fears something', () => {
  for (const element of RELAY_ELEMENTS) {
    if (element === 'physical') { assert.deepEqual(RELAY_ELEMENT_STRONG.physical, []); assert.deepEqual(relayElementWeakTo('physical'), []); continue; }
    assert.ok(RELAY_ELEMENT_STRONG[element].length >= 1, element);
    assert.ok(relayElementWeakTo(element).length >= 1, element);
  }
  assert.equal(relayEffectiveness('fire', 'nature'), 1.25);
  assert.equal(relayEffectiveness('nature', 'fire'), 0.8);
  assert.equal(relayEffectiveness('water', 'fire'), 1.25);
  assert.equal(relayEffectiveness('physical', 'fire'), 1);
  assert.equal(relayEffectiveness('light', 'shadow'), 1.25);
  assert.equal(relayEffectiveness('shadow', 'light'), 1.25);
  for (const a of RELAY_ELEMENTS) for (const b of RELAY_ELEMENTS)
    if (!['light', 'shadow'].includes(a) || a === b) assert.ok(!(RELAY_ELEMENT_STRONG[a].includes(b) && RELAY_ELEMENT_STRONG[b].includes(a)), `${a}/${b}`);
});

// Owner 2026-10-29: hits are scaled by the casters' taxonomy elements on the dual ring (x1.5 / x0.75),
// not the stage-four wheel; the player's relay pair may also carry faction resonance.
test('a skill hit is scaled by the dual-ring matchup and announced', () => {
  const sim = fight('ember-lizard'), state = sim.getState();
  const rival = state.rivals[0], mult = elementMultiplierPercent(speciesTaxonomyForId(state.player.speciesId).element, speciesTaxonomyForId(rival.speciesId).element) / 100;
  const dealt = state.relay.resonance.includes('TRI') ? 1.08 : 1;
  const baseDmg = relayMove(state.player.kit.moves[0]).damage;
  const events = [];
  for (let tries = 0; tries < 8 && !events.some(e => e.type === 'RIVAL_HIT' && e.cause === 'SKILL'); tries++) {
    // It is a close flame (183 px): start each try right beside the rival, who sidesteps.
    state.player.x = rival.x - 60; state.player.y = rival.y;
    sim.step({ cast: 0, autoAim: true }); for (let i = 0; i < 70; i++) { sim.step({}); events.push(...sim.drainEvents()); }
  }
  const hit = events.find(e => e.type === 'RIVAL_HIT' && e.cause === 'SKILL');
  assert.ok(hit, 'the fire slot-0 skill lands');
  const expected = [baseDmg * mult * dealt, baseDmg * mult * dealt * 1.5].filter((_, i) => i === 0 || state.relay.resonance.includes('RIFT'));
  assert.ok(expected.some(v => Math.abs(hit.amount - v) < 1e-6), `${hit.amount} vs ${expected}`);
  if (mult !== 1) assert.ok(events.some(e => e.type === 'EFFECTIVE' && e.mult === mult && e.target === 'rival'));
});

test('hitstun pauses the staggered fighter\'s windup and walking, then lets it finish', () => {
  // Slot 0 is a ranged bolt from its pool (a melee lunge would walk in first).
  const sim = createDataArenaSimulation({ mode: 'RELAY', partnerId: 'corona-cub', relayArenaId: 'field_bm01_01', seed: 7, relayLoadouts: { 'corona-cub': ['pb-051'] } });
  run(sim, 2.1); sim.drainEvents();
  const state = sim.getState();
  sim.step({ cast: 0, autoAim: true });
  const cast = state.player.cast;
  assert.ok(cast, 'a windup is in progress');
  state.player.hitstun = 0.15;
  const t = cast.t, x = state.player.x;
  for (let i = 0; i < 6; i++) sim.step({ moveX: 1 });
  assert.equal(state.player.cast?.t, t, 'windup clock held');
  assert.equal(state.player.x, x, 'no walking while staggered');
  run(sim, 0.5);
  assert.ok(sim.drainEvents().some(e => e.type === 'CAST_RELEASE'), 'the cast still releases afterwards');
});

test('opposing shots clash: steam, waves swallow, heavy wins, equals trade', () => {
  const zone = relayBattleMap('field_bm01_01').arenaZones[0], at = { x: (zone[0] + 0.5) * 32, y: (zone[1] + 0.5) * 32 };
  const shot = (owner, extra) => ({ id: Math.random(), owner, kind: owner === 'player' ? 'PBOLT' : 'RBOLT', x: at.x, y: at.y, vx: 0, vy: 0, radius: 10, damage: 15,
    range: 900, travelled: 0, life: 0, pierce: 0, hits: new Set(), onHit: null, onTerrain: null, knockback: 0, hp: 0, moveType: 'BOLT', arenaElement: 'physical', ...extra });
  const clash = (a, b) => { const sim = fight('ember-lizard'), shots = sim.getState().projectiles; shots.length = 0; shots.push(shot('player', a), shot('rival', b));
    sim.step({}); return { left: sim.getState().projectiles.map(p => p.owner), events: sim.drainEvents() }; };
  const steam = clash({ arenaElement: 'water' }, { arenaElement: 'fire' });
  assert.deepEqual(steam.left, []);
  assert.ok(steam.events.some(e => e.rule === 'STEAM_CLASH') && steam.events.some(e => e.type === 'ELEMENT_CHAIN' && e.kind === 'STEAM'));
  assert.deepEqual(clash({ moveType: 'WAVE', radius: 34 }, {}).left, ['player']);
  assert.deepEqual(clash({}, { moveType: 'WAVE', radius: 34 }).left, ['rival']);
  assert.deepEqual(clash({ radius: 14 }, {}).left, ['player']);
  assert.deepEqual(clash({}, {}).left, []);
  const pierce = clash({ radius: 14, pierce: 2 }, {});
  assert.deepEqual(pierce.left, ['player']);
  // A real rival wave (kind WAVE) meeting the player's fire shot: steam, not a one-way swallow.
  const realWave = clash({ arenaElement: 'fire' }, { kind: 'WAVE', moveType: 'WAVE', radius: 34, arenaElement: 'water' });
  assert.deepEqual(realWave.left, []);
  assert.ok(realWave.events.some(e => e.rule === 'STEAM_CLASH') && !realWave.events.some(e => e.rule === 'WAVE_SWALLOWS_SHOT'));
  // Equal waves trade from either side; a heavier wave wins from either side.
  assert.deepEqual(clash({ moveType: 'WAVE', radius: 34 }, { kind: 'WAVE', moveType: 'WAVE', radius: 34 }).left, []);
  assert.deepEqual(clash({ moveType: 'WAVE', radius: 40 }, { kind: 'WAVE', moveType: 'WAVE', radius: 34 }).left, ['player']);
  assert.deepEqual(clash({ moveType: 'WAVE', radius: 34 }, { kind: 'WAVE', moveType: 'WAVE', radius: 40 }).left, ['rival']);
});

test('a fighter staggered mid-walk stops at once (no walking drift)', () => {
  const sim = fight('corona-cub'), state = sim.getState();
  run(sim, 0.5, { moveX: 1 });
  assert.ok(Math.abs(state.player.vx) > 50, 'walking speed built up');
  state.player.hitstun = 0.15;
  const x = state.player.x, y = state.player.y;
  for (let i = 0; i < 6; i++) sim.step({ moveX: 1 });
  assert.ok(Math.hypot(state.player.x - x, state.player.y - y) < 0.5, `drifted ${Math.hypot(state.player.x - x, state.player.y - y)} px`);
});

test('a frost hit extinguishes a burning rival and produces steam on contact', () => {
  const sim = fight('frost-drake', 11);
  const state = sim.getState();
  const rival = state.rivals[0];
  // Keep the target on open ground inside the aimed frost patch until it lands.
  state.reviewPuppetRivals = true;
  Object.assign(state.player, { x: 520, y: 480 });
  Object.assign(rival, { x: 645, y: 480, burn: 3 });
  for (let frame = 0; frame < 90; frame++) {
    sim.step(frame === 0 ? { cast: 0, autoAim: true } : {});
    const events = sim.drainEvents();
    if (events.some(event => event.type === 'RIVAL_HIT')) {
      assert.ok(events.some(event => event.type === 'ELEMENT_CHAIN' && event.kind === 'STEAM'));
      assert.equal(rival.burn, 0);
      return;
    }
    assert.ok(rival.burn > 0, 'burn persists before the frost hit');
  }
  assert.fail('the aimed frost patch did not hit the rival');
});
