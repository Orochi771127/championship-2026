// World map online, step 3 (WORLD_ONLINE_20261218): the trip server (server/world-trip) and what it sends a device
// (src/championship/worldMap/worldWire.js), run in Node with a stand-in for Cloudflare. Time is a number the tests move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { TRIP_ROOM_RULES, createTripRoom, tripMoveArgs, tripName } from '../server/world-trip/tripRoom.mjs';
import { lobbyClass, tripClass, tripEntry } from '../server/world-trip/tripObject.mjs';
import { partnerOk, tripMaker } from '../server/world-trip/tripWorld.mjs';
import { WORLD_TRIP_RULES } from '../src/championship/worldMap/worldTrip.js';
import { createWorldMirror, worldEventsFor } from '../src/championship/worldMap/worldWire.js';
import { joinWorldTrip, worldServerFromPage } from '../src/championship/worldMap/worldOnline.js';
import { resolveWorldPartner } from '../src/championship/worldMap/worldBattleMoves.js';

const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
const makeTrip = tripMaker(expansions);
const shortTrip = tripMaker(expansions, { rules: { ...WORLD_TRIP_RULES, lastMinute: 3 } });
const SPECIES = ['species-035', 'species-061', 'species-150', 'species-187'];
const hello = (i, extra = {}) => ({ k: 'hello', v: 1, name: ['阿明', '小晴', '阿哲', 'Mika'][i] ?? `訪客${i}`, look: i % 16, partner: { speciesId: SPECIES[i % 4] }, ...extra });
const T0 = 1_700_000_000_000;
const roomOf = (opts = {}) => createTripRoom({ id: 'abcdefghij', now: T0, makeTrip, partnerOk, seed: 7, worldSeed: 5, ...opts });
const to = (out, token) => out.filter(entry => entry.to === token).map(entry => entry.msg);
/** No text a device is sent may say which seats are people: no ai flag, no S1 / R3 side names, no trip seed. */
function assertNothingTells(messages) {
  const text = JSON.stringify(messages);
  assert.doesNotMatch(text, /"ai"/);
  assert.doesNotMatch(text, /"(S|R)\d+"/);
  assert.doesNotMatch(text, /"seed"/);
}
/** Two people sat down and the wait ran out; returns the room, their tokens and the start messages. */
function started(count = 2, opts = {}) {
  const room = roomOf(opts), tokens = [];
  for (let i = 0; i < count; i++) tokens.push(room.sit({ hello: hello(i), newToken: `tok-${i}` }, T0 + i).token);
  const step = room.pump(T0 + TRIP_ROOM_RULES.fillMs);
  return { room, tokens, out: step.out };
}
/** The room's clock runs `ms` in 50 ms beats; each person says a heartbeat every second. */
function play(room, tokens, from, ms, stickOf = () => null) {
  const got = [];
  for (let t = from + 50; t <= from + ms; t += 50) {
    for (const token of tokens) {
      const stick = stickOf(token, t);
      if (stick) got.push(...room.hear(token, { k: 'in', ...stick }, t).out);
      else if ((t - from) % 1000 === 0) got.push(...room.hear(token, { k: 'hb' }, t).out);
    }
    got.push(...room.pump(t).out);
  }
  return got;
}

test('the wait says only "matching" and the start shows all sixteen at once', () => {
  const room = roomOf();
  const a = room.sit({ hello: hello(0), newToken: 'tok-a' }, T0), b = room.sit({ hello: hello(1), newToken: 'tok-b' }, T0 + 500);
  assert.ok(a.ok && b.ok);
  const wait = to(b.out, 'tok-b')[0];
  assert.equal(wait.k, 'wait');
  assert.equal(wait.left, TRIP_ROOM_RULES.fillMs - 500, 'what is left of the one wait, not a time on the server clock');
  assert.deepEqual(Object.keys(wait).sort(), ['k', 'left', 'phase', 'token', 'v'], 'no count and no names while waiting');
  assert.equal(room.pump(T0 + 5000).out.length, 0);
  const { out } = room.pump(T0 + TRIP_ROOM_RULES.fillMs);
  const startA = to(out, 'tok-a')[0], startB = to(out, 'tok-b')[0];
  assert.equal(startA.k, 'start');
  assert.equal(startA.board.length, 16);
  for (const entry of startA.board) assert.deepEqual(Object.keys(entry).sort(), ['look', 'name', 'seat']);
  assert.notEqual(startA.seat, startB.seat);
  assert.equal(startA.world, 5, 'the world seed, so the device draws the same zones');
  assert.ok(startA.view && startA.view.b.length >= 14, 'the first view comes with the start');
  assertNothingTells(out);
  assert.equal(room.phase, 'PLAY');
});

