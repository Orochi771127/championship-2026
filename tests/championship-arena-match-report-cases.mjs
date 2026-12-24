import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { arenaMatchReport, sendArenaMatchReport } from "../src/championship/online/arenaMatchReport.js";
import { createSupabaseAdapter } from "../src/championship/online/supabaseMode.js";

const match = { code: "482913", seed: 4021337711, match: 2, seat: 0, result: { winner: "me", reason: "KO" }, seconds: 83.42,
  team: ["relay-species-001", "relay-species-044", "relay-species-120"], rivalTeam: ["relay-species-007"], build: "main-ABC123.js" };
const sql = fs.readFileSync("supabase/migrations/010_match_log_save_history.sql", "utf8");

test("both sides of one match write the same key, each its own side and its own outcome", () => {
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

test("a lost line is tried once more; a refusal is not, and nothing is ever thrown at the player", async () => {
  const report = arenaMatchReport(match), waits = [], wait = async ms => { waits.push(ms); };
  let calls = 0;
  assert.equal(await sendArenaMatchReport(report, async () => { calls++; if (calls === 1) throw new Error("NETWORK"); return { ok: true }; }, { wait }), true);
  assert.deepEqual([calls, waits.length], [2, 1]);
  calls = 0;
  assert.equal(await sendArenaMatchReport(report, async () => { calls++; return { ok: false, reason: "TOO_MANY" }; }, { wait }), false);
  assert.equal(calls, 1);
  calls = 0;
  assert.equal(await sendArenaMatchReport(report, async () => { calls++; throw new Error("NETWORK"); }, { wait }), false);
  assert.equal(calls, 2);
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
