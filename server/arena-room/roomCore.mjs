// One 3v3 room between two players (ONLINE_ARENA_3V3_20261217): who sits in it, when a match starts, who won.
//
// Pure rules: no socket, no clock and no storage of its own. The Worker's Durable Object (worker.mjs) and the browser
// tests run the same file. `state` is plain JSON, saved by the caller whenever a call answers `dirty`, so a room that
// was put to sleep while its two players chose their teams wakes up as it was.
//
// Text that starts with "[" is a fight frame: passed to the other player as it is, never read here. Everything else is
// a JSON object with a `k`.

export const ROOM_PROTOCOL = 1;
export const ROOM_RULES = Object.freeze({
  seats: 2, codeDigits: 6,
  frameBytes: 4096, controlBytes: 12288,
  // Fight frames: a bucket of `frameBurst` that refills at `framesPerSecond`; what does not fit is dropped (the other
  // side asks again). Two honest players stay near 20 a second. Control messages change the stored room, so they have
  // a much smaller budget, and a line that goes over it is closed.
  frameBurst: 120, framesPerSecond: 60, controlsPerWindow: 24, controlWindowMs: 10000,
  // A player whose line dropped in a fight has this long to come back; the other one's fight is held meanwhile.
  graceMs: 20000,
  // Two knock-outs reported inside this window are a draw: both fighters fell in the same exchange.
  drawWindowMs: 300,
  loadMs: 90000,
  // In a fight a player who is neither away nor heard from for this long is treated as a dropped line.
  silentMs: 8000,
  // All the time one player may be gone in one match, however often it comes and goes.
  awayBudgetMs: 60000,
  // A fight is 180 s on the clock; with films and waits it never takes this long. Past it the room calls a draw.
  matchMs: 8 * 60000,
  // A room where nothing happened for this long is closed even with somebody sitting in it.
  idleMs: 60 * 60000,
  // A room nobody is in is forgotten after this long.
  emptyMs: 10 * 60000
});
const CLAIM_REASONS = new Set(["KO", "TIME", "GIVE_UP"]);

export function createRoomState(code, t) {
  return { code, createdAt: t, touchedAt: t, phase: "LOBBY", match: 0, seed: 0, emptySince: t, loadBy: null, playBy: null, claimBy: null, claims: [null, null], last: null, seats: [null, null] };
}
export const isRoomCode = code => typeof code === "string" && new RegExp(`^\\d{${ROOM_RULES.codeDigits}}$`).test(code);

const peerOf = seat => 1 - seat;
const online = seat => Boolean(seat?.online);
/** Since when this player has not been at the game, or null. */
const goneSince = seat => !seat.online ? seat.lostAt : seat.awayAt;
/** When that absence costs the match: the usual patience, less what this player already used up in this match. */
const goneLimit = seat => goneSince(seat) + Math.max(0, Math.min(ROOM_RULES.graceMs, ROOM_RULES.awayBudgetMs - (seat.goneMs ?? 0)));
/** The player is at the game again: what the absence took is counted. */
function backAt(state, seat, t) {
  const since = goneSince(seat);
  if (since !== null && inMatch(state)) seat.goneMs = (seat.goneMs ?? 0) + Math.max(0, t - since);
}
const publicSeat = seat => seat ? { hello: seat.hello, ready: seat.ready, online: seat.online } : null;

/** Sits a connection down: back to its own seat with its token, else the first free one. */
export function joinRoom(state, { token = null, newToken }, t) {
  let index = token ? state.seats.findIndex(seat => seat?.token === token) : -1;
  const back = index >= 0;
  if (!back) {
    index = state.seats.findIndex(seat => seat === null);
    // A seat whose player left the lobby without a word is free for the next one.
    if (index < 0 && state.phase === "LOBBY") index = state.seats.findIndex(seat => !seat.online);
    if (index < 0) return { ok: false, reason: "ROOM_FULL", out: [] };
    state.seats[index] = { token: newToken, hello: null, ready: false, loaded: false, online: true, lostAt: null, awayAt: null, goneMs: 0 };
    // Somebody new sat down: the one who was waiting has not agreed to fight this player.
    if (state.seats[peerOf(index)]) state.seats[peerOf(index)].ready = false;
  } else { backAt(state, state.seats[index], t); Object.assign(state.seats[index], { online: true, lostAt: null, awayAt: null, ready: false }); }
  state.emptySince = null; state.touchedAt = t;
  const other = peerOf(index);
  // `seed` lets a player whose line was down when the match started still load it.
  const out = [{ to: index, msg: { k: "welcome", v: ROOM_PROTOCOL, code: state.code, seat: index, token: state.seats[index].token, phase: state.phase, match: state.match, seed: state.seed, last: state.last, peer: publicSeat(state.seats[other]) } }];
  if (online(state.seats[other])) out.push({ to: other, msg: { k: "peer", is: back ? "back" : "here" } });
  return { ok: true, seat: index, out, dirty: true };
}