test('who may sit: partners the world map knows, sixteen at most, nobody after the start', () => {
  const room = roomOf();
  assert.equal(room.sit({ hello: hello(0, { partner: { speciesId: 'species-999' } }), newToken: 'x' }, T0).reason, 'PARTNER');
  assert.equal(room.sit({ hello: hello(0, { partner: null }), newToken: 'x' }, T0).reason, 'PARTNER');
  for (let i = 0; i < 15; i++) assert.ok(room.sit({ hello: hello(i), newToken: `tok-${i}` }, T0).ok);
  assert.equal(room.phase, 'FILL');
  const last = room.sit({ hello: hello(15), newToken: 'tok-15' }, T0 + 10);
  assert.ok(last.ok);
  assert.equal(room.phase, 'PLAY', 'a full trip starts at once');
  assert.equal(to(last.out, 'tok-0')[0].k, 'start');
  assert.equal(to(last.out, 'tok-0')[0].board.length, 16);
  assert.equal(room.sit({ hello: hello(16), newToken: 'tok-16' }, T0 + 20).reason, 'TRIP_STARTED');
  assert.equal(room.sit({ token: 'never-given' }, T0 + 20).reason, 'SEAT_GONE');
  assert.equal(tripName('  阿明\u202e\n  '), '阿明');
  assert.equal([...tripName('一二三四五六七八九十十一十二十三')].length, TRIP_ROOM_RULES.nameChars);
});

test('leaving the wait frees the seat; a wait nobody stays for ends without a trip', () => {
  const room = roomOf();
  room.sit({ hello: hello(0), newToken: 'tok-a' }, T0);
  room.sit({ hello: hello(1), newToken: 'tok-b' }, T0);
  assert.ok(room.hear('tok-a', { k: 'bye' }, T0 + 100).left);
  assert.equal(room.count(), 1);
  room.drop('tok-b');
  const end = room.pump(T0 + TRIP_ROOM_RULES.fillMs);
  assert.equal(end.over, true);
  assert.equal(room.phase, 'OVER');
  assert.equal(room.trip, null);
});

test('the beat: ten views a second, sticks move the tamer, moves answer by number', () => {
  const { room, tokens } = started(2);
  const [a, b] = tokens, trip = room.trip;
  const pid = trip.people()[0].id, from = trip.seatOf(pid).state.tamer.x;
  const out = play(room, tokens, T0 + TRIP_ROOM_RULES.fillMs, 2000, token => (token === a ? { x: 1, y: 0 } : null));
  const views = to(out, a).filter(msg => msg.k === 'v');
  assert.ok(views.length >= 19 && views.length <= 21, `views ${views.length}`);
  assert.ok(views.every(msg => msg.view && Array.isArray(msg.view.b) && Array.isArray(msg.e)));
  assert.notEqual(trip.seatOf(pid).state.tamer.x, from, 'the stick moved the tamer');
  assertNothingTells(out);
  const t = T0 + TRIP_ROOM_RULES.fillMs + 2100;
  const did = room.hear(a, { k: 'do', verb: 'dodge', a: [-1, 0], n: 7 }, t).out;
  assert.deepEqual(to(did, a)[0], { k: 'did', n: 7, ok: true });
  assert.equal(room.hear(a, { k: 'do', verb: 'constructor', n: 8 }, t).out.length, 0, 'only the game\'s own moves');
  assert.equal(room.hear(a, { k: 'do', verb: 'focus', a: [{ evil: 1 }], n: 9 }, t).out.length, 0, 'only numbers and short ids');
  assert.equal(room.hear(b, { k: 'in', x: 1e300, y: NaN }, t).out.length, 0);
});

