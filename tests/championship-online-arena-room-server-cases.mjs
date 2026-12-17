// ONLINE_ARENA_3V3_20261217, code review of 2026-12-17: the room server's own file under a stand-in Cloudflare runtime.
// What is checked here is what a stranger with the address could otherwise do: keep the server awake, use up its daily
// writes, hold a player for ever, or speak for a seat that is not theirs.
import test, { after } from "node:test";
import assert from "node:assert/strict";

import { arenaEntry, clock, createRoomRuntime, restoreClock, seatedRoom } from "./lib/arenaRoomRuntime.mjs";
import { ROOM_RULES, createRoomState, dropRoom, joinRoom, roomMessage, tickRoom } from "../server/arena-room/roomCore.mjs";

after(restoreClock);
const kinds = ws => ws.take().map(msg => Array.isArray(msg) ? "frame" : msg.k === "peer" ? `peer:${msg.is}` : msg.k === "result" ? `result:${msg.winner}:${msg.reason}` : msg.k);

test("only the game's own sites are answered, and a room is opened by a POST", async () => {
  const rooms = new Map();
  const env = { ALLOWED_ORIGINS: "https://test.cyberpartnergame.com, https://cyberpartnergame.com",
    ROOMS: { idFromName: code => code, get: code => ({ open: async () => { if (rooms.has(code)) return false; rooms.set(code, true); return true; }, fetch: async () => ({ status: 101 }) }) } };
  const call = (path, { origin, method = "GET", upgrade = false } = {}) => arenaEntry.fetch(new Request(`https://live.cyberpartnergame.com${path}`, { method, headers: { ...(origin ? { Origin: origin } : {}), ...(upgrade ? { Upgrade: "websocket" } : {}) } }), env);
  for (const origin of [undefined, "https://evil.example", "null", "https://cyberpartnergame.com.evil.example", "http://127.0.0.1:8761"]) assert.equal((await call("/rooms", { origin, method: "POST" })).status, 403, String(origin));
  const made = await call("/rooms", { origin: "https://cyberpartnergame.com", method: "POST" });
  assert.match(made.value.code, /^\d{6}$/);
  assert.equal(made.headers.get("Access-Control-Allow-Origin"), "https://cyberpartnergame.com");
  assert.equal((await call(`/rooms/${made.value.code}`, { origin: "https://cyberpartnergame.com", upgrade: true })).status, 101);
  for (const path of ["/rooms/12345", "/rooms/abcdef", "/rooms/1234567", "/", "/rooms"]) assert.equal((await call(path, { origin: "https://cyberpartnergame.com", upgrade: true })).status, 404, path);
  assert.equal((await call(`/rooms/${made.value.code}`, { origin: "https://cyberpartnergame.com" })).status, 404, "a plain GET is not a line");
});

test("a refused line cannot keep the server awake, and holds no seat", async () => {
  const none = createRoomRuntime("000011"), refused = await none.connect();
  assert.equal(refused.refused, "NO_ROOM");
  assert.deepEqual([refused.plain, refused.hibernating, refused.closed?.code, refused.attachment.seat], [false, true, 4004, -1]);
  assert.equal(none.stored(), null, "asking for a room does not make one");
  const { room } = await seatedRoom("LOBBY"), third = await room.connect();
  assert.deepEqual([third.refused, third.plain, third.attachment.seat], ["ROOM_FULL", false, -1]);
  await room.say(third, { k: "hello", hello: { name: "X" } });
  assert.deepEqual(room.stored().seats.map(seat => seat.hello.name), ["A", "B"]);
});

