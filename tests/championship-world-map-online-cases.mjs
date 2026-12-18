// World map online, step 1 (WORLD_ONLINE_20261218): several people (seats) share one zone's fight.
// One person's fight is the same code with one seat 'P' (the other world map tests and a recorded replay
// keep that unchanged); these cases cover what only a shared zone does.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createZoneBattle, createZoneCore, WORLD_SEAT_FEUD } from '../src/championship/worldMap/worldBattle.js';
import { worldExtractionHint } from '../src/championship/worldMap/worldExtraction.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';

const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const zoneOf = (spawns = {}) => ({ mapId: 'hm02', fieldId: 'field_hm02_01', tier: 1, exits: [{ side: 'E', toMap: 'hm04', from: 80, to: 87 }], warps: [],
  spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } });
const entrant = (fields = {}) => ({ id: 'R1', seat: 1, name: '小澄', look: 2, ai: true, speciesId: 'species-036', level: 2, mapId: 'hm02', status: 'ACTIVE', goal: 'FARM', coins: 120, heals: 0,
  tamerShare: 1, partnerShare: 1, bold: 0, nextTravelAt: 9999, arrivedAt: 0, ...fields });
const A = { id: 'S1', name: '阿明', look: 1, partner: { speciesId: 'species-035' } };
const B = { id: 'S2', name: '小晴', look: 4, partner: { speciesId: 'species-061' } };

function zoneWith({ spawns = {}, rivals = [], seed = 7, seats = [] } = {}) {
  const core = createZoneCore({ terrain: openField(), zone: zoneOf(spawns), seed, rivals, time: 0 });
  core.populate();
  return { core, seats: seats.map(seat => core.join(seat)) };
}
function run(core, seconds, inputs = {}) {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 30) {
    core.step(1 / 30, id => (typeof inputs[id] === 'function' ? inputs[id]() : inputs[id]) ?? { x: 0, y: 0 });
    events.push(...core.takeEvents());
  }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);
const toward = (from, to) => () => { const dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy); return far > 6 ? { x: dx / far, y: dy / far } : { x: 0, y: 0 }; };

test('two people share one zone: the same wild bodies, their own tamers, partners and credit', () => {
  const { core, seats: [a, b] } = zoneWith({ spawns: { packs: [{ x: 1500, y: 1300, size: 5, elite: false }] },
    seats: [{ ...A, entry: { x: 1400, y: 1400 } }, { ...B, entry: { x: 1600, y: 1400 } }] });
  assert.deepEqual(core.seats(), ['S1', 'S2']);
  assert.equal(a.state.enemies, b.state.enemies, 'one zone, one set of bodies');
  assert.equal(a.state.chests, b.state.chests);
  assert.notEqual(a.state.tamer, b.state.tamer);
  assert.equal(a.state.tamer.team, 'S1'); assert.equal(b.state.partner.team, 'S2');
  assert.notEqual(a.state.hand, b.state.hand, 'each person their own cards');
  for (const view of [a.state, b.state]) { view.tamer.maxHp = view.tamer.hp = 1e6; }
  const events = run(core, 40);
  const wildDowns = of(events, 'DOWN').filter(event => event.kind === 'MINION').length;
  assert.ok(wildDowns >= 3, `the partners fought the pack (${wildDowns} down)`);
  assert.ok(a.state.kills + b.state.kills <= wildDowns && a.state.kills + b.state.kills > 0, 'a kill counts once, for whoever made it');
  // What happens to one person is said to that person.
  for (const event of of(events, 'LEVEL_UP')) assert.ok(['S1', 'S2'].includes(event.seat));
  for (const event of of(events, 'HIT').filter(hit => hit.targetId === a.state.tamer.id || hit.targetId === a.state.partner.id)) assert.ok(event.sourceKind !== 'PARTNER' || event.sourceId !== b.state.partner.id, 'two people at peace never hit each other');
  assert.equal(core.state.status, 'RUNNING');
});

