// One shared world map trip on the trip server (WORLD_ONLINE_20261218): who sits in it, the wait for people, the beat,
// and what each person is sent. The trip itself is src/championship/worldMap/worldTrip.js; this file only seats people
// and carries their sticks and moves in, and their views out.
//
// Pure: no socket, no clock and no storage. The Durable Object (tripObject.mjs) and the tests run the same file; time
// is the `now` each call is given. A trip lives in memory only: a server that loses it loses the trip (it is a game of
// minutes, and nothing in it is anybody's save).
//
// Owner 2026-12-18: seats nobody takes are the game's, and nothing a person is sent says which. So the wait says only
// "matching" and how long; who came is shown at the start, all sixteen at once, as the one-person trip shows its board.

import { worldEventsFor, worldView } from '../../src/championship/worldMap/worldWire.js';

export const TRIP_PROTOCOL = 1;
export const TRIP_ROOM_RULES = Object.freeze({
  seats: 16,
  beatMs: 50,               // 20 steps of the trip a second
  viewEvery: 2,             // a view every second beat: 10 a second
  fillMs: 20000,            // how long a trip waits for more people after the first sat down
  silentMs: 10000,          // a line not heard from for this long counts as dropped (the trip's away clock runs)
  catchUpMs: 1000,          // at most this much of the trip is run at once after a late timer
  wallMs: 35 * 60000,       // whatever happens, a trip on this server ends after this long
  nameChars: 12,
  controlBytes: 1024, controlsPerWindow: 90, controlWindowMs: 10000, sticksPerSecond: 25
});
// What a person may pass to each move, argument by argument: the game's own moves only, and for each the shape of what
// the one-person game passes (worldBattle.js seat API). Anything else is not run.
const id = value => value === null || (Number.isSafeInteger(value) && value >= 0);
const unit = value => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1.5;
const spot = value => typeof value === 'number' && Number.isFinite(value) && value >= -1000 && value <= 10000;
const small = top => value => Number.isInteger(value) && value >= 0 && value < top;
const word = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(value);
const VERBS = Object.freeze({
  setStrategy: [word], focus: [id], recall: [], dodge: [unit, unit], castSkill: [small(4)], burst: [], useItem: [word],
  activateEvent: [id], buy: [small(12)], chooseBoon: [small(6)], throwCard: [small(8), spot, spot], bank: [], leave: []
});
/** The move's arguments when they fit its shape (missing trailing ones are left to the move's defaults), else null. */
export function tripMoveArgs(verb, args) {
  const shape = Object.hasOwn(VERBS, verb) ? VERBS[verb] : null;
  if (!shape) return null;
  const given = Array.isArray(args) ? args : [];
  if (given.length > shape.length) return null;
  return given.every((value, index) => shape[index](value)) ? given : null;
}

