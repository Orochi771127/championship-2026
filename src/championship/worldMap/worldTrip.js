// World map online (WORLD_ONLINE_20261218): one shared trip. Up to 16 entrants on one random world: the people who
// came, and the game's own entrants for the seats nobody took. Owner 2026-12-18: nothing a person sees tells the two
// apart; only this module and the trip server know who plays a seat (`ai` on the entrant records, never sent).
//
// Each zone somebody stands in runs one shared fight (createZoneCore); a zone nobody is in has no fight, and its
// entrants move on by the clock (createWorldTravel), as they do in one person's trip. Pure, like the fight: no DOM,
// no clock, no network. The trip server (server/world-trip) steps it at a fixed beat.

import { createZoneCore } from './worldBattle.js';
import { WORLD_BATTLE_RULES } from './worldBattleRules.js';
import { createWorldRun, worldStartSpot } from './worldRun.js';
import { createWorldRandom } from './worldRandom.js';
import { createWorldTravel, rollWorldTeams, WORLD_TEAM_RULES } from './worldTeams.js';
import { rollWorldEntrants, WORLD_ENTRANT_COUNT } from './worldEntrants.js';

export const WORLD_TRIP_RULES = Object.freeze({
  seats: WORLD_ENTRANT_COUNT,   // entrants on a trip, people and the game's together
  lastMinute: 30 * 60,          // trip seconds: whoever is still out there then falls where they stand (a trip ends)
  awayGrace: 60,                // seconds a person may be gone (a dropped line) before they fall where they stand
  feed: 12                      // trip news kept for a person who comes back
});

// What a person may do with their seat (the seat API's own verbs).
const VERBS = new Set(['setStrategy', 'focus', 'recall', 'dodge', 'castSkill', 'burst', 'useItem', 'activateEvent', 'buy', 'chooseBoon', 'throwCard', 'bank', 'leave']);
const TRIP_NEWS = new Set(['RIVAL_DEFEATED', 'RIVAL_EXTRACTED']);
const nameHash = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/**
 * world: buildTripWorld(expansions, { seed }). terrainOf(zone): its createWorldZoneTerrain. seed: the trip's.
 * people: [{ name, look, partner: { speciesId, ... }, perks?, bring?, hand? }], in the order they sat down; each gets
 * the seat id `S1`, `S2`... The rest of the seats are the game's.
 */
