// The room server's own file (server/arena-room/roomObject.mjs) in Node: a stand-in for Cloudflare's Durable Object
// runtime with storage, one alarm, hibernating sockets with attachments, and sleep (a new object on the same storage).
// Time is `clock.t`; nothing here waits for real time.
export const clock = { t: 1_700_000_000_000 };
const realNow = Date.now;
Date.now = () => clock.t;
export const restoreClock = () => { Date.now = realNow; };

export class ServerSocket {
  readyState = 1; attachment = null; out = []; closed = null; plain = false;
  accept() { this.plain = true; }
  send(text) { if (this.readyState !== 1) throw new TypeError("send on a closed socket"); this.out.push(text); }
  close(code, reason) { if (this.readyState >= 2) return; this.readyState = 2; this.closed = { code, reason }; }
  serializeAttachment(value) { this.attachment = structuredClone(value); }
  deserializeAttachment() { return structuredClone(this.attachment); }
  /** What the client was sent since the last look. */
  take() { const got = this.out.map(text => { try { return JSON.parse(text); } catch { return text; } }); this.out = []; return got; }
}
globalThis.WebSocketPair = class { constructor() { this[0] = {}; this[1] = new ServerSocket(); this[0].server = this[1]; } };
globalThis.WebSocketRequestResponsePair = class { constructor(request, response) { Object.assign(this, { request, response }); } };
// Node's Response refuses status 101.
globalThis.Response = class {
  constructor(body, init = {}) { Object.assign(this, { body, status: init.status ?? 200, webSocket: init.webSocket ?? null, headers: new Headers(init.headers ?? {}) }); }
  static json(value, init = {}) { return Object.assign(new globalThis.Response(JSON.stringify(value), init), { value }); }
};

const { arenaEntry, arenaRoomClass } = await import("../../server/arena-room/roomObject.mjs");
export const ArenaRoom = arenaRoomClass(class { constructor(ctx, env) { this.ctx = ctx; this.env = env; } });
export { arenaEntry };

export function createRoomRuntime(code = "123456") {
  const store = new Map(), sockets = [], stats = { puts: 0 };
  const ctx = {
    alarm: null,
    storage: {
      async get(key) { return store.has(key) ? structuredClone(store.get(key)) : undefined; },
      async put(key, value) { if (room.failWrites) throw new Error("Exceeded allowed rows written"); stats.puts++; store.set(key, structuredClone(value)); },
      async deleteAll() { store.clear(); },
      async setAlarm(t) { if (!Number.isFinite(t)) throw new TypeError("bad alarm"); ctx.alarm = t; },
      async deleteAlarm() { ctx.alarm = null; }
    },
    acceptWebSocket(ws) { ws.hibernating = true; sockets.push(ws); },
    getWebSockets: () => sockets.filter(ws => ws.readyState !== 3),
    setWebSocketAutoResponse() {}
  };
  const room = {
    code, ctx, stats, sockets, failWrites: false, instance: new ArenaRoom(ctx, {}),
    /** The object is put to sleep: memory is gone, storage, alarm and sockets stay. */
    sleep() { room.instance = new ArenaRoom(ctx, {}); },
    stored: () => store.get("room") ?? null,
    open: () => room.instance.open(code),
    async connect(token = null) {
      const answer = await room.instance.fetch(new Request(`https://live.example/rooms/${code}${token ? `?token=${encodeURIComponent(token)}` : ""}`));
      const ws = answer.webSocket.server, first = ws.out.map(text => JSON.parse(text));
      return Object.assign(ws, { refused: first[0]?.k === "refused" ? first[0].reason : null, welcome: first.find(msg => msg.k === "welcome") ?? null });
    },
    say: (ws, msg) => room.instance.webSocketMessage(ws, typeof msg === "string" || msg instanceof ArrayBuffer ? msg : JSON.stringify(msg)),
    /** The client's end closed. */
    async close(ws, closeCode = 1000) { if (ws.readyState === 3) return; ws.readyState = 2; await room.instance.webSocketClose(ws, closeCode, "", true); ws.readyState = 3; },
    /** Time passes; the alarm fires when due unless `alarms` is false (a late alarm). `speak(t)` runs every 200 ms. */
    async advance(ms, { alarms = true, speak = null } = {}) {
      const until = clock.t + ms;
      for (;;) {
        const nextAlarm = alarms && ctx.alarm !== null ? ctx.alarm : Infinity, nextWord = speak ? clock.t + 200 : Infinity, next = Math.min(nextAlarm, nextWord);
        if (next > until) break;
        clock.t = Math.max(clock.t, next);
        if (next === nextAlarm) { ctx.alarm = null; await room.instance.alarm(); } else await speak(clock.t);
      }
      clock.t = until;
    }
  };
  return room;
}

/** Two seated players who said hello; `to`: "LOBBY", "LOADING" or "PLAY". */
export async function seatedRoom(to = "PLAY") {
  const room = createRoomRuntime(); await room.open();
  const a = await room.connect(), b = await room.connect();
  await room.say(a, { k: "hello", hello: { name: "A" } }); await room.say(b, { k: "hello", hello: { name: "B" } });
  if (to !== "LOBBY") { await room.say(a, { k: "ready", on: true }); await room.say(b, { k: "ready", on: true }); }
  if (to === "PLAY") { await room.say(a, { k: "loaded", match: 1 }); await room.say(b, { k: "loaded", match: 1 }); }
  a.take(); b.take();
  return { room, a, b };
}
