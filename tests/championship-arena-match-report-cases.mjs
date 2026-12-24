import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { arenaMatchReport, sendArenaMatchReport } from "../src/championship/online/arenaMatchReport.js";
import { createSupabaseAdapter } from "../src/championship/online/supabaseMode.js";
import { DUEL_TEAMS, arenaDuel } from "./lib/arenaDuel.mjs";

const match = { code: "482913", seed: 4021337711, match: 2, seat: 0, began: true, result: { winner: "me", reason: "KO" }, seconds: 83.42,
  team: ["relay-species-001", "relay-species-044", "relay-species-120"], rivalTeam: ["relay-species-007"], build: "main-ABC123.js" };
const sql = fs.readFileSync("supabase/migrations/010_match_log_save_history.sql", "utf8");

test("the same match gives the same key to either side, each its own side and its own outcome", () => {
  const mine = arenaMatchReport(match), theirs = arenaMatchReport({ ...match, seat: 1, result: { winner: "peer", reason: "KO" } });
  assert.equal(mine.p_match_key, theirs.p_match_key);
  assert.deepEqual([mine.p_side, mine.p_outcome, theirs.p_side, theirs.p_outcome], [0, "win", 1, "lose"]);
  assert.notEqual(mine.p_match_key, arenaMatchReport({ ...match, match: 3 }).p_match_key);
  assert.equal(mine.p_seconds, 83);
});

test("a report has the shape the installed database function takes", () => {
  const body = sql.slice(sql.indexOf("function public.log_arena_match("), sql.indexOf("-- Auto battle: the room row"));
  const named = [...body.slice(0, body.indexOf("returns jsonb")).matchAll(/\b(p_[a-z_]+)\b/g)].map(found => found[1]);
  assert.deepEqual(Object.keys(arenaMatchReport(match)).sort(), [...new Set(named)].sort());
  const key = new RegExp(/p_match_key, ''\) !~ '([^']+)'/.exec(body)[1]), id = new RegExp(/t\.id !~ '([^']+)'/.exec(body)[1]);
  assert.match(arenaMatchReport(match).p_match_key, key);
  assert.match(arenaMatchReport({ ...match, seed: 0, match: 1 }).p_match_key, key);
  for (const partner of match.team) assert.match(partner, id);
  const reasons = /p_end_reason, ''\) not in \(([^)]+)\)/.exec(body)[1].match(/[A-Z_]+/g);
  for (const reason of reasons) assert.equal(arenaMatchReport({ ...match, result: { winner: "draw", reason } }).p_end_reason, reason);
});

test("every way the room server ends a match can be written down", () => {
  const room = fs.readFileSync("server/arena-room/roomCore.mjs", "utf8");
  const said = new Set([...room.matchAll(/endMatch\(state, .*?"([A-Z_]+)"\)/g)].map(found => found[1]));
  assert.ok(said.size >= 5, [...said].join());
  for (const reason of said) assert.ok(arenaMatchReport({ ...match, result: { winner: "me", reason } }), reason);
});

test("nothing is written for a match that was never called, and nothing foreign gets in", () => {
  assert.equal(arenaMatchReport({ ...match, result: null }), null);
  assert.equal(arenaMatchReport({ ...match, code: null }), null);
  assert.equal(arenaMatchReport({ ...match, seat: null }), null);
  assert.equal(arenaMatchReport({ ...match, result: { winner: "me", reason: "OTHER" } }), null);
  assert.deepEqual(arenaMatchReport({ ...match, rivalTeam: ["relay-species-007", "<b>", 5, null] }).p_rival_team, ["relay-species-007"]);
});

test("a lost line is tried again; a refusal is not, and nothing is ever thrown at the player", async () => {
  const report = arenaMatchReport(match), waits = [], wait = async ms => { waits.push(ms); };
  let calls = 0;
  assert.equal(await sendArenaMatchReport(report, async () => { calls++; if (calls === 1) throw new Error("NETWORK"); return { ok: true }; }, { wait }), true);
  assert.deepEqual([calls, waits.length], [2, 1]);
  calls = 0;
  assert.equal(await sendArenaMatchReport(report, async () => { calls++; return { ok: false, reason: "TOO_MANY" }; }, { wait }), false);
  assert.equal(calls, 1);
  calls = 0;
  assert.equal(await sendArenaMatchReport(report, async () => { calls++; throw new Error("NETWORK"); }, { wait }), false);
  assert.equal(calls, 3);
  assert.deepEqual(waits, [5000, 5000, 30000]);
  assert.equal(await sendArenaMatchReport(null, async () => assert.fail("nothing to send"), { wait }), false);
});

