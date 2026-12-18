// World map online, step 2 (WORLD_ONLINE_20261218): one shared trip of 16 entrants, people and the game's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildTripWorld } from '../src/championship/worldMap/worldLayoutPlanner.js';
import { createWorldTrip, WORLD_TRIP_RULES } from '../src/championship/worldMap/worldTrip.js';
import { exitPoint } from '../src/championship/worldMap/worldRun.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';

const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
const terrains = new Map();
const terrainOf = zone => { if (!terrains.has(zone.mapId)) terrains.set(zone.mapId, createWorldZoneTerrain(expansions.environments[zone.fieldId])); return terrains.get(zone.mapId); };
const SPECIES = ['species-035', 'species-061', 'species-150', 'species-187'];
const guests = count => [...Array(count).keys()].map(i => ({ name: ['阿明', '小晴', '阿哲', 'Mika'][i] ?? `訪客${i}`, look: i, partner: { speciesId: SPECIES[i % 4] } }));
const tripOf = ({ seed = 11, people = 3, rules = WORLD_TRIP_RULES } = {}) => createWorldTrip({ world: buildTripWorld(expansions, { seed }), terrainOf, seed, people: guests(people), rules });
function run(trip, seconds, inputOf = () => null) {
  const events = [];
  for (let t = 0; t < seconds && trip.status === 'RUNNING'; t += 1 / 20) { trip.step(1 / 20, inputOf); events.push(...trip.takeEvents()); }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);
const sturdy = (trip, id) => { const st = trip.seatOf(id).state; for (const body of [st.tamer, st.partner]) { body.maxHp = body.hp = 1e7; } };
/** Puts a person on one of their zone's exits and lets the trip see it. */
function walkOut(trip, id, pick = exits => exits[0]) {
  const exit = pick(trip.zoneOf(id).zone.exits), spot = exitPoint(exit, 0.6);
  trip.seatOf(id).place(spot.x, spot.y);
  return { exit, events: run(trip, 0.1) };
}

test('sixteen seats: the people and the game\'s entrants look the same to everybody', () => {
  const trip = tripOf({ people: 3 });
  run(trip, 0.1);
  const board = trip.board();
  assert.equal(board.length, 16);
  assert.deepEqual(board.map(entry => entry.seat), [...Array(16).keys()].map(n => n + 1));
  assert.equal(new Set(board.map(entry => entry.name.toLowerCase())).size, 16, 'no name twice');
  for (const entry of board) assert.deepEqual(Object.keys(entry).sort(), ['look', 'name', 'seat']);
  assert.deepEqual(trip.people().map(person => person.name), ['阿明', '小晴', '阿哲']);
  assert.equal(trip.left(), 16);
  // Only the trip's own record (the server and the back office) says who plays a seat.
  const record = trip.record();
  assert.equal(record.people, 3); assert.equal(record.ai, 13);
  assert.equal(record.entrants.length, 13);
  assert.ok(record.entrants.every(entrant => entrant.ai === true));
  // Each person starts in a zone of their own, where no entrant starts.
  const homes = trip.people().map(person => person.mapId);
  assert.equal(new Set(homes).size, 3);
  for (const home of homes) assert.ok(!record.entrants.some(entrant => entrant.mapId === home));
  for (const person of trip.people()) assert.equal(trip.seatOf(person.id).state.status, 'RUNNING');
});

test('a person crosses into the next zone with what they carry; the zone they left keeps what happened in it', () => {
  const trip = tripOf({ people: 1 });
  run(trip, 0.2);
  const seat = trip.seatOf('S1'), home = trip.people()[0].mapId, core = trip.zoneOf('S1');
  // A chest opened here stays open when the person comes back.
  const chest = core.state.chests[0];
  if (chest) { seat.place(chest.x, chest.y + 20); run(trip, 1.5); }
  const opened = core.state.chests.filter(entry => entry.opened).map(entry => entry.index);
  seat.state.level = 3;
  const { exit, events } = walkOut(trip, 'S1');
  const crossed = of(events, 'CROSSED');
  assert.equal(crossed.length, 1);
  assert.equal(crossed[0].seat, 'S1'); assert.equal(crossed[0].from, home); assert.equal(crossed[0].mapId, exit.toMap);
  assert.equal(trip.people()[0].mapId, exit.toMap);
  assert.notEqual(trip.zoneOf('S1'), core);
  assert.equal(trip.seatOf('S1').state.level, 3, 'the trip level crosses with them');
  assert.equal(core.state.status, 'CLOSED', 'nobody is left in the old zone');
  assert.equal(trip.diagnostics().zones, 1);
  // Back again: the same zone, a new fight, its chests as they were left.
  run(trip, 1);
  const back = trip.zoneOf('S1').zone.exits.find(entry => entry.toMap === home);
  walkOut(trip, 'S1', () => back);
  assert.equal(trip.people()[0].mapId, home);
  assert.deepEqual(trip.zoneOf('S1').state.chests.filter(entry => entry.opened).map(entry => entry.index), opened);
});

