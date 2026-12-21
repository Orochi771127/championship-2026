// World map trip server (WORLD_ONLINE_20261218): a Cloudflare Worker in front of one Durable Object per trip and one
// that groups people into trips. Everything is here; worker.mjs only binds it to Cloudflare's base class, so the tests
// can run this file in Node.
//
//   POST /trips            a seat on the trip that is filling: answers { trip }  (?not=<trip>: not that one, it refused)
//   GET  /trips/<trip>     WebSocket into that trip (?token= sits back down after a dropped line)
//
// It holds no account, no save and no personal data: a trip knows display names, looks and partner species, and is
// forgotten when it ends. Unlike the 3v3 rooms the server runs the game itself: the trip is stepped here at a fixed
// beat and each device draws what it is sent. The record of a finished trip (who played which seat, which seats were
// the game's) stays with the server for the back office; it is never sent to a device.
//
// Sockets are not hibernated: a trip steps twenty times a second while it is on, so it never sleeps, and a trip that is
// waiting for people must not forget who sat down. Workers Free counts every word a device sends (20 to 1) and stops a
// long event that hears nothing, so devices send only when their stick changes plus a heartbeat, and an alarm wakes the
// trip every few seconds when nobody is talking.
import { TRIP_PROTOCOL, TRIP_ROOM_RULES, createTripRoom } from './tripRoom.mjs';