test('each move takes only what the game passes it: a picked boon is a small number, never a name', () => {
  assert.equal(tripMoveArgs('chooseBoon', ['constructor']), null);
  assert.equal(tripMoveArgs('chooseBoon', [99]), null);
  assert.deepEqual(tripMoveArgs('chooseBoon', [1]), [1]);
  assert.equal(tripMoveArgs('buy', ['__proto__']), null);
  assert.equal(tripMoveArgs('castSkill', [0.5]), null);
  assert.deepEqual(tripMoveArgs('throwCard', [2, 1400.5, 900]), [2, 1400.5, 900]);
  assert.equal(tripMoveArgs('throwCard', [2, 1400, 900, 1]), null, 'no more than the move takes');
  assert.equal(tripMoveArgs('useItem', ['bad id!']), null);
  assert.deepEqual(tripMoveArgs('useItem', ['ITEM_HEAL_S']), ['ITEM_HEAL_S']);
  assert.deepEqual(tripMoveArgs('recall', undefined), []);
  assert.equal(tripMoveArgs('hasOwnProperty', []), null);
  assert.equal(tripMoveArgs('toString', []), null);
  const { room, tokens } = started(2);
  const t = T0 + TRIP_ROOM_RULES.fillMs + 100;
  assert.equal(room.hear(tokens[0], { k: 'do', verb: 'chooseBoon', a: ['constructor'], n: 1 }, t).out.length, 0, 'not run, not answered');
  assert.equal(room.hear(tokens[0], { k: 'do', verb: 'recall', n: { x: 1 } }, t).out.length, 0, 'an odd number tag gets no answer');
});

test('news of an entrant reads the same whoever plays the seat', () => {
  // The game's entrants and people make their news in different places; a device sees one shape.
  const trip = makeTrip({ seed: 3, worldSeed: 5, locale: 'zh-Hant', people: [{ id: 'S1', seat: 0, name: '阿明', look: 1, partner: { speciesId: SPECIES[0] } }] });
  const memo = {};
  const sent = worldEventsFor(trip, 'S1', [
    { type: 'RIVAL_DEFEATED', teamId: 'R4', name: '小黑', mapId: 'hm01', at: 12, away: true, by: null, x: 1, y: 2, trip: true },
    { type: 'RIVAL_DEFEATED', teamId: 'S1', name: '阿明', mapId: 'hm01', at: 12, by: 'R4', byName: '小黑', x: 3, y: 4, trip: true },
    { type: 'RIVAL_ENTER', teamId: 'R5', name: '月見', mapId: 'hm01', x: 5, y: 6, speciesId: 'species-035', level: 3 },
    { type: 'RIVAL_HOSTILE', teamId: 'R5', name: '月見', reason: 'HIT', x: 5, y: 6, seat: 'S1' }
  ], memo);
  for (const event of sent) {
    for (const key of ['at', 'away', 'mapId', 'trip', 'seat', 'speciesId', 'level', 'reason']) assert.equal(key in event, false, `${event.type} sends ${key}`);
  }
  assert.deepEqual(Object.keys(sent[0]).sort(), ['by', 'name', 'teamId', 'type']);
  assertNothingTells(sent);
});


test('a dropped line: the seat waits, the device comes back with its token and is drawn in again', () => {
  const { room, tokens } = started(2);
  const [a] = tokens, trip = room.trip, pid = trip.people()[0].id;
  let t = T0 + TRIP_ROOM_RULES.fillMs;
  play(room, tokens, t, 1000); t += 1000;
  room.drop(a);
  assert.equal(room.online(), 1);
  const quiet = play(room, tokens.slice(1), t, 1000); t += 1000;
  assert.equal(to(quiet, a).length, 0, 'nothing is sent down a dropped line');
  const back = room.sit({ token: a }, t);
  assert.ok(back.ok);
  const welcome = to(back.out, a)[0];
  assert.equal(welcome.k, 'start');
  assert.ok(welcome.view.fresh, 'the device draws its zone from scratch');
  assert.equal(room.online(), 2);
  assert.equal(trip.people()[0].id, pid);
});

test('a silent line is dropped, and gone longer than the grace its tamer falls where it stands', () => {
  const { room, tokens } = started(2);
  const [a, b] = tokens;
  let t = T0 + TRIP_ROOM_RULES.fillMs, closed = [];
  for (let i = 0; i < 12 * 20; i++) {
    t += 50;
    if (i % 20 === 0) room.hear(b, { k: 'hb' }, t);
    closed.push(...(room.pump(t).closing ?? []));
  }
  assert.deepEqual(closed, [a]);
  play(room, [b], t, (WORLD_TRIP_RULES.awayGrace + 2) * 1000);
  assert.equal(room.trip.people()[0].status, 'DEFEATED');
  assert.equal(room.trip.people()[0].summary.reason, 'AWAY');
  assert.equal(room.trip.people()[1].status, 'RUNNING');
});