test('two people who walk into the same zone share its fight', () => {
  const trip = tripOf({ people: 2, seed: 22 });
  run(trip, 0.2);
  const [a, b] = trip.people();
  const heard = [];
  // Walk A towards B's zone, one step at a time along the map.
  for (let hops = 0; hops < 8 && trip.zoneOf('S1') !== trip.zoneOf('S2'); hops++) {
    const target = trip.people()[1].mapId, world = trip.world;
    const steps = new Map([[target, 0]]), queue = [target];
    for (let head = 0; head < queue.length; head++) for (const exit of world.zones.find(zone => zone.mapId === queue[head]).exits) if (!steps.has(exit.toMap)) { steps.set(exit.toMap, steps.get(queue[head]) + 1); queue.push(exit.toMap); }
    heard.push(...walkOut(trip, 'S1', exits => exits.reduce((best, exit) => (steps.get(exit.toMap) < steps.get(best.toMap) ? exit : best))).events);
    heard.push(...run(trip, 0.5));
  }
  assert.equal(trip.zoneOf('S1'), trip.zoneOf('S2'), `${a.mapId} -> ${b.mapId}`);
  // B hears A walk in as they would hear one of the game's entrants; A is not told of themself.
  const enter = of(heard, 'RIVAL_ENTER').filter(event => event.teamId === 'S1');
  assert.equal(enter.length, 1);
  assert.equal(enter[0].mapId, trip.people()[1].mapId); assert.equal(enter[0].except, 'S1'); assert.equal(enter[0].name, a.name);
  assert.deepEqual(trip.zoneOf('S1').seats(), ['S2', 'S1']);
  assert.equal(trip.seatOf('S1').state.enemies, trip.seatOf('S2').state.enemies);
  assert.equal(trip.diagnostics().zones, 1);
});

test('the game\'s entrants walk into a zone somebody is in, and move on by the clock where nobody is', () => {
  const trip = tripOf({ people: 1, seed: 4242 });
  run(trip, 0.1);
  const here = trip.people()[0].mapId, next = trip.zoneOf('S1').zone.exits[0].toMap;
  sturdy(trip, 'S1');
  const records = trip.record().entrants;
  assert.ok(records.length === 15);
  // Every entrant one zone away and ready to move (the trip's own records, which every zone shares): some walk in,
  // at most two at once.
  const live = trip.zoneOf('S1');
  for (const record of live.state.rivals) Object.assign(record, { mapId: next, goal: 'FARM', nextTravelAt: 0 });
  let events = run(trip, 0.5);
  const entered = of(events, 'RIVAL_ENTER').filter(event => event.mapId === here);
  assert.ok(entered.length >= 1 && entered.length <= 2, `${entered.length} walked in`);
  assert.equal(live.crowd(), entered.length);
  // Away from people the trip goes on: falls and ways out are news for everybody.
  events = run(trip, 400);
  const news = events.filter(event => event.trip);
  assert.ok(news.length > 0);
  assert.ok(news.every(event => ['RIVAL_DEFEATED', 'RIVAL_EXTRACTED'].includes(event.type)));
  assert.ok(trip.feed().length > 0 && trip.feed().length <= WORLD_TRIP_RULES.feed);
  assert.equal(trip.left(), 1 + trip.record().entrants.filter(entrant => entrant.status === 'ACTIVE').length);
});

test('a dropped line: back in time nothing happens; gone too long, the person falls where they stand', () => {
  const trip = tripOf({ people: 2 });
  run(trip, 0.2);
  sturdy(trip, 'S1'); sturdy(trip, 'S2');
  trip.away('S1', true);
  run(trip, WORLD_TRIP_RULES.awayGrace - 5);
  trip.away('S1', false);
  run(trip, 10);
  assert.equal(trip.people()[0].status, 'RUNNING');
  trip.away('S2', true);
  const events = run(trip, WORLD_TRIP_RULES.awayGrace + 2);
  const end = of(events, 'RUN_END');
  assert.equal(end.length, 1);
  assert.equal(end[0].seat, 'S2'); assert.equal(end[0].result, 'DEFEATED');
  assert.equal(end[0].summary.reason, 'AWAY');
  assert.deepEqual(end[0].summary.entrants, { seats: 16, left: trip.left() }, 'an end never says who played the seats');
  const fell = of(events, 'RIVAL_DEFEATED').find(event => event.teamId === 'S2');
  assert.ok(fell?.trip, 'everybody hears of it');
  assert.equal(trip.people()[1].status, 'DEFEATED');
  assert.equal(trip.act('S2', 'dodge', 1, 0), null, 'a person who is out cannot act');
  assert.equal(trip.act('S1', 'selfDestruct'), null, 'only the seat\'s own moves');
});

test('the trip ends when everybody is out, and at its last minute at the latest', () => {
  const trip = tripOf({ people: 2 });
  run(trip, 0.2);
  trip.quit('S1');
  let events = run(trip, 0.2);
  assert.equal(trip.status, 'RUNNING');
  trip.quit('S2');
  events = run(trip, 0.2);
  assert.equal(trip.status, 'DONE');
  assert.equal(of(events, 'TRIP_END').length, 1);
  assert.equal(trip.diagnostics().zones, 0);
  assert.deepEqual(trip.record().results.map(result => [result.id, result.result, result.reason]), [['S1', 'DEFEATED', 'QUIT'], ['S2', 'DEFEATED', 'QUIT']]);

  const short = tripOf({ people: 2, rules: { ...WORLD_TRIP_RULES, lastMinute: 3 } });
  events = run(short, 5);
  assert.equal(short.status, 'DONE');
  assert.deepEqual(of(events, 'RUN_END').map(event => event.summary.reason), ['TIME', 'TIME']);
  // Every person ends at the last minute and no entrant does: news of those falls would name the people.
  assert.equal(of(events, 'RIVAL_DEFEATED').filter(event => event.teamId === 'S1' || event.teamId === 'S2').length, 0);
});

test('a trip replays exactly from the same seed, people and hands', () => {
  const play = () => {
    const trip = tripOf({ people: 3, seed: 907 });
    const events = run(trip, 30, id => ({ S1: { x: 1, y: 0 }, S2: { x: 0, y: 1 }, S3: { x: -0.7, y: -0.7 } })[id]);
    return JSON.stringify([events.length, trip.people(), trip.record()]);
  };
  assert.equal(play(), play());
});