const adapterFor = win => {
  const calls = [];
  const library = { createClient: () => ({
    auth: { async getSession() { return { data: { session: null } }; }, async signInAnonymously() { calls.push("guest"); return { data: { user: { id: "u1", is_anonymous: true, identities: [] } } }; } },
    async rpc(name, args) { calls.push([name, args]); return { data: { ok: true, userId: "u1", tamerCode: "123456789" } }; }
  }) };
  return { calls, adapter: createSupabaseAdapter({ library, url: "https://example.invalid", anonKey: "sb_publishable_fake", win }) };
};

test("a match report goes out without a guest account being made for it", async () => {
  const { adapter, calls } = adapterFor({}), report = arenaMatchReport(match);
  assert.equal((await adapter.logArenaMatch(report)).ok, true);
  assert.deepEqual(calls, [["log_arena_match", report]]);
});

test("a driven browser makes no guest on the shipped project; one that names its own project does", async () => {
  const driven = adapterFor({ navigator: { webdriver: true } });
  await assert.rejects(driven.adapter.ensureIdentity(), error => error.reason === "NETWORK");
  assert.deepEqual(driven.calls, []);
  const own = adapterFor({ navigator: { webdriver: true }, __CHAMPIONSHIP_SUPABASE_CONFIG__: { url: "x" } });
  assert.equal((await own.adapter.ensureIdentity()).userId, "u1");
  const player = adapterFor({ navigator: { webdriver: false } });
  assert.equal((await player.adapter.ensureIdentity()).userId, "u1");
  assert.equal(player.calls[0], "guest");
});

// Two devices with the real link, the real fight and the room server's rules between them. Each writes down what its own link tells it, as the screen does.
async function recordedDuel(seed) {
  const duel = await arenaDuel({ seed }), rows = [[], []];
  duel.sides.forEach((me, i) => {
    let now = null;
    me.link.subscribe(({ type, result }) => {
      const { code, seed: told, match: number, seat } = me.link.state;
      if (type === "start") now = { code, seed: told, match: number, seat, began: false };
      if (type === "go" && now) now.began = true;
      if (type === "result" && now) rows[i].push(arenaMatchReport({ ...now, result, seconds: me.sim.getState().time, team: DUEL_TEAMS[i], rivalTeam: DUEL_TEAMS[1 - i] }));
    });
  });
  await duel.meet();
  return { duel, rows };
}

test("two devices that fight the same match end up with one key, opposite outcomes and the other's team", async () => {
  const { duel, rows } = await recordedDuel(5);
  await duel.ready();
  for (let i = 0; i < 600; i++) await duel.frame();
  duel.sides[1].link.claim({ reason: "GIVE_UP" });
  await duel.advance(500);
  assert.deepEqual(rows.map(list => list.length), [1, 1]);
  const [[a], [b]] = rows;
  assert.equal(a.p_match_key, b.p_match_key);
  assert.deepEqual([a.p_side, b.p_side].sort(), [0, 1]);
  assert.deepEqual([a.p_outcome, b.p_outcome, a.p_end_reason, b.p_end_reason], ["win", "lose", "GIVE_UP", "GIVE_UP"]);
  assert.deepEqual([a.p_team, a.p_rival_team], [b.p_rival_team, b.p_team]);
  assert.ok(a.p_seconds >= 5, String(a.p_seconds));
});

test("a friend who leaves while the match still loads is no win; a match that could not be loaded is written as that", async () => {
  assert.equal(arenaMatchReport({ ...match, began: false, result: { winner: "me", reason: "LEFT" } }), null);
  assert.equal(arenaMatchReport({ ...match, began: false, result: { winner: "me", reason: "LOST" } }), null);
  const load = arenaMatchReport({ ...match, began: false, seconds: 0, result: { winner: "draw", reason: "LOAD" } });
  assert.deepEqual([load.p_outcome, load.p_end_reason, load.p_seconds], ["draw", "LOAD", 0]);
});

test("the screen tells it when the room calls the match, and only a real visit to the official site sends it", () => {
  const screen = fs.readFileSync("src/championship/app/dataArenaScreen.js", "utf8"), main = fs.readFileSync("src/championship/app/main.js", "utf8");
  const heard = screen.slice(screen.indexOf("function hearRoom("), screen.indexOf("function dropOnlineMatch("));
  assert.match(heard, /type === "go" && onlineMatch\) onlineMatch\.began = true/);
  assert.match(heard, /online\.onMatch\?\.\(\{[^}]*began, result, seconds/);
  assert.equal(screen.split("online.onMatch").length, 2);
  assert.match(main, /onMatch: analyticsTraffic === 'public_player' \?[^\n]*sendArenaMatchReport[^\n]*: null/);
});

test("a driven browser that names only a room server still makes no guest on the shipped project", async () => {
  const { adapter, calls } = adapterFor({ navigator: { webdriver: true }, __CHAMPIONSHIP_SUPABASE_CONFIG__: { arenaServerUrl: "https://live.cyberpartnergame.com" } });
  await assert.rejects(adapter.ensureIdentity(), error => error.reason === "NETWORK");
  assert.deepEqual(calls, []);
});