export function createWorldTrip({ world, terrainOf, seed, people: guests, locale = 'zh-Hant', rules = WORLD_TRIP_RULES, teamRules = WORLD_TEAM_RULES, battleRules = WORLD_BATTLE_RULES }) {
  if (!world) throw new Error('WORLD_TRIP_NO_WORLD');
  if (!Array.isArray(guests) || !guests.length || guests.length > rules.seats) throw new Error('WORLD_TRIP_PEOPLE');
  const random = createWorldRandom(seed);
  const byMap = new Map(world.zones.map(zone => [zone.mapId, zone]));

  // ---- the 16 seats ------------------------------------------------------------------------
  const ai = rules.seats - guests.length;
  const stand = rollWorldEntrants(random.fork('entrants'), { count: ai, locale, taken: { names: guests.map(guest => guest.name), looks: guests.map(guest => guest.look) } });
  const numbers = random.fork('seats').shuffle([...Array(rules.seats).keys()].map(n => n + 1));
  stand.forEach((entrant, index) => { entrant.seat = numbers[guests.length + index]; });
  const records = rollWorldTeams(world, random.fork('teams'), { ...teamRules, count: ai }, stand);
  // People start where no entrant does, each in a zone of their own while there are zones.
  const held = new Set(records.map(record => record.mapId));
  const free = random.fork('homes').shuffle(world.zones.filter(zone => !held.has(zone.mapId)).map(zone => zone.mapId));
  const spots = new Map();
  const people = guests.map((guest, index) => {
    const home = free.length ? free[index % free.length] : world.layout.startMap, zone = byMap.get(home);
    const taken = spots.get(home) ?? [];
    const spot = worldStartSpot(zone, terrainOf(zone), { away: taken });
    taken.push(spot); spots.set(home, taken);
    return {
      id: `S${index + 1}`, seat: numbers[index], name: String(guest.name ?? '').trim() || `P${numbers[index]}`, look: guest.look ?? 0,
      partner: guest.partner, perks: guest.perks ?? null, bring: guest.bring ?? null, hand: guest.hand ?? null,
      run: createWorldRun(world, { startMap: home, startAt: () => spot }),
      core: null, api: null, status: 'WAITING', awayAt: null, summary: null, mapId: home
    };
  });
  const personById = new Map(people.map(person => [person.id, person]));

  // ---- zones -------------------------------------------------------------------------------
  let time = 0, status = 'RUNNING', curses = 0;
  const open = new Map();           // mapId -> the zone's shared fight, while somebody is in it
  const memory = new Map();         // mapId -> what the zone keeps between visits
  const visits = new Map();
  const events = [];
  const feed = [];
  const say = event => { events.push(event); return event; };
  function news(type, record, extra = {}) {
    const entry = say({ type, teamId: record.id, name: record.name, mapId: record.mapId, at: time, trip: true, ...extra });
    feed.push(entry); if (feed.length > rules.feed) feed.shift();
  }
  // An entrant with a body walked out of a zone somebody is in: on into the next one, if somebody is there too.
  const tripTeams = { moved: (record, fromMap) => { open.get(record.mapId)?.admit(record, fromMap); } };
  function openZone(mapId) {
    const zone = byMap.get(mapId), visit = visits.get(mapId) ?? 0;
    visits.set(mapId, visit + 1);
    const core = createZoneCore({ terrain: terrainOf(zone), zone, seed: (seed ^ nameHash(mapId) ^ Math.imul(visit, 0x9E37)) >>> 0, world, rules: battleRules,
      time, memory: memory.get(mapId) ?? null, rivals: records, curses, tripTeams });
    core.populate();
    open.set(mapId, core);
    return core;
  }
  function closeZone(mapId) {
    const core = open.get(mapId);
    const left = core.carryZone();
    memory.set(mapId, left.memory);
    curses = Math.max(curses, left.curses ?? 0);
    core.close(); open.delete(mapId);
    collect(core, mapId);
  }
  // The others hear of a fall or a way out wherever they are. A person's own end says nothing of who plays the seats.
  function collect(core, mapId) {
    for (const event of core.takeEvents()) {
      event.mapId ??= mapId;
      if (event.type === 'RUN_END') {
        const person = personById.get(event.seat);
        if (person?.status === 'RUNNING') finish(person);
        event.summary = person?.summary ?? event.summary;
      }
      if (hush !== null && event.type === 'RIVAL_DEFEATED' && event.teamId === hush) continue;
      if (TRIP_NEWS.has(event.type)) { event.trip = true; feed.push(event); if (feed.length > rules.feed) feed.shift(); }
      events.push(event);
    }
  }
  const holds = id => { for (const core of open.values()) if (core.holds(id)) return true; return false; };
  const travel = createWorldTravel({ world, random: random.fork('travel'), records, news, hasBody: holds, rules: teamRules });
  const watch = {
    watched: mapId => open.has(mapId),
    full: mapId => (open.get(mapId)?.crowd() ?? 0) >= teamRules.hereMax,
    arrive: (record, fromMap) => { open.get(record.mapId)?.admit(record, fromMap); }
  };
  function left() {
    let count = 0;
    for (const person of people) if (person.status === 'RUNNING' || person.status === 'WAITING') count++;
    for (const record of records) if (record.status === 'ACTIVE') count++;
    return count;
  }

  // ---- people ------------------------------------------------------------------------------
  function enter(person, entry, carry) {
    const mapId = person.run.zone.mapId, core = open.get(mapId) ?? openZone(mapId);
    const company = core.seats().length > 0;
    person.core = core; person.mapId = mapId;
    person.api = core.join({ id: person.id, entry, carry, partner: person.partner, perks: person.perks, name: person.name, look: person.look,
      ...(carry ? null : { bring: person.bring, hand: person.hand }) });
    // Whoever is already here hears them walk in, as they hear one of the game's entrants (worldTeams.js): an arrival
    // nobody announced would say who it is. The person themself is not told (`except`).
    if (company) say({ type: 'RIVAL_ENTER', teamId: person.id, name: person.name, mapId, x: person.api.state.tamer.x, y: person.api.state.tamer.y, except: person.id });
  }
  function cross(person, exit) {
    const from = person.mapId, carry = person.api.carryOut();
    person.core.part(person.id);
    collect(person.core, from);
    const { entry } = person.run.cross(exit);
    enter(person, entry, carry);
    say({ type: 'CROSSED', seat: person.id, from, mapId: person.mapId, x: entry.x, y: entry.y });
  }
  function finish(person) {
    person.status = person.api.state.status;
    person.summary = person.api.summary();
    person.summary = { ...person.summary, entrants: { seats: rules.seats, left: left() } };
  }
  // The last minute ends every person still out there at once, and only people: that news would name them all.
  let hush = null;
  function fall(person, reason) {
    if (person.status !== 'RUNNING') return;
    person.api.forfeit();
    hush = reason === 'TIME' ? person.id : null;
    collect(person.core, person.mapId);
    hush = null;
    if (person.status === 'RUNNING') finish(person);
    person.summary.reason = reason;
  }

  function start() {
    if (status !== 'RUNNING' || people.some(person => person.status !== 'WAITING')) return;
    for (const person of people) { person.status = 'RUNNING'; enter(person, person.run.entry, null); }
  }

  /** One beat. inputOf(seatId) -> { x, y }, each person's stick. */
  function step(dt, inputOf = () => null) {
    if (status !== 'RUNNING' || !(dt > 0)) return;
    if (people[0].status === 'WAITING') start();
    dt = Math.min(dt, 0.1);
    time += dt;
    for (const [mapId, core] of open) { core.step(dt, inputOf); collect(core, mapId); }
    for (const person of people) {
      if (person.status !== 'RUNNING') continue;
      const st = person.api.state;
      if (st.status !== 'RUNNING') { finish(person); continue; }
      if (person.awayAt !== null && time - person.awayAt > rules.awayGrace) { fall(person, 'AWAY'); continue; }
      const move = person.run.check(st.tamer.x, st.tamer.y);
      if (move?.type === 'WARP') { person.api.place(move.at.x, move.at.y); person.run.warped(); }
      else if (move?.type === 'EXIT') cross(person, move.exit);
    }
    for (const record of records) if (record.status === 'ACTIVE' && !holds(record.id)) travel.advance(record, time, watch);
    for (const [mapId, core] of [...open]) if (!core.seats().length) closeZone(mapId);
    if (time >= rules.lastMinute) for (const person of people) fall(person, 'TIME');
    if (people.every(person => person.status !== 'RUNNING')) {
      status = 'DONE';
      for (const mapId of [...open.keys()]) closeZone(mapId);
      say({ type: 'TRIP_END', at: time });
    }
  }

  const personOf = id => personById.get(id) ?? null;
  return Object.freeze({
    world, seed,
    get time() { return time; },
    get status() { return status; },
    start, step,
    /** A person's move. Returns the seat's answer, or null when that person cannot act. */
    act(id, verb, ...args) {
      const person = personOf(id);
      if (!person || person.status !== 'RUNNING' || !VERBS.has(verb)) return null;
      const answer = person.api[verb](...args);
      collect(person.core, person.mapId);
      return answer ?? null;
    },
    /** A person's line dropped (true) or came back (false). Gone longer than awayGrace, they fall. */
    away(id, gone) { const person = personOf(id); if (person) person.awayAt = gone ? (person.awayAt ?? time) : null; },
    /** A person leaves the trip for good: they fall where they stand. */
    quit(id) { const person = personOf(id); if (person) fall(person, 'QUIT'); },
    /** Drain the events since the last call. `seat`: one person's own; `trip`: everybody's news; else the zone's (`mapId`). */
    takeEvents() { return events.splice(0, events.length); },
    /** A person's seat (its state is their view) and the zone they are in. */
    seatOf: id => personOf(id)?.api ?? null,
    zoneOf: id => personOf(id)?.core ?? null,
    /** The trip's news so far, for a person who comes back. */
    feed: () => feed.slice(),
    /** Everybody on the board, in seat order, as everybody sees them: a seat, a name, a look. */
    board: () => [...people.map(person => ({ seat: person.seat, name: person.name, look: person.look })),
      ...stand.map(entrant => ({ seat: entrant.seat, name: entrant.name, look: entrant.look }))].sort((a, b) => a.seat - b.seat),
    /** Entrants still on the trip, people and the game's together. */
    left,
    people: () => people.map(person => ({ id: person.id, seat: person.seat, name: person.name, status: person.status, mapId: person.mapId, summary: person.summary })),
    /** For the trip server's own record and the back office only: never sent to a person. */
    record: () => ({
      seed, time, status, seats: rules.seats, people: people.length, ai,
      results: people.map(person => ({ id: person.id, seat: person.seat, result: person.status, reason: person.summary?.reason ?? null, coins: person.summary?.carried?.coins ?? 0, banked: person.summary?.banked?.coins ?? 0 })),
      entrants: records.map(record => ({ id: record.id, seat: record.seat, ai: record.ai !== false, status: record.status, mapId: record.mapId, level: record.level }))
    }),
    diagnostics: () => ({ zones: open.size, bodies: [...open.values()].reduce((sum, core) => sum + core.diagnostics().bodies, 0) })
  });
}