test("saying the same thing again stores nothing, and too many control messages close the line", async () => {
  const { room, a, b } = await seatedRoom("LOBBY");
  const before = room.stats.puts;
  for (let i = 0; i < 8; i++) await room.say(a, { k: "hello", hello: { name: "A" } });
  for (let i = 0; i < 4; i++) await room.say(a, { k: "ready", on: false });
  assert.equal(room.stats.puts, before, "nothing changed, nothing written");
  assert.deepEqual(kinds(b), []);
  await room.say(a, "{not json"); await room.say(a, { k: "nonsense" }); await room.say(a, "null");
  assert.equal(room.stats.puts, before);
  // The budget is per line: far more than a player ever needs, far less than fills a day of writes.
  let sent = 16; // said so far on this line
  while (a.readyState === 1 && sent < 200) { await room.say(a, { k: "hello", hello: { name: `A${sent}` } }); sent++; }
  assert.equal(sent, ROOM_RULES.controlsPerWindow + 1);
  assert.equal(a.closed.code, 1008);
  assert.ok(room.stats.puts - before <= ROOM_RULES.controlsPerWindow);
  assert.equal(room.stored().seats[0].online, false, "the closed line no longer holds its seat as present");
  assert.ok(kinds(b).includes("peer:lost"));
  // A new window is a new budget; an over-long or binary message closes as well.
  const again = await room.connect(a.welcome.token);
  clock.t += ROOM_RULES.controlWindowMs + 1;
  await room.say(again, { k: "hello", hello: { name: "A" } });
  assert.equal(again.readyState, 1);
  await room.say(again, JSON.stringify({ k: "hello", hello: { name: "x".repeat(ROOM_RULES.controlBytes) } }));
  assert.equal(again.closed.code, 1009);
  const binary = await room.connect(a.welcome.token); await room.say(binary, new ArrayBuffer(8));
  assert.equal(binary.closed.code, 1008);
});

test("fight frames pass at a fighter's pace; a flood is dropped without a write", async () => {
  const { room, a, b } = await seatedRoom("PLAY");
  const before = room.stats.puts;
  for (let i = 0; i < 500; i++) await room.say(a, `[${i + 1},0.5,["s"]]`);
  const passed = kinds(b).filter(kind => kind === "frame").length;
  assert.ok(passed >= ROOM_RULES.frameBurst && passed <= ROOM_RULES.frameBurst + 2, `passed ${passed}`);
  assert.deepEqual([a.readyState, room.stats.puts], [1, before], "the line stays, nothing is stored");
  // An honest pace (about 20 a second, 30 for a moment) always passes.
  let honest = 0;
  for (let i = 0; i < 300; i++) { clock.t += 33; await room.say(b, `[${i + 1},0.5,["s"]]`); }
  honest = kinds(a).filter(kind => kind === "frame").length;
  assert.equal(honest, 300);
  await room.say(b, `[301,${"9".repeat(ROOM_RULES.frameBytes)}]`);
  assert.deepEqual(kinds(a), [], "an over-long frame is not passed on");
  const { room: lobby, a: la, b: lb } = await seatedRoom("LOBBY");
  await lobby.say(la, '[1,0,["s"]]');
  assert.deepEqual(kinds(lb), [], "no frames outside a fight");
});

test("a fighter who goes silent with the line still open is treated as a dropped line", async () => {
  const { room, a, b } = await seatedRoom("PLAY");
  // Both talk: nothing happens for a long while.
  await room.advance(30000, { speak: async () => { await room.say(a, '["P"]'); await room.say(b, '["P"]'); } });
  assert.equal(room.stored().phase, "PLAY"); a.take(); b.take();
  // B stops talking (its line never closes): A is told, and wins once the patience is over.
  await room.advance(ROOM_RULES.silentMs * 1.5 + 100, { speak: () => room.say(a, '["P"]') });
  assert.equal(b.closed?.code, 4002);
  assert.ok(kinds(a).includes("peer:lost"));
  await room.advance(ROOM_RULES.graceMs + 500, { speak: () => room.say(a, '["P"]') });
  assert.deepEqual(kinds(a).filter(kind => kind.startsWith("result")), ["result:0:LOST"]);
  // A phone that said it is away is not "silent": it has the usual patience and can come back.
  const second = await seatedRoom("PLAY");
  await second.room.say(second.b, { k: "away", on: true });
  await second.room.advance(ROOM_RULES.silentMs * 1.5, { speak: () => second.room.say(second.a, '["P"]') });
  assert.equal(second.b.readyState, 1);
  await second.room.say(second.b, { k: "away", on: false });
  assert.equal(second.room.stored().phase, "PLAY");
  // After a sleep the silence is counted afresh: nobody is dropped for the server's own nap.
  second.room.sleep();
  await second.room.advance(ROOM_RULES.silentMs / 2 + 50, { speak: async () => { await second.room.say(second.a, '["P"]'); await second.room.say(second.b, '["P"]'); } });
  assert.deepEqual(second.room.stored().seats.map(seat => seat.online), [true, true]);
});