/** A name as a person typed it: one line, no control characters, at most nameChars characters. */
export function tripName(text, rules = TRIP_ROOM_RULES) {
  const clean = [...String(text ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim()].slice(0, rules.nameChars).join('');
  return clean;
}

/**
 * id: the trip's name on the server. makeTrip({ seed, worldSeed, people }) builds the trip (createWorldTrip on
 * buildTripWorld(.., { seed: worldSeed })). Only worldSeed is ever sent: with the trip's own seed a device could work out
 * which names are the game's. partnerOk(speciesId): may it fight. A line is known by its token (the DO keeps it on the
 * socket): seats never move when somebody leaves the wait.
 */
export function createTripRoom({ id, now, makeTrip, partnerOk = () => true, seed = 1, worldSeed = 2, rules = TRIP_ROOM_RULES, viewOf = worldView }) {
  const seats = new Map();           // token -> { token, name, look, speciesId, online, heardAt, stick, memo, pid, index }
  let order = [];                    // the seats on the trip, in seat order S1, S2... (set at the start)
  let phase = 'FILL', fillBy = null, trip = null, beat = 0, pumpedAt = now, startedAt = null, carry = 0;
  const createdAt = now;
  const out = [];
  const send = (to, msg) => out.push({ to, msg });
  const flush = () => out.splice(0, out.length);

  function start(t) {
    // Who closed the game while waiting is not on the trip.
    for (const [token, seat] of seats) if (!seat.online) seats.delete(token);
    order = [...seats.values()];
    order.forEach((seat, index) => { seat.index = index; seat.pid = `S${index + 1}`; seat.heardAt = t; });
    phase = 'PLAY'; startedAt = t; pumpedAt = t; carry = 0;
    // The game's names are rolled in the language of whoever sat down first.
    trip = makeTrip({ seed, worldSeed, locale: order[0].locale, people: order.map(seat => ({ name: seat.name, look: seat.look, partner: { speciesId: seat.speciesId } })) });
    trip.start();
    for (const seat of order) send(seat.token, { k: 'start', ...welcomeOf(seat) });
  }
  function welcomeOf(seat) {
    const person = trip.people()[seat.index];
    seat.memo = {}; seat.events = []; seat.ended = false;
    const view = person.status === 'RUNNING' ? viewOf(trip, person.id, seat.memo) : null;
    return { v: TRIP_PROTOCOL, world: worldSeed, seat: person.seat, board: trip.board(), left: trip.left(), feed: worldEventsFor(trip, person.id, trip.feed(), seat.memo), view,
      end: person.status === 'RUNNING' ? null : { result: person.status, summary: person.summary } };
  }

  /** A line asks for a seat. hello: { name, look, partner: { speciesId } }; token: a seat this line had before. */
  function sit({ hello = null, token = null, newToken }, t) {
    const back = token ? seats.get(token) : null;
    if (token && !back) return { ok: false, reason: 'SEAT_GONE', out: [] };
    if (back) {
      back.online = true; back.heardAt = t; back.stick = null;
      if (phase === 'PLAY') { trip.away(back.pid, false); send(back.token, { k: 'start', ...welcomeOf(back) }); }
      else send(back.token, { k: 'wait', v: TRIP_PROTOCOL, token: back.token, left: Math.max(0, fillBy - t), phase });
      return { ok: true, token: back.token, out: flush() };
    }
    if (phase !== 'FILL') return { ok: false, reason: 'TRIP_STARTED', out: [] };
    if (seats.size >= rules.seats) return { ok: false, reason: 'TRIP_FULL', out: [] };
    const speciesId = String(hello?.partner?.speciesId ?? '');
    if (!partnerOk(speciesId)) return { ok: false, reason: 'PARTNER', out: [] };
    const look = Number.isInteger(hello?.look) && hello.look >= 0 && hello.look < 16 ? hello.look : 0;
    const locale = typeof hello?.locale === 'string' ? hello.locale.slice(0, 8) : 'zh-Hant';
    seats.set(newToken, { token: newToken, name: tripName(hello?.name, rules), look, speciesId, locale, online: true, heardAt: t, stick: null, memo: {}, pid: null, index: -1 });
    fillBy ??= t + rules.fillMs;
    // How long is left, never the time on this clock: a device's own clock may be minutes off.
    send(newToken, { k: 'wait', v: TRIP_PROTOCOL, token: newToken, left: Math.max(0, fillBy - t), phase });
    if (seats.size >= rules.seats) start(t);
    return { ok: true, token: newToken, out: flush() };
  }

  /** A line's message (parsed JSON). */
  function hear(token, msg, t) {
    const seat = seats.get(token);
    if (!seat || !msg || typeof msg !== 'object') return { out: flush() };
    seat.heardAt = t;
    if (msg.k === 'in') {
      const x = Number(msg.x), y = Number(msg.y);
      if (Number.isFinite(x) && Number.isFinite(y)) { const far = Math.hypot(x, y); seat.stick = far > 1 ? { x: x / far, y: y / far } : far > 0.02 ? { x, y } : null; }
    } else if (msg.k === 'do' && phase === 'PLAY') {
      const args = tripMoveArgs(msg.verb, msg.a);
      if (args) {
        const answer = trip.act(seat.pid, msg.verb, ...args);
        if (msg.n === 'ping' || (Number.isSafeInteger(msg.n) && msg.n >= 0)) send(token, { k: 'did', n: msg.n, ok: answer !== null && answer !== false });
      }
    } else if (msg.k === 'bye') {
      if (phase === 'PLAY') trip.quit(seat.pid);
      else { seats.delete(token); if (!seats.size) fillBy = null; }
      return { out: flush(), left: true };
    }
    return { out: flush() };
  }

  /** A line dropped (closed, or silent too long). */
  function drop(token) {
    const seat = seats.get(token);
    if (!seat) return { out: flush() };
    seat.online = false; seat.stick = null;
    if (phase === 'PLAY') trip.away(seat.pid, true);
    return { out: flush() };
  }

  // Where each person's events go: their own, their zone's, and everybody's news.
  function route(events) {
    if (!events.length) return;
    const people = trip.people();
    for (const seat of order) {
      if (!seat.online) continue;
      const person = people[seat.index];
      for (const event of events) {
        if (event.except === person.id) continue;
        if (event.seat !== undefined ? event.seat === person.id : event.trip || event.type === 'TRIP_END' || event.mapId === person.mapId) seat.events.push(event);
      }
    }
  }

  /** The clock: runs the trip in whole beats and sends views. Returns { out, over, next } (next: when to look again). */
  function pump(t) {
    if (phase === 'FILL') {
      if (fillBy !== null && t >= fillBy) { if ([...seats.values()].some(seat => seat.online)) start(t); else phase = 'OVER'; }
      if (phase !== 'PLAY') return { out: flush(), over: phase === 'OVER', next: fillBy };
    }
    if (phase === 'OVER') return { out: flush(), over: true, next: null };
    carry = Math.min(rules.catchUpMs, carry + Math.max(0, t - pumpedAt)); pumpedAt = t;
    const inputOf = pid => order[Number(pid.slice(1)) - 1]?.stick ?? null;
    while (carry >= rules.beatMs && trip.status === 'RUNNING') {
      carry -= rules.beatMs; beat++;
      trip.step(rules.beatMs / 1000, inputOf);
      route(trip.takeEvents());
      if (beat % rules.viewEvery !== 0) continue;
      const people = trip.people(), left = trip.left();
      for (const seat of order) {
        if (!seat.online || seat.ended) continue;
        const person = people[seat.index];
        const msg = { k: 'v', b: beat, left };
        if (person.status === 'RUNNING') msg.view = viewOf(trip, person.id, seat.memo);
        else { seat.ended = true; msg.end = { result: person.status, summary: person.summary }; }
        msg.e = worldEventsFor(trip, person.id, seat.events, seat.memo);
        seat.events = [];
        send(seat.token, msg);
      }
    }
    const closing = [];
    for (const seat of order) if (seat.online && t - seat.heardAt > rules.silentMs) { drop(seat.token); closing.push(seat.token); }
    if (trip.status !== 'RUNNING' || t - startedAt > rules.wallMs) {
      if (trip.status === 'RUNNING') for (const person of trip.people()) trip.quit(person.id);
      route(trip.takeEvents());
      // No list of how the people did: next to the board of sixteen it would say which seats were the game's.
      for (const seat of order) if (seat.online) send(seat.token, { k: 'over', e: worldEventsFor(trip, seat.pid, seat.events, seat.memo), end: seat.ended ? undefined : { result: trip.people()[seat.index].status, summary: trip.people()[seat.index].summary } });
      phase = 'OVER';
      return { out: flush(), over: true, next: null, closing };
    }
    return { out: flush(), over: false, next: t + rules.beatMs, closing };
  }

  return Object.freeze({
    id, createdAt,
    get phase() { return phase; },
    get fillBy() { return fillBy; },
    get trip() { return trip; },
    get beat() { return beat; },
    count: () => seats.size,
    online: () => [...seats.values()].filter(seat => seat.online).length,
    has: token => seats.has(token),
    sit, hear, drop, pump,
    /** For the server's own record and the back office: who played which seat. Never sent to a person. */
    record: () => (trip ? { id, createdAt, startedAt, ...trip.record() } : { id, createdAt, startedAt: null, people: seats.size })
  });
}