test('the end: everybody is told how it went, and only the server keeps who played which seat', () => {
  const room = roomOf({ makeTrip: shortTrip });
  room.sit({ hello: hello(0), newToken: 'tok-a' }, T0);
  room.sit({ hello: hello(1), newToken: 'tok-b' }, T0);
  room.pump(T0 + TRIP_ROOM_RULES.fillMs);
  const out = play(room, ['tok-a', 'tok-b'], T0 + TRIP_ROOM_RULES.fillMs, 4000);
  const over = to(out, 'tok-a').find(msg => msg.k === 'over');
  assert.ok(over, 'the trip ended');
  assert.equal('results' in over, false, 'no list of how the people did: it would say which seats were the game\'s');
  const falls = out.filter(entry => entry.msg.e).flatMap(entry => entry.msg.e).filter(event => event.type === 'RIVAL_DEFEATED');
  assert.equal(falls.length, 0, 'the last minute ends every person at once and says so of nobody');
  const ends = to(out, 'tok-a').filter(msg => msg.end);
  assert.equal(ends.length, 1, 'one end for each person');
  assert.equal(ends[0].end.summary.entrants.seats, 16);
  assert.equal(room.phase, 'OVER');
  assertNothingTells(out);
  const record = room.record();
  assert.equal(record.people, 2);
  assert.equal(record.results.length, 2);
  assert.equal(record.entrants.length, 14);
  assert.ok(record.entrants.every(entrant => entrant.ai === true));
});

test('the device\'s mirror keeps one state and one object per body, and follows the zone', () => {
  const { room, tokens, out } = started(1);
  const mirror = createWorldMirror({ kitOf: speciesId => ({ speciesId, moves: [] }) });
  const state = mirror.state;
  mirror.apply(to(out, tokens[0])[0].view);
  const tamer = state.tamer, firstFoe = state.enemies[0];
  assert.equal(tamer.kind, 'TAMER');
  assert.equal(state.partner.kit.speciesId, SPECIES[0]);
  const views = to(play(room, tokens, T0 + TRIP_ROOM_RULES.fillMs, 3000), tokens[0]).filter(msg => msg.view);
  for (const msg of views) mirror.apply(msg.view);
  assert.equal(mirror.state, state);
  assert.equal(state.tamer, tamer, 'the scene holds on to body objects');
  if (firstFoe && state.enemies.includes(firstFoe)) assert.equal(mirror.body(firstFoe.id), firstFoe);
  const real = room.trip.seatOf(room.trip.people()[0].id).state;
  assert.ok(Math.abs(state.tamer.tx - real.tamer.x) < 30, 'the mirror is where the server is (one view behind at most)');
  assert.equal(state.level, real.level);
  mirror.glide(0.05);
  assert.ok(Number.isFinite(state.tamer.x) && state.time > 0);
});

// ---- the Durable Objects, through the Worker ----------------------------------------------------

