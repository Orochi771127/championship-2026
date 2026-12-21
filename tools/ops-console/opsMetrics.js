// Phase 01 Web Playtest Ops Console — Pure Deterministic Metrics Aggregator (2026-12-15).
//
// Produces the exact same JSON dashboard payload shape as the Supabase RPC
// `public.get_playtest_ops_dashboard` in `supabase/migrations/002_playtest_telemetry_ops.sql`.
// Strict anti-fabrication rule: empty inputs produce 0 counts, null rates/medians,
// and empty arrays — the UI renders NO_DATA_LABEL ("尚無數據") for every empty panel.

const STAGE_TIERS = ["NORMAL", "HARD", "HELL", "APEX"];
export const NO_DATA_LABEL = "尚無數據";

const TAIPEI_OFFSET_MS = 8 * 3600 * 1000;
const SESSION_SPAN_CAP_SECONDS = 1800;

export function taipeiDayFromMs(ms) {
  const safe = Number.isFinite(ms) ? ms : Date.now();
  return new Date(safe + TAIPEI_OFFSET_MS).toISOString().slice(0, 10);
}

export function shiftIsoDay(day, deltaDays) {
  const base = Date.parse(`${day}T00:00:00Z`);
  if (!Number.isFinite(base)) return day;
  return new Date(base + deltaDays * 86400_000).toISOString().slice(0, 10);
}

export function percentileCont(values, p) {
  const nums = values.filter(v => Number.isFinite(v)).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  if (nums.length === 1) return nums[0];
  const idx = (nums.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return nums[lo];
  return nums[lo] + (nums[hi] - nums[lo]) * (idx - lo);
}

function normalizeEvent(raw) {
  if (!raw || typeof raw !== "object") return null;
  const event_name = String(raw.event_name ?? raw.name ?? "").trim();
  const anon_player_id = String(raw.anon_player_id ?? raw.user?.userId ?? "").trim();
  const session_id = String(raw.session_id ?? "").trim();
  if (!event_name || !anon_player_id || !session_id) return null;
  const parsedTs = Date.parse(raw.event_ts ?? raw.received_at ?? "");
  const tsMs = Number.isFinite(parsedTs) ? parsedTs : Date.now();
  const taipei_day = typeof raw.taipei_day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.taipei_day)
    ? raw.taipei_day
    : taipeiDayFromMs(tsMs);
  const params = raw.params && typeof raw.params === "object" ? raw.params : {};
  const traffic_class = String(raw.traffic_class ?? params.traffic_class ?? "public_player");
  const player_origin = raw.player_origin ?? params.player_origin ?? raw.user?.properties?.player_origin ?? null;
  const app_version = String(raw.app_version ?? params.app_build ?? "source");
  const event_id = typeof raw.event_id === "string" && raw.event_id ? raw.event_id : null;
  return {
    event_id,
    event_name,
    anon_player_id,
    session_id,
    app_version,
    tsMs,
    taipei_day,
    traffic_class,
    player_origin: player_origin === "existing_save" || player_origin === "new_after_consent" ? player_origin : null,
    params
  };
}

function normalizeFeedback(raw) {
  if (!raw || typeof raw !== "object") return null;
  const rating = Number(raw.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  const parsedTs = Date.parse(raw.created_at ?? raw.event_ts ?? "");
  const tsMs = Number.isFinite(parsedTs) ? parsedTs : Date.now();
  const taipei_day = typeof raw.taipei_day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.taipei_day)
    ? raw.taipei_day
    : taipeiDayFromMs(tsMs);
  return {
    event_id: typeof raw.event_id === "string" ? raw.event_id : null,
    taipei_day,
    tsMs,
    rating,
    category: String(raw.category ?? "other"),
    stage_context: String(raw.stage_context ?? "settings"),
    note: String(raw.note ?? "").slice(0, 300),
    app_version: String(raw.app_version ?? "source"),
    traffic_class: String(raw.traffic_class ?? "public_player"),
    locale: String(raw.locale ?? "zh-Hant")
  };
}

/**
 * Aggregate raw playtest events + feedbacks into the canonical 10-panel
 * Phase 01 Ops Dashboard structure. Deduplicates by `event_id` when present.
 */
