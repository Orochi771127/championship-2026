// World map online (WORLD_ONLINE_20261218): the device's line to the trip server (server/world-trip) and the fight it
// hands the map screen. The fight answers as the one-person fight does (worldBattle.js createZoneBattle): the screen,
// its scene, effects and HUD read `state` and call the same moves; here the moves go to the server and the state is
// the server's, mirrored (worldWire.js).
//
// INTERNAL TEST: only ?worldServer=<address> on the local QA page turns it on (worldServerFromPage). The published
// game has no address and runs the one-person trip as before.
//
// Owner 2026-12-18: nothing here learns or shows which seats are people; the server never says.

import { createWorldMirror } from './worldWire.js';

export const WORLD_ONLINE_RULES = Object.freeze({
  heartbeatMs: 1000,       // a word at least this often: the server drops a silent line after 10 s
  stickMs: 50,             // at most one stick a beat
  stickStep: 0.06,         // a stick that moved less than this is not sent again
  retries: [500, 1000, 2000, 4000, 8000, 8000, 8000, 8000],   // a dropped line tries again (the seat waits 60 s)
  findTries: 3             // a trip that started or filled meanwhile: ask for the next one this often
});
const QA_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** The trip server's address from the page (?worldServer=), on the local QA page only; null everywhere else. */
export function worldServerFromPage(where = globalThis.location) {
  try {
    if (!where || !QA_HOSTS.has(where.hostname)) return null;
    const value = new URLSearchParams(where.search).get('worldServer');
    if (!value) return null;
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch { return null; }
}

const wsOf = origin => origin.replace(/^http/, 'ws');

/**
 * Join a trip. hello: { name, look, partner: { speciesId }, locale }. kitOf(speciesId): a partner's kit for the art.
 * Returns { waiting, started, battle, close(), get phase }:
 *   waiting: resolves { fillBy } (this device's Date.now) once a seat is held; started: resolves the start ({ seat, board, world,
 *   left }) when the trip begins, rejects when no trip could be joined. battle: the stand-in fight (see below).
 */
export function joinWorldTrip({ server, hello, kitOf = () => null, rules = WORLD_ONLINE_RULES,
  WebSocketImpl = globalThis.WebSocket, fetchImpl = (...args) => globalThis.fetch(...args), clock = () => performance.now(), wait = (ms, fn) => setTimeout(fn, ms) }) {
  const mirror = createWorldMirror({ kitOf }), state = mirror.state;
  const queue = [];
  let phase = 'FIND', trip = null, token = null, ws = null, closed = false, tries = 0, finds = 0;
  let end = null, endSent = false, rtt = 0.12, pingAt = 0, beatAt = 0, stickAt = 0, sent = { x: 0, y: 0 }, seat = null, seats = 16, playAt = null;
  let resolveWait, resolveStart, rejectStart;
  const waiting = new Promise(resolve => { resolveWait = resolve; });
  const started = new Promise((resolve, reject) => { resolveStart = resolve; rejectStart = reject; });
  started.catch(() => {});

  const say = msg => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(msg)); beatAt = clock(); return true; } return false; };
  async function find(not = null) {
    const answer = await fetchImpl(`${server}/trips${not ? `?not=${encodeURIComponent(not)}` : ''}`, { method: 'POST' });
    if (!answer.ok) throw new Error(`WORLD_ONLINE_NO_TRIP ${answer.status}`);
    const body = await answer.json();
    if (typeof body?.trip !== 'string') throw new Error('WORLD_ONLINE_NO_TRIP');
    return body.trip;
  }
  function open() {
    if (closed) return;
    const line = new WebSocketImpl(`${wsOf(server)}/trips/${trip}${token ? `?token=${encodeURIComponent(token)}` : ''}`);
    ws = line;
    line.onopen = () => { if (!token) line.send(JSON.stringify({ k: 'hello', v: 1, ...hello })); beatAt = clock(); };
    line.onmessage = event => { if (line === ws) hear(event.data); };
    line.onclose = event => { if (line === ws) lost(event?.code ?? 1006, event?.reason ?? ''); };
  }
  async function start() {
    try { trip = await find(); open(); pulse(); }
    catch (error) { phase = 'FAILED'; rejectStart(error); }
  }
  // The heartbeat runs on its own timer: the map screen's frames stop while the page is hidden, the line must not.
  function pulse() {
    if (closed || phase === 'OVER' || phase === 'FAILED') return;
    const t = clock();
    if ((phase === 'WAIT' || phase === 'PLAY') && t - beatAt >= rules.heartbeatMs) {
      // The ping is a strategy no partner has, which the fight leaves alone. The order on this screen would be a new
      // order there: it ended a recall, and started a fight again that had just calmed down.
      if (phase === 'PLAY' && t - pingAt > 5000) { pingAt = t; say({ k: 'do', verb: 'setStrategy', a: ['PING'], n: 'ping' }); }
      else say({ k: 'hb' });
    }
    wait(250, pulse);
  }
  function lost(code, reason) {
    ws = null;
    if (closed || phase === 'OVER' || phase === 'FAILED') return;
    if (code === 4004 || reason === 'TRIP_OVER' || reason === 'LEFT') return;
    // The seat waits on the server: come back with the token.
    if (token && tries < rules.retries.length) { wait(rules.retries[tries++], open); return; }
    phase = 'FAILED';
    rejectStart(new Error('WORLD_ONLINE_LOST'));
    if (!end) finish({ result: 'DEFEATED', summary: own('DEFEATED') });
  }
  /** What the screen already shows, as the trip's end, when the server's own word cannot come (the line is gone, or the
   * person walked away and the page closes now): the trip's time on this device, the level, the knock-downs, what was
   * banked (paid) and what was carried (lost unless they got out). */
  function own(result) {
    const left = state.rivals.filter(rival => rival.status === 'ACTIVE').length + (result === 'RUNNING' ? 1 : 0);
    return {
      result, time: playAt === null ? 0 : Math.max(0, (clock() - playAt) / 1000), level: state.level ?? 1, kills: state.kills ?? 0, bossKills: state.bossKills ?? 0,
      danger: state.danger ?? 1, partnerDowns: 0, banked: { coins: state.banked?.coins ?? 0, items: {} }, carried: { coins: state.carried?.coins ?? 0, items: {} },
      spent: {}, entrants: { seats, left }
    };
  }
  // The fight on this screen stops where it ended: no stick, no gliding on under the end card.
  function halt(result) {
    state.status = result;
    for (const body of [state.tamer, state.partner]) body.vx = body.vy = 0;
    if (result === 'DEFEATED') state.tamer.hp = 0;
  }
  function finish(result) {
    end = result;
    halt(result.result);
    if (!endSent) { endSent = true; queue.push({ type: 'RUN_END', result: result.result, summary: result.summary }); }
  }
  function take(events) {
    for (const event of events ?? []) {
      if (event.type === 'RUN_END') { if (endSent) continue; endSent = true; end ??= { result: event.result, summary: event.summary }; halt(event.result); }
      queue.push(event);
    }
  }
  function hear(data) {
    let msg; try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.k === 'wait') { token = msg.token; tries = 0; phase = 'WAIT'; resolveWait({ fillBy: Date.now() + Math.max(0, Number(msg.left) || 0) }); }
    else if (msg.k === 'refused') {
      if ((msg.reason === 'TRIP_STARTED' || msg.reason === 'TRIP_FULL' || msg.reason === 'TRIP_OVER') && phase === 'FIND' && finds++ < rules.findTries) {
        ws = null; void find(trip).then(next => { trip = next; open(); }, error => { phase = 'FAILED'; rejectStart(error); });
      } else if (phase !== 'PLAY') { phase = 'FAILED'; rejectStart(new Error(`WORLD_ONLINE_REFUSED ${msg.reason}`)); }
      // Back with the token, but the trip no longer holds the seat (it ended, or the server started over): the trip is
      // over for this device now, not after every try to come back.
      else if (!end) { phase = 'FAILED'; finish({ result: 'DEFEATED', summary: own('DEFEATED') }); }
    } else if (msg.k === 'start') {
      tries = 0; seat = msg.seat;
      if (msg.board?.length) seats = msg.board.length;
      if (msg.view) mirror.apply(msg.view, { lead: lead() });
      mirror.setLeft(msg.left ?? seats, seats);
      const first = phase !== 'PLAY';
      phase = 'PLAY';
      playAt ??= clock();
      if (msg.end) finish(msg.end);
      if (first) resolveStart({ seat: msg.seat, board: msg.board, world: msg.world, left: msg.left, mapId: mirror.state.mapId });
    } else if (msg.k === 'v') {
      if (msg.view) mirror.apply(msg.view, { lead: lead() });
      if (Number.isFinite(msg.left)) mirror.setLeft(msg.left, seats);
      take(msg.e);
      if (msg.end) finish(msg.end);
    } else if (msg.k === 'over') {
      take(msg.e);
      if (msg.end) finish(msg.end);
      phase = 'OVER';
    } else if (msg.k === 'did' && msg.n === 'ping') rtt = Math.min(1, Math.max(0.02, (clock() - pingAt) / 1000));
  }
  // How far ahead of the server's place the own tamer is drawn: half the way there and back, and half a view.
  const lead = () => rtt / 2 + 0.05;

  /** The stand-in fight. Moves answer at once with what the mirror says (the server has the last word). */
  const go = (verb, ...args) => say({ k: 'do', verb, a: args });
  const battle = {
    get state() { return state; },
    get kit() { return mirror.kit; },
    rivals: () => mirror.rivals(),
    step(dt, input = null) {
      const t = clock();
      // The stick: when it changed, at most once a beat (the heartbeat is pulse's).
      const x = Math.round((input?.x ?? 0) * 100) / 100, y = Math.round((input?.y ?? 0) * 100) / 100;
      const moved = Math.hypot(x - sent.x, y - sent.y) >= rules.stickStep || ((x === 0 && y === 0) !== (sent.x === 0 && sent.y === 0));
      if (phase === 'PLAY' && moved && t - stickAt >= rules.stickMs && say({ k: 'in', x, y })) { sent = { x, y }; stickAt = t; }
      // The own tamer goes where the stick points at once; the server's place pulls it back if it could not.
      const tamer = state.tamer, far = Math.hypot(x, y);
      if (phase === 'PLAY' && state.status === 'RUNNING' && tamer.hp > 0 && !tamer.dodge && far > 0.05 && mirror.speed > 0) {
        const pace = mirror.speed * Math.min(1, far) / far;
        tamer.vx = x * pace; tamer.vy = y * pace;
      }
      mirror.glide(Math.min(dt, 0.1));
    },
    takeEvents: () => queue.splice(0, queue.length),
    summary: () => end?.summary ?? own(state.status === 'RUNNING' ? 'ABANDONED' : state.status),
    dodge(x = 0, y = 0) { if (state.time < (state.dodgeReadyAt ?? 0) || !(state.tamer.hp > 0)) return false; return go('dodge', x, y); },
    recall() { if (!(state.partner.hp > 0)) return false; return go('recall'); },
    focus: id => go('focus', id ?? null),
    setStrategy: value => go('setStrategy', value),
    castSkill: () => go('castSkill'),
    burst: () => go('burst'),
    useItem: id => go('useItem', id),
    throwCard: (index, x, y) => go('throwCard', index, x, y),
    activateEvent: () => go('activateEvent'),
    buy: index => go('buy', index),
    chooseBoon: index => go('chooseBoon', index),
    bank: () => go('bank'),
    leave: () => go('leave'),
    // The server moves people between zones and places them: nothing to do here.
    place() {},
    carryOut: () => null,
    /** Walk away from the trip for good (the ✕ question said yes). */
    quit() { if (phase === 'PLAY') say({ k: 'bye' }); }
  };

  void start();
  return Object.freeze({
    waiting, started, battle, mirror,
    get phase() { return phase; },
    get seat() { return seat; },
    get ended() { return end; },
    close() {
      if (closed) return;
      closed = true;
      if (phase === 'WAIT' || phase === 'PLAY') say({ k: 'bye' });
      try { ws?.close(1000, 'LEFT'); } catch { /* gone */ }
      ws = null;
      // A closed line plays no more: whoever waits on the phase must not wait for ever.
      if (phase === 'PLAY') phase = 'OVER';
      else if (phase !== 'OVER') { phase = 'FAILED'; rejectStart(new Error('WORLD_ONLINE_CLOSED')); }
    }
  });
}