const clock = { t: T0 };
class ServerSocket {
  readyState = 1; out = []; closed = null; listeners = {};
  accept() {}
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  emit(type, event = {}) { for (const fn of this.listeners[type] ?? []) fn(event); }
  send(text) {
    if (this.readyState !== 1) throw new TypeError('closed');
    if (this.peer) { const peer = this.peer; queueMicrotask(() => peer.onmessage?.({ data: text })); } else this.out.push(text);
  }
  close(code, reason) {
    if (this.readyState >= 2) return;
    this.readyState = 3; this.closed = { code, reason }; this.emit('close', { code });
    if (this.peer) { const peer = this.peer; peer.readyState = 3; queueMicrotask(() => peer.onclose?.({ code, reason })); }
  }
  take() { const got = this.out.map(text => JSON.parse(text)); this.out = []; return got; }
}
globalThis.WebSocketPair = class { constructor() { this[1] = new ServerSocket(); this[0] = { server: this[1] }; } };
const NodeResponse = globalThis.Response;
class StandInResponse {
  constructor(body, init = {}) { Object.assign(this, { body, status: init.status ?? 200, webSocket: init.webSocket ?? null, headers: new Headers(init.headers ?? {}) }); }
  static json(value, init = {}) { return Object.assign(new StandInResponse(JSON.stringify(value), init), { value }); }
  get ok() { return this.status < 400; }
  async json() { return JSON.parse(this.body); }
}
function storage() {
  const store = new Map(), ctx = { alarm: null };
  ctx.storage = {
    async put(key, value) { store.set(key, structuredClone(value)); },
    async get(key) { return store.get(key); },
    async delete(keys) { for (const key of [].concat(keys)) store.delete(key); },
    async list({ prefix = '', reverse = false, limit = Infinity } = {}) {
      const keys = [...store.keys()].filter(key => key.startsWith(prefix)).sort();
      if (reverse) keys.reverse();
      return new Map(keys.slice(0, limit).map(key => [key, structuredClone(store.get(key))]));
    },
    async setAlarm(t) { ctx.alarm = t; },
    async deleteAlarm() { ctx.alarm = null; }
  };
  return ctx;
}
/** The Cloudflare side: namespaces of objects by name, the trip's timer, and the clock. */
function cloud({ make = makeTrip } = {}) {
  const timers = { list: new Map(), next: 1, setInterval(fn, ms) { const id = this.next++; this.list.set(id, { fn, ms, at: clock.t + ms }); return id; }, clearInterval(id) { this.list.delete(id); },
    later(ms, fn) { const id = this.next++; this.list.set(id, { fn: () => { this.list.delete(id); fn(); }, ms: Infinity, at: clock.t + ms }); return id; } };
  const Base = class { constructor(ctx, env) { this.ctx = ctx; this.env = env; } };
  const Trip = tripClass(Base, { makeTrip: make, partnerOk, now: () => clock.t, timers });
  const Lobby = lobbyClass(Base, { now: () => clock.t });
  const env = { ALLOWED_ORIGINS: 'http://127.0.0.1:8791' };
  const space = Kind => { const objects = new Map(); return { objects, idFromName: name => name, get: name => { if (!objects.has(name)) objects.set(name, new Kind(storage(), env)); return objects.get(name); } }; };
  env.TRIPS = space(Trip); env.LOBBY = space(Lobby);
  const ask = (path, init = {}) => tripEntry.fetch(new Request(`https://world.example${path}`, { ...init, headers: { Origin: 'http://127.0.0.1:8791', ...(init.headers ?? {}) } }), env);
  /** A device's WebSocket, joined to the trip object's end of the line. */
  class DeviceSocket {
    constructor(url) {
      this.readyState = 0;
      const http = url.replace(/^ws/, 'http').replace('world.example', 'world.example');
      void tripEntry.fetch(new Request(http, { headers: { Origin: 'http://127.0.0.1:8791', Upgrade: 'websocket' } }), env).then(answer => {
        const server = answer.webSocket.server;
        this.server = server; server.peer = this;
        const early = server.out.splice(0, server.out.length);
        if (server.readyState !== 1) { this.readyState = 3; for (const text of early) this.onmessage?.({ data: text }); this.onclose?.(server.closed ?? { code: 1006 }); return; }
        this.readyState = 1; this.onopen?.();
        for (const text of early) this.onmessage?.({ data: text });
      });
    }
    send(text) { if (this.readyState === 1) this.server.emit('message', { data: text }); }
    close(code = 1000, reason = '') { if (this.readyState >= 2) return; this.readyState = 3; this.server?.close(code, reason); }
  }
  const device = hello => joinWorldTrip({ server: 'https://world.example', hello, WebSocketImpl: DeviceSocket, clock: () => clock.t,
    wait: (ms, fn) => timers.later(ms, fn), kitOf: speciesId => resolveWorldPartner({ speciesId }),
    fetchImpl: (url, init) => tripEntry.fetch(new Request(url, { ...init, headers: { Origin: 'http://127.0.0.1:8791' } }), env) });
  return {
    env, timers, device,
    lobby: () => env.LOBBY.get('lobby'),
    seat: async (not = '') => (await ask(`/trips${not ? `?not=${not}` : ''}`, { method: 'POST' })).value.trip,
    async line(trip, token = null) {
      const answer = await ask(`/trips/${trip}${token ? `?token=${token}` : ''}`, { headers: { Upgrade: 'websocket' } });
      return answer.webSocket.server;
    },
    say: (ws, msg) => ws.emit('message', { data: typeof msg === 'string' ? msg : JSON.stringify(msg) }),
    /** Time passes: the trip's timer beats and its alarm fires when due. */
    async advance(ms) {
      const until = clock.t + ms;
      for (;;) {
        const trips = [...env.TRIPS.objects.values()];
        const beats = [...timers.list.values()].map(entry => entry.at), alarms = trips.map(trip => trip.ctx.alarm ?? Infinity);
        const next = Math.min(...beats, ...alarms);
        if (next > until) break;
        clock.t = Math.max(clock.t, next);
        for (const entry of timers.list.values()) if (entry.at <= clock.t) { entry.at += entry.ms; entry.fn(); }
        for (const trip of trips) if (trip.ctx.alarm !== null && trip.ctx.alarm <= clock.t) { trip.ctx.alarm = null; await trip.alarm(); }
        await new Promise(resolve => setImmediate(resolve));
      }
      clock.t = until;
    }
  };
}