function startMatch(state, random) {
  state.phase = "LOADING"; state.match++; state.seed = Math.floor(random() * 0xffffffff) >>> 0;
  state.claims = [null, null]; state.claimBy = null;
  for (const seat of state.seats) { seat.loaded = false; seat.ready = false; seat.awayAt = null; seat.goneMs = 0; }
  return [{ to: "all", msg: { k: "start", match: state.match, seed: state.seed } }];
}
function endMatch(state, winner, reason) {
  state.phase = "LOBBY"; state.claims = [null, null]; state.claimBy = null; state.loadBy = null; state.playBy = null;
  for (const seat of state.seats) if (seat) { seat.ready = false; seat.loaded = false; }
  // Kept for a player whose line was down when it was called (its next welcome tells it).
  state.last = { match: state.match, winner, reason };
  return [{ to: "all", msg: { k: "result", ...state.last } }];
}
const inMatch = state => state.phase === "PLAY" || state.phase === "LOADING";

/** A control message from `index`. Answers { out, dirty }; an unknown or late message answers nothing. */
export function roomMessage(state, index, msg, t, random = Math.random) {
  const answer = controlMessage(state, index, msg, t, random);
  if (answer.dirty) state.touchedAt = t; // only what changed the room counts as life in it (and is stored)
  return answer;
}
function controlMessage(state, index, msg, t, random) {
  const seat = state.seats[index], other = state.seats[peerOf(index)];
  if (!seat || !msg || typeof msg !== "object") return { out: [] };
  switch (msg.k) {
    case "hello": {
      if (inMatch(state)) return { out: [] };
      // Said again unchanged: nothing to pass on but that this player is not ready any more, if it was.
      if (JSON.stringify(seat.hello) === JSON.stringify(msg.hello ?? null)) {
        if (!seat.ready) return { out: [] };
        seat.ready = false;
        return { out: [{ to: peerOf(index), msg: { k: "peer", is: "ready", on: false } }], dirty: true };
      }
      seat.hello = msg.hello ?? null; seat.ready = false;
      // Another name or team: the other one's "ready" was for the old one, and both are told.
      const wasReady = Boolean(other?.ready);
      if (other) other.ready = false;
      return { out: [{ to: peerOf(index), msg: { k: "peer", is: "hello", hello: seat.hello } }, ...(wasReady ? [{ to: index, msg: { k: "peer", is: "ready", on: false } }] : [])], dirty: true };
    }
    case "ready": {
      if (inMatch(state) || !seat.hello || seat.ready === (msg.on === true)) return { out: [] };
      seat.ready = msg.on === true;
      if (seat.ready && other?.ready && online(other)) { const out = startMatch(state, random); state.loadBy = t + ROOM_RULES.loadMs; return { out, dirty: true }; }
      return { out: [{ to: peerOf(index), msg: { k: "peer", is: "ready", on: seat.ready } }], dirty: true };
    }
    case "loaded": {
      if (state.phase !== "LOADING" || msg.match !== state.match) return { out: [] };
      seat.loaded = true;
      if (!other?.loaded) return { out: [], dirty: true };
      state.phase = "PLAY"; state.loadBy = null; state.playBy = t + ROOM_RULES.matchMs;
      return { out: [{ to: "all", msg: { k: "go", match: state.match } }], dirty: true };
    }
    case "away":
      // The game is off the screen (another app, a locked phone): the same patience as a dropped line.
      if (state.phase !== "PLAY" || (msg.on === true) === (seat.awayAt !== null)) return { out: [] };
      if (msg.on !== true) backAt(state, seat, t);
      seat.awayAt = msg.on === true ? t : null;
      return { out: [{ to: peerOf(index), msg: { k: "peer", is: "away", on: msg.on === true, graceMs: ROOM_RULES.graceMs } }], dirty: true };
    case "claim": {
      // The one who lost says so (a player's own three are its own to count); time is called by seat 0 for both.
      if (state.phase !== "PLAY" || msg.match !== state.match || !CLAIM_REASONS.has(msg.reason)) return { out: [] };
      if (msg.reason === "TIME") return index === 0 && [0, 1, "draw"].includes(msg.winner) ? { out: endMatch(state, msg.winner, "TIME"), dirty: true } : { out: [] };
      if (msg.reason === "GIVE_UP") return { out: endMatch(state, peerOf(index), "GIVE_UP"), dirty: true };
      if (state.claims[index] !== null) return { out: [] }; // said already: the first word counts
      // The other one fell first and the window is over (the alarm was late): this one outlasted it.
      if (state.claims[peerOf(index)] !== null) return { out: endMatch(state, t - state.claims[peerOf(index)] > ROOM_RULES.drawWindowMs ? index : "draw", "KO"), dirty: true };
      state.claims[index] = t;
      state.claimBy = t + ROOM_RULES.drawWindowMs;
      return { out: [], dirty: true };
    }
    case "leave": return leaveRoom(state, index, t);
    default: return { out: [] };
  }
}

