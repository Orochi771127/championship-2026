// SERVER_RECORDS_20261224: who counts as a real player, what the back office points at, and what its text for an AI must never hold.
import assert from "node:assert/strict";
import test from "node:test";
import { PLAYER_KINDS, buildAiReport, buildHighlights, maskNote, playerKind, playerRowsFromEvents, summarizePlayers } from "../tools/ops-console/opsReport.js";
import { aggregatePlaytestOpsMetrics } from "../tools/ops-console/opsMetrics.js";
import { stageTableNotice } from "../tools/ops-console/opsConsoleApp.js";

const row = (days, minutes, more = {}) => ({ days, minutes, sessions: days, new_games: 1, origin: "new_after_consent", reached: [], ...more });

test("a player is sorted by days, minutes and the first battle, and playing for real wins over starting again", () => {
  assert.equal(playerKind(row(3, 30)), "regular");
  assert.equal(playerKind(row(3, 29)), "valid");
  assert.equal(playerKind(row(2, 10)), "valid");
  assert.equal(playerKind(row(2, 9)), "tried", "coming back for a moment is not playing");
  assert.equal(playerKind(row(1, 20, { reached: ["first_battle_complete"] })), "valid");
  assert.equal(playerKind(row(1, 60, { reached: ["first_hatch"] })), "tried", "an open page alone is not a player");
  assert.equal(playerKind(row(1, 20, { origin: "existing_save" })), "valid", "an older save never sends the first_* steps");
  assert.equal(playerKind(row(1, 5, { new_games: 3 })), "restart");
  assert.equal(playerKind(row(4, 90, { new_games: 6 })), "regular", "rerolled the egg, then stayed");
  assert.equal(playerKind(row(1, 0, { reached: ["first_hatch"] })), "tried");
  assert.equal(playerKind(row(1, 2)), "glance");
  assert.equal(playerKind(null), "glance");
});

test("the kinds add up to everybody, and nobody gives no rate instead of a made-up one", () => {
  const sum = summarizePlayers([row(3, 40), row(2, 12), row(1, 0, { new_games: 5 }), row(1, 4), row(1, 0)]);
  assert.deepEqual(sum.kinds, { regular: 1, valid: 1, restart: 1, tried: 1, glance: 1 });
  assert.equal(PLAYER_KINDS.reduce((all, kind) => all + sum.kinds[kind.key], 0), sum.total);
  assert.equal(sum.real_rate, 0.4);
  assert.equal(summarizePlayers([]).real_rate, null);
});

test("imported events give the same rows as the database: one per browser, twice-sent events once, other traffic left out", () => {
  const nowMs = Date.parse("2026-12-24T04:00:00Z"), id = "a".repeat(32);
  const event = (event_id, event_name, taipei_day, more = {}) => ({ event_id, event_name, taipei_day, anon_player_id: id, session_id: taipei_day, traffic_class: "public_player", player_origin: "new_after_consent", app_version: "v1", ...more });
  const events = [event("1", "new_game_start", "2026-12-23"), event("2", "session_heartbeat", "2026-12-23"), event("2", "session_heartbeat", "2026-12-23"),
    event("3", "first_hatch", "2026-12-24"), event("4", "session_heartbeat", "2026-12-24"), event("5", "session_heartbeat", "2026-10-01"),
    event("6", "session_heartbeat", "2026-12-24", { anon_player_id: "b".repeat(32), traffic_class: "internal" })];
  assert.deepEqual(playerRowsFromEvents(events, { nowMs }), [{ first_day: "2026-12-23", last_day: "2026-12-24", days: 2, sessions: 2, minutes: 2, new_games: 1, origin: "new_after_consent", reached: ["first_hatch"] }]);
  assert.equal(playerRowsFromEvents(events, { nowMs, trafficClass: "all" }).length, 2);
  assert.equal(playerRowsFromEvents(events, { nowMs, appVersion: "v2" }).length, 0);
});

test("the highlights put the worst first and say so when there are too few players", () => {
  assert.deepEqual(buildHighlights({ dashboard: aggregatePlaytestOpsMetrics({ events: [], feedbacks: [] }) }), [{ tone: "info", text: "這段期間還沒有玩家資料。" }]);
  const dashboard = { overview: { active_players: 40, total_events: 900 }, funnel: { new_game_start: 40, first_hatch: 36, first_hunt_start: 12, first_capture_success: 11, first_battle_start: 11, first_battle_complete: 10 },
    stability: { total_sessions: 100, sessions_with_runtime_error: 1, save_error: 0 } };
  const stages = [{ stage_id: "2-3", fights: 20, wins: 2 }, { stage_id: "1-1", fights: 50, wins: 45 }, { stage_id: "6-6", fights: 3, wins: 0 }];
  const matches = { summary: [{ mode: "arena_3v3", matches: 20, broken_off: 8, load_failed: 0, contradicting: 0 }] };
  const list = buildHighlights({ dashboard, stages, matches });
  assert.deepEqual(list.map(item => item.tone), ["bad", "bad", "warn"]);
  assert.match(list[0].text, /「孵出第一顆蛋」到「第一次狩獵」，36 位少了 24 位（67%）/);
  assert.match(list[1].text, /3v3 競技場：20 場裡有 40% 中途斷掉/);
  assert.match(list[2].text, /2-3（勝率 10%）/);
  assert.ok(!list[2].text.includes("6-6"), "three fights say nothing about a stage");
  assert.match(buildHighlights({ dashboard: { ...dashboard, overview: { active_players: 9 } } }).map(item => item.text).join(), /只有 9 位玩家，樣本太少/);
});

test("the text for an AI holds the figures, and no tamer code, name, address or phone number", () => {
  const text = buildAiReport({
    dashboard: { overview: { active_players: 3 }, feedback: { total_count: 1, recent: [{ rating: 4, note: "信箱 some.one@example.com 電話 0912-345-678 很好玩" }] } },
    activity: { players: [row(3, 40)], accounts: { guests: 5 } },
    matches: { summary: [{ mode: "arena_3v3", matches: 1 }], partners: [], by_hour: [], matches: [{ sides: [{ tamer_code: "123456789", tamer_name: "小明" }] }] }
  });
  for (const secret of ["some.one@example.com", "0912", "123456789", "小明"]) assert.ok(!text.includes(secret), secret);
  const data = JSON.parse(text.slice(text.indexOf("\n{") + 1));
  assert.equal(data.players.real, 1);
  assert.equal(data.accounts.guests, 5);
  assert.equal(data.online_matches.summary[0].matches, 1);
  assert.equal(data.feedback.recent[0].note, "信箱 [信箱] 電話 [號碼] 很好玩");
  assert.equal(maskNote("第 12 關打了 30 次"), "第 12 關打了 30 次");
});

test("a table whose database part is missing names that part", () => {
  assert.equal(stageTableNotice({ ok: false, status: 404 }, null, "010_match_log_save_history.sql"), "尚未開啟：資料庫還沒執行 010_match_log_save_history.sql");
});