test('through the Worker: only the game\'s own page, a trip for whoever comes, a full trip run to its end', async () => {
  globalThis.Response = StandInResponse;
  try {
    clock.t = T0;
    const c = cloud({ make: shortTrip });
    const stranger = await tripEntry.fetch(new Request('https://world.example/trips', { method: 'POST', headers: { Origin: 'https://elsewhere.example' } }), c.env);
    assert.equal(stranger.status, 403);
    const id = await c.seat();
    assert.match(id, /^[a-z0-9]{10}$/);
    assert.equal(await c.seat(), id, 'the next person joins the same trip');
    const a = await c.line(id), b = await c.line(id);
    c.say(a, hello(0)); c.say(b, hello(1));
    const waitA = a.take()[0];
    assert.equal(waitA.k, 'wait');
    assert.equal(c.env.TRIPS.get(id).ctx.alarm, clock.t + waitA.left, 'the trip wakes itself when the wait is over');
    const late = await c.line(id);
    c.say(late, 'not json');
    assert.equal(late.closed?.code, 4004, 'a line must start with its hello');
    await c.advance(TRIP_ROOM_RULES.fillMs + 1000);
    const startA = a.take().find(msg => msg.k === 'start');
    assert.ok(startA, 'the trip started at fillBy');
    assert.notEqual(await c.seat(), id, 'a started trip is no longer offered');
    for (let i = 0; i < 40; i++) { c.say(a, { k: 'hb' }); c.say(b, { k: 'hb' }); await c.advance(100); }
    const after = [...a.take(), ...b.take()];
    assert.ok(after.some(msg => msg.k === 'over'), 'the short trip ended');
    assertNothingTells(after);
    assert.equal(a.closed?.reason, 'TRIP_OVER');
    await new Promise(resolve => setImmediate(resolve));
    const records = await c.lobby().records();
    assert.equal(records.length, 1);
    assert.equal(records[0].people, 2);
    assert.equal(records[0].entrants.filter(entrant => entrant.ai).length, 14, 'the back office knows which seats were the game\'s');
    assert.equal(c.timers.list.size, 0, 'the beat stopped');
  } finally { globalThis.Response = NodeResponse; }
});

test('through the Worker: coming back with a token, a stranger\'s token, and a line that talks too fast', async () => {
  globalThis.Response = StandInResponse;
  try {
    clock.t = T0 + 10_000_000;
    const c = cloud();
    const id = await c.seat();
    const a = await c.line(id), b = await c.line(id);
    c.say(a, hello(0)); c.say(b, hello(1));
    const token = a.take()[0].token;
    await c.advance(TRIP_ROOM_RULES.fillMs + 500);
    a.close(1006);
    const stranger = await c.line(id, 'not-a-seat');
    assert.equal(stranger.take()[0].reason, 'SEAT_GONE');
    const back = await c.line(id, token);
    assert.equal(back.take().find(msg => msg.k === 'start')?.view?.fresh, 1);
    for (let i = 0; i <= TRIP_ROOM_RULES.controlsPerWindow; i++) c.say(b, { k: 'do', verb: 'focus', a: [null] });
    assert.equal(b.closed?.reason, 'TOO_FAST');
    c.say(back, 'x'.repeat(TRIP_ROOM_RULES.controlBytes + 1));
    assert.equal(back.closed?.reason, 'TOO_LARGE');
    for (const timer of [...c.timers.list.keys()]) c.timers.clearInterval(timer);
  } finally { globalThis.Response = NodeResponse; }
});

