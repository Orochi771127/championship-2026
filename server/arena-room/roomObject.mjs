// Room server for online 3v3 (ONLINE_ARENA_3V3_20261217): a Cloudflare Worker in front of one Durable Object per room.
// Everything is here; worker.mjs only binds it to Cloudflare's base class, so the tests can run this file in Node.
//
//   POST /rooms            opens a room, answers { code }
//   GET  /rooms/123456     WebSocket into that room (?token= sits back down after a dropped line)
//
// It holds no account, no save and no personal data: a room knows a display name and three partners, and is forgotten
// ten minutes after the last player left. The fight itself runs on the two devices; frames only pass through.
import { ROOM_RULES, createRoomState, dropRoom, isRoomCode, joinRoom, leaveRoom, roomMessage, tickRoom } from "./roomCore.mjs";

const cors = origin => ({ "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST", Vary: "Origin" });
const allowed = (origin, env) => Boolean(origin) && String(env.ALLOWED_ORIGINS ?? "").split(",").map(s => s.trim()).includes(origin);
const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** ROOM_RULES.codeDigits).padStart(ROOM_RULES.codeDigits, "0");

/** The Worker in front: checks the calling site, opens rooms, hands a line to its room. */
export const arenaEntry = {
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

/** One room. `Base` is Cloudflare's DurableObject; the tests pass a stand-in. */
export const arenaRoomClass = Base => class ArenaRoom extends Base {
  constructor(ctx, env) {
    super(ctx, env);
    // `rates` and `heard` live in memory only: an object that slept starts them afresh, which only ever errs towards patience.
    this.state = undefined; this.rates = new WeakMap(); this.heard = [null, null];
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  async load() {
    if (this.state !== undefined) return this.state;
    this.state = await this.ctx.storage.get("room") ?? null;
    if (this.state) {
      // A seat stored as online with no line attached (a write that failed, lines cut without a close): it dropped.
      const held = new Set(this.ctx.getWebSockets().map(ws => ws.deserializeAttachment()?.seat)), out = [];
      this.state.seats.forEach((seat, index) => { if (seat?.online && !held.has(index)) out.push(...dropRoom(this.state, index, Date.now()).out); });
      if (out.length) await this.settle({ out, dirty: true });
    }
    return this.state;
  }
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
    const now = Date.now(), tick = tickRoom(this.state, now);
    this.send(tick.out);
    if (tick.over) {
      for (const ws of this.ctx.getWebSockets()) { ws.serializeAttachment({ seat: -1 }); try { ws.close(4003, "ROOM_CLOSED"); } catch { /* gone already */ } }
      await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.state = null; return;
    }
    if (dirty || tick.dirty) await this.ctx.storage.put("room", this.state);
    // In a fight the room also looks every few seconds for a line that went silent without closing.
    const next = this.state.phase === "PLAY" ? Math.min(tick.next ?? Infinity, now + ROOM_RULES.silentMs / 2) : tick.next;
    if (next === null) { await this.ctx.storage.deleteAlarm(); return; }
    await this.ctx.storage.setAlarm(next);
  }
  async alarm() {
    if (!await this.load()) return;
    if (this.state.phase === "PLAY") {
      const now = Date.now();
      for (const index of [0, 1]) {
        const seat = this.state.seats[index];
        if (!seat?.online || seat.awayAt !== null) { this.heard[index] = null; continue; }
        this.heard[index] ??= now; // first look (or woken from sleep): the silence is counted from here
        if (now - this.heard[index] <= ROOM_RULES.silentMs) continue;
        const ws = this.socketOf(index); this.heard[index] = null;
        if (ws) { await this.gone(ws); try { ws.close(4002, "SILENT"); } catch { /* gone already */ } }
        else await this.settle(dropRoom(this.state, index, now));
        if (!this.state) return;
      }
    }
    await this.settle({ out: [] });
  }

  async fetch(request) {
    const [client, server] = Object.values(new WebSocketPair());
    const state = await this.load();
    // Refused on a hibernating socket as well: a client that never answers the close must not keep this object awake.
    const refuse = reason => { this.ctx.acceptWebSocket(server); server.serializeAttachment({ seat: -1 }); server.send(JSON.stringify({ k: "refused", reason })); server.close(4004, reason); return new Response(null, { status: 101, webSocket: client }); };
    if (!state) return refuse("NO_ROOM");
    const joined = joinRoom(state, { token: new URL(request.url).searchParams.get("token"), newToken: crypto.randomUUID() }, Date.now());
    if (!joined.ok) return refuse(joined.reason);
    // A second line for the same seat (a phone that changed network): every older one is closed and no longer speaks for it.
    for (const old of this.ctx.getWebSockets()) if (old.deserializeAttachment()?.seat === joined.seat) { old.serializeAttachment({ seat: -1 }); try { old.close(4001, "REPLACED"); } catch { /* already gone */ } }
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat: joined.seat });
    this.heard[joined.seat] = Date.now();
    await this.settle(joined);
    return new Response(null, { status: 101, webSocket: client });
  }
  /** Takes the seat from a line this room is closing, so it neither speaks nor listens for it while the close is on its way. */
  async shut(ws, code, reason) { await this.gone(ws); try { ws.close(code, reason); } catch { /* closed already */ } }
  async webSocketMessage(ws, data) {
    const seat = ws.deserializeAttachment()?.seat ?? -1;
    if (seat < 0) return;
    const now = Date.now();
    this.heard[seat] = now;
    let rate = this.rates.get(ws);
    if (!rate) this.rates.set(ws, rate = { frames: ROOM_RULES.frameBurst, at: now, controls: 0, windowAt: now });
    if (typeof data === "string" && data[0] === "[") {
      rate.frames = Math.min(ROOM_RULES.frameBurst, rate.frames + (now - rate.at) * ROOM_RULES.framesPerSecond / 1000); rate.at = now;
      if (rate.frames < 1) return; // over the pace: dropped, the other side asks for it again
      rate.frames -= 1;
      const state = await this.load();
      if (!state) return;
      if (data.length <= ROOM_RULES.frameBytes && state.phase === "PLAY") try { this.socketOf(1 - seat)?.send(data); } catch { /* its close follows */ }
      if (state.claimBy !== null && now >= state.claimBy) await this.settle({ out: [] }); // a late alarm must not hold the result
      return;
    }
    // Everything else may change the stored room: few are ever needed, and binary is never sent by the game.
    if (now - rate.windowAt > ROOM_RULES.controlWindowMs) { rate.windowAt = now; rate.controls = 0; }
    if (typeof data !== "string" || ++rate.controls > ROOM_RULES.controlsPerWindow) return this.shut(ws, 1008, "TOO_FAST");
    if (data.length > ROOM_RULES.controlBytes) return this.shut(ws, 1009, "TOO_LARGE");
    const state = await this.load();
    if (!state) return;
    let msg; try { msg = JSON.parse(data); } catch { return; }
    await this.settle(roomMessage(state, seat, msg, now));
    // Left for good: this line is no longer in the room, whatever it sends or would hear next.
    if (msg?.k === "leave") { ws.serializeAttachment({ seat: -1 }); try { ws.close(1000, "LEFT"); } catch { /* closed already */ } }
  }
  async gone(ws) {
    const seat = ws.deserializeAttachment()?.seat ?? -1;
    if (seat < 0 || !await this.load()) return;
    ws.serializeAttachment({ seat: -1 });
    await this.settle(dropRoom(this.state, seat, Date.now()));
  }
  async webSocketClose(ws, code) { await this.gone(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* closed already */ } }
  async webSocketError(ws) { await this.gone(ws); }
};