const cors = origin => ({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' });
const allowed = (origin, env) => Boolean(origin) && String(env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim()).includes(origin);
export const isTripId = id => typeof id === 'string' && /^[a-z0-9]{10}$/.test(id);
const newTripId = () => [...crypto.getRandomValues(new Uint8Array(10))].map(byte => 'abcdefghijklmnopqrstuvwxyz0123456789'[byte % 36]).join('');
export const LOBBY_RULES = Object.freeze({ recordsKept: 400, watchdogMs: 10000 });
const lobbyOf = env => env.LOBBY.get(env.LOBBY.idFromName('lobby'));

/** The Worker in front: checks the calling site, finds a trip, hands a line to it. */
export const tripEntry = {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin');
    if (!allowed(origin, env)) return new Response('Not for this site', { status: 403 });
    if (request.method === 'POST' && url.pathname === '/trips') {
      const not = url.searchParams.get('not');
      const trip = await lobbyOf(env).seat(isTripId(not) ? not : null);
      return Response.json({ trip, v: TRIP_PROTOCOL }, { headers: cors(origin) });
    }
    const id = url.pathname.startsWith('/trips/') ? url.pathname.slice(7) : '';
    if (request.method === 'GET' && isTripId(id) && request.headers.get('Upgrade') === 'websocket')
      return env.TRIPS.get(env.TRIPS.idFromName(id)).fetch(request);
    return new Response('Not found', { status: 404 });
  }
};

/**
 * The one object that groups people: it names the trip that is filling and keeps finished trips' records.
 * A trip that started tells it (`closed`), so the next person is sent to a new one; a line refused by a trip asks again
 * with `not`.
 */
export const lobbyClass = (Base, { now = () => Date.now(), rules = TRIP_ROOM_RULES } = {}) => class WorldLobby extends Base {
  constructor(ctx, env) { super(ctx, env); this.filling = null; }
  async seat(not = null) {
    const t = now();
    if (!this.filling || this.filling.id === not || t > this.filling.until) this.filling = { id: newTripId(), until: t + rules.fillMs - 2000 };
    return this.filling.id;
  }
  async closed(id) { if (this.filling?.id === id) this.filling = null; }
  /** A finished trip's record, for the back office. */
  async keep(record) {
    const key = `trip:${String(record.startedAt ?? record.createdAt).padStart(15, '0')}:${record.id}`;
    await this.ctx.storage.put(key, record);
    const keys = [...(await this.ctx.storage.list({ prefix: 'trip:', reverse: true, limit: LOBBY_RULES.recordsKept + 50 })).keys()];
    if (keys.length > LOBBY_RULES.recordsKept) await this.ctx.storage.delete(keys.slice(LOBBY_RULES.recordsKept));
  }
  async records(limit = 50) { return [...(await this.ctx.storage.list({ prefix: 'trip:', reverse: true, limit })).values()]; }
};

const parse = (data, rules) => {
  if (typeof data !== 'string' || data.length > rules.controlBytes) return undefined;
  try { return JSON.parse(data); } catch { return null; }
};

/**
 * One trip. `Base` is Cloudflare's DurableObject; the tests pass a stand-in. makeTrip and partnerOk come from worker.mjs
 * (the game's own modules). `timers`: setInterval / clearInterval (the tests drive their own).
 */
export const tripClass = (Base, { makeTrip, partnerOk, now = () => Date.now(), timers = globalThis, rules = TRIP_ROOM_RULES } = {}) => class WorldTrip extends Base {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null; this.timer = null; this.lines = new Map(); this.told = false; this.watchAt = 0; this.ending = null;
  }
  roomFor(id) {
    if (!this.room) {
      const [seed, worldSeed] = crypto.getRandomValues(new Uint32Array(2));
      this.room = createTripRoom({ id, now: now(), makeTrip, partnerOk, seed: seed >>> 0, worldSeed: worldSeed >>> 0, rules });
    }
    return this.room;
  }
  send(out) {
    for (const { to, msg } of out) {
      const ws = this.lines.get(to);
      if (ws && ws.readyState === 1) try { ws.send(JSON.stringify(msg)); } catch { /* its close follows */ }
    }
  }
  cut(token, code, reason) {
    const ws = this.lines.get(token);
    this.lines.delete(token);
    try { ws?.close(code, reason); } catch { /* gone */ }
  }
  /** The beat: a timer while the trip is on (each word from a line runs it too, so a late timer loses nothing). */
  run() {
    const room = this.room;
    if (!room || this.ending) return;
    const t = now(), step = room.pump(t);
    this.send(step.out);
    for (const token of step.closing ?? []) this.cut(token, 4002, 'SILENT');
    if (room.phase !== 'FILL' && !this.told) { this.told = true; void lobbyOf(this.env).closed(room.id); }
    if (step.over) { this.ending = this.finish(); return; }
    if (room.phase === 'PLAY') {
      if (!this.timer) this.timer = timers.setInterval(() => this.run(), rules.beatMs);
      if (this.watchAt < t + LOBBY_RULES.watchdogMs / 2) { this.watchAt = t + LOBBY_RULES.watchdogMs; void this.ctx.storage.setAlarm(this.watchAt); }
    } else if (step.next) void this.ctx.storage.setAlarm(step.next);
  }
  async finish() {
    if (this.timer) { timers.clearInterval(this.timer); this.timer = null; }
    const room = this.room;
    for (const token of [...this.lines.keys()]) this.cut(token, 1000, 'TRIP_OVER');
    await this.ctx.storage.deleteAlarm?.();
    if (!room) return;
    const lobby = lobbyOf(this.env);
    if (!this.told) { this.told = true; await lobby.closed(room.id); }
    if (room.trip) await lobby.keep(room.record());
  }
  async alarm() { this.run(); }

  async fetch(request) {
    const url = new URL(request.url), id = url.pathname.slice(7);
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const answer = new Response(null, { status: 101, webSocket: client });
    const refuse = reason => { try { server.send(JSON.stringify({ k: 'refused', reason })); server.close(4004, reason); } catch { /* gone */ } return answer; };
    if (this.ending) return refuse('TRIP_OVER');
    const room = this.roomFor(id);
    if (room.phase === 'OVER') return refuse('TRIP_OVER');
    const line = { token: null, waiting: true, rate: null };
    const token = url.searchParams.get('token');
    if (token) {
      // A line coming back says only its token; a token this trip never gave out sits nowhere.
      if (!room.has(token)) return refuse('SEAT_GONE');
      const sat = room.sit({ token }, now());
      line.waiting = false; line.token = sat.token;
      this.attach(server, sat.token); this.send(sat.out);
    }
    server.addEventListener('message', event => {
      if (line.waiting) this.hello(server, line, event.data, room);
      else if (line.token) this.hear(server, line, event.data);
    });
    const gone = () => {
      if (!line.token || this.lines.get(line.token) !== server) return;
      this.lines.delete(line.token);
      this.send(room.drop(line.token).out);
    };
    server.addEventListener('close', gone); server.addEventListener('error', gone);
    return answer;
  }
  attach(ws, token) {
    const old = this.lines.get(token);
    if (old && old !== ws) try { old.close(4001, 'REPLACED'); } catch { /* gone */ }
    this.lines.set(token, ws);
  }
  /** The first word on a new line is its hello: { k:'hello', v, name, look, partner: { speciesId } }. */
  hello(ws, line, data, room) {
    line.waiting = false;
    const msg = parse(data, rules);
    const no = reason => { try { ws.send(JSON.stringify({ k: 'refused', reason })); ws.close(4004, reason); } catch { /* gone */ } };
    if (msg?.k !== 'hello' || msg.v !== TRIP_PROTOCOL) return no('HELLO');
    const sat = room.sit({ hello: msg, newToken: crypto.randomUUID() }, now());
    if (!sat.ok) return no(sat.reason);
    line.token = sat.token;
    this.attach(ws, sat.token);
    this.send(sat.out);
    this.run();
  }
  hear(ws, line, data) {
    const t = now(), token = line.token;
    const rate = line.rate ??= { windowAt: t, controls: 0, sticks: rules.sticksPerSecond, stickAt: t };
    const msg = parse(data, rules);
    if (msg === undefined) { this.lines.delete(token); this.send(this.room?.drop(token).out ?? []); try { ws.close(1009, 'TOO_LARGE'); } catch { /* gone */ } return; }
    if (!msg) return;
    if (msg.k === 'in' || msg.k === 'hb') {
      rate.sticks = Math.min(rules.sticksPerSecond, rate.sticks + (t - rate.stickAt) * rules.sticksPerSecond / 1000); rate.stickAt = t;
      if (rate.sticks < 1) return;
      rate.sticks -= 1;
    } else {
      if (t - rate.windowAt > rules.controlWindowMs) { rate.windowAt = t; rate.controls = 0; }
      if (++rate.controls > rules.controlsPerWindow) { this.lines.delete(token); this.send(this.room?.drop(token).out ?? []); try { ws.close(1008, 'TOO_FAST'); } catch { /* gone */ } return; }
    }
    if (!this.room) return;
    const heard = this.room.hear(token, msg, t);
    this.send(heard.out);
    if (heard.left) this.cut(token, 1000, 'LEFT');
    // Each word from a line is also a beat: the trip never waits on a late timer.
    if (this.room?.phase === 'PLAY') this.run();
  }
};