test("two devices on one trip: the wait, the start, a shared field, moves, and each one's end", async () => {
  globalThis.Response = StandInResponse;
  try {
    clock.t = T0 + 20_000_000;
    const c = cloud({ make: shortTrip });
    const flush = () => new Promise(resolve => setImmediate(resolve));
    const one = c.device({ name: '阿明', look: 2, partner: { speciesId: SPECIES[0] }, locale: 'zh-Hant' });
    await flush(); await flush();
    const two = c.device({ name: '小晴', look: 5, partner: { speciesId: SPECIES[1] }, locale: 'zh-Hant' });
    const waitOne = await one.waiting;
    assert.ok(waitOne.fillBy > clock.t);
    let starts = null;
    void Promise.all([one.started, two.started]).then(both => { starts = both; });
    await c.advance(TRIP_ROOM_RULES.fillMs + 500);
    await flush();
    assert.ok(starts, 'both devices were told the trip started');
    assert.equal(starts[0].board.length, 16);
    assert.equal(starts[0].world, starts[1].world, 'one world for both');
    const state = one.battle.state, events = [];
    assert.equal(state.tamer.kind, 'TAMER');
    assert.ok(state.mapId);
    for (let i = 0; i < 20; i++) {
      one.battle.step(0.05, { x: 1, y: 0 }); two.battle.step(0.05, null);
      events.push(...one.battle.takeEvents());
      await c.advance(50); await flush();
    }
    assert.ok(Number.isFinite(state.tamer.x) && state.time > 0);
    assert.ok(one.battle.dodge(-1, 0), 'a dodge goes to the server');
    for (let i = 0; i < 60 && !events.some(event => event.type === 'RUN_END'); i++) {
      one.battle.step(0.05, null); two.battle.step(0.05, null);
      events.push(...one.battle.takeEvents());
      await c.advance(50); await flush();
    }
    const end = events.filter(event => event.type === 'RUN_END');
    assert.equal(end.length, 1, 'one end for the person');
    assert.ok(one.battle.summary(), 'the summary to pay out');
    assert.equal(one.phase, 'OVER');
    assertNothingTells(events);
  } finally { globalThis.Response = NodeResponse; }
});

test('the online switch is only on the local QA page', () => {
  assert.equal(worldServerFromPage({ hostname: 'cyberpartnergame.com', search: '?worldServer=https://evil.example' }), null);
  assert.equal(worldServerFromPage({ hostname: '127.0.0.1', search: '' }), null);
  assert.equal(worldServerFromPage({ hostname: '127.0.0.1', search: '?worldServer=javascript:alert(1)' }), null);
  assert.equal(worldServerFromPage({ hostname: '127.0.0.1', search: '?worldServer=https://world.example/x' }), 'https://world.example');
});

test('the device: measuring the delay gives no order, so it ends no recall and starts no fight', async () => {
  const sent = [];
  class Line {
    constructor() { this.readyState = 0; queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); Line.last = this; }
    send(text) { sent.push(JSON.parse(text)); }
    close() { this.readyState = 3; }
    tell(msg) { this.onmessage?.({ data: JSON.stringify(msg) }); }
  }
  let now = 0;
  const waits = [], start = T0 + TRIP_ROOM_RULES.fillMs;
  const link = joinWorldTrip({ server: 'http://127.0.0.1:1', hello: hello(0), WebSocketImpl: Line, kitOf: speciesId => resolveWorldPartner({ speciesId }),
    fetchImpl: async () => ({ ok: true, json: async () => ({ trip: 'abcdefghij' }) }), clock: () => now, wait: (ms, fn) => waits.push(fn) });
  for (let i = 0; i < 5 && !sent.length; i++) await new Promise(resolve => setTimeout(resolve, 0));
  const room = roomOf();
  for (const msg of to(room.sit({ hello: sent[0], newToken: 'tok-x' }, T0).out, 'tok-x')) Line.last.tell(msg);
  for (const msg of to(room.pump(start).out, 'tok-x')) Line.last.tell(msg);
  for (let t = start + 50; t <= start + 500; t += 50) for (const msg of to(room.pump(t).out, 'tok-x')) Line.last.tell(msg);
  const person = room.trip.people().find(one => one.name === '阿明'), seat = room.trip.seatOf(person.id);
  // The screen still shows an order the server has already ended, and the partner is on its way back.
  link.battle.state.focusId = seat.state.enemies[0]?.id ?? 1;
  seat.recall();
  const recallUntil = seat.state.recallUntil;
  assert.ok(recallUntil > seat.state.time);
  now = 6000;
  for (const fn of waits.splice(0)) fn();
  const ping = sent.find(msg => msg.n === 'ping');
  assert.ok(ping, 'the delay is measured');
  const strategy = seat.state.strategy, answer = to(room.hear('tok-x', ping, start + 550).out, 'tok-x');
  assert.equal(answer.filter(msg => msg.k === 'did' && msg.n === 'ping').length, 1, 'and answered');
  assert.equal(seat.state.focusId, null);
  assert.equal(seat.state.recallUntil, recallUntil);
  assert.equal(seat.state.strategy, strategy);
  link.close?.();
});

