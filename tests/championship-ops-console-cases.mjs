// Phase 01 Web Playtest Ops Console & Supabase Telemetry SQL Tests (2026-12-15).
//
// Verifies:
//   1. Strict anti-fabrication rule: empty input produces zero/null metrics and NO_DATA_LABEL ("尚無數據").
//   2. Accurate aggregation of all 10 required KPIs (new/active, heartbeat-resilient median first-session
//      duration, funnel, D1/D7 mature cohorts excluding existing_save, mode usage, crash/save error rate,
//      purchase interest, feedback, version comparison) with event_id deduplication.
//   3. Supabase migration 002_playtest_telemetry_ops.sql revokes direct anon reads and exposes admin-only RPC.

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import {
  NO_DATA_LABEL,
  aggregatePlaytestOpsMetrics,
  formatCount,
  formatDurationSeconds,
  formatRate,
  summarizeRetention
} from "../tools/ops-console/opsMetrics.js";

const P1 = "11111111111111111111111111111111";
const P2 = "22222222222222222222222222222222";
const P3_OLD = "33333333333333333333333333333333";

test("empty dataset never fabricates numbers and formats strictly as 尚無數據", () => {
  const res = aggregatePlaytestOpsMetrics({ events: [], feedbacks: [], nowMs: Date.parse("2026-12-27T12:00:00Z") });
  assert.equal(res.overview.new_players, 0);
  assert.equal(res.overview.active_players, 0);
  assert.equal(res.overview.total_events, 0);
  assert.equal(res.first_session.sample_size, 0);
  assert.equal(res.first_session.median_active_seconds, null);
  assert.equal(res.feedback.total_count, 0);
  assert.equal(res.feedback.avg_rating, null);
  assert.deepEqual(res.retention_cohorts, []);
  assert.deepEqual(res.mode_usage, []);
  assert.deepEqual(res.version_comparison, []);

  assert.equal(formatCount(0, false), NO_DATA_LABEL);
  assert.equal(formatRate(0, 0), NO_DATA_LABEL);
  assert.equal(formatDurationSeconds(null), NO_DATA_LABEL);
  const ret = summarizeRetention(res.retention_cohorts);
  assert.equal(ret.d1_rate, null);
  assert.equal(ret.d7_rate, null);
});