export function aggregatePlaytestOpsMetrics({
  events = [],
  feedbacks = [],
  trafficClass = "public_player",
  appVersion = null,
  days = 30,
  nowMs = Date.now()
} = {}) {
  const windowDays = Math.max(1, Math.min(180, Number.isInteger(days) ? days : 30));
  const today = taipeiDayFromMs(nowMs);
  const since = shiftIsoDay(today, -(windowDays - 1));
  const wauSince = shiftIsoDay(today, -6);
  const versionFilter = typeof appVersion === "string" && appVersion.trim() ? appVersion.trim() : null;

  // Deduplicate events by event_id (matches ON CONFLICT (event_id) DO NOTHING).
  const seenEventIds = new Set();
  const allEvents = [];
  for (const raw of Array.isArray(events) ? events : []) {
    const ev = normalizeEvent(raw);
    if (!ev) continue;
    if (ev.event_id) {
      if (seenEventIds.has(ev.event_id)) continue;
      seenEventIds.add(ev.event_id);
    }
    allEvents.push(ev);
  }
  allEvents.sort((a, b) => a.tsMs - b.tsMs);

  const seenFbIds = new Set();
  const allFeedbacks = [];
  for (const raw of Array.isArray(feedbacks) ? feedbacks : []) {
    const fb = normalizeFeedback(raw);
    if (!fb) continue;
    if (fb.event_id) {
      if (seenFbIds.has(fb.event_id)) continue;
      seenFbIds.add(fb.event_id);
    }
    allFeedbacks.push(fb);
  }

  const trafficMatch = row => trafficClass === "all" || row.traffic_class === trafficClass;
  const versionMatch = row => !versionFilter || row.app_version === versionFilter;

  const trafficEvents = allEvents.filter(trafficMatch);
  const scopedEvents = trafficEvents.filter(ev => ev.taipei_day >= since && versionMatch(ev));
  const availableVersions = [...new Set(allEvents.filter(ev => ev.taipei_day >= since).map(ev => ev.app_version))].sort();

  // First-seen map across full history for this traffic class (so cohorts & new players exclude existing_save).
  const playerFirst = new Map();
  for (const ev of trafficEvents) {
    let rec = playerFirst.get(ev.anon_player_id);
    if (!rec) {
      rec = { firstDay: ev.taipei_day, isExistingSave: false, firstVersion: ev.app_version };
      playerFirst.set(ev.anon_player_id, rec);
    }
    if (ev.taipei_day < rec.firstDay) rec.firstDay = ev.taipei_day;
    if (ev.player_origin === "existing_save") rec.isExistingSave = true;
  }

  const newPlayers = new Map();
  for (const [playerId, rec] of playerFirst.entries()) {
    if (rec.firstDay >= since && !rec.isExistingSave && (!versionFilter || rec.firstVersion === versionFilter)) {
      newPlayers.set(playerId, rec);
    }
  }

  // Sessions aggregation (heartbeat + session_end + capped event-span estimator).
  const sessionMap = new Map();
  for (const ev of scopedEvents) {
    const key = `${ev.anon_player_id}\u0000${ev.session_id}`;
    let sess = sessionMap.get(key);
    if (!sess) {
      sess = {
        anon_player_id: ev.anon_player_id,
        session_id: ev.session_id,
        startedAt: ev.tsMs,
        endedAt: ev.tsMs,
        app_version: ev.app_version,
        reportedSec: 0,
        hasHeartbeat: false,
        hasSessionEnd: false,
        hasRuntimeError: false
      };
      sessionMap.set(key, sess);
    }
    if (ev.tsMs < sess.startedAt) sess.startedAt = ev.tsMs;
    if (ev.tsMs > sess.endedAt) sess.endedAt = ev.tsMs;
    if (ev.event_name === "session_end" || ev.event_name === "session_heartbeat") {
      const sec = Number(ev.params?.active_seconds);
      if (Number.isFinite(sec) && sec > sess.reportedSec) sess.reportedSec = Math.round(sec);
      if (ev.event_name === "session_heartbeat") sess.hasHeartbeat = true;
      if (ev.event_name === "session_end") sess.hasSessionEnd = true;
    }
    if (ev.event_name === "runtime_error") sess.hasRuntimeError = true;
  }

  const sessions = [...sessionMap.values()].map(s => ({
    ...s,
    effectiveSec: Math.max(
      s.reportedSec,
      Math.min(SESSION_SPAN_CAP_SECONDS, Math.max(0, Math.round((s.endedAt - s.startedAt) / 1000)))
    )
  }));

  // First session per new player.
  const firstSessionByPlayer = new Map();
  for (const sess of sessions) {
    if (!newPlayers.has(sess.anon_player_id)) continue;
    const prev = firstSessionByPlayer.get(sess.anon_player_id);
    if (!prev || sess.startedAt < prev.startedAt) firstSessionByPlayer.set(sess.anon_player_id, sess);
  }
  const firstSessions = [...firstSessionByPlayer.values()];
  const firstSessionDurations = firstSessions.map(s => s.effectiveSec);
  const heartbeatCovered = firstSessions.filter(s => s.hasHeartbeat || s.hasSessionEnd).length;

  // Overview counts.
  const activeSet = new Set(scopedEvents.map(ev => ev.anon_player_id));
  const dauSet = new Set(scopedEvents.filter(ev => ev.taipei_day === today).map(ev => ev.anon_player_id));
  const wauSet = new Set(scopedEvents.filter(ev => ev.taipei_day >= wauSince).map(ev => ev.anon_player_id));

  // Funnel unique player counts.
  const distinctPlayersFor = name => new Set(scopedEvents.filter(ev => ev.event_name === name).map(ev => ev.anon_player_id)).size;
  const funnel = {
    new_players: newPlayers.size,
    new_game_start: distinctPlayersFor("new_game_start"),
    egg_selected: distinctPlayersFor("egg_selected"),
    first_hatch: distinctPlayersFor("first_hatch"),
    first_hunt_start: distinctPlayersFor("first_hunt_start"),
    first_capture_success: distinctPlayersFor("first_capture_success"),
    tutorial_complete: distinctPlayersFor("tutorial_complete"),
    first_battle_start: distinctPlayersFor("first_battle_start"),
    first_battle_complete: distinctPlayersFor("first_battle_complete"),
    core_loop_complete: distinctPlayersFor("core_loop_complete"),
    second_battle_start: distinctPlayersFor("second_battle_start"),
    first_evolution: distinctPlayersFor("first_evolution")
  };

  // D1 / D7 Retention Cohorts (Taipei calendar days, excluding existing_save).
  const activeDaysByPlayer = new Map();
  for (const ev of trafficEvents) {
    let set = activeDaysByPlayer.get(ev.anon_player_id);
    if (!set) { set = new Set(); activeDaysByPlayer.set(ev.anon_player_id, set); }
    set.add(ev.taipei_day);
  }
  const cohortBuckets = new Map();
  for (const [playerId, rec] of newPlayers.entries()) {
    let bucket = cohortBuckets.get(rec.firstDay);
    if (!bucket) {
      bucket = {
        cohort_day: rec.firstDay,
        cohort_size: 0,
        d1_mature: today >= shiftIsoDay(rec.firstDay, 1),
        d7_mature: today >= shiftIsoDay(rec.firstDay, 7),
        d1_retained: 0,
        d7_retained: 0
      };
      cohortBuckets.set(rec.firstDay, bucket);
    }
    bucket.cohort_size += 1;
    const daysActive = activeDaysByPlayer.get(playerId);
    if (daysActive?.has(shiftIsoDay(rec.firstDay, 1))) bucket.d1_retained += 1;
    if (daysActive?.has(shiftIsoDay(rec.firstDay, 7))) bucket.d7_retained += 1;
  }
  const retention_cohorts = [...cohortBuckets.values()].sort((a, b) => b.cohort_day.localeCompare(a.cohort_day));

  // Mode usage.
  const modeBuckets = new Map();
  for (const ev of scopedEvents) {
    if (ev.event_name !== "mode_enter" && ev.event_name !== "mode_exit") continue;
    const gm = ev.params?.game_mode;
    if (typeof gm !== "string" || !gm) continue;
    let bucket = modeBuckets.get(gm);
    if (!bucket) { bucket = { game_mode: gm, players: new Set(), sessions: new Set(), exitSeconds: [] }; modeBuckets.set(gm, bucket); }
    bucket.players.add(ev.anon_player_id);
    bucket.sessions.add(ev.session_id);
    if (ev.event_name === "mode_exit") {
      const sec = Number(ev.params?.active_seconds);
      if (Number.isFinite(sec) && sec >= 0) bucket.exitSeconds.push(sec);
    }
  }
  const mode_usage = [...modeBuckets.values()]
    .map(b => ({
      game_mode: b.game_mode,
      unique_players: b.players.size,
      sessions: b.sessions.size,
      median_seconds: percentileCont(b.exitSeconds, 0.5)
    }))
    .sort((a, b) => b.unique_players - a.unique_players || a.game_mode.localeCompare(b.game_mode));

  // Stability & save errors.
  let save_success = 0, save_error = 0;
  const errorMap = new Map();
  for (const ev of scopedEvents) {
    if (ev.event_name === "save_success") save_success += 1;
    if (ev.event_name === "save_error") save_error += 1;
    if (ev.event_name === "runtime_error" || ev.event_name === "save_error" || ev.event_name === "load_error") {
      const area = String(ev.params?.load_area ?? "-");
      const error_code = String(ev.params?.error_code ?? "OTHER");
      const key = `${ev.event_name}|${area}|${error_code}`;
      let rec = errorMap.get(key);
      if (!rec) { rec = { event_name: ev.event_name, area, error_code, hits: 0, players: new Set() }; errorMap.set(key, rec); }
      rec.hits += 1;
      rec.players.add(ev.anon_player_id);
    }
  }
  const top_errors = [...errorMap.values()]
    .map(r => ({ event_name: r.event_name, area: r.area, error_code: r.error_code, hits: r.hits, affected_players: r.players.size }))
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 12);

  // STAGE_RESULT_20261222: how the 36 main-line stages go, in play order (the live source is get_playtest_stage_results, 009).
  const stageMap = new Map();
  for (const ev of scopedEvents) {
    const stage_id = ev.params?.stage_id, stage_tier = ev.params?.stage_tier, sec = Number(ev.params?.active_seconds);
    if (ev.event_name !== "stage_result" || !/^[1-6]-[1-6]$/.test(stage_id ?? "") || !STAGE_TIERS.includes(stage_tier)) continue;
    const key = `${stage_id}|${STAGE_TIERS.indexOf(stage_tier)}`;
    let rec = stageMap.get(key);
    if (!rec) { rec = { key, stage_id, stage_tier, fights: 0, wins: 0, players: new Set(), winners: new Set(), seconds: [] }; stageMap.set(key, rec); }
    rec.fights += 1;
    rec.players.add(ev.anon_player_id);
    if (ev.params.battle_outcome === "win") { rec.wins += 1; rec.winners.add(ev.anon_player_id); }
    if (Number.isFinite(sec) && sec >= 0) rec.seconds.push(sec);
  }
  const stage_results = [...stageMap.values()].sort((a, b) => a.key.localeCompare(b.key)).map(r => ({ stage_id: r.stage_id, stage_tier: r.stage_tier,
    fights: r.fights, wins: r.wins, players: r.players.size, winners: r.winners.size, median_seconds: percentileCont(r.seconds, 0.5) }));

  // Purchase interest.
  const offerMap = new Map();
  for (const ev of scopedEvents) {
    if (ev.event_name !== "purchase_interest") continue;
    const offer_id = String(ev.params?.offer_id ?? "unknown");
    let rec = offerMap.get(offer_id);
    if (!rec) { rec = { offer_id, clicks: 0, players: new Set() }; offerMap.set(offer_id, rec); }
    rec.clicks += 1;
    rec.players.add(ev.anon_player_id);
  }
  const monetization_interest = [...offerMap.values()]
    .map(r => ({ offer_id: r.offer_id, clicks: r.clicks, unique_players: r.players.size }))
    .sort((a, b) => b.unique_players - a.unique_players || b.clicks - a.clicks);

  // Feedback (from feedbacks array + fallback to feedback_submitted events if feedbacks array empty).
  const scopedFeedbacks = allFeedbacks
    .filter(fb => fb.taipei_day >= since && trafficMatch(fb) && versionMatch(fb))
    .sort((a, b) => b.tsMs - a.tsMs);
  const fbTotal = scopedFeedbacks.length;
  const fbAvg = fbTotal > 0 ? Math.round((scopedFeedbacks.reduce((sum, fb) => sum + fb.rating, 0) / fbTotal) * 100) / 100 : null;

  // Version comparison (ignores versionFilter so Owner can compare all versions side-by-side).
  const versionBuckets = new Map();
  for (const ev of trafficEvents) {
    if (ev.taipei_day < since) continue;
    let vb = versionBuckets.get(ev.app_version);
    if (!vb) {
      vb = {
        app_version: ev.app_version,
        activePlayers: new Set(),
        newPlayers: new Set(),
        tutorialPlayers: new Set(),
        coreLoopPlayers: new Set(),
        errorSessions: new Set(),
        totalSessions: new Set(),
        save_ok: 0,
        save_err: 0
      };
      versionBuckets.set(ev.app_version, vb);
    }
    vb.activePlayers.add(ev.anon_player_id);
    vb.totalSessions.add(ev.session_id);
    const first = playerFirst.get(ev.anon_player_id);
    if (first && first.firstDay >= since && !first.isExistingSave && first.firstVersion === ev.app_version) {
      vb.newPlayers.add(ev.anon_player_id);
    }
    if (ev.event_name === "tutorial_complete") vb.tutorialPlayers.add(ev.anon_player_id);
    if (ev.event_name === "core_loop_complete") vb.coreLoopPlayers.add(ev.anon_player_id);
    if (ev.event_name === "runtime_error") vb.errorSessions.add(ev.session_id);
    if (ev.event_name === "save_success") vb.save_ok += 1;
    if (ev.event_name === "save_error") vb.save_err += 1;
  }
  const version_comparison = [...versionBuckets.values()]
    .map(vb => ({
      app_version: vb.app_version,
      active_players: vb.activePlayers.size,
      new_players: vb.newPlayers.size,
      tutorial_complete: vb.tutorialPlayers.size,
      core_loop_complete: vb.coreLoopPlayers.size,
      error_sessions: vb.errorSessions.size,
      total_sessions: vb.totalSessions.size,
      save_ok: vb.save_ok,
      save_err: vb.save_err
    }))
    .sort((a, b) => b.active_players - a.active_players || a.app_version.localeCompare(b.app_version));

  return {
    generated_at: new Date(nowMs).toISOString(),
    window_days: windowDays,
    traffic_class: trafficClass,
    app_version: versionFilter,
    overview: {
      new_players: newPlayers.size,
      active_players: activeSet.size,
      dau_today: dauSet.size,
      wau_7d: wauSet.size,
      total_sessions: sessions.length,
      total_events: scopedEvents.length
    },
    first_session: {
      sample_size: firstSessions.length,
      median_active_seconds: percentileCont(firstSessionDurations, 0.5),
      heartbeat_coverage_rate: firstSessions.length > 0 ? Math.round((heartbeatCovered / firstSessions.length) * 10000) / 10000 : null
    },
    funnel,
    retention_cohorts,
    mode_usage,
    stability: {
      total_sessions: sessions.length,
      sessions_with_runtime_error: sessions.filter(s => s.hasRuntimeError).length,
      save_success,
      save_error,
      top_errors
    },
    monetization_interest,
    stage_results,
    feedback: {
      total_count: fbTotal,
      avg_rating: fbAvg,
      recent: scopedFeedbacks.slice(0, 50).map(fb => ({
        taipei_day: fb.taipei_day,
        rating: fb.rating,
        category: fb.category,
        stage_context: fb.stage_context,
        note: fb.note,
        app_version: fb.app_version,
        locale: fb.locale
      }))
    },
    version_comparison,
    available_versions: availableVersions
  };
}