test('the device: a seat the server no longer holds ends the trip at once, with what the screen showed', async () => {
  const lines = [];
  class Line {
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; lines.push(this); queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); }
    send(text) { this.sent.push(JSON.parse(text)); }
    close() { this.readyState = 3; }
    tell(msg) { this.onmessage?.({ data: JSON.stringify(msg) }); }
    cut() { this.readyState = 3; this.onclose?.({ code: 1006, reason: '' }); }
  }
  let now = 0;
  const waits = [];
  const link = joinWorldTrip({ server: 'http://127.0.0.1:1', hello: hello(0), WebSocketImpl: Line, kitOf: speciesId => resolveWorldPartner({ speciesId }),
    fetchImpl: async () => ({ ok: true, json: async () => ({ trip: 'abcdefghij' }) }), clock: () => now, wait: (ms, fn) => waits.push({ at: now + ms, fn }) });
  for (let i = 0; i < 5 && !lines[0]?.sent.length; i++) await new Promise(resolve => setTimeout(resolve, 0));
  const room = roomOf(), first = lines[0];
  const sat = room.sit({ hello: first.sent[0], newToken: 'tok-x' }, T0);
  for (const msg of to(sat.out, 'tok-x')) first.tell(msg);
  for (const msg of to(room.pump(T0 + TRIP_ROOM_RULES.fillMs).out, 'tok-x')) first.tell(msg);
  assert.equal(link.phase, 'PLAY');
  for (let t = T0 + TRIP_ROOM_RULES.fillMs + 50; t <= T0 + TRIP_ROOM_RULES.fillMs + 1000; t += 50) for (const msg of to(room.pump(t).out, 'tok-x')) first.tell(msg);
  now = 5000;
  first.cut();
  waits.splice(0).filter(entry => entry.fn.name === 'open').forEach(entry => entry.fn());
  for (let i = 0; i < 5 && lines.length < 2; i++) await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(lines[1].url, /token=tok-x/, 'back with its token');
  lines[1].tell({ k: 'refused', reason: 'SEAT_GONE' });
  const ends = link.battle.takeEvents().filter(event => event.type === 'RUN_END');
  assert.equal(ends.length, 1);
  assert.equal(ends[0].result, 'DEFEATED');
  assert.equal(Math.round(ends[0].summary.time), 5, 'the time on the trip, not zero');
  assert.equal(ends[0].summary.level, 1);
  assert.equal(ends[0].summary.entrants.seats, 16);
  assert.equal(link.phase, 'FAILED');
  // The end card is over a field that stands still: the fallen tamer does not glide off along its last step.
  const tamer = link.battle.state.tamer, x = tamer.x, y = tamer.y;
  for (let i = 0; i < 200; i++) link.battle.step(0.05, { x: 1, y: 1 });
  assert.ok(Math.hypot(tamer.x - x, tamer.y - y) < 40, 'stands where it fell');
  assert.equal(link.battle.state.status, 'DEFEATED');
  // Walking away (the ✕ question) before the server's word comes: the same kind of summary, never an empty one.
  assert.ok(link.battle.summary().time > 0);
  link.close();
});
