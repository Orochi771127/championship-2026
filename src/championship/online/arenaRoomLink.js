// The line between two players in a 3v3 room (ONLINE_ARENA_3V3_20261217).
//
// One WebSocket to the room server (server/arena-room): JSON objects are for the room (who is here, start, result);
// text that starts with "[" goes to the other player as it is. Fight frames are numbered and kept for a while, so a
// line that dropped and came back asks for what it missed and the two fights stay the same one.
//
//   [n, simTime, event, ...]   fight frame number n        ["R", n]   "send me everything after n"
//   ["P"]   "still here": sent when a film or a hold leaves nothing else to say

export const ARENA_ROOM_LINK = Object.freeze({
  retryMs: Object.freeze([200, 500, 1000, 2000]), giveUpMs: 22000,
  silentMs: 2500, deadMs: 6000, connectMs: 8000, keepFrames: 600,
  // Frames asked for again: at most this many per answer and one answer per `resendMs`, whoever asks.
  resendFrames: 100, resendMs: 250
});

export function createArenaRoomLink({ server, fetchImpl = globalThis.fetch?.bind(globalThis), WebSocketImpl = globalThis.WebSocket,
  now = () => Date.now(), setTimer = globalThis.setTimeout.bind(globalThis), clearTimer = globalThis.clearTimeout.bind(globalThis) }) {
  const state = { phase: "IDLE", code: null, seat: null, peer: null, match: 0, seed: 0, ready: false, playing: false, result: null, reason: null, peerHeardAt: 0 };
  const listeners = new Set(), frameListeners = new Set();
  let socket = null, token = null, hello = null, retry = null, watch = null, downSince = null, tries = 0, heardAt = 0, joining = null;
  let sent = [], nextFrame = 1, heardFrame = 0, askedAt = 0, loadedMatch = 0, claimed = null, wentOn = false, resentAt = 0;
  const emit = (type, detail = {}) => { for (const listener of [...listeners]) listener({ type, ...detail }, state); };
  const tell = msg => { if (socket?.readyState === 1) { socket.send(JSON.stringify(msg)); return true; } return false; };

  function forgetMatch() { sent = []; nextFrame = 1; heardFrame = 0; askedAt = 0; loadedMatch = 0; claimed = null; wentOn = false; resentAt = 0; }
  /** The room says a match is on that this device has not begun: begin it. */
  function begin(match, seed) {
    forgetMatch();
    Object.assign(state, { phase: "LOADING", playing: true, ready: false, match, seed: seed >>> 0, result: null });
    if (state.peer) Object.assign(state.peer, { away: false, ready: false });
    emit("start");
  }
  const askAgain = () => { askedAt = now(); tell(["R", heardFrame]); };
  function settle(result) {
    if (!state.playing) return;
    Object.assign(state, { playing: false, ready: false, phase: "ROOM", result });
    if (state.peer) Object.assign(state.peer, { ready: false, away: false });
    emit("result", { result: { winner: result.winner === "draw" ? "draw" : result.winner === state.seat ? "me" : "peer", reason: result.reason } });
  }
  function hear(text) {
    heardAt = now();
    if (text === "pong") return;
    let msg; try { msg = JSON.parse(text); } catch { return; }
    if (Array.isArray(msg)) return hearFrame(msg);
    switch (msg?.k) {
      case "welcome": {
        token = msg.token; tries = 0; downSince = null;
        const back = state.phase === "LOST"; let started = false;
        Object.assign(state, { seat: msg.seat, code: msg.code, reason: null, peer: msg.peer ? { ...msg.peer, away: false } : null });
        if (back && state.playing && (!["PLAY", "LOADING"].includes(msg.phase) || msg.match !== state.match)) {
          // The match was called while this line was down.
          state.phase = "ROOM"; settle(msg.last?.match === state.match ? msg.last : { winner: 1 - msg.seat, reason: "LOST" });
        } else state.phase = state.playing ? msg.phase === "PLAY" ? "PLAY" : "LOADING" : "ROOM";
        if (!state.playing) state.ready = false;
        // The match started while this line was down (its "start" went into the dead line): the welcome carries what it said.
        const missed = !state.playing && msg.phase === "LOADING" && Number.isInteger(msg.match) && msg.match > 0 && Number.isFinite(msg.seed);
        if (hello && !state.playing && !missed) tell({ k: "hello", hello });
        // What was said into the dead line is said again.
        if (state.phase === "LOADING" && loadedMatch === state.match) tell({ k: "loaded", match: state.match });
        if (state.phase === "PLAY") { started = !wentOn; askAgain(); if (claimed) tell(claimed); }
        joining?.({ ok: true }); joining = null;
        emit(back ? "back" : "room");
        if (started) { wentOn = true; state.peerHeardAt = now(); emit("go"); }
        if (missed) begin(msg.match, msg.seed);
        return;
      }
      case "refused": shut("CLOSED", msg.reason); return;
      case "peer":
        if (msg.is === "left") state.peer = null;
        else {
          const peer = state.peer ??= { hello: null, ready: false, online: true, away: false };
          if (msg.is === "here" || msg.is === "back") peer.online = true;
          if (msg.is === "back" && !state.playing) peer.ready = false;
          // Somebody else, or another team: this side's "ready" was for the one before (the room cleared it too).
          if ((msg.is === "here" || msg.is === "hello") && !state.playing) state.ready = false;
          if (msg.is === "here") Object.assign(peer, { hello: null, ready: false });
          if (msg.is === "back" && state.phase === "PLAY") { peer.away = false; askAgain(); }
          if (msg.is === "lost") { peer.online = false; peer.ready = false; }
          if (msg.is === "hello") { peer.hello = msg.hello; peer.ready = false; }
          if (msg.is === "ready") peer.ready = msg.on === true;
          if (msg.is === "away") peer.away = msg.on === true;
        }
        emit("peer", { is: msg.is });
        return;
      case "start": begin(msg.match, msg.seed); return;
      case "go": if (state.playing && msg.match === state.match) { Object.assign(state, { phase: "PLAY", peerHeardAt: now() }); wentOn = true; emit("go"); } return;
      case "result":
        if (msg.match === state.match && state.playing) { settle(msg); return; }
        // A match this device never began was called: the room cleared both "ready", so this side does too.
        if (!state.playing) { state.ready = false; if (state.peer) state.peer.ready = false; emit("peer", { is: "ready" }); }
        return;
      default:
    }
  }
  function hearFrame(frame) {
    state.peerHeardAt = now();
    if (frame[0] === "P") return;
    if (frame[0] === "R") {
      // What it has heard needs no keeping; the rest goes out again, a bounded lot at a time (it asks again for more).
      const from = Number(frame[1]) || 0;
      if (!state.playing || !Number.isInteger(from) || from < 0) return;
      while (sent.length && sent[0].n <= from) sent.shift();
      if (now() - resentAt < ARENA_ROOM_LINK.resendMs) return;
      resentAt = now();
      for (const entry of sent.slice(0, ARENA_ROOM_LINK.resendFrames)) if (socket?.readyState === 1) socket.send(entry.text);
      return;
    }
    const n = frame[0];
    if (!state.playing || !Number.isInteger(n) || n <= heardFrame) return; // heard before
    if (n !== heardFrame + 1) { if (now() - askedAt > 250) askAgain(); return; } // one is missing: ask again from there
    heardFrame = n;
    const body = frame.slice(1);
    for (const listener of [...frameListeners]) listener(body);
  }

  function shut(phase, reason = null) {
    clearTimer(retry); clearTimer(watch); retry = watch = null;
    const old = socket; socket = null;
    if (old) { old.onclose = old.onmessage = old.onerror = old.onopen = null; try { old.close(1000); } catch { /* closed already */ } }
    const wasPlaying = state.playing, answer = joining; joining = null;
    Object.assign(state, { phase, reason, playing: false, ready: false, peer: null });
    if (phase === "CLOSED") { token = null; emit("closed", { reason, wasPlaying }); }
    answer?.({ ok: false, reason: reason ?? "CANCELLED" });
  }
  function dropped() {
    const old = socket; socket = null; clearTimer(watch);
    if (old) { old.onclose = old.onmessage = old.onerror = old.onopen = null; try { old.close(); } catch { /* closed already */ } }
    if (joining && !token) { shut("CLOSED", "NO_LINE"); return; }
    downSince ??= now();
    if (now() - downSince > ARENA_ROOM_LINK.giveUpMs) { shut("CLOSED", "NO_LINE"); return; }
    if (state.phase !== "LOST") { state.phase = "LOST"; emit("lost"); }
    retry = setTimer(connect, ARENA_ROOM_LINK.retryMs[Math.min(tries++, ARENA_ROOM_LINK.retryMs.length - 1)]);
  }
  function look() {
    const quiet = now() - heardAt;
    if (socket?.readyState !== 1 ? quiet > ARENA_ROOM_LINK.connectMs : quiet > ARENA_ROOM_LINK.deadMs) { dropped(); return; }
    if (socket?.readyState === 1 && quiet > ARENA_ROOM_LINK.silentMs) socket.send("ping");
    watch = setTimer(look, 1000);
  }
  function connect() {
    clearTimer(retry); clearTimer(watch);
    const address = `${server.replace(/^http/, "ws")}/rooms/${state.code}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
    heardAt = now();
    try { socket = new WebSocketImpl(address); } catch { dropped(); return; }
    const mine = socket;
    mine.onmessage = event => { if (mine === socket && typeof event.data === "string") hear(event.data); };
    mine.onclose = mine.onerror = () => { if (mine === socket) dropped(); };
    watch = setTimer(look, 1000);
  }
  function enter(code) {
    shut("CONNECTING"); forgetMatch();
    Object.assign(state, { code, seat: null, match: 0, result: null });
    token = null; tries = 0; downSince = null;
    emit("connecting");
    return new Promise(resolve => { joining = resolve; connect(); });
  }

  return Object.freeze({
    state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    onFrame(listener) { frameListeners.add(listener); return () => frameListeners.delete(listener); },
    /** Opens a new room and sits down in it. */
    async open() {
      shut("CONNECTING"); emit("connecting");
      let code = null;
      try { const answer = await fetchImpl(`${server}/rooms`, { method: "POST", signal: globalThis.AbortSignal?.timeout?.(ARENA_ROOM_LINK.connectMs) }); if (answer.ok) code = (await answer.json())?.code; } catch { /* no line */ }
      if (state.phase !== "CONNECTING") return { ok: false, reason: "CANCELLED" }; // walked away meanwhile
      if (/^\d{6}$/.test(code ?? "")) return enter(code);
      shut("CLOSED", "NO_LINE");
      return { ok: false, reason: "NO_LINE" };
    },
    join: code => /^\d{6}$/.test(code) ? enter(code) : Promise.resolve({ ok: false, reason: "NO_ROOM" }),
    /** Who is playing and with which three. Sent again whenever the team changes. */
    hello(value) { hello = value; state.ready = false; tell({ k: "hello", hello }); },
    ready(on) { if (!state.playing && tell({ k: "ready", on })) state.ready = on; },
    loaded() { loadedMatch = state.match; tell({ k: "loaded", match: state.match }); },
    away: on => tell({ k: "away", on }),
    claim({ reason, winner = null }) {
      // Only a fight that is on can be called: said while the other one still loads, it would be ignored by the room
      // and then said again by itself at the next reconnect.
      if (!state.playing || !wentOn) return false;
      claimed = { k: "claim", match: state.match, reason, ...(reason === "TIME" ? { winner: winner === "draw" ? "draw" : winner === "player" ? state.seat : 1 - state.seat } : {}) };
      tell(claimed);
      return true;
    },
    /** This step's events; kept until the match ends so a dropped line can ask for them again. */
    sendFrame(simTime, events) {
      if (!state.playing || !events.length) return;
      const n = nextFrame++, text = JSON.stringify([n, Math.round(simTime * 1000) / 1000, ...events]);
      sent.push({ n, text }); if (sent.length > ARENA_ROOM_LINK.keepFrames) sent.shift();
      if (state.phase === "PLAY" && socket?.readyState === 1) socket.send(text);
    },
    pulse: () => { if (state.phase === "PLAY") tell(["P"]); },
    leave() { tell({ k: "leave" }); hello = null; shut("IDLE"); emit("closed", { reason: null, wasPlaying: false }); }
  });
}