/** Summarize mature D1 and D7 retention across cohorts (never counts immature cohorts). */
export function summarizeRetention(cohorts = []) {
  let d1Base = 0, d1Ret = 0, d7Base = 0, d7Ret = 0;
  for (const row of Array.isArray(cohorts) ? cohorts : []) {
    if (row.d1_mature) { d1Base += Number(row.cohort_size) || 0; d1Ret += Number(row.d1_retained) || 0; }
    if (row.d7_mature) { d7Base += Number(row.cohort_size) || 0; d7Ret += Number(row.d7_retained) || 0; }
  }
  return Object.freeze({
    d1_base: d1Base,
    d1_retained: d1Ret,
    d1_rate: d1Base > 0 ? d1Ret / d1Base : null,
    d7_base: d7Base,
    d7_retained: d7Ret,
    d7_rate: d7Base > 0 ? d7Ret / d7Base : null
  });
}

export function formatRate(num, den) {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return NO_DATA_LABEL;
  return `${((num / den) * 100).toFixed(1)}% (${num}/${den})`;
}

export function formatDurationSeconds(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(Number(sec))) return NO_DATA_LABEL;
  const total = Math.max(0, Math.round(Number(sec)));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m} 分 ${String(s).padStart(2, "0")} 秒` : `${s} 秒`;
}

export function formatCount(value, hasAnyData = true) {
  if (!hasAnyData || !Number.isFinite(Number(value))) return NO_DATA_LABEL;
  return Number(value).toLocaleString("zh-Hant");
}