/** Walks out for good: the seat is free again and a fight in progress goes to the one who stayed. */
export function leaveRoom(state, index, t) {
  if (!state.seats[index]) return { out: [] };
  const out = inMatch(state) ? endMatch(state, peerOf(index), "LEFT") : [];
  state.seats[index] = null;
  out.push({ to: peerOf(index), msg: { k: "peer", is: "left" } });
  if (!state.seats.some(online)) state.emptySince = t;
  return { out: out.filter(entry => entry.to !== index), dirty: true };
}

/** The line dropped. In a fight the seat is kept for a while; in the lobby the other one only sees it go dark. */
export function dropRoom(state, index, t) {
  const seat = state.seats[index];
  if (!seat || !seat.online) return { out: [] };
  // Away and then gone is one absence: its clock goes on, it does not start again.
  seat.online = false; seat.ready = false; seat.lostAt = seat.awayAt ?? t; seat.awayAt = null;
  if (!state.seats.some(online)) state.emptySince = t;
  return { out: [{ to: peerOf(index), msg: { k: "peer", is: "lost", graceMs: inMatch(state) ? ROOM_RULES.graceMs : null } }], dirty: true };
}

/** What time alone brings. `next` is when to look again (null: nothing is due), `over` that the room can be forgotten. */
export function tickRoom(state, t) {
  let out = [], dirty = false;
  if (state.phase === "PLAY" && state.claimBy !== null && t >= state.claimBy) {
    out = endMatch(state, state.claims[0] !== null ? 1 : 0, "KO"); dirty = true;
  }
  if (inMatch(state)) {
    const gone = state.seats.map((seat, index) => seat && goneSince(seat) !== null && t >= goneLimit(seat) ? index : -1).filter(index => index >= 0);
    if (gone.length) { out = endMatch(state, gone.length === 2 ? "draw" : peerOf(gone[0]), "LOST"); dirty = true; }
    else if (state.phase === "LOADING" && state.loadBy !== null && t >= state.loadBy) { out = endMatch(state, "draw", "LOAD"); dirty = true; }
    else if (state.phase === "PLAY" && state.playBy !== null && t >= state.playBy) { out = endMatch(state, "draw", "TIME"); dirty = true; }
  }
  const due = [];
  if (state.claimBy !== null) due.push(state.claimBy);
  if (state.loadBy !== null) due.push(state.loadBy);
  if (state.playBy !== null) due.push(state.playBy);
  if (inMatch(state)) for (const seat of state.seats) if (seat && goneSince(seat) !== null) due.push(goneLimit(seat));
  if (state.emptySince !== null) due.push(state.emptySince + ROOM_RULES.emptyMs);
  const idleAt = (state.touchedAt ?? state.createdAt) + ROOM_RULES.idleMs;
  if (!inMatch(state)) due.push(idleAt);
  const over = (state.emptySince !== null && t >= state.emptySince + ROOM_RULES.emptyMs) || (!inMatch(state) && t >= idleAt);
  return { out, dirty, over, next: over || !due.length ? null : Math.min(...due) };
}
