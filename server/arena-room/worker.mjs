// Room server for online 3v3 (ONLINE_ARENA_3V3_20261217): a Cloudflare Worker in front of one Durable Object per room.
//
//   POST /rooms            opens a room, answers { code }
//   GET  /rooms/123456     WebSocket into that room (?token= sits back down after a dropped line)
//
// It holds no account, no save and no personal data: a room knows a display name and three partners, and is forgotten
// ten minutes after the last player left. The fight itself runs on the two devices; frames only pass through.
import { DurableObject } from "cloudflare:workers";
import { ROOM_RULES, createRoomState, dropRoom, isRoomCode, joinRoom, leaveRoom, roomMessage, tickRoom } from "./roomCore.mjs";

const cors = origin => ({ "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST", Vary: "Origin" });
const allowed = (origin, env) => Boolean(origin) && String(env.ALLOWED_ORIGINS ?? "").split(",").map(s => s.trim()).includes(origin);
const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** ROOM_RULES.codeDigits).padStart(ROOM_RULES.codeDigits, "0");

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get("Origin");
    if (!allowed(origin, env)) return new Response("Not for this site", { status: 403 });
    if (request.method === "POST" && url.pathname === "/rooms") {
      for (let attempt = 0; attempt < 6; attempt++) {
        const code = newCode();
        if (await env.ROOMS.get(env.ROOMS.idFromName(code)).open(code)) return Response.json({ code }, { headers: cors(origin) });
      }
      return Response.json({ error: "BUSY" }, { status: 503, headers: cors(origin) });
    }
    const code = url.pathname.startsWith("/rooms/") ? url.pathname.slice(7) : "";
    if (request.method === "GET" && isRoomCode(code) && request.headers.get("Upgrade") === "websocket")
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
    return new Response("Not found", { status: 404 });
  }
};

export class ArenaRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.state = undefined; this.rates = new WeakMap();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  async load() { if (this.state === undefined) this.state = await this.ctx.storage.get("room") ?? null; return this.state; }
  /** Opens the room unless it is in use. */
  async open(code) {
    if (await this.load()) return false;
    this.state = createRoomState(code, Date.now());
    await this.settle({ out: [], dirty: true });
    return true;
  }
  socketOf(seat) { return this.ctx.getWebSockets().find(ws => ws.deserializeAttachment()?.seat === seat && ws.readyState === WebSocket.OPEN) ?? null; }
  send(out) {
    for (const { to, msg } of out) {
      const text = JSON.stringify(msg);
      for (const seat of to === "all" ? [0, 1] : [to]) try { this.socketOf(seat)?.send(text); } catch { /* its close follows */ }
    }
  }
  /** Sends what a step answered, keeps the room and sets the next look at the clock. */
  async settle({ out, dirty }) {
    this.send(out);
    const tick = tickRoom(this.state, Date.now());
    this.send(tick.out);
    if (tick.over) { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.state = null; return; }
    if (dirty || tick.dirty) await this.ctx.storage.put("room", this.state);
    if (tick.next === null) { await this.ctx.storage.deleteAlarm(); return; }
    await this.ctx.storage.setAlarm(tick.next);
  }
  async alarm() { if (await this.load()) await this.settle({ out: [] }); }

  async fetch(request) {
    const [client, server] = Object.values(new WebSocketPair());
    const state = await this.load();
    const refuse = reason => { server.accept(); server.send(JSON.stringify({ k: "refused", reason })); server.close(4004, reason); return new Response(null, { status: 101, webSocket: client }); };
    if (!state) return refuse("NO_ROOM");
    const joined = joinRoom(state, { token: new URL(request.url).searchParams.get("token"), newToken: crypto.randomUUID() }, Date.now());
    if (!joined.ok) return refuse(joined.reason);
    // A second line for the same seat (a phone that changed network): the old one is closed and no longer speaks for it.
    const old = this.socketOf(joined.seat);
    if (old) { old.serializeAttachment({ seat: -1 }); try { old.close(4001, "REPLACED"); } catch { /* already gone */ } }
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat: joined.seat });
    await this.settle(joined);
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, data) {
    const seat = ws.deserializeAttachment()?.seat ?? -1;
    if (seat < 0 || typeof data !== "string") return;
    const second = Math.floor(Date.now() / 1000), rate = this.rates.get(ws);
    if (rate?.second === second) { if (++rate.count > ROOM_RULES.messagesPerSecond) { ws.close(1008, "TOO_FAST"); return; } } else this.rates.set(ws, { second, count: 1 });
    const state = await this.load();
    if (!state) return;
    if (data[0] === "[") {
      if (data.length <= ROOM_RULES.frameBytes && state.phase === "PLAY") try { this.socketOf(1 - seat)?.send(data); } catch { /* its close follows */ }
      if (state.claimBy !== null && Date.now() >= state.claimBy) await this.settle({ out: [] }); // a late alarm must not hold the result
      return;
    }
    if (data.length > ROOM_RULES.controlBytes) { ws.close(1009, "TOO_LARGE"); return; }
    let msg; try { msg = JSON.parse(data); } catch { return; }
    await this.settle(roomMessage(state, seat, msg, Date.now()));
  }
  async gone(ws) {
    const seat = ws.deserializeAttachment()?.seat ?? -1;
    if (seat < 0 || !await this.load()) return;
    ws.serializeAttachment({ seat: -1 });
    await this.settle(dropRoom(this.state, seat, Date.now()));
  }
  async webSocketClose(ws, code) { await this.gone(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* closed already */ } }
  async webSocketError(ws) { await this.gone(ws); }
}