test('pointing a partner at another person starts a fight between the two, and it calms down once they are far apart', () => {
  const { core, seats: [a, b] } = zoneWith({ seats: [{ ...A, entry: { x: 1400, y: 1400 } }, { ...B, entry: { x: 1500, y: 1400 } }] });
  for (const view of [a.state, b.state]) { view.tamer.maxHp = view.tamer.hp = 1e6; }
  assert.equal(a.focus(b.state.partner.id), b.state.partner.id);
  let events = core.takeEvents();
  const hostile = of(events, 'RIVAL_HOSTILE');
  assert.equal(hostile.length, 1);
  assert.equal(hostile[0].seat, 'S2', 'the one who is challenged hears of it');
  assert.equal(hostile[0].name, '阿明');
  events = run(core, 12);
  const hits = of(events, 'HIT').filter(hit => hit.sourceId === a.state.partner.id && (hit.targetId === b.state.partner.id || hit.targetId === b.state.tamer.id));
  assert.ok(hits.length > 0, 'the partner went for the other person\'s side');
  // Far apart for the calm time: both hear the fight is over.
  a.focus(null); b.focus(null);
  a.place(300, 300); b.place(2600, 2600);
  events = run(core, WORLD_SEAT_FEUD.calmSeconds + 2);
  const calm = of(events, 'RIVAL_CALM');
  assert.deepEqual(calm.map(event => event.seat).sort(), ['S1', 'S2']);
  a.place(1400, 1400); b.place(1460, 1400);
  events = run(core, 6);
  assert.equal(of(events, 'HIT').filter(hit => hit.sourceId === a.state.partner.id && [b.state.partner.id, b.state.tamer.id].includes(hit.targetId)).length, 0, 'at peace again');
});

test('an entrant the game plays turns on one person, not on everyone in the zone', () => {
  const { core, seats: [a, b] } = zoneWith({ rivals: [entrant()], seats: [{ ...A, entry: { x: 1400, y: 1450 } }, { ...B, entry: { x: 2500, y: 2500 } }] });
  const lead = a.state.enemies.find(body => body.kind === 'RIVAL_TAMER'), mate = a.state.enemies.find(body => body.kind === 'RIVAL_PARTNER');
  assert.ok(lead && mate, 'the entrant stands in the zone');
  for (const view of [a.state, b.state]) { view.tamer.maxHp = view.tamer.hp = 1e6; view.partner.maxHp = view.partner.hp = 1e6; }
  a.focus(lead.id);
  const hostile = of(core.takeEvents(), 'RIVAL_HOSTILE');
  assert.equal(hostile.length, 1);
  assert.equal(hostile[0].seat, 'S1');
  assert.equal(a.rivals()[0].hostile, true);
  assert.equal(b.rivals()[0].hostile, false, 'the other person is not at war with it');
  assert.ok(!('ai' in a.rivals()[0]), 'what a person sees never says who plays a seat');
  const events = run(core, 15);
  const theirs = of(events, 'HIT').filter(hit => hit.sourceId === mate.id || hit.sourceId === lead.id);
  assert.ok(theirs.some(hit => [a.state.tamer.id, a.state.partner.id].includes(hit.targetId)), 'it fights the one who challenged it');
  assert.ok(!theirs.some(hit => [b.state.tamer.id, b.state.partner.id].includes(hit.targetId)), 'and leaves the other alone');
});

test('a person who falls in a shared zone leaves what they carried on the ground; the zone goes on and the winner is told', () => {
  const { core, seats: [a, b] } = zoneWith({ spawns: { chests: [{ x: 1700, y: 1400 }] },
    seats: [{ ...A, entry: { x: 1400, y: 1400 } }, { ...B, entry: { x: 1700, y: 1400 } }] });
  a.state.tamer.maxHp = a.state.tamer.hp = 1e6;
  let events = run(core, 6);
  const opened = of(events, 'CHEST_OPEN');
  assert.equal(opened.length, 1);
  assert.equal(opened[0].seat, 'S2', 'the chest is the one standing by it');
  const carried = b.summary().carried.coins;
  assert.ok(carried > 0);
  assert.equal(a.summary().carried.coins, 0);
  b.state.tamer.hp = 3;
  a.focus(b.state.tamer.id);
  events = [];
  for (let t = 0; t < 20 && b.state.status === 'RUNNING'; t += 1 / 30) { core.step(1 / 30, () => ({ x: 0, y: 0 })); events.push(...core.takeEvents()); }
  assert.equal(b.state.status, 'DEFEATED');
  assert.equal(a.state.status, 'RUNNING');
  assert.equal(core.state.status, 'RUNNING', 'the zone goes on');
  assert.deepEqual(core.seats(), ['S1']);
  const end = of(events, 'RUN_END');
  assert.equal(end.length, 1); assert.equal(end[0].seat, 'S2');
  const fell = of(events, 'RIVAL_DEFEATED');
  assert.equal(fell.length, 1);
  assert.equal(fell[0].teamId, 'S2'); assert.equal(fell[0].byName, '阿明');
  assert.equal(a.state.kills, 1);
  const coins = of(events, 'DROP').filter(event => event.kind === 'COINS').reduce((sum, event) => sum + event.amount, 0);
  assert.ok(Math.abs(coins - carried) <= 2, `what was carried lies on the ground (${coins} of ${carried})`);
  // The winner picks it up.
  const pile = a.state.drops.find(entry => entry.kind === 'COINS');
  events = run(core, 8, { S1: toward(a.state.tamer, pile) });
  assert.ok(of(events, 'LOOT').some(event => event.seat === 'S1'));
  assert.ok(a.summary().carried.coins > 0);
  // Nothing hits a body that has left: the fallen side is out of every list.
  assert.equal(a.focus(b.state.partner.id), null);
});