test("aggregates all 10 KPIs accurately, deduplicates event_id, and excludes existing_save from cohorts", () => {
  const nowMs = Date.parse("2026-12-27T04:00:00Z"); // 2026-12-27 12:00 Taipei
  const events = [
    // P1: new player on 2026-12-19, completes full core loop, sudden close without session_end (heartbeat=420s), returns D1 & D7
    { event_id: "e-1", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "game_open", event_ts: "2026-12-19T04:00:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} },
    { event_id: "e-1", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "game_open", event_ts: "2026-12-19T04:00:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} }, // duplicate event_id
    { event_id: "e-2", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "new_game_start", event_ts: "2026-12-19T04:01:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} },
    { event_id: "e-3", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "tutorial_complete", event_ts: "2026-12-19T04:03:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} },
    { event_id: "e-4", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "first_capture_success", event_ts: "2026-12-19T04:04:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} },
    { event_id: "e-5", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "first_battle_complete", event_ts: "2026-12-19T04:05:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} },
    { event_id: "e-6", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "core_loop_complete", event_ts: "2026-12-19T04:06:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} },
    { event_id: "e-7", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "session_heartbeat", event_ts: "2026-12-19T04:07:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: { active_seconds: 420 } },
    { event_id: "e-8", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "mode_enter", event_ts: "2026-12-19T04:02:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", params: { game_mode: "ranch" } },
    { event_id: "e-9", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "mode_exit", event_ts: "2026-12-19T04:06:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", params: { game_mode: "ranch", active_seconds: 240 } },
    { event_id: "e-10", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "save_success", event_ts: "2026-12-19T04:06:10Z", taipei_day: "2026-12-19", traffic_class: "public_player", params: {} },
    { event_id: "e-11", anon_player_id: P1, session_id: "s-1", app_version: "v1.0", event_name: "purchase_interest", event_ts: "2026-12-19T04:06:20Z", taipei_day: "2026-12-19", traffic_class: "public_player", params: { offer_id: "ranch_expansion_10" } },
    // P1 D1 return (2026-12-20) and D7 return (2026-12-26)
    { event_id: "e-12", anon_player_id: P1, session_id: "s-1-d1", app_version: "v1.1", event_name: "game_open", event_ts: "2026-12-20T04:00:00Z", taipei_day: "2026-12-20", traffic_class: "public_player", params: {} },
    { event_id: "e-13", anon_player_id: P1, session_id: "s-1-d7", app_version: "v1.1", event_name: "game_open", event_ts: "2026-12-26T04:00:00Z", taipei_day: "2026-12-26", traffic_class: "public_player", params: {} },

    // P2: new player on 2026-12-19, hits runtime_error + save_error, session_end=180s, does NOT return D1 or D7
    { event_id: "e-20", anon_player_id: P2, session_id: "s-2", app_version: "v1.0", event_name: "new_game_start", event_ts: "2026-12-19T05:00:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", player_origin: "new_after_consent", params: {} },
    { event_id: "e-21", anon_player_id: P2, session_id: "s-2", app_version: "v1.0", event_name: "runtime_error", event_ts: "2026-12-19T05:01:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", params: { load_area: "ranch", error_code: "FIELD_LOAD_ERROR" } },
    { event_id: "e-22", anon_player_id: P2, session_id: "s-2", app_version: "v1.0", event_name: "save_error", event_ts: "2026-12-19T05:02:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", params: { error_code: "QUOTA_EXCEEDED" } },
    { event_id: "e-23", anon_player_id: P2, session_id: "s-2", app_version: "v1.0", event_name: "session_end", event_ts: "2026-12-19T05:03:00Z", taipei_day: "2026-12-19", traffic_class: "public_player", params: { active_seconds: 180 } },

    // P3_OLD: existing_save player on 2026-12-27 -> active today, but EXCLUDED from new_players & retention cohorts!
    { event_id: "e-30", anon_player_id: P3_OLD, session_id: "s-3", app_version: "v1.1", event_name: "game_open", event_ts: "2026-12-27T03:00:00Z", taipei_day: "2026-12-27", traffic_class: "public_player", player_origin: "existing_save", params: {} }
  ];
  const feedbacks = [
    { event_id: "fb-1", taipei_day: "2026-12-19", rating: 5, category: "fun", stage_context: "settings", note: "Love hatching!", app_version: "v1.0", traffic_class: "public_player", locale: "zh-Hant" },
    { event_id: "fb-2", taipei_day: "2026-12-20", rating: 4, category: "ui", stage_context: "settings", note: "", app_version: "v1.1", traffic_class: "public_player", locale: "en" }
  ];

  const res = aggregatePlaytestOpsMetrics({ events, feedbacks, trafficClass: "public_player", days: 30, nowMs });

  // Deduplication verified (18 distinct events, not 19)
  assert.equal(res.overview.total_events, 18);
  assert.equal(res.overview.new_players, 2, "existing_save player excluded from new_players");
  assert.equal(res.overview.active_players, 3);
  assert.equal(res.overview.dau_today, 1);

  // Median first-session duration of [180, 420] = 300s (heartbeat rescued P1!)
  assert.equal(res.first_session.sample_size, 2);
  assert.equal(res.first_session.median_active_seconds, 300);
  assert.equal(res.first_session.heartbeat_coverage_rate, 1);

  // Funnel
  assert.equal(res.funnel.new_game_start, 2);
  assert.equal(res.funnel.tutorial_complete, 1);
  assert.equal(res.funnel.core_loop_complete, 1);

  // D1 & D7 Retention cohort (2026-12-19: size=2, d1=1, d7=1, both mature on 12-27)
  assert.equal(res.retention_cohorts.length, 1);
  const c = res.retention_cohorts[0];
  assert.equal(c.cohort_day, "2026-12-19");
  assert.equal(c.cohort_size, 2);
  assert.equal(c.d1_mature, true);
  assert.equal(c.d7_mature, true);
  assert.equal(c.d1_retained, 1);
  assert.equal(c.d7_retained, 1);
  const ret = summarizeRetention(res.retention_cohorts);
  assert.equal(ret.d1_rate, 0.5);
  assert.equal(ret.d7_rate, 0.5);

  // Mode usage, stability, purchase interest, feedback, version comparison
  assert.equal(res.mode_usage[0].game_mode, "ranch");
  assert.equal(res.mode_usage[0].median_seconds, 240);
  assert.equal(res.stability.sessions_with_runtime_error, 1);
  assert.equal(res.stability.save_success, 1);
  assert.equal(res.stability.save_error, 1);
  assert.equal(res.monetization_interest[0].offer_id, "ranch_expansion_10");
  assert.equal(res.monetization_interest[0].unique_players, 1);
  assert.equal(res.feedback.total_count, 2);
  assert.equal(res.feedback.avg_rating, 4.5);
  assert.equal(res.version_comparison.length, 2);
});

test("the 36 main-line stages list their fights, wins, players and median length in play order", () => {
  const row = (n, player, stage_id, battle_outcome, active_seconds, stage_tier = "NORMAL") => ({ event_id: `st-${n}`, anon_player_id: player, session_id: "s-1", app_version: "v2.0",
    event_name: "stage_result", event_ts: "2026-12-26T04:00:00Z", taipei_day: "2026-12-26", traffic_class: "public_player", params: { stage_id, stage_tier, battle_outcome, active_seconds, first_clear: false } });
  const events = [row(1, P1, "2-1", "win", 90), row(2, P1, "1-6", "lose", 180), row(3, P1, "1-6", "win", 100), row(4, P2, "1-6", "lose", 160), row(5, P1, "1-6", "win", 50, "APEX"),
    row(6, P1, "7-1", "win", 50), row(7, P1, "1-6", "win", 50, "EASY")];
  const { stage_results } = aggregatePlaytestOpsMetrics({ events, feedbacks: [], nowMs: Date.parse("2026-12-27T04:00:00Z") });
  assert.deepEqual(stage_results, [
    { stage_id: "1-6", stage_tier: "NORMAL", fights: 3, wins: 1, players: 2, winners: 1, median_seconds: 160 },
    { stage_id: "1-6", stage_tier: "APEX", fights: 1, wins: 1, players: 1, winners: 1, median_seconds: 50 },
    { stage_id: "2-1", stage_tier: "NORMAL", fights: 1, wins: 1, players: 1, winners: 1, median_seconds: 90 }
  ]);
  assert.deepEqual(aggregatePlaytestOpsMetrics({ events: [], feedbacks: [] }).stage_results, []);
  assert.match(fs.readFileSync("ops-console.html", "utf8"), /id="panel-stages"/);
});

test("Supabase migration 002 defines all telemetry tables/RPCs, revokes anon selects, and ops-console stays out of public build", () => {
  const sql = fs.readFileSync("supabase/migrations/002_playtest_telemetry_ops.sql", "utf8");
  assert.match(sql, /create table if not exists public\.playtest_events/i);
  assert.match(sql, /create table if not exists public\.playtest_feedback/i);
  assert.match(sql, /create table if not exists public\.playtest_ops_admins/i);
  assert.match(sql, /on conflict \(event_id\) do nothing/i);
  assert.match(sql, /create or replace function public\.ingest_playtest_events/i);
  assert.match(sql, /create or replace function public\.submit_playtest_feedback/i);
  assert.match(sql, /create or replace function public\.get_playtest_ops_dashboard/i);
  assert.match(sql, /create or replace function public\.prune_old_playtest_events/i);
  assert.match(sql, /revoke all on table public\.playtest_events from anon, authenticated/i);
  assert.match(sql, /revoke all on function public\.prune_old_playtest_events\(int\) from public, anon, authenticated;/i);
  assert.match(sql, /revoke all on function public\.get_playtest_ops_dashboard\(text, text, int\) from public, anon;/i);
  assert.match(sql, /grant execute on function public\.get_playtest_ops_dashboard\(text, text, int\) to authenticated;/i);
  assert.match(sql, /OPS_ADMIN_REQUIRED/);

  // Ops Console must NEVER be shipped inside public playtest build inputs
  const wb = JSON.parse(fs.readFileSync("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json", "utf8"));
  assert.equal(wb.files.includes("ops-console.html"), false);
  assert.equal(wb.files.some(f => f.startsWith("tools/ops-console/")), false);

  const html = fs.readFileSync("ops-console.html", "utf8");
  assert.match(html, /尚無數據/);
  assert.match(html, /noindex,nofollow/);
});

test("an empty stage table says why: no data, the missing database part, or the real error", async () => {
  const { stageTableNotice } = await import("../tools/ops-console/opsConsoleApp.js");
  assert.equal(stageTableNotice({ ok: true, status: 200 }, []), NO_DATA_LABEL);
  assert.match(stageTableNotice({ ok: false, status: 404 }, { code: "PGRST202" }), /009_stage_result_event\.sql/);
  assert.equal(stageTableNotice({ ok: false, status: 403 }, { message: "OPS_ADMIN_REQUIRED" }), "查詢失敗：OPS_ADMIN_REQUIRED");
  assert.equal(stageTableNotice({ ok: false, status: 401 }, null), "查詢失敗：HTTP 401");
  assert.equal(stageTableNotice(null, null), "查詢失敗：無法連線");
});

test("Supabase migration 011 only adds a total to 002's two intake functions, and players cannot read it", () => {
  const read = name => fs.readFileSync(`supabase/migrations/${name}.sql`, "utf8").replace(/\r\n/g, "\n");
  const before = read("002_playtest_telemetry_ops"), sql = read("011_intake_hourly_caps");
  const text = (source, name) => source.slice(source.indexOf(`create or replace function public.${name}(`)).split("$$;")[0];
  for (const [name, kind, answer] of [["ingest_playtest_events", "events", "'reason', 'TOO_MANY'"], ["submit_playtest_feedback", "feedback", "'RATE_LIMITED'"]]) {
    const added = new RegExp(`  -- Everybody together \\(011\\)[^]*?if public\\.playtest_intake_full\\('${kind}'\\) then\\n[^]*?  end if;\\n\\n`), now = text(sql, name);
    assert.ok(added.exec(now)?.[0].includes(answer), name);
    assert.equal(now.replace(added, ""), text(before, name), `${name} is 002's otherwise`);
  }
  // A full batch is answered like a stored one: the game drops it instead of sending it again and again.
  assert.match(sql, /'ok', true, 'inserted', 0, 'skipped', jsonb_array_length\(p_events\), 'reason', 'TOO_MANY'/);
  assert.match(sql, /revoke all on function public\.playtest_intake_full\(text\) from public, anon, authenticated;/);
  assert.doesNotMatch(sql, /\b(drop|delete|truncate|alter table)\b/i);
});