test("coming and going cannot hold the other player for ever, and no fight outlasts its limit", async () => {
  const { room, a, b } = await seatedRoom("PLAY");
  const talk = () => room.say(a, '["P"]');
  let rounds = 0;
  // B is away 15 s, back for a moment, away again...: each absence is under the 20 s patience.
  while (room.stored()?.phase === "PLAY" && rounds < 12) {
    await room.say(b, { k: "away", on: true }); await room.advance(15000, { speak: talk });
    if (room.stored()?.phase !== "PLAY") break;
    await room.say(b, { k: "away", on: false }); await room.advance(400, { speak: async () => { await talk(); await room.say(b, '["P"]'); } });
    rounds++;
  }
  assert.ok(rounds >= 3 && rounds <= 4, `ended after ${rounds} rounds`);
  assert.deepEqual(kinds(a).filter(kind => kind.startsWith("result")), ["result:0:LOST"]);
  // Away, then the line drops: one absence with one clock.
  const one = await seatedRoom("PLAY");
  await one.room.say(one.b, { k: "away", on: true }); await one.room.advance(15000, { speak: () => one.room.say(one.a, '["P"]') });
  await one.room.close(one.b); await one.room.advance(6000, { speak: () => one.room.say(one.a, '["P"]') });
  assert.equal(one.room.stored().phase, "LOBBY");
  // Two players who never finish: the room calls it.
  const long = await seatedRoom("PLAY");
  await long.room.advance(ROOM_RULES.matchMs + 6000, { speak: async () => { await long.room.say(long.a, '["P"]'); await long.room.say(long.b, '["P"]'); } });
  assert.deepEqual(kinds(long.a).filter(kind => kind.startsWith("result")), ["result:draw:TIME"]);
});

test("a line the room let go of neither speaks nor listens for its seat", async () => {
  const { room, a, b } = await seatedRoom("LOBBY");
  await room.say(b, { k: "leave" });
  assert.deepEqual([b.attachment.seat, b.closed?.code], [-1, 1000]);
  assert.deepEqual(kinds(a), ["peer:left"]);
  await room.say(a, { k: "hello", hello: { name: "A2" } });
  assert.deepEqual(kinds(b), [], "the one who left hears nothing more");
  // A second line with the same token: every older one is detached, so its late close cannot drop the seat.
  const fight = await seatedRoom("PLAY"), newer = await fight.room.connect(fight.b.welcome.token);
  assert.deepEqual([fight.b.attachment.seat, fight.b.closed?.code, newer.welcome.seat], [-1, 4001, 1]);
  await fight.room.close(fight.b);
  assert.deepEqual(fight.room.stored().seats.map(seat => seat.online), [true, true]);
  await fight.room.say(fight.b, { k: "claim", match: 1, reason: "GIVE_UP" });
  assert.equal(fight.room.stored().phase, "PLAY", "the old line cannot give up for the seat");
  // A wrong token never gets a seat in a fight.
  assert.equal((await fight.room.connect("not-a-token")).refused, "ROOM_FULL");
});

test("a room stored as lived-in with nobody on the line heals itself, and an idle room closes", async () => {
  const { room, a, b } = await seatedRoom("PLAY");
  // The lines vanish with no close and the object sleeps (a forced update, or writes that failed).
  a.readyState = 3; b.readyState = 3; room.sleep();
  const late = await room.connect();
  assert.equal(late.refused, "ROOM_FULL");
  assert.deepEqual(room.stored().seats.map(seat => seat.online), [false, false]);
  assert.notEqual(room.ctx.alarm, null);
  await room.advance(ROOM_RULES.emptyMs + ROOM_RULES.graceMs + 1000);
  assert.equal(room.stored(), null, "forgotten, and the number is free again");
  assert.equal(await room.open(), true);
  // A lobby where somebody sits and nothing happens for an hour is closed.
  const idle = await seatedRoom("LOBBY");
  await idle.room.advance(ROOM_RULES.idleMs + 1000);
  assert.equal(idle.room.stored(), null);
  assert.deepEqual([idle.a.closed?.code, idle.b.closed?.code], [4003, 4003]);
});