test('a person walks on and another joins later: the zone stays as it is, and ids are never shared', () => {
  const { core, seats: [a, b] } = zoneWith({ spawns: { chests: [{ x: 1400, y: 1400 }] }, seats: [{ ...A, entry: { x: 1400, y: 1400 } }, { ...B, entry: { x: 2000, y: 2000 } }] });
  run(core, 6);
  assert.equal(a.state.chests[0].opened, true);
  const carry = b.carryOut();
  assert.equal(carry.level, 1);
  assert.ok(carry.pack && carry.hand, 'what the next zone needs of this person');
  core.part('S2');
  assert.deepEqual(core.seats(), ['S1']);
  assert.equal(b.here, false); assert.equal(a.here, true);
  assert.equal(a.focus(b.state.tamer.id), null);
  assert.throws(() => core.join({ ...A, entry: { x: 1, y: 1 } }), /WORLD_SEAT_TAKEN/);
  const c = core.join({ id: 'S3', name: '阿哲', look: 6, partner: { speciesId: 'species-187' }, entry: { x: 1300, y: 1300 }, carry });
  assert.equal(c.state.chests[0].opened, true, 'a chest opened before stays open');
  assert.equal(c.state.enemies, a.state.enemies);
  const ids = [a.state.tamer.id, a.state.partner.id, c.state.tamer.id, c.state.partner.id, ...c.state.enemies.map(body => body.id)];
  assert.equal(new Set(ids).size, ids.length);
  run(core, 2);
  assert.deepEqual(core.seats(), ['S1', 'S3']);
});

test('a shared zone replays exactly from the same seed and the same hands', () => {
  const play = () => {
    const { core, seats } = zoneWith({ spawns: { packs: [{ x: 1500, y: 1250, size: 4, elite: true }], chests: [{ x: 1650, y: 1500 }] }, seed: 11,
      seats: [{ ...A, entry: { x: 1400, y: 1400 } }, { ...B, entry: { x: 1650, y: 1450 } }] });
    seats[0].focus(seats[1].state.partner.id);
    const events = run(core, 25, { S1: { x: 0.3, y: -0.2 }, S2: { x: -0.1, y: 0.1 } });
    return JSON.stringify([events.length, seats.map(seat => [seat.state.status, seat.state.tamer.hp, seat.state.partner.hp, seat.state.tamer.x.toFixed(3), seat.state.kills, seat.summary().carried.coins]),
      seats[0].state.enemies.map(body => `${body.id}:${body.hp}`)]);
  };
  assert.equal(play(), play());
});

test('one person on their own is the seat P: what the game played before', () => {
  const battle = createZoneBattle({ terrain: openField(), zone: zoneOf({ packs: [{ x: 1500, y: 1300, size: 3, elite: false }], extraction: { x: 1800, y: 1800 } }), entry: { x: 1400, y: 1400 },
    partner: { speciesId: 'species-035' }, seed: 3 });
  assert.equal(battle.state.tamer.team, 'P');
  assert.equal(battle.state.tamer.id, 1, 'the tamer and partner are made before the zone\'s own bodies');
  assert.equal(battle.state.partner.id, 2);
  battle.step(1 / 30, { x: 0, y: 0 });
  battle.state.time = 119.99;
  battle.step(1 / 30, { x: 0, y: 0 });
  const events = battle.takeEvents(), danger = events.find(event => event.type === 'DANGER_UP');
  assert.deepEqual(danger?.extraction, { here: true, mapId: 'hm02', x: 1800, y: 1800, steps: 0 });
  assert.deepEqual(worldExtractionHint(zoneOf(), null, { x: 1800, y: 1800 }), danger.extraction);
  assert.equal(worldExtractionHint(zoneOf(), null, null), null);
  assert.equal(battle.state.extraction.radius > 0, true, 'the person\'s own view of the way out');
  battle.state.tamer.hp = 0;
  assert.equal(battle.step(1 / 30, { x: 0, y: 0 }), battle.state);
});
