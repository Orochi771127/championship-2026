// The room server for tests: the Worker's own rules (server/arena-room/roomCore.mjs) behind plain in-memory lines.
// `connect(url, deliver, closed)` gives { send, close }; the caller decides what carries the text (a fake WebSocket in
// Node, Playwright's routed one in a page).
import { createRoomState, dropRoom, joinRoom, roomMessage, tickRoom } from "../../server/arena-room/roomCore.mjs";

export function createArenaRoomServer({ now = () => Date.now(), code = null, random = Math.random } = {}) {
  const rooms = new Map(); let made = 0;
  const lines = new Map(); // room code -> [line, line]
  const deliver = (room, out) => { for (const { to, msg } of out) for (const seat of to === "all" ? [0, 1] : [to]) lines.get(room.code)[seat]?.deliver(JSON.stringify(msg)); };
  const settle = (room, { out }) => { deliver(room, out); deliver(room, tickRoom(room, now()).out); };
  return {
    rooms,
    open() { const next = code ?? String(246810 + made++).padStart(6, "0"); rooms.set(next, createRoomState(next, now())); lines.set(next, [null, null]); return next; },
    /** What the room's alarm does. */
    tick() { for (const room of rooms.values()) deliver(room, tickRoom(room, now()).out); },
    connect(url, deliverTo, closed = () => {}) {
      const address = new URL(url), room = rooms.get(address.pathname.split("/").at(-1));
      const refuse = reason => { deliverTo(JSON.stringify({ k: "refused", reason })); closed(); return { send() {}, close() {} }; };
      if (!room) return refuse("NO_ROOM");
      const joined = joinRoom(room, { token: address.searchParams.get("token"), newToken: `t${made++}-${Math.random()}` }, now());
      if (!joined.ok) return refuse(joined.reason);
      const line = { deliver: deliverTo }, seats = lines.get(room.code); seats[joined.seat] = line;
      settle(room, joined);
      return {
        seat: joined.seat,
        send(text) {
          if (seats[joined.seat] !== line) return;
          if (text === "ping") { deliverTo("pong"); return; }
          if (text[0] === "[") { if (room.phase === "PLAY") seats[1 - joined.seat]?.deliver(text); return; }
          settle(room, roomMessage(room, joined.seat, JSON.parse(text), now(), random));
        },
        close() { if (seats[joined.seat] !== line) return; seats[joined.seat] = null; settle(room, dropRoom(room, joined.seat, now())); }
      };
    }
  };
}

/** A WebSocket class over that server with a delay each way, on the clock of `schedule(ms, run)`. */
export function arenaRoomSocket(server, { schedule = (ms, run) => setTimeout(run, ms), delay = () => 0 } = {}) {
  const open = new Set();
  return Object.assign(class {
    readyState = 0; onmessage = null; onclose = null; onerror = null;
    constructor(url) {
      open.add(this); let last = 0;
      this.line = null; this.waiting = 0;
      schedule(delay(), () => {
        if (this.readyState === 3) return;
        this.readyState = 1;
        this.line = server.connect(url.replace(/^ws/, "http"), text => schedule(delay(), () => { if (this.readyState === 1 && !this.muted) this.onmessage?.({ data: text }); }), () => schedule(delay() + 1, () => this.cut()));
      });
    }
    send(text) { if (this.readyState === 1 && !this.muted) schedule(delay(), () => this.line?.send(text)); }
    /** The line dies without a word: nothing arrives either way, and neither end is told. */
    mute() { this.muted = true; }
    // What was sent before the close still arrives, as on a real line.
    close() { if (this.readyState === 3) return; this.readyState = 3; open.delete(this); schedule(delay(), () => this.line?.close()); }
    /** The line breaks without either side asking. */
    cut() { if (this.readyState === 3) return; this.close(); this.onclose?.({}); }
  }, { open });
}