test("room rules: a new rival or a new team clears the other's ready; claims cannot be bent", () => {
  const seat = (state, t, token = null) => joinRoom(state, { token, newToken: `t${t}` }, t);
  const lobby = () => { const state = createRoomState("123456", 0); seat(state, 0); seat(state, 1); roomMessage(state, 0, { k: "hello", hello: { name: "A" } }, 2); roomMessage(state, 1, { k: "hello", hello: { name: "B" } }, 3); return state; };
  // A is ready; B drops and somebody else takes the seat and readies: no match A did not agree to.
  let state = lobby();
  roomMessage(state, 0, { k: "ready", on: true }, 10); dropRoom(state, 1, 11);
  const newcomer = seat(state, 12);
  assert.deepEqual([newcomer.seat, state.seats[0].ready], [1, false]);
  roomMessage(state, 1, { k: "hello", hello: { name: "C" } }, 13); roomMessage(state, 1, { k: "ready", on: true }, 14);
  assert.equal(state.phase, "LOBBY");
  // A is ready for B's team; B changes it and readies.
  state = lobby();
  roomMessage(state, 0, { k: "ready", on: true }, 10); roomMessage(state, 1, { k: "hello", hello: { name: "B", team: 2 } }, 11); roomMessage(state, 1, { k: "ready", on: true }, 12);
  assert.deepEqual([state.phase, state.seats[0].ready], ["LOBBY", false]);
  // The welcome of a player who comes back while the match loads says which match and seed it missed.
  state = lobby();
  roomMessage(state, 0, { k: "ready", on: true }, 10); roomMessage(state, 1, { k: "ready", on: true }, 11, () => 0.5);
  dropRoom(state, 0, 12);
  const welcome = seat(state, 13, "t0").out[0].msg;
  assert.deepEqual([welcome.phase, welcome.match, welcome.seed], ["LOADING", 1, state.seed]);
  assert.ok(welcome.seed > 0);
  // Claims: said twice counts once; the second one inside the window is a draw, after it the first claimer lost.
  const play = () => { const s = lobby(); roomMessage(s, 0, { k: "ready", on: true }, 10); roomMessage(s, 1, { k: "ready", on: true }, 11); roomMessage(s, 0, { k: "loaded", match: 1 }, 12); roomMessage(s, 1, { k: "loaded", match: 1 }, 13); return s; };
  state = play();
  roomMessage(state, 0, { k: "claim", match: 1, reason: "KO" }, 1000);
  const deadline = state.claimBy;
  assert.deepEqual(roomMessage(state, 0, { k: "claim", match: 1, reason: "KO" }, 1250), { out: [] });
  assert.equal(state.claimBy, deadline);
  assert.equal(roomMessage(state, 1, { k: "claim", match: 1, reason: "KO" }, 1000 + ROOM_RULES.drawWindowMs).out[0].msg.winner, "draw");
  state = play();
  roomMessage(state, 0, { k: "claim", match: 1, reason: "KO" }, 1000);
  assert.equal(roomMessage(state, 1, { k: "claim", match: 1, reason: "KO" }, 6000).out[0].msg.winner, 1, "a late alarm does not turn a loss into a draw");
  // Away said twice, or "back" when not away: nothing.
  state = play();
  assert.equal(roomMessage(state, 0, { k: "away", on: false }, 20).dirty, undefined);
  assert.equal(roomMessage(state, 0, { k: "away", on: true }, 21).dirty, true);
  assert.equal(roomMessage(state, 0, { k: "away", on: true }, 5000).dirty, undefined);
  assert.equal(state.seats[0].awayAt, 21);
  assert.equal(tickRoom(state, 21 + ROOM_RULES.graceMs).out[0].msg.reason, "LOST");
});
